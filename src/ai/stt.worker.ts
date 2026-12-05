/// <reference lib="webworker" />
/**
 * Web Worker de transcrição (Whisper via Transformers.js / ONNX Runtime Web).
 * Roda fora da thread principal para a interface não travar.
 * WebGPU quando disponível; senão WASM (CPU).
 */
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

// O binário WASM do ONNX Runtime é empacotado pelo Vite junto com o app
// (assets/ort-wasm-*.wasm) e entra no precache: não depende de CDN.
env.allowLocalModels = false;
env.useBrowserCache = true; // pesos ficam no Cache API "transformers-cache"

export type SttIn =
  | { type: 'load'; model: string; device: 'webgpu' | 'wasm' }
  | { type: 'transcribe'; id: number; audio: Float32Array };

export type SttOut =
  | { type: 'progress'; loaded: number; total: number; file?: string }
  | { type: 'ready'; device: string }
  | { type: 'result'; id: number; text: string }
  | { type: 'error'; id?: number; message: string };

let asr: AutomaticSpeechRecognitionPipeline | null = null;
let loading: Promise<void> | null = null;

const post = (m: SttOut) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

async function load(model: string, device: 'webgpu' | 'wasm') {
  const files = new Map<string, { loaded: number; total: number }>();
  const create = (dev: 'webgpu' | 'wasm') =>
    pipeline('automatic-speech-recognition', model, {
      device: dev,
      // Encoder em fp32 (sensível à quantização); decoder quantizado (q4 na GPU, q8 na CPU).
      dtype: dev === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : { encoder_model: 'q8', decoder_model_merged: 'q8' },
      progress_callback: (p) => {
        if (p.status === 'progress') {
          files.set(p.file, { loaded: p.loaded, total: p.total });
          let loaded = 0;
          let total = 0;
          files.forEach((f) => ((loaded += f.loaded), (total += f.total)));
          post({ type: 'progress', loaded, total, file: p.file });
        }
      },
    }) as Promise<AutomaticSpeechRecognitionPipeline>;
  try {
    asr = await create(device);
    post({ type: 'ready', device });
  } catch (e) {
    if (device === 'webgpu') {
      asr = await create('wasm'); // sem WebGPU: cai automaticamente para WebAssembly (mais lento, funciona em todo lugar)
      post({ type: 'ready', device: 'wasm' });
    } else throw e;
  }
}

self.onmessage = async (ev: MessageEvent<SttIn>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'load') {
      loading ??= load(msg.model, msg.device);
      await loading;
    } else if (msg.type === 'transcribe') {
      if (!asr) await loading;
      if (!asr) throw new Error('Modelo de voz não carregado.');
      const out = await asr(msg.audio, {
        language: 'portuguese',
        task: 'transcribe',
        chunk_length_s: 30,
        stride_length_s: 5,
      });
      const text = (Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text).trim();
      post({ type: 'result', id: msg.id, text });
    }
  } catch (e) {
    loading = null;
    post({ type: 'error', id: 'id' in msg ? msg.id : undefined, message: e instanceof Error ? e.message : String(e) });
  }
};
