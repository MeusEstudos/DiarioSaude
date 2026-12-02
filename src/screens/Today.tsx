import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dayKey } from '../db/db';
import { saveEntry, savePhoto } from '../db/entries';
import { stt } from '../ai/stt';
import { structure } from '../ai/pipeline';
import { VoiceRecorder } from '../audio/recorder';
import EntryCard from '../components/EntryCard';
import type { ModelsState } from '../useModels';
import type { Photo } from '../types';

type Phase = 'parado' | 'gravando' | 'transcrevendo' | 'estruturando';

export default function Today({ models }: { models: ModelsState }) {
  const today = dayKey();
  const entries = useLiveQuery(() => db.entries.where('day').equals(today).reverse().sortBy('createdAt'), [today]);
  const [phase, setPhase] = useState<Phase>('parado');
  const [level, setLevel] = useState(0);
  const [text, setText] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string>();
  const rec = useRef<VoiceRecorder | null>(null);
  const raf = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => (cancelAnimationFrame(raf.current), rec.current?.cancel()), []);

  async function toggleRecord() {
    setError(undefined);
    if (phase === 'gravando') {
      cancelAnimationFrame(raf.current);
      setPhase('transcrevendo');
      try {
        const audio = await rec.current!.stop();
        if (audio.length < 16000 * 0.5) throw new Error('Gravação muito curta.');
        const transcript = await stt.transcribe(audio);
        if (!transcript) throw new Error('Não entendi o áudio. Tente de novo mais perto do microfone.');
        await submit(transcript, 'voz');
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setPhase('parado');
      }
      return;
    }
    if (models.sttStatus !== 'ready') {
      setError('O modelo de voz ainda está carregando. Você pode digitar enquanto isso.');
      return;
    }
    try {
      rec.current = new VoiceRecorder();
      await rec.current.start();
      setPhase('gravando');
      const tick = () => {
        setLevel(rec.current?.level() ?? 0);
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setError('Sem acesso ao microfone. Verifique a permissão do navegador.');
    }
  }

  async function submit(transcript: string, source: 'voz' | 'texto') {
    setPhase('estruturando');
    const { data, by } = await structure(transcript);
    await saveEntry({ transcript, data, source, extractedBy: by, photoIds: pendingPhotos.map((p) => p.id) });
    setPendingPhotos([]);
    setText('');
    setPhase('parado');
  }

  async function onPhotos(files: FileList | null) {
    if (!files) return;
    const saved = await Promise.all([...files].map((f) => savePhoto(f, 'outro')));
    setPendingPhotos((p) => [...p, ...saved]);
  }

  const busy = phase === 'transcrevendo' || phase === 'estruturando';
  const status = {
    parado: 'Toque e conte como foi seu dia',
    gravando: 'Ouvindo… toque para terminar',
    transcrevendo: 'Transcrevendo no aparelho…',
    estruturando: 'Organizando as informações…',
  }[phase];

  return (
    <div className="today">
      <header className="page-head">
        <h1>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        <p className="muted">
          {models.sttStatus === 'loading' ? `Carregando voz… ${Math.round(models.sttProgress * 100)}%` : `${entries?.length ?? 0} registro(s) hoje`}
        </p>
      </header>

      <section className="recorder">
        <button
          className={`mic ${phase}`}
          style={{ ['--level' as string]: level }}
          onClick={toggleRecord}
          disabled={busy}
          aria-label={phase === 'gravando' ? 'Parar gravação' : 'Gravar relato por voz'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {phase === 'gravando' ? <rect x="7" y="7" width="10" height="10" rx="2" /> : <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />}
          </svg>
        </button>
        <p className="status" aria-live="polite">
          {busy && <span className="spinner" aria-hidden="true" />} {status}
        </p>
        {error && <p className="error">{error}</p>}
      </section>

      <form
        className="text-entry"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) submit(text.trim(), 'texto');
        }}
      >
        <button type="button" className="icon-btn" aria-label="Adicionar foto" onClick={() => fileInput.current?.click()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h3l2-2h6l2 2h3v12H4zM12 10a3.5 3.5 0 1 0 .01 0" />
          </svg>
          {pendingPhotos.length > 0 && <span className="badge">{pendingPhotos.length}</span>}
        </button>
        <input ref={fileInput} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => onPhotos(e.target.files)} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ou escreva aqui…" disabled={busy} aria-label="Relato por texto" />
        <button type="submit" className="primary" disabled={busy || !text.trim()}>
          Salvar
        </button>
      </form>

      <section className="list">{entries?.map((e) => <EntryCard key={e.id} entry={e} />)}</section>
    </div>
  );
}
