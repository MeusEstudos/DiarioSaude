import { describe, expect, it } from 'vitest';
import { EnergyVad } from './vad';

const SR = 16000;
const noise = (sec: number, amp = 0.002) => Float32Array.from({ length: SR * sec }, () => (Math.random() * 2 - 1) * amp);
const voice = (sec: number, amp = 0.2) => Float32Array.from({ length: SR * sec }, (_, i) => Math.sin((2 * Math.PI * 220 * i) / SR) * amp);

function feed(vad: EnergyVad, ...parts: Float32Array[]) {
  // Entrega em blocos de 2048 amostras, como o microfone faz.
  for (const p of parts) for (let i = 0; i < p.length; i += 2048) vad.push(p.slice(i, i + 2048));
}

describe('EnergyVad', () => {
  it('recorta um segmento de fala entre silêncios', () => {
    const vad = new EnergyVad({ sampleRate: SR });
    const segs: Float32Array[] = [];
    vad.onSegment = (a) => segs.push(a);
    feed(vad, noise(1), voice(1.5), noise(2));
    expect(segs).toHaveLength(1);
    const sec = segs[0].length / SR;
    expect(sec).toBeGreaterThan(1.5);
    expect(sec).toBeLessThan(3.2); // fala + trecho guardado antes da fala + espera de silêncio no fim
  });

  it('ignora ruído curto (clique, batida)', () => {
    const vad = new EnergyVad({ sampleRate: SR });
    const segs: Float32Array[] = [];
    vad.onSegment = (a) => segs.push(a);
    feed(vad, noise(1), voice(0.2), noise(2));
    expect(segs).toHaveLength(0);
  });

  it('separa duas falas com pausa longa e corta falas muito longas', () => {
    const vad = new EnergyVad({ sampleRate: SR, maxSegmentMs: 5000 });
    const segs: Float32Array[] = [];
    vad.onSegment = (a) => segs.push(a);
    feed(vad, noise(1), voice(1), noise(2), voice(1), noise(2), voice(8), noise(2));
    expect(segs.length).toBe(4); // 1 + 1 + (8 s cortado em 5 s + resto)
  });

  it('se adapta a ruído de fundo constante', () => {
    const vad = new EnergyVad({ sampleRate: SR });
    const segs: Float32Array[] = [];
    vad.onSegment = (a) => segs.push(a);
    feed(vad, noise(3, 0.03), voice(1.5, 0.3), noise(3, 0.03));
    expect(segs).toHaveLength(1);
  });
});
