import { describe, expect, it } from 'vitest';
import { analyzeCondition } from './correlations';
import { adherence } from './adherence';
import { conditionFromLabel, detectConditionMentions } from './conditions';
import type { Condition, DailyCheck, Entry } from '../types';

const DAY = 86_400_000;
const start = new Date('2026-10-01T12:00:00').getTime();
const dk = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const entry = (i: number, factors: string[]): Entry => ({
  id: `e${i}`,
  createdAt: start + i * DAY,
  day: dk(start + i * DAY),
  source: 'voz',
  transcript: '',
  data: { foods: [], symptoms: [], moods: [], activities: [] },
  factors,
  photoIds: [],
  extractedBy: 'regras',
});
const check = (i: number, occurred: boolean): DailyCheck => ({
  id: `c|${i}`,
  conditionId: 'c',
  day: dk(start + i * DAY),
  occurred,
  source: 'manual',
  updatedAt: 0,
});

describe('detectConditionMentions', () => {
  const herpes = { id: 'h', ...conditionFromLabel('herpes') };
  const candida = { id: 'c', ...conditionFromLabel('Candidíase') };

  it('entende "teve" e "não teve" por voz', () => {
    expect(detectConditionMentions('Acordei e a herpes voltou no lábio', [herpes, candida])).toEqual(new Map([['h', true]]));
    expect(detectConditionMentions('hoje não tive cândida', [herpes, candida])).toEqual(new Map([['c', false]]));
    expect(detectConditionMentions('comi pão com queijo', [herpes, candida]).size).toBe(0);
  });

  it('usa variações da sugestão e aceita condição livre', () => {
    expect(detectConditionMentions('apareceu uma bolha no lábio', [herpes]).get('h')).toBe(true);
    const custom = { id: 'x', ...conditionFromLabel('Coceira no couro cabeludo') };
    expect(detectConditionMentions('voltou a coceira no couro cabeludo', [custom]).get('x')).toBe(true);
  });
});

describe('analyzeCondition', () => {
  it('aponta estresse e noite mal dormida antes do início das crises, usando dias "não" como comparação', () => {
    const entries: Entry[] = [];
    const checks: DailyCheck[] = [];
    for (let i = 0; i < 42; i++) {
      const f = ['food:cafe'];
      const cycle = i % 10;
      if (cycle === 2 || cycle === 3) f.push('mood:estressado', 'sleep:pouco'); // 2 dias tensos
      entries.push(entry(i, f));
      checks.push(check(i, cycle >= 4 && cycle <= 6)); // crise de 3 dias logo depois
    }
    const r = analyzeCondition(entries, checks, 'herpes');
    expect(r.onsets).toBe(4); // cada crise de 3 dias conta 1 vez
    expect(r.enoughData).toBe(true);
    const labels = r.triggers.map((t) => t.factor);
    expect(labels).toEqual(expect.arrayContaining(['mood:estressado', 'sleep:pouco']));
    expect(labels).not.toContain('food:cafe'); // café é diário: não diferencia
  });

  it('não conclui nada sem dias "não" suficientes', () => {
    const r = analyzeCondition([entry(0, ['food:cafe'])], [check(0, true), check(3, true)], 'herpes');
    expect(r.enoughData).toBe(false);
    expect(r.triggers).toEqual([]);
  });
});

describe('adherence', () => {
  const now = start + 20 * DAY;
  const cond: Condition = { id: 'c', label: 'candidíase', key: 'candidiase', aliases: ['candidiase'], createdAt: start, active: true };

  it('sem lacunas, sem lembrete de check', () => {
    const checks = Array.from({ length: 20 }, (_, i) => check(i, false));
    const entries = [entry(19, ['food:cafe']), entry(20, ['food:cafe'])];
    const r = adherence([cond], checks, entries, now);
    expect(r.nudges).toEqual([]);
    expect(r.items[0].coverage).toBe(1);
  });

  it('percebe dias sem check e explica a importância', () => {
    const checks = Array.from({ length: 16 }, (_, i) => check(i, false)); // faltam os dias 16..19
    const r = adherence([cond], checks, [entry(20, [])], now);
    const n = r.nudges.find((x) => x.id === 'lacunas')!;
    expect(n.tone).toBe('importante');
    expect(n.title).toContain('4 dias');
    expect(n.backfill?.map((b) => b.day)).toEqual([dk(start + 19 * DAY), dk(start + 18 * DAY), dk(start + 17 * DAY)]);
    expect(r.items[0].missingDays).toHaveLength(4);
  });

  it('pede registro de rotina quando há crise sem contexto', () => {
    const checks = Array.from({ length: 20 }, (_, i) => check(i, i === 15));
    const r = adherence([cond], checks, [entry(20, [])], now);
    expect(r.nudges.find((x) => x.id === 'rotina')?.body).toMatch(/1 dia/);
  });
});
