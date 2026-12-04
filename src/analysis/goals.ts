import type { Entry, Goal } from '../types';
import { findTriggers } from './correlations';
import { display } from '../ai/extract';

export interface GoalStatus {
  goal: Goal;
  /** 0..1 quando há alvo numérico mensurável. */
  progress?: number;
  summary: string;
  advice: string[];
  trend: 'melhorando' | 'estavel' | 'piorando' | 'sem dados';
}

const DAY = 86_400_000;
const inLast = (entries: Entry[], days: number, now = Date.now()) => entries.filter((e) => e.createdAt >= now - days * DAY);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
const fmt = (n: number, d = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: d });

function activeDays(entries: Entry[]) {
  return new Set(entries.filter((e) => e.data.activities.length).map((e) => e.day)).size;
}

/**
 * Avaliação por regras de cada objetivo (camada determinística). O LLM local
 * pode depois reescrever o texto de forma mais humana, mas os números e as
 * recomendações base vêm daqui.
 */
export function evaluateGoal(goal: Goal, all: Entry[], now = Date.now()): GoalStatus {
  const last7 = inLast(all, 7, now);
  const prev7 = all.filter((e) => e.createdAt < now - 7 * DAY && e.createdAt >= now - 14 * DAY);
  const advice: string[] = [];
  const base = { goal, advice };

  if (!last7.length) {
    return { ...base, trend: 'sem dados', summary: 'Sem registros nos últimos 7 dias.', advice: ['Faça um registro por voz hoje para começarmos a acompanhar.'] };
  }

  const trendOf = (cur?: number, prev?: number, higherIsBetter = true): GoalStatus['trend'] => {
    if (cur === undefined || prev === undefined) return 'sem dados';
    const diff = cur - prev;
    if (Math.abs(diff) < 0.05 * Math.max(Math.abs(prev), 1)) return 'estavel';
    return diff > 0 === higherIsBetter ? 'melhorando' : 'piorando';
  };

  switch (goal.kind) {
    case 'melhorar_sono': {
      const target = goal.target ?? 7.5;
      const cur = avg(last7.flatMap((e) => (e.data.sleep?.hours !== undefined ? [e.data.sleep.hours] : [])));
      const prev = avg(prev7.flatMap((e) => (e.data.sleep?.hours !== undefined ? [e.data.sleep.hours] : [])));
      if (cur === undefined) return { ...base, trend: 'sem dados', summary: 'Ainda não registrou horas de sono.', advice: ['Ao acordar, diga por exemplo "dormi 7 horas".'] };
      const late = last7.filter((e) => e.factors.includes('food:cafe') && new Date(e.createdAt).getHours() >= 15).length;
      if (late) advice.push(`Você tomou café depois das 15h em ${late} registro(s). Tente cortar à tarde.`);
      if (last7.some((e) => e.factors.includes('mood:ansioso') || e.factors.includes('mood:estressado')))
        advice.push('Ansiedade/estresse apareceram na semana: 10 min de respiração ou meditação antes de dormir podem ajudar.');
      if (cur < target) advice.push(`Média de ${fmt(cur)}h; faltam ${fmt(target - cur)}h para a meta. Antecipe o horário de deitar em 20–30 min.`);
      return { ...base, progress: Math.min(1, cur / target), trend: trendOf(cur, prev), summary: `Sono médio: ${fmt(cur)}h (meta ${fmt(target)}h).` };
    }
    case 'mais_atividade': {
      const target = goal.target ?? 4;
      const cur = activeDays(last7);
      const prev = activeDays(prev7);
      if (cur < target) advice.push(`Faltam ${target - cur} dia(s) ativo(s) para a meta semanal. Uma caminhada de 20 min já conta.`);
      else advice.push('Meta semanal batida. Mantenha o ritmo e inclua um dia de descanso.');
      return { ...base, progress: Math.min(1, cur / target), trend: trendOf(cur, prev), summary: `${cur} dia(s) ativo(s) nos últimos 7 (meta ${target}).` };
    }
    case 'beber_agua': {
      const target = goal.target ?? 2;
      const perDay = new Map<string, number>();
      last7.forEach((e) => e.data.waterLiters && perDay.set(e.day, (perDay.get(e.day) ?? 0) + e.data.waterLiters));
      const cur = avg([...perDay.values()]);
      if (cur === undefined) return { ...base, trend: 'sem dados', summary: 'Sem registros de água.', advice: ['Diga por exemplo "bebi 6 copos de água".'] };
      if (cur < target) advice.push('Deixe uma garrafa à vista e beba um copo a cada refeição.');
      return { ...base, progress: Math.min(1, cur / target), trend: 'sem dados', summary: `Média de ${fmt(cur)} L/dia (meta ${fmt(target)} L).` };
    }
    case 'perder_peso':
    case 'ganhar_massa': {
      const ws = all.filter((e) => e.data.weightKg !== undefined).sort((a, b) => a.createdAt - b.createdAt);
      const lose = goal.kind === 'perder_peso';
      const sweets = last7.filter((e) => e.factors.some((f) => ['food:doce', 'food:fritura', 'food:fast food', 'food:alcool'].includes(f))).length;
      const veg = last7.filter((e) => e.factors.includes('food:verduras') || e.factors.includes('food:frutas')).length;
      const act = activeDays(last7);
      if (lose && sweets >= 3) advice.push(`Doces, frituras, fast food ou álcool apareceram em ${sweets} registros da semana. Escolha 2 para reduzir.`);
      if (lose && veg < 4) advice.push('Inclua frutas ou salada em pelo menos uma refeição por dia.');
      if (!lose && !last7.some((e) => e.factors.includes('activity:musculacao'))) advice.push('Nenhum treino de força registrado na semana: a meta pede ao menos 3 sessões.');
      if (!lose && !last7.some((e) => e.factors.includes('food:carne') || e.factors.includes('food:ovos'))) advice.push('Pouca proteína registrada (carne, ovos, laticínios). Distribua ao longo do dia.');
      if (act < 3) advice.push(`Só ${act} dia(s) ativo(s) na semana.`);
      if (ws.length < 2) return { ...base, trend: 'sem dados', summary: 'Registre o peso (ex.: "pesei 72 quilos") ao menos 1x por semana.' };
      const first = ws[0].data.weightKg!;
      const last = ws[ws.length - 1].data.weightKg!;
      const delta = last - first;
      const target = goal.target;
      const progress = target !== undefined && target !== first ? Math.max(0, Math.min(1, (first - last) / (first - target))) : undefined;
      return {
        ...base,
        progress,
        trend: delta === 0 ? 'estavel' : (delta < 0) === lose ? 'melhorando' : 'piorando',
        summary: `Peso: ${fmt(last)} kg (${delta >= 0 ? '+' : ''}${fmt(delta)} kg desde o início)${target ? `, meta ${fmt(target)} kg` : ''}.`,
      };
    }
    case 'reduzir_sintoma': {
      const sym = goal.symptom ?? 'dor de cabeca';
      const count = (es: Entry[]) => new Set(es.filter((e) => e.factors.includes(`symptom:${sym}`)).map((e) => e.day)).size;
      const cur = count(last7);
      const prev = count(prev7);
      const triggers = findTriggers(all).filter((t) => t.symptom === display(sym)).slice(0, 3);
      triggers.forEach((t) =>
        advice.push(`"${t.label}" apareceu antes de ${t.hits} de ${t.episodes} episódios (${fmt(t.lift)}x mais que nos outros dias). Experimente evitar por 2 semanas.`),
      );
      if (!triggers.length) advice.push('Ainda não há dados suficientes para apontar gatilhos. Continue registrando alimentação, sono e humor.');
      return { ...base, trend: trendOf(cur, prev, false), summary: `${cur} dia(s) com ${display(sym)} nos últimos 7 (antes: ${prev}).` };
    }
    default:
      return { ...base, trend: 'sem dados', summary: `${last7.length} registro(s) na semana.`, advice: ['Continue registrando: a aba Insights mostra os padrões que forem aparecendo.'] };
  }
}
