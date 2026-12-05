import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dayKey } from '../db/db';
import { savePhoto } from '../db/entries';
import { captureText } from '../voice/capture';
import EntryCard from '../components/EntryCard';
import ListeningBar from '../components/ListeningBar';
import DailyChecks from '../components/DailyChecks';
import Nudges from '../components/Nudges';
import Guidance from '../components/Guidance';
import DataLocation from '../components/DataLocation';
import type { ModelsState } from '../useModels';
import type { HandsFree } from '../voice/useHandsFree';
import type { Photo } from '../types';

export default function Today({
  models,
  hf,
  onManageConditions,
  onOpenGuide,
}: {
  models: ModelsState;
  hf: HandsFree;
  onManageConditions: () => void;
  onOpenGuide: () => void;
}) {
  const today = dayKey();
  const entries = useLiveQuery(() => db.entries.where('day').equals(today).reverse().sortBy('createdAt'), [today]);
  const conditions = useLiveQuery(async () => (await db.conditions.orderBy('createdAt').toArray()).filter((c) => c.active), []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<Photo[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    await captureText(text, 'texto', { photoIds: pendingPhotos.map((p) => p.id) });
    setPendingPhotos([]);
    setText('');
    setBusy(false);
  }

  async function onPhotos(files: FileList | null) {
    if (!files) return;
    const saved = await Promise.all([...files].map((f) => savePhoto(f, 'outro')));
    setPendingPhotos((p) => [...p, ...saved]);
  }

  return (
    <div className="today">
      <header className="page-head">
        <h1>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        <p className="muted">{entries?.length ?? 0} registro(s) hoje</p>
      </header>

      <DataLocation />

      <ListeningBar hf={hf} models={models} />

      <Guidance onOpenGuide={onOpenGuide} />
      {conditions && <Nudges conditions={conditions} />}
      {conditions && <DailyChecks conditions={conditions} onManage={onManageConditions} />}

      <form className="text-entry" onSubmit={submit}>
        <button type="button" className="icon-btn" aria-label="Adicionar foto" onClick={() => fileInput.current?.click()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h3l2-2h6l2 2h3v12H4zM12 10a3.5 3.5 0 1 0 .01 0" />
          </svg>
          {pendingPhotos.length > 0 && <span className="badge">{pendingPhotos.length}</span>}
        </button>
        <input ref={fileInput} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => onPhotos(e.target.files)} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Prefere escrever? Conte aqui…" disabled={busy} aria-label="Relato por texto" />
        <button type="submit" className="primary" disabled={busy || !text.trim()}>
          Salvar
        </button>
      </form>

      <section className="list">{entries?.map((e) => <EntryCard key={e.id} entry={e} />)}</section>
    </div>
  );
}
