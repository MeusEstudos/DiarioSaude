import { EnergyVad } from './vad';

/**
 * Escuta contínua, sem toque: microfone -> detector de fala (VAD) -> segmentos
 * de fala em 16 kHz mono para o Whisper.
 *
 * Privacidade:
 *  - nada de áudio é gravado em disco; só o trecho de fala vai para a memória
 *    até ser transcrito, e é descartado em seguida;
 *  - a escuta só acontece com o app aberto e visível: ao trocar de app ou
 *    bloquear a tela, o microfone é liberado (o indicador do sistema apaga);
 *  - a pessoa pode pausar a qualquer momento.
 */

export type ListenState = 'desligado' | 'iniciando' | 'ouvindo' | 'pausado' | 'aguardando-toque' | 'sem-permissao' | 'erro';

// AudioWorklet inline (sem arquivo extra para o precache): junta blocos de
// 128 amostras em blocos de 2048 e manda para a thread principal.
const WORKLET = `
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('tap', Tap);
`;

export class HandsFreeListener {
  state: ListenState = 'desligado';
  onState?: (s: ListenState) => void;
  onSegment?: (audio16k: Float32Array) => void;

  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private vad: EnergyVad | null = null;
  private wanted = false; // a pessoa quer ouvir (não pausou)
  private onVisibility = () => this.syncVisibility();
  private onGesture = () => this.ctx?.resume().then(() => this.ctx?.state === 'running' && this.set('ouvindo'));

  /** Nível 0..1 para o indicador visual. */
  level() {
    return Math.min(1, (this.vad?.rms ?? 0) * 6);
  }
  get speaking() {
    return this.vad?.speaking ?? false;
  }

  async start() {
    this.wanted = true;
    document.addEventListener('visibilitychange', this.onVisibility);
    if (document.visibilityState === 'visible') await this.open();
  }

  pause() {
    this.wanted = false;
    this.close();
    this.set('pausado');
  }

  stop() {
    this.wanted = false;
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.close();
    this.set('desligado');
  }

  private set(s: ListenState) {
    this.state = s;
    this.onState?.(s);
  }

  private syncVisibility() {
    if (!this.wanted) return;
    if (document.visibilityState === 'visible') this.open();
    else {
      this.close();
      this.set('pausado');
    }
  }

  private async open() {
    if (this.stream) return;
    this.set('iniciando');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      this.stream = null;
      this.set(e instanceof DOMException && e.name === 'NotAllowedError' ? 'sem-permissao' : 'erro');
      return;
    }
    try {
      const ctx = new AudioContext();
      this.ctx = ctx;
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const src = ctx.createMediaStreamSource(this.stream);
      const tap = new AudioWorkletNode(ctx, 'tap');
      const mute = ctx.createGain();
      mute.gain.value = 0; // o nó precisa estar ligado ao destino para processar; sem som de volta
      src.connect(tap).connect(mute).connect(ctx.destination);

      const vad = new EnergyVad({ sampleRate: ctx.sampleRate });
      vad.onSegment = (seg) => {
        to16k(seg, ctx.sampleRate).then((a) => this.onSegment?.(a));
      };
      this.vad = vad;
      tap.port.onmessage = (ev: MessageEvent<Float32Array>) => vad.push(ev.data);

      if (ctx.state !== 'running') await ctx.resume().catch(() => {});
      if (ctx.state !== 'running') {
        // Alguns navegadores só liberam o áudio depois de qualquer toque na tela
        // (não precisa ser num botão específico).
        this.set('aguardando-toque');
        window.addEventListener('pointerdown', this.onGesture, { once: true });
        window.addEventListener('keydown', this.onGesture, { once: true });
      } else this.set('ouvindo');
    } catch {
      this.close();
      this.set('erro');
    }
  }

  private close() {
    this.vad?.flush();
    this.vad = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

/** Reamostra para 16 kHz mono (formato do Whisper) com o resampler do navegador. */
async function to16k(input: Float32Array, rate: number): Promise<Float32Array> {
  if (rate === 16000) return input;
  const length = Math.ceil((input.length * 16000) / rate);
  const off = new OfflineAudioContext(1, length, 16000);
  const buf = off.createBuffer(1, input.length, rate);
  buf.copyToChannel(input as Float32Array<ArrayBuffer>, 0);
  const src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}
