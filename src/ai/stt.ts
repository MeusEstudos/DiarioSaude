import type { SttIn, SttOut } from './stt.worker';

/** Cliente da transcrição: carrega o Whisper no worker e transcreve áudio 16 kHz mono. */
class SttClient {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, { resolve: (t: string) => void; reject: (e: Error) => void }>();
  private readyPromise: Promise<string> | null = null;
  onProgress?: (loaded: number, total: number) => void;

  private ensureWorker() {
    if (this.worker) return this.worker;
    this.worker = new Worker(new URL('./stt.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent<SttOut>) => {
      const m = ev.data;
      if (m.type === 'progress') this.onProgress?.(m.loaded, m.total);
      else if (m.type === 'result') this.pending.get(m.id)?.resolve(m.text), this.pending.delete(m.id);
      else if (m.type === 'error' && m.id !== undefined) this.pending.get(m.id)?.reject(new Error(m.message)), this.pending.delete(m.id);
    };
    return this.worker;
  }

  load(model: string, device: 'webgpu' | 'wasm'): Promise<string> {
    if (this.readyPromise) return this.readyPromise;
    const w = this.ensureWorker();
    this.readyPromise = new Promise((resolve, reject) => {
      const onMsg = (ev: MessageEvent<SttOut>) => {
        if (ev.data.type === 'ready') (w.removeEventListener('message', onMsg), resolve(ev.data.device));
        if (ev.data.type === 'error' && ev.data.id === undefined) {
          w.removeEventListener('message', onMsg);
          this.readyPromise = null;
          reject(new Error(ev.data.message));
        }
      };
      w.addEventListener('message', onMsg);
      w.postMessage({ type: 'load', model, device } satisfies SttIn);
    });
    return this.readyPromise;
  }

  get loaded() {
    return this.readyPromise !== null;
  }

  transcribe(audio: Float32Array): Promise<string> {
    const id = ++this.seq;
    const w = this.ensureWorker();
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      w.postMessage({ type: 'transcribe', id, audio } satisfies SttIn, [audio.buffer]);
    });
  }
}

export const stt = new SttClient();
