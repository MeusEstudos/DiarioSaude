import { extractHeuristic, mergeExtractions } from './extract';
import { extractWithLlm, llmReady } from './llm';
import type { Entry, Extraction } from '../types';

/**
 * Texto livre -> dados estruturados.
 * 1) regras (sempre); 2) LLM local se carregado (com timeout); 3) mescla.
 */
export async function structure(transcript: string, timeoutMs = 20_000): Promise<{ data: Extraction; by: Entry['extractedBy'] }> {
  const rules = extractHeuristic(transcript);
  if (!llmReady()) return { data: rules, by: 'regras' };
  try {
    const llm = await Promise.race([
      extractWithLlm(transcript),
      new Promise<null>((r) => setTimeout(() => r(null), timeoutMs)),
    ]);
    if (!llm) return { data: rules, by: 'regras' };
    return { data: mergeExtractions(rules, sanitize(llm)), by: 'llm' };
  } catch {
    return { data: rules, by: 'regras' };
  }
}

function sanitize(x: Partial<Extraction>): Partial<Extraction> {
  const strs = (a: unknown) => (Array.isArray(a) ? a.filter((s): s is string => typeof s === 'string' && s.length < 60) : []);
  const objs = <T extends { name: string }>(a: unknown) =>
    Array.isArray(a) ? (a.filter((o) => o && typeof o.name === 'string' && o.name.length < 60) as T[]) : [];
  return {
    foods: strs(x.foods).map((s) => s.toLowerCase()),
    moods: strs(x.moods).map((s) => s.toLowerCase()),
    symptoms: objs<{ name: string; intensity?: number }>(x.symptoms).map((s) => ({ ...s, name: s.name.toLowerCase() })),
    activities: objs<{ name: string; minutes?: number }>(x.activities).map((s) => ({ ...s, name: s.name.toLowerCase() })),
    notes: typeof x.notes === 'string' ? x.notes.slice(0, 500) : undefined,
  };
}
