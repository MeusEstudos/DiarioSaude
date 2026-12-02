import { db, dayKey, uid } from './db';
import type { Entry, EntrySource, Extraction, Photo } from '../types';
import { toFactors } from '../ai/extract';

export async function saveEntry(params: {
  transcript: string;
  data: Extraction;
  source: EntrySource;
  extractedBy: Entry['extractedBy'];
  photoIds?: string[];
  when?: Date;
}): Promise<Entry> {
  const when = params.when ?? new Date();
  const entry: Entry = {
    id: uid(),
    createdAt: when.getTime(),
    day: dayKey(when),
    source: params.source,
    transcript: params.transcript,
    data: params.data,
    factors: toFactors(params.data),
    photoIds: params.photoIds ?? [],
    extractedBy: params.extractedBy,
  };
  await db.transaction('rw', db.entries, db.photos, async () => {
    await db.entries.add(entry);
    if (entry.photoIds.length) {
      await db.photos.where('id').anyOf(entry.photoIds).modify({ entryId: entry.id });
    }
  });
  return entry;
}

export async function deleteEntry(id: string) {
  await db.transaction('rw', db.entries, db.photos, async () => {
    await db.photos.where('entryId').equals(id).delete();
    await db.entries.delete(id);
  });
}

export function entriesSince(days: number) {
  const from = dayKey(Date.now() - days * 86_400_000);
  return db.entries.where('day').aboveOrEqual(from).sortBy('createdAt');
}

/** Redimensiona e comprime a foto antes de guardar (economiza muito espaço). */
export async function savePhoto(file: Blob, kind: Photo['kind']): Promise<Photo> {
  const [blob, thumb] = await Promise.all([resize(file, 1280, 0.82), resize(file, 240, 0.7)]);
  const photo: Photo = { id: uid(), createdAt: Date.now(), day: dayKey(), kind, blob, thumb };
  await db.photos.add(photo);
  return photo;
}

async function resize(file: Blob, max: number, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  // Safari não codifica WebP e devolve PNG (pesado) em silêncio: nesse caso usa JPEG.
  const webp = await canvas.convertToBlob({ type: 'image/webp', quality });
  return webp.type === 'image/webp' ? webp : canvas.convertToBlob({ type: 'image/jpeg', quality });
}
