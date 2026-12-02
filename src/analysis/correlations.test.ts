import { describe, expect, it } from 'vitest';
import { findTriggers } from './correlations';
import { evaluateGoal } from './goals';
import type { Entry } from '../types';

const DAY = 86_400_000;
const start = new Date('2026-11-01T12:00:00').getTime();
const mk = (i: number, factors: string[], extra: Partial<Entry['data']> = {}): Entry => {
  const t = start + i * DAY;
  const d = new Date(t);
  return {
    id: String(i),
    createdAt: t,
    day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    source: 'texto',
    transcript: '',
    data: { foods: [], symptoms: [], moods: [], activities: [], ...extra },
    factors,
    photoIds: [],
    extractedBy: 'regras',
  };
};

describe('findTriggers', () => {
  it('aponta vinho como gatilho de enxaqueca no dia seguinte', () => {
    const es: Entry[] = [];
    for (let i = 0; i < 28; i++) {
      const f = ['food:arroz e feijao'];
      if (i % 7 === 2) f.push('food:alcool'); // vinho aos sábados
      if (i % 7 === 3) f.push('symptom:enxaqueca'); // enxaqueca no domingo
      es.push(mk(i, f));
    }
    const t = findTriggers(es);
    expect(t[0]).toMatchObject({ symptom: 'enxaqueca', factor: 'food:alcool', hits: 4, episodes: 4 });
    expect(t.find((x) => x.factor === 'food:arroz e feijao')).toBeUndefined();
  });

  it('não aponta nada com poucos dados', () => {
    expect(findTriggers([mk(0, ['symptom:febre', 'food:cafe'])])).toEqual([]);
  });
});

describe('evaluateGoal', () => {
  it('calcula progresso de dias ativos', () => {
    const now = start + 7 * DAY;
    const es = [mk(1, ['activity:corrida'], { activities: [{ name: 'corrida' }] }), mk(3, ['activity:yoga'], { activities: [{ name: 'yoga' }] })];
    const s = evaluateGoal({ id: 'g', kind: 'mais_atividade', title: 'Exercício', target: 4, createdAt: start, status: 'ativo' }, es, now);
    expect(s.progress).toBe(0.5);
    expect(s.advice[0]).toContain('Faltam 2');
  });
});
