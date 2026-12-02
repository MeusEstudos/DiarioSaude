import Dexie, { type EntityTable } from 'dexie';
import type { Entry, Goal, Photo, Setting } from '../types';

/**
 * Banco local (IndexedDB via Dexie). Nada sai do dispositivo.
 *
 * Índices:
 *  - entries: por dia e por fator (multiEntry *factors) para as correlações.
 *  - photos: blobs (imagem + miniatura) ligados ao registro e ao dia.
 */
export class HealthDB extends Dexie {
  entries!: EntityTable<Entry, 'id'>;
  photos!: EntityTable<Photo, 'id'>;
  goals!: EntityTable<Goal, 'id'>;
  settings!: EntityTable<Setting, 'key'>;

  constructor(name = 'saude') {
    super(name);
    this.version(1).stores({
      entries: 'id, createdAt, day, *factors',
      photos: 'id, entryId, day, createdAt',
      goals: 'id, status, createdAt',
      settings: 'key',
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
  const [entries, goals] = await Promise.all([db.entries.toArray(), db.goals.toArray()]);
  return new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), entries, goals }, null, 2)], {
    type: 'application/json',
  });
}
