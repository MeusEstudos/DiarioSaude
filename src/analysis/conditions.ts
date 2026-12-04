import { hasTerm, isNegated, normalize } from '../ai/extract';
import type { Condition } from '../types';

/** Sugestões prontas, com formas comuns de falar cada condição. */
export const CONDITION_PRESETS: { label: string; aliases: string[] }[] = [
  { label: 'herpes', aliases: ['herpes', 'bolha no labio', 'bolhinha no labio', 'ferida no labio'] },
  { label: 'candidíase', aliases: ['candidiase', 'candida', 'coceira intima', 'monilia'] },
  { label: 'enxaqueca', aliases: ['enxaqueca'] },
  { label: 'dor de cabeça', aliases: ['dor de cabeca', 'cefaleia', 'cabeca doendo', 'cabeca doeu'] },
  { label: 'afta', aliases: ['afta', 'aftas'] },
  { label: 'crise de alergia', aliases: ['crise de alergia', 'alergia', 'urticaria', 'rinite'] },
  { label: 'azia', aliases: ['azia', 'queimacao', 'refluxo'] },
  { label: 'intestino preso', aliases: ['intestino preso', 'prisao de ventre'] },
];

/** Monta uma condição a partir do nome digitado (usa as variações da sugestão, se houver). */
export function conditionFromLabel(label: string): Pick<Condition, 'label' | 'key' | 'aliases'> {
  const key = normalize(label);
  const preset = CONDITION_PRESETS.find((p) => normalize(p.label) === key);
  const aliases = [...new Set([key, ...(preset?.aliases ?? [])].map(normalize))];
  return { label: preset?.label ?? label.trim().toLowerCase(), key, aliases };
}

/**
 * Entende, a partir de uma fala ou texto, se a pessoa disse que teve (true) ou
 * não teve (false) cada condição monitorada. Ex.: "a herpes voltou" -> true;
 * "hoje não tive candidíase" -> false. Condições não mencionadas ficam de fora.
 */
export function detectConditionMentions(raw: string, conditions: Pick<Condition, 'id' | 'aliases'>[]): Map<string, boolean> {
  const text = normalize(raw);
  const out = new Map<string, boolean>();
  for (const c of conditions) {
    const alias = c.aliases.find((a) => hasTerm(text, a));
    if (alias) out.set(c.id, !isNegated(text, alias));
  }
  return out;
}
