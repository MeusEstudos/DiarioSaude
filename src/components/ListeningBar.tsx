import { useEffect, useRef, useState } from 'react';
import type { HandsFree } from '../voice/useHandsFree';
import type { ModelsState } from '../useModels';
import { display } from '../ai/extract';
import { deleteEntry } from '../db/entries';
import { clearCheck } from '../db/checks';
import { dayKey } from '../db/db';

/** Faixa de status da escuta contínua: o que o app está fazendo e o controle de pausa. */
export default function ListeningBar({ hf, models }: { hf: HandsFree; models: ModelsState }) {
  const [level, setLevel] = useState(0);
  const raf = useRef(0);

  useEffect(() => {
    const tick = () => {
      setLevel(hf.listener.level());
      raf.current = requestAnimationFrame(tick);
    };
    if (hf.state === 'ouvindo') tick();
    return () => cancelAnimationFrame(raf.current);
  }, [hf.state, hf.listener]);

  let status: string;
  if (hf.enabled === false) status = 'Escuta automática pausada. Nada está sendo ouvido.';
  else if (models.sttStatus === 'loading') status = `Preparando a voz no aparelho… ${Math.round(models.sttProgress * 100)}%`;
  else if (models.sttStatus === 'error') status = 'Não consegui carregar o modelo de voz. Você pode escrever abaixo.';
  else if (hf.processing) status = 'Entendendo o que você disse…';
  else
    status = {
      desligado: 'Preparando a escuta…',
      iniciando: 'Ligando o microfone…',
      ouvindo: 'Ouvindo. Fale naturalmente: o app anota sozinho.',
      pausado: 'Escuta pausada enquanto o app está em segundo plano.',
      'aguardando-toque': 'Toque em qualquer lugar da tela para ativar a escuta.',
      'sem-permissao': 'Sem acesso ao microfone. Libere a permissão nas configurações do navegador.',
      erro: 'O microfone não está disponível agora. Você pode escrever abaixo.',
    }[hf.state];

  const on = hf.enabled !== false && hf.state === 'ouvindo';
  const last = hf.last && Date.now() - hf.last.at < 60_000 ? hf.last : undefined;
  const lastChips = last?.entry
    ? [
        ...last.entry.data.symptoms.map((s) => display(s.name)),
        ...last.entry.data.foods.map(display),
        ...last.entry.data.moods,
        ...last.entry.data.activities.map((a) => display(a.name)),
        ...(last.entry.data.sleep ? ['sono'] : []),
      ]
    : [];

  async function undo() {
    if (!last?.entry) return;
    await deleteEntry(last.entry.id);
    for (const id of last.checks.keys()) await clearCheck(id, dayKey(last.entry.createdAt));
    hf.dismissLast();
  }

  return (
    <section className={`listening ${on ? 'on' : ''}`} aria-live="polite">
      <div className="row">
        <span className="pulse" style={{ ['--level' as string]: on ? level : 0 }} aria-hidden="true" />
        <p className="listening-status">{status}</p>
        <button className="link" onClick={() => hf.setEnabled(hf.enabled === false)}>
          {hf.enabled === false ? 'Retomar' : 'Pausar'}
        </button>
      </div>
      {last?.saved && (
        <p className="captured">
          Anotei{lastChips.length ? `: ${lastChips.slice(0, 5).join(', ')}` : ''}.{' '}
          <button className="link inline" onClick={undo}>
            Desfazer
          </button>
        </p>
      )}
      {last && !last.saved && last.reason === 'sem-dados-de-saude' && (
        <p className="captured muted">Ouvi uma fala sem relação com saúde e não guardei nada.</p>
      )}
    </section>
  );
}
