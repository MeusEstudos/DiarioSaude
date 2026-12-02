/**
 * Grava áudio do microfone e converte para Float32 mono 16 kHz (formato do Whisper).
 */
export class VoiceRecorder {
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    // Analyser só para a animação de nível do microfone.
    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.ctx.createMediaStreamSource(this.stream).connect(this.analyser);

    this.chunks = [];
    this.rec = new MediaRecorder(this.stream);
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.rec.start(250);
  }

  /** Nível 0..1 para feedback visual. */
  level(): number {
    if (!this.analyser) return 0;
    const buf = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / buf.length) * 4);
  }

  async stop(): Promise<Float32Array> {
    const rec = this.rec;
    if (!rec) throw new Error('Gravação não iniciada');
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.stop();
    await done;
    this.stream?.getTracks().forEach((t) => t.stop());
    await this.ctx?.close();
    const blob = new Blob(this.chunks, { type: rec.mimeType });
    this.rec = null;
    this.analyser = null;
    return decodeTo16kMono(blob);
  }

  cancel() {
    this.rec?.state === 'recording' && this.rec.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close();
    this.rec = null;
  }
}

export async function decodeTo16kMono(blob: Blob): Promise<Float32Array> {
  const buf = await blob.arrayBuffer();
  const tmp = new AudioContext();
  const decoded = await tmp.decodeAudioData(buf);
  await tmp.close();
  const target = 16000;
  const length = Math.ceil(decoded.duration * target);
  const off = new OfflineAudioContext(1, length, target);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const rendered = await off.startRendering();
  return rendered.getChannelData(0);
}
