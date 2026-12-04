import { extractHeuristic } from './extract';
import type { Entry, Extraction } from '../types';

/**
 * Texto livre -> dados estruturados.
 *
 * O app usa um único modelo de IA (Whisper, para voz -> texto). A estruturação
 * é feita por regras locais: instantânea, sem download extra e sem depender de
 * GPU, o que mantém o app funcionando em qualquer aparelho e sem conexão.
 */
export async function structure(transcript: string): Promise<{ data: Extraction; by: Entry['extractedBy'] }> {
  return { data: extractHeuristic(transcript), by: 'regras' };
}
