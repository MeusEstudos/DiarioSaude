/**
 * Detector de fala por energia (VAD), sem modelo e sem download.
 *
 * Mantém um "piso de ruído" adaptativo: quando a energia de um trecho de 30 ms
 * fica bem acima do ruído do ambiente por alguns trechos seguidos, começa um
 * segmento de fala; ele termina depois de um silêncio contínuo (tempo de espera após a fala, "hangover").
 * Só os segmentos de fala vão para o Whisper: o resto do áudio é descartado
 * na hora e nunca é gravado.
 */
export interface VadOptions {
  sampleRate: number;
  frameMs?: number;
  /** Quantas vezes acima do ruído conta como fala. */
  threshold?: number;
  /** Energia mínima absoluta (RMS) para contar como fala. */
  minRms?: number;
  /** Trechos seguidos de fala para começar um segmento. */
  startFrames?: number;
  /** Silêncio que encerra o segmento. */
  hangoverMs?: number;
  /** Áudio anterior ao início guardado para não cortar a 1ª sílaba. */
  preRollMs?: number;
  /** Segmentos com menos fala que isto são descartados (tosse, batida, clique). */
  minSpeechMs?: number;
  /** Corta segmentos longos (o Whisper trabalha em janelas de 30 s). */
  maxSegmentMs?: number;
}

export class EnergyVad {
  onSegment?: (audio: Float32Array) => void;
  /** Último RMS medido (0..1), para o indicador visual. */
  rms = 0;
  speaking = false;

  private readonly o: Required<VadOptions>;
  private readonly frameLen: number;
  private pending = new Float32Array(0);
  private noise = -1;
  private run = 0;
  private preRoll: Float32Array[] = [];
  private seg: Float32Array[] = [];
  private segSamples = 0;
  private speechSamples = 0;
  private silenceMs = 0;

  constructor(opts: VadOptions) {
    this.o = {
      frameMs: 30,
      threshold: 3,
      minRms: 0.01,
      startFrames: 4,
      hangoverMs: 1200,
      preRollMs: 300,
      minSpeechMs: 600,
      maxSegmentMs: 28_000,
      ...opts,
    };
    this.frameLen = Math.round((this.o.sampleRate * this.o.frameMs) / 1000);
  }

  push(samples: Float32Array) {
    const buf = new Float32Array(this.pending.length + samples.length);
    buf.set(this.pending);
    buf.set(samples, this.pending.length);
    let i = 0;
    for (; i + this.frameLen <= buf.length; i += this.frameLen) this.frame(buf.slice(i, i + this.frameLen));
    this.pending = buf.slice(i);
  }

  /** Encerra um segmento em andamento (ex.: ao pausar). */
  flush() {
    if (this.speaking) this.end();
  }

  reset() {
    this.pending = new Float32Array(0);
    this.speaking = false;
    this.run = 0;
    this.preRoll = [];
    this.seg = [];
  }

  private frame(f: Float32Array) {
    let sum = 0;
    for (let i = 0; i < f.length; i++) sum += f[i] * f[i];
    const rms = Math.sqrt(sum / f.length);
    this.rms = rms;
    if (this.noise < 0) this.noise = Math.max(rms, 1e-4);

    const isSpeech = rms > Math.max(this.noise * this.o.threshold, this.o.minRms);
    // Ruído se adapta rápido no silêncio e bem devagar durante "fala"
    // (assim um ventilador ligado não vira fala para sempre).
    const alpha = isSpeech ? 0.002 : 0.05;
    this.noise = Math.max(1e-4, this.noise * (1 - alpha) + rms * alpha);

    if (!this.speaking) {
      this.preRoll.push(f);
      const maxPre = Math.ceil(this.o.preRollMs / this.o.frameMs) + this.o.startFrames;
      if (this.preRoll.length > maxPre) this.preRoll.shift();
      this.run = isSpeech ? this.run + 1 : 0;
      if (this.run >= this.o.startFrames) {
        this.speaking = true;
        this.seg = [...this.preRoll];
        this.segSamples = this.seg.reduce((n, x) => n + x.length, 0);
        this.speechSamples = this.run * this.frameLen;
        this.silenceMs = 0;
        this.preRoll = [];
      }
      return;
    }

    this.seg.push(f);
    this.segSamples += f.length;
    if (isSpeech) {
      this.silenceMs = 0;
      this.speechSamples += f.length;
    } else this.silenceMs += this.o.frameMs;

    const segMs = (this.segSamples / this.o.sampleRate) * 1000;
    if (this.silenceMs >= this.o.hangoverMs || segMs >= this.o.maxSegmentMs) this.end();
  }

  private end() {
    const speechMs = (this.speechSamples / this.o.sampleRate) * 1000;
    const out = new Float32Array(this.segSamples);
    let off = 0;
    for (const f of this.seg) out.set(f, off), (off += f.length);
    this.speaking = false;
    this.run = 0;
    this.seg = [];
    this.segSamples = 0;
    this.speechSamples = 0;
    if (speechMs >= this.o.minSpeechMs) this.onSegment?.(out);
  }
}
