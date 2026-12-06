import { useEffect, useState } from 'react';
import ProgressBar from '../components/ProgressBar';
import DataLocation from '../components/DataLocation';
import Footer from '../components/Footer';
import { STT_MODEL, hasWebGPU } from '../ai/models';
import { requestPersistentStorage, setSetting, storageEstimate } from '../db/db';
import type { ModelsState } from '../useModels';

const mb = (b: number) => `${Math.round(b / 1024 / 1024)} MB`;

/**
 * Configuração inicial: explica a escuta automática e a privacidade, baixa uma
 * única vez o modelo de voz e pede o microfone. Depois disso o app roda sem internet.
 */
export default function Setup({ models }: { models: ModelsState }) {
  const [webgpu, setWebgpu] = useState<boolean>();
  const [step, setStep] = useState<'inicio' | 'baixando' | 'erro'>('inicio');
  const [quota, setQuota] = useState<string>();

  useEffect(() => {
    hasWebGPU().then(setWebgpu);
    storageEstimate().then((e) => e.quota && setQuota(mb(e.quota - e.usage)));
  }, []);

  async function start() {
    setStep('baixando');
    try {
      await requestPersistentStorage();
      // Pede o microfone agora, num toque, para a escuta começar sozinha depois.
      await navigator.mediaDevices
        ?.getUserMedia({ audio: true })
        .then((s) => s.getTracks().forEach((t) => t.stop()))
        .catch(() => {});
      const device = webgpu ? 'webgpu' : 'wasm';
      await models.loadStt(device);
      await setSetting('sttDevice', device);
      await setSetting('voiceEnabled', true);
      await setSetting('setupDone', true); // App.tsx reage e abre a tela principal
    } catch {
      setStep('erro');
    }
  }

  async function skip() {
    await setSetting('voiceEnabled', false);
    await setSetting('setupDone', true);
  }

  return (
    <div className="setup">
      <div className="setup-hero">
        <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} className="logo" alt="" />
        <h1>Seu diário de saúde, só seu</h1>
        <p>Com o app aberto, é só falar naturalmente: "almocei feijoada", "dormi mal", "a herpes voltou". Você não precisa tocar em nada.</p>
      </div>

      <DataLocation />

      {step === 'inicio' && webgpu !== undefined && (
        <>
          <section className="card">
            <h2>Como a escuta funciona</h2>
            <ul className="plain">
              <li>A voz é transcrita <strong>no seu aparelho</strong> por um único modelo aberto ({STT_MODEL.label}, licença {STT_MODEL.license}). Nenhum áudio sai do celular.</li>
              <li>O áudio não é gravado. Só falas sobre saúde (comida, sono, sintomas, humor, atividade) viram registro; o resto é descartado na hora.</li>
              <li>Só escuta com o app aberto na tela. Ao trocar de app ou bloquear o celular, o microfone é desligado.</li>
              <li>Você pode pausar a qualquer momento, e cada anotação pode ser desfeita.</li>
              <li>Atenção: o microfone pode captar outras pessoas e a TV. Pause em conversas privadas.</li>
            </ul>
          </section>

          <p className="muted small">
            Download único de ~{STT_MODEL.sizeMB} MB{quota ? ` · espaço livre para o app: ${quota}` : ''}. Prefira Wi-Fi. Depois funciona sem internet
            {webgpu ? ' e usa a placa de vídeo para ser mais rápido' : ''}.
          </p>
          <button className="primary block" onClick={start}>
            Baixar e começar
          </button>
          <button className="link block" onClick={skip}>
            Agora não (usar só digitação)
          </button>
        </>
      )}

      {step !== 'inicio' && (
        <section className="card" aria-live="polite">
          <h2>Preparando para uso offline</h2>
          <p>Voz para texto {models.sttStatus === 'ready' ? '✓' : ''}</p>
          <ProgressBar value={models.sttProgress} label="Download do modelo de voz" />
          {step === 'erro' && (
            <>
              <p className="error">Não foi possível concluir: {models.error}</p>
              <button className="primary block" onClick={start}>
                Tentar de novo
              </button>
              <button className="link block" onClick={skip}>
                Continuar só com digitação
              </button>
            </>
          )}
          {step === 'baixando' && <p className="muted small">Pode deixar o app aberto. O download continua de onde parou se cair a conexão.</p>}
        </section>
      )}
      <Footer />
    </div>
  );
}
