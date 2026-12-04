import type { Condition, DailyCheck, Entry } from '../types';
import { shiftDay } from './correlations';

export interface ConditionAdherence {
  condition: Condition;
  checkedToday: boolean;
  /** Dias dos últimos 7 (sem contar hoje) sem resposta, do mais recente ao mais antigo. */
  missingDays: string[];
  /** Maior sequência recente de dias sem resposta, terminando ontem. */
  streakMissing: number;
  /** Fração de dias respondidos nos últimos 30 (desde que a condição foi criada). */
  coverage: number;
}

export interface Nudge {
  id: 'lacunas' | 'rotina';
  tone: 'leve' | 'importante';
  title: string;
  body: string;
  /** Dias que a pessoa pode preencher na hora (sim/não). */
  backfill?: { condition: Condition; day: string }[];
}

const dayOf = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Percebe quando a pessoa deixa de fazer o check diário (ou de registrar a
 * rotina) e monta lembretes gentis explicando POR QUE isso importa.
 */
export function adherence(conditions: Condition[], checks: DailyCheck[], entries: Entry[], now = Date.now()) {
  const today = dayOf(now);
  const answered = new Set(checks.map((c) => `${c.conditionId}|${c.day}`));

  const items: ConditionAdherence[] = conditions.map((condition) => {
    const firstDay = dayOf(condition.createdAt);
    const has = (d: string) => answered.has(`${condition.id}|${d}`);
    const missingDays: string[] = [];
    for (let k = 1; k <= 7; k++) {
      const d = shiftDay(today, -k);
      if (d < firstDay) break;
      if (!has(d)) missingDays.push(d);
    }
    let streakMissing = 0;
    for (let k = 1; k <= 30; k++) {
      const d = shiftDay(today, -k);
      if (d < firstDay || has(d)) break;
      streakMissing++;
    }
    let expected = 0;
    let done = 0;
    for (let k = 0; k < 30; k++) {
      const d = shiftDay(today, -k);
      if (d < firstDay) break;
      if (k === 0 && !has(d)) continue; // hoje ainda está em aberto
      expected++;
      if (has(d)) done++;
    }
    return { condition, checkedToday: has(today), missingDays, streakMissing, coverage: expected ? done / expected : 1 };
  });

  const nudges: Nudge[] = [];
  const gaps = items.filter((i) => i.missingDays.length > 0);
  if (gaps.length) {
    const worst = Math.max(...gaps.map((g) => g.streakMissing));
    const totalMissing = gaps.reduce((n, g) => n + g.missingDays.length, 0);
    const names = gaps.map((g) => g.condition.label).join(', ');
    nudges.push({
      id: 'lacunas',
      tone: worst >= 3 || totalMissing >= 3 ? 'importante' : 'leve',
      title: worst >= 3 ? `Faz ${worst} dias sem o check de ${names}` : 'Ficaram alguns dias sem check',
      body:
        'Os dias em que nada aconteceu contam tanto quanto os dias com sintoma: é comparando os dois que o app enxerga o que costuma vir antes de uma crise (comida, sono, estresse). Com dias em branco, as pistas ficam fracas ou podem até enganar. Se lembrar, marque abaixo; leva poucos segundos.',
      backfill: gaps.flatMap((g) => g.missingDays.slice(0, 3).map((day) => ({ condition: g.condition, day }))),
    });
  }

  // Check feito, mas sem rotina registrada nos dias de crise: não há o que cruzar.
  const entryDays = new Set(entries.map((e) => e.day));
  const recentEntries = [0, 1, 2].some((k) => entryDays.has(shiftDay(today, -k)));
  const yesWithoutRoutine = checks.filter(
    (c) => c.occurred && c.day >= shiftDay(today, -14) && ![0, 1, 2].some((k) => entryDays.has(shiftDay(c.day, -k))),
  );
  if (conditions.length && (yesWithoutRoutine.length || !recentEntries)) {
    nudges.push({
      id: 'rotina',
      tone: 'leve',
      title: 'Conte também como está sua rotina',
      body: yesWithoutRoutine.length
        ? `Em ${yesWithoutRoutine.length} dia(s) com sintoma, não há registro do que você comeu ou de como dormiu nos dias anteriores. Sem isso, o app não tem o que cruzar. É só falar naturalmente perto do celular, como "almocei feijoada" ou "dormi mal".`
        : 'Há alguns dias sem registros de alimentação, sono ou humor. É isso que o app cruza com o seu check diário para encontrar padrões. É só falar naturalmente perto do celular.',
    });
  }

  return { items, nudges };
}
