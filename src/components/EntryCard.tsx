import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { deleteEntry } from '../db/entries';
import type { Entry } from '../types';
import { display } from '../ai/extract';

function Thumb({ id }: { id: string }) {
  const photo = useLiveQuery(() => db.photos.get(id), [id]);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!photo) return;
    const u = URL.createObjectURL(photo.thumb);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  return url ? <img className="thumb" src={url} alt="Foto do registro" /> : null;
}

export default function EntryCard({ entry }: { entry: Entry }) {
  const d = entry.data;
  const chips = [
    ...d.symptoms.map((s) => ({ k: 'sintoma', t: s.intensity ? `${display(s.name)} (${s.intensity}/5)` : display(s.name) })),
    ...d.foods.map((f) => ({ k: 'comida', t: display(f) })),
    ...d.moods.map((m) => ({ k: 'humor', t: m })),
    ...d.activities.map((a) => ({ k: 'atividade', t: a.minutes ? `${display(a.name)} ${a.minutes} min` : display(a.name) })),
    ...(d.sleep ? [{ k: 'sono', t: `sono ${d.sleep.hours ? `${d.sleep.hours}h ` : ''}${d.sleep.quality ?? ''}`.trim() }] : []),
    ...(d.waterLiters ? [{ k: 'agua', t: `${d.waterLiters} L de água` }] : []),
    ...(d.weightKg ? [{ k: 'peso', t: `${d.weightKg} kg` }] : []),
  ];
  return (
    <article className="card entry">
      <header>
        <time dateTime={new Date(entry.createdAt).toISOString()}>
          {new Date(entry.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </time>
        <span className="muted">{entry.source === 'voz' ? 'por voz' : 'por texto'}</span>
        <button className="icon-btn" aria-label="Apagar registro" onClick={() => confirmDelete(entry.id)}>
          ×
        </button>
      </header>
      <p className="transcript">“{entry.transcript}”</p>
      {chips.length > 0 && (
        <ul className="chips">
          {chips.map((c, i) => (
            <li key={i} className={`chip chip-${c.k}`}>
              {c.t}
            </li>
          ))}
        </ul>
      )}
      {entry.photoIds.length > 0 && (
        <div className="thumbs">
          {entry.photoIds.map((id) => (
            <Thumb key={id} id={id} />
          ))}
        </div>
      )}
    </article>
  );
}

function confirmDelete(id: string) {
  // Confirmação nativa do navegador antes de apagar (não dá para desfazer).
  if (window.confirm('Apagar este registro?')) deleteEntry(id);
}
