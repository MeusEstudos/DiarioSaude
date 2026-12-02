import { useEffect, useState } from 'react';
import ProgressBar from '../components/ProgressBar';
import { LLM_MODELS, STT_MODELS, recommendModels } from '../ai/models';
import { requestPersistentStorage, setSetting, storageEstimate } from '../db/db';
import type { ModelsState } from '../useModels';

const mb = (b: number) => `${Math.round(b / 1024 / 1024)} MB`;

/**
 * Configuração inicial: explica o download único, recomenda modelos pelo
 * aparelho e mostra o progresso. Depois disso o app roda sem internet.
 */
export default function Setup({ models }: { models: ModelsState }) {
  const [rec, setRec] = useState<{ stt: string; llm: string | null; webgpu: boolean }>();
  const [stt, setStt] = useState<string>();
  const [llm, setLlm] = useState<string | null>(null);
  const [step, setStep] = useState<'escolha' | 'baixando' | 'erro'>('escolha');
  const [quota, setQuota] = useState<string>();

  useEffect(() => {
    recommendModels().then((r) => {
      setRec(r);
      setStt(r.stt);
      setLlm(r.llm);
    });
    storageEstimate().then((e) => e.quota && setQuota(mb(e.quota - e.usage)));
  }, []);

  const sttInfo = STT_MODELS.find((m) => m.id === stt);
  const llmInfo = LLM_MODELS.find((m) => m.id === llm);
  const totalMB = (sttInfo?.sizeMB ?? 0) + (llmInfo ? Math.round(llmInfo.vramMB * 0.6) : 0);

  async function start() {
    if (!stt || !rec) return;
    setStep('baixando');
    try {
      await requestPersistentStorage();
      const device = rec.webgpu ? 'webgpu' : 'wasm';
      await models.loadStt(stt, device);
      if (llm) await models.loadLlm(llm);
      await setSetting('sttModel', stt);
      await setSetting('sttDevice', device);
      await setSetting('llmModel', llm);
      await setSetting('setupDone', true); // App.tsx reage e abre a tela principal
    } catch {
      setStep('erro');
    }
  }

  async function skip() {
    await setSetting('setupDone', true);
    await setSetting('llmModel', null);
  }

  return (
    <div className="setup">
      <div className="setup-hero">
        <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} className="logo" alt="" />
        <h1>Seu diário de saúde, só seu</h1>
        <p>
          Tudo roda no seu aparelho: a voz é transcrita aqui, os dados ficam aqui. Para isso, baixamos uma única vez os modelos de IA. Depois,
          funciona sem internet.
        </p>
      </div>

      {step === 'escolha' && rec && (
        <>
          <section className="card">
            <h2>Voz para texto</h2>
            {STT_MODELS.map((m) => (
              <label key={m.id} className="option">
                <input type="radio" name="stt" checked={stt === m.id} onChange={() => setStt(m.id)} />
                <span>
                  <strong>
                    {m.label} · ~{m.sizeMB} MB {m.id === rec.stt && <em className="tag">recomendado</em>}
                  </strong>
                  <small>{m.note}</small>
                </span>
              </label>
            ))}
          </section>

          <section className="card">
            <h2>Assistente de análise (opcional)</h2>
            {!rec.webgpu ? (
              <p className="muted">
                Este navegador não tem WebGPU, então o assistente de IA fica desligado. As análises e correlações continuam funcionando pelas regras
                do app.
              </p>
            ) : (
              <>
                <label className="option">
                  <input type="radio" name="llm" checked={llm === null} onChange={() => setLlm(null)} />
                  <span>
                    <strong>Não usar agora</strong>
                    <small>Economiza espaço. Dá para ativar depois.</small>
                  </span>
                </label>
                {LLM_MODELS.map((m) => (
                  <label key={m.id} className="option">
                    <input type="radio" name="llm" checked={llm === m.id} onChange={() => setLlm(m.id)} />
                    <span>
                      <strong>
                        {m.label} · ~{Math.round(m.vramMB * 0.6)} MB {m.id === rec.llm && <em className="tag">recomendado</em>}
                      </strong>
                      <small>{m.note}</small>
                    </span>
                  </label>
                ))}
              </>
            )}
          </section>

          <p className="muted small">
            Download total estimado: ~{totalMB} MB{quota ? ` · espaço livre para o app: ${quota}` : ''}. Prefira Wi-Fi.
          </p>
          <button className="primary block" onClick={start}>
            Baixar e começar
          </button>
          <button className="link block" onClick={skip}>
            Pular (usar só digitação por enquanto)
          </button>
        </>
      )}

      {step !== 'escolha' && (
        <section className="card" aria-live="polite">
          <h2>Preparando para uso offline</h2>
          <p>Voz para texto {models.sttStatus === 'ready' ? '✓' : ''}</p>
          <ProgressBar value={models.sttProgress} label="Download do modelo de voz" />
          {llm && (
            <>
              <p>Assistente de análise {models.llmStatus === 'ready' ? '✓' : ''}</p>
              <ProgressBar value={models.llmProgress} label="Download do assistente" />
              {models.llmText && <small className="muted">{models.llmText}</small>}
            </>
          )}
          {step === 'erro' && (
            <>
              <p className="error">Não foi possível concluir: {models.error}</p>
              <button className="primary block" onClick={start}>
                Tentar de novo
              </button>
              <button className="link block" onClick={() => setStep('escolha')}>
                Escolher modelos menores
              </button>
            </>
          )}
          {step === 'baixando' && <p className="muted small">Pode deixar o app aberto. O download continua de onde parou se cair a conexão.</p>}
        </section>
      )}
    </div>
  );
}
