import type { DailyCheck, Entry } from '../types';
import { display } from '../ai/extract';

/**
 * Motor de correlação (estatística simples, determinística e explicável).
 *
 * Para cada sintoma, compara com que frequência cada fator (alimento, humor,
 * sono ruim, atividade…) apareceu na janela ANTES dos dias com o sintoma,
 * contra a frequência nos demais dias. O "lift" = P(fator | antes do sintoma)
 * / P(fator | dias sem sintoma). Lift alto + suporte mínimo = possível gatilho.
 *
 * Não é diagnóstico: o app apresenta como "possível relação" e o LLM local
 * só redige a explicação a partir destes números (não inventa correlações).
 */

export interface Trigger {
  symptom: string;
  factor: string; // ex.: "food:cafe"
  label: string; // ex.: "café"
  lift: number;
  /** Em quantos episódios do sintoma o fator apareceu antes. */
  hits: number;
  episodes: number;
  confidence: 'baixa' | 'media' | 'alta';
}

const DAY = 86_400_000;
const toTime = (day: string) => new Date(`${day}T12:00:00`).getTime();
const shiftDay = (day: string, delta: number) => {
  const d = new Date(toTime(day) + delta * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export { shiftDay };

export function factorLabel(f: string): string {
  const [kind, name] = f.split(':');
  if (kind === 'sleep') return 'noite mal dormida';
  if (kind === 'water') return 'pouca água';
  if (kind === 'mood') return `sentir-se ${name}`;
  return display(name);
}

type Opts = { windowDays?: number; minEpisodes?: number; minHits?: number; minLift?: number };

function factorsByDay(entries: Entry[]) {
  const byDay = new Map<string, Set<string>>();
  for (const e of entries) {
    const s = byDay.get(e.day) ?? new Set<string>();
    e.factors.forEach((f) => s.add(f));
    byDay.set(e.day, s);
  }
  return byDay;
}

/**
 * Núcleo do cálculo: compara a frequência de cada fator na janela antes dos
 * dias-episódio com a frequência na janela dos dias de comparação.
 */
function liftTriggers(
  byDay: Map<string, Set<string>>,
  episodeDays: string[],
  baselineDays: string[],
  symptomLabel: string,
  exclude: string | null,
  o: Required<Opts>,
): Trigger[] {
  if (episodeDays.length < o.minEpisodes || !baselineDays.length) return [];
  // Fatores na janela [dia-windowDays, dia] (o próprio dia conta: ex. comeu de manhã, sintoma à tarde)
  const windowFactors = (d: string) => {
    const acc = new Set<string>();
    for (let k = 0; k <= o.windowDays; k++) byDay.get(shiftDay(d, -k))?.forEach((f) => acc.add(f));
    if (exclude) acc.delete(exclude);
    return acc;
  };
  const before = new Map<string, number>();
  episodeDays.forEach((d) => windowFactors(d).forEach((f) => before.set(f, (before.get(f) ?? 0) + 1)));
  const base = new Map<string, number>();
  baselineDays.forEach((d) => windowFactors(d).forEach((f) => base.set(f, (base.get(f) ?? 0) + 1)));

  const results: Trigger[] = [];
  for (const [factor, hits] of before) {
    if (factor.startsWith('symptom:') || hits < o.minHits) continue;
    const pBefore = hits / episodeDays.length;
    // Suavização de Laplace evita divisão por zero quando o fator nunca aparece fora dos episódios.
    const pBase = ((base.get(factor) ?? 0) + 1) / (baselineDays.length + 2);
    const lift = pBefore / pBase;
    if (lift < o.minLift) continue;
    const confidence: Trigger['confidence'] =
      episodeDays.length >= 5 && pBefore >= 0.7 ? 'alta' : episodeDays.length >= 3 && pBefore >= 0.5 ? 'media' : 'baixa';
    results.push({
      symptom: symptomLabel,
      factor,
      label: factorLabel(factor),
      lift: Math.round(lift * 10) / 10,
      hits,
      episodes: episodeDays.length,
      confidence,
    });
  }
  return results.sort((a, b) => b.lift * b.hits - a.lift * a.hits);
}

export function findTriggers(entries: Entry[], opts: Opts = {}): Trigger[] {
  const o = { windowDays: 1, minEpisodes: 2, minHits: 2, minLift: 1.5, ...opts };
  const byDay = factorsByDay(entries);
  const days = [...byDay.keys()].sort();
  if (days.length < 3) return [];

  const symptoms = new Set<string>();
  byDay.forEach((s) => s.forEach((f) => f.startsWith('symptom:') && symptoms.add(f)));

  const results: Trigger[] = [];
  for (const sym of symptoms) {
    const episodeDays = days.filter((d) => byDay.get(d)!.has(sym));
    const episodeSet = new Set(episodeDays);
    const baselineDays = days.filter((d) => !episodeSet.has(d));
    results.push(...liftTriggers(byDay, episodeDays, baselineDays, display(sym.slice('symptom:'.length)), sym, o));
  }
  return results.sort((a, b) => b.lift * b.hits - a.lift * a.hits);
}

export interface ConditionAnalysis {
  triggers: Trigger[];
  /** Dias marcados "sim" e "não" (a base de comparação). */
  yesDays: number;
  noDays: number;
  /** Inícios de episódio: dia "sim" cujo dia anterior não foi "sim". */
  onsets: number;
  /** Dias "sim" sem nenhum registro de comida/rotina na janela antes. */
  yesWithoutContext: number;
  enoughData: boolean;
}

/**
 * Correlação a partir do check diário de uma condição (ex.: herpes).
 *
 * Diferente de findTriggers, usa as respostas explícitas da pessoa:
 *  - episódio = INÍCIO de uma sequência de dias "sim" (uma crise de 5 dias conta
 *    como 1 episódio, e o que importa é o que veio antes dela começar);
 *  - comparação = dias marcados "não" (não os dias sem resposta, que são
 *    desconhecidos). Por isso os checks diários, inclusive os "não", importam.
 */
export function analyzeCondition(
  entries: Entry[],
  checks: Pick<DailyCheck, 'day' | 'occurred'>[],
  conditionLabel: string,
  opts: Opts = {},
): ConditionAnalysis {
  const o = { windowDays: 2, minEpisodes: 2, minHits: 2, minLift: 1.5, ...opts };
  const byDay = factorsByDay(entries);
  const answer = new Map(checks.map((c) => [c.day, c.occurred]));
  const yes = [...answer].filter(([, v]) => v).map(([d]) => d).sort();
  const no = [...answer].filter(([, v]) => !v).map(([d]) => d).sort();
  const onsets = yes.filter((d) => answer.get(shiftDay(d, -1)) !== true);
  const yesWithoutContext = yes.filter((d) => {
    for (let k = 0; k <= o.windowDays; k++) if (byDay.has(shiftDay(d, -k))) return false;
    return true;
  }).length;
  const enoughData = onsets.length >= o.minEpisodes && no.length >= 5;
  return {
    triggers: enoughData ? liftTriggers(byDay, onsets, no, conditionLabel, null, o) : [],
    yesDays: yes.length,
    noDays: no.length,
    onsets: onsets.length,
    yesWithoutContext,
    enoughData,
  };
}
