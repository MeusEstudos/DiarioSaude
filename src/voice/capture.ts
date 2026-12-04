import { structure } from '../ai/pipeline';
import { saveEntry } from '../db/entries';
import { activeConditions, setCheck } from '../db/checks';
import { detectConditionMentions } from '../analysis/conditions';
import { dayKey } from '../db/db';
import type { Entry, EntrySource } from '../types';

export interface CaptureResult {
  saved: boolean;
  entry?: Entry;
  /** Checks preenchidos a partir da fala: conditionId -> teve? */
  checks: Map<string, boolean>;
  reason?: 'ruido' | 'sem-dados-de-saude';
}

// Frases que o Whisper "inventa" em silêncio ou ruído (vícios do treino com legendas).
const HALLUCINATIONS = [
  /amara\.org/i,
  /legenda(s|do)? (por|pela)/i,
  /inscreva-se/i,
  /obrigad[oa] por assistir/i,
  /^\W*(obrigad[oa]|tchau|e a[ií]|hmm+|ah+|\.+|música|aplausos)\W*$/i,
  /^\s*[[(].*[\])]\s*$/, // [Música], (risos)
];

export function looksLikeNoise(t: string) {
  const s = t.trim();
  return s.length < 3 || HALLUCINATIONS.some((r) => r.test(s));
}

/**
 * Recebe um texto (da escuta contínua ou digitado) e decide o que guardar.
 *
 * Voz contínua: só vira registro o que tem conteúdo de saúde (comida, sintoma,
 * sono, humor, atividade, água, peso) ou menciona uma condição monitorada.
 * Conversas sem relação são descartadas na hora (o texto nem é salvo).
 * Texto digitado é sempre salvo, porque a pessoa quis registrar.
 */
export async function captureText(
  transcript: string,
  source: EntrySource,
  opts: { photoIds?: string[]; when?: Date } = {},
): Promise<CaptureResult> {
  const text = transcript.trim();
  if (source === 'voz' && looksLikeNoise(text)) return { saved: false, checks: new Map(), reason: 'ruido' };

  const { data, by } = await structure(text);
  const conditions = await activeConditions();
  const checks = detectConditionMentions(text, conditions);

  const hasHealth =
    data.foods.length + data.symptoms.length + data.moods.length + data.activities.length > 0 ||
    data.sleep !== undefined ||
    data.waterLiters !== undefined ||
    data.weightKg !== undefined ||
    checks.size > 0;

  if (source === 'voz' && !hasHealth) return { saved: false, checks, reason: 'sem-dados-de-saude' };

  const entry = await saveEntry({ transcript: text, data, source, extractedBy: by, photoIds: opts.photoIds, when: opts.when });
  const day = dayKey(opts.when ?? new Date());
  for (const [id, occurred] of checks) await setCheck(id, day, occurred, source === 'voz' ? 'voz' : 'manual');
  return { saved: true, entry, checks };
}
