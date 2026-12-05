import { db, getSetting, setSetting, uid } from './db';
import type { Guideline } from '../types';
import { SEED_GUIDELINES, SEED_VERSION } from '../guidance/seed';
import { parseGuidelines, toBlockText, type ImportResult } from '../guidance/importer';

/**
 * Garante que as referências de base estão no banco na versão atual.
 * Reescreve só as de origem 'base' (mantendo se a pessoa desativou alguma);
 * as criadas ou importadas pela pessoa nunca são tocadas.
 */
export async function ensureSeedGuidelines() {
  const current = await getSetting<number>('guidelinesSeedVersion', 0);
  if (current >= SEED_VERSION) return;
  await db.transaction('rw', db.guidelines, db.settings, async () => {
    const existing = new Map((await db.guidelines.where('origin').equals('base').toArray()).map((g) => [g.id, g]));
    const now = Date.now();
    await db.guidelines.bulkPut(
      SEED_GUIDELINES.map((s) => ({ ...s, origin: 'base' as const, active: existing.get(s.id)?.active ?? true, createdAt: existing.get(s.id)?.createdAt ?? now })),
    );
    await setSetting('guidelinesSeedVersion', SEED_VERSION);
  });
}

export async function saveGuideline(g: Omit<Guideline, 'id' | 'createdAt' | 'origin'> & Partial<Pick<Guideline, 'id' | 'origin' | 'createdAt'>>) {
  const full: Guideline = { ...g, id: g.id ?? uid(), origin: g.origin ?? 'usuario', createdAt: g.createdAt ?? Date.now() };
  await db.guidelines.put(full);
  return full;
}

export const setGuidelineActive = (id: string, active: boolean) => db.guidelines.update(id, { active });
export const deleteGuideline = (id: string) => db.guidelines.delete(id);

/** Lê o texto (JSON ou blocos "## Título") e grava as referências válidas. */
export async function importGuidelines(text: string): Promise<ImportResult> {
  const res = parseGuidelines(text, uid);
  if (res.guidelines.length) await db.guidelines.bulkPut(res.guidelines);
  return res;
}

/** Exporta as referências: 'json' para backup/reimportar, 'texto' para editar à mão. */
export async function exportGuidelines(format: 'json' | 'texto'): Promise<Blob> {
  const all = await db.guidelines.orderBy('createdAt').toArray();
  return format === 'json'
    ? new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' })
    : new Blob([all.map(toBlockText).join('\n\n')], { type: 'text/markdown' });
}
