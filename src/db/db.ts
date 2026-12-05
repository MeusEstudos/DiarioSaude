import Dexie, { type EntityTable } from 'dexie';
import type { Condition, DailyCheck, Entry, Goal, Guideline, Photo, Setting } from '../types';

/**
 * Banco local (IndexedDB via Dexie). Nada sai do dispositivo.
 *
 * Índices:
 *  - entries: por dia e por fator (multiEntry *factors) para as correlações.
 *  - photos: blobs (imagem + miniatura) ligados ao registro e ao dia.
 *  - conditions / checks: condições monitoradas e o check diário de cada uma.
 *  - guidelines: base de referências de hábitos saudáveis usada nas orientações.
 */
export class HealthDB extends Dexie {
  entries!: EntityTable<Entry, 'id'>;
  photos!: EntityTable<Photo, 'id'>;
  goals!: EntityTable<Goal, 'id'>;
  settings!: EntityTable<Setting, 'key'>;
  conditions!: EntityTable<Condition, 'id'>;
  checks!: EntityTable<DailyCheck, 'id'>;
  guidelines!: EntityTable<Guideline, 'id'>;

  constructor(name = 'saude') {
    super(name);
    this.version(1).stores({
      entries: 'id, createdAt, day, *factors',
      photos: 'id, entryId, day, createdAt',
      goals: 'id, status, createdAt',
      settings: 'key',
    });
    // v2: condições monitoradas e check diário (sim/não) de cada uma.
    this.version(2).stores({
      conditions: 'id, key, createdAt',
      checks: 'id, conditionId, day, [conditionId+day]',
    });
    // v3: referências de hábitos saudáveis (orientações quando um registro foge delas).
    this.version(3).stores({
      guidelines: 'id, category, origin, active, createdAt',
    });
  }
}

export const db = new HealthDB();

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export const dayKey = (d: Date | number = new Date()) => {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const dd = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${m}-${dd}`;
};

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key);
  return (s?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value });
}

/** Pede ao navegador para não apagar os dados sob pressão de espaço. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

export async function storageEstimate() {
  const e = await navigator.storage?.estimate?.();
  return { usage: e?.usage ?? 0, quota: e?.quota ?? 0 };
}

/** Exporta tudo (sem fotos) em JSON para backup manual. */
export async function exportJSON(): Promise<Blob> {
  const [entries, goals, conditions, checks, guidelines] = await Promise.all([
    db.entries.toArray(),
    db.goals.toArray(),
    db.conditions.toArray(),
    db.checks.toArray(),
    db.guidelines.toArray(),
  ]);
  return new Blob([JSON.stringify({ version: 3, exportedAt: new Date().toISOString(), entries, goals, conditions, checks, guidelines }, null, 2)], {
    type: 'application/json',
  });
}
