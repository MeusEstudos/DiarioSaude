import type { Entry } from '../types';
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

export function factorLabel(f: string): string {
  const [kind, name] = f.split(':');
  if (kind === 'sleep') return 'noite mal dormida';
  if (kind === 'water') return 'pouca água';
  if (kind === 'mood') return `sentir-se ${name}`;
  return display(name);
}

export function findTriggers(
  entries: Entry[],
  opts: { windowDays?: number; minEpisodes?: number; minHits?: number; minLift?: number } = {},
): Trigger[] {
  const { windowDays = 1, minEpisodes = 2, minHits = 2, minLift = 1.5 } = opts;

  // Fatores por dia
  const byDay = new Map<string, Set<string>>();
  for (const e of entries) {
    const s = byDay.get(e.day) ?? new Set<string>();
    e.factors.forEach((f) => s.add(f));
    byDay.set(e.day, s);
  }
  const days = [...byDay.keys()].sort();
  if (days.length < 3) return [];

  const symptoms = new Set<string>();
  byDay.forEach((s) => s.forEach((f) => f.startsWith('symptom:') && symptoms.add(f)));

  const results: Trigger[] = [];
  for (const sym of symptoms) {
    const episodeDays = days.filter((d) => byDay.get(d)!.has(sym));
    if (episodeDays.length < minEpisodes) continue;
    const episodeSet = new Set(episodeDays);

    // Fatores na janela [dia-windowDays, dia] (o próprio dia conta: ex. comeu de manhã, dor à tarde)
    const windowFactors = (d: string) => {
      const acc = new Set<string>();
      for (let k = 0; k <= windowDays; k++) byDay.get(shiftDay(d, -k))?.forEach((f) => acc.add(f));
      acc.delete(sym);
      return acc;
    };

    const baselineDays = days.filter((d) => !episodeSet.has(d));
    const before = new Map<string, number>();
    episodeDays.forEach((d) => windowFactors(d).forEach((f) => before.set(f, (before.get(f) ?? 0) + 1)));
    const base = new Map<string, number>();
    baselineDays.forEach((d) => windowFactors(d).forEach((f) => base.set(f, (base.get(f) ?? 0) + 1)));

    for (const [factor, hits] of before) {
      if (factor.startsWith('symptom:') || hits < minHits) continue;
      const pBefore = hits / episodeDays.length;
      // Suavização de Laplace evita divisão por zero quando o fator nunca aparece fora dos episódios.
      const pBase = ((base.get(factor) ?? 0) + 1) / (baselineDays.length + 2);
      const lift = pBefore / pBase;
      if (lift < minLift) continue;
      const confidence: Trigger['confidence'] =
        episodeDays.length >= 5 && pBefore >= 0.7 ? 'alta' : episodeDays.length >= 3 && pBefore >= 0.5 ? 'media' : 'baixa';
      results.push({
        symptom: display(sym.slice('symptom:'.length)),
        factor,
        label: factorLabel(factor),
        lift: Math.round(lift * 10) / 10,
        hits,
        episodes: episodeDays.length,
        confidence,
      });
    }
  }
  return results.sort((a, b) => b.lift * b.hits - a.lift * a.hits);
}
