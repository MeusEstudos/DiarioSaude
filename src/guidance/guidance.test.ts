import { describe, expect, it } from 'vitest';
import { extractHeuristic, toFactors } from '../ai/extract';
import type { Entry, Goal, Guideline } from '../types';
import { guidanceFor, matchesTrigger } from './engine';
import { parseGuidelines, toBlockText } from './importer';
import { SEED_GUIDELINES } from './seed';

const DAY = 86_400_000;
const NOW = new Date('2026-12-04T20:00:00').getTime();
let n = 0;

/** Cria um registro de teste a partir de uma frase, como o app faz. */
function entry(text: string, daysAgo = 0, hour = 12): Entry {
  const d = new Date(NOW - daysAgo * DAY);
  d.setHours(hour, 0, 0, 0);
  const data = extractHeuristic(text);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { id: `e${n++}`, createdAt: d.getTime(), day, source: 'texto', transcript: text, data, factors: toFactors(data), photoIds: [], extractedBy: 'regras' };
}

const seed: Guideline[] = SEED_GUIDELINES.map((s) => ({ ...s, origin: 'base', active: true, createdAt: 0 }));
const byId = (id: string) => seed.find((g) => g.id === id)!;
const goal = (kind: Goal['kind']): Goal => ({ id: kind, kind, title: kind, createdAt: 0, status: 'ativo' });

describe('gatilhos das referências', () => {
  it('reconhece termo livre e respeita negação', () => {
    const g = byId('base-pular-refeicao');
    expect(matchesTrigger(g, entry('hoje pulei o almoço por causa de reunião'))).toBe(true);
    expect(matchesTrigger(g, entry('almocei arroz e feijão'))).toBe(false);
  });

  it('checa horário mínimo (café depois das 15h)', () => {
    const g = byId('base-cafe-tarde');
    expect(matchesTrigger(g, entry('tomei um café', 0, 16))).toBe(true);
    expect(matchesTrigger(g, entry('tomei um café', 0, 9))).toBe(false);
  });

  it('checa métrica numérica (sono < 7h)', () => {
    const g = byId('base-sono-curto');
    expect(matchesTrigger(g, entry('dormi 5 horas'))).toBe(true);
    expect(matchesTrigger(g, entry('dormi 8 horas'))).toBe(false);
  });

  it('exige fatores juntos (febre + treino)', () => {
    const g = byId('base-treino-com-febre');
    expect(matchesTrigger(g, entry('estou com febre e corri 30 minutos'))).toBe(true);
    expect(matchesTrigger(g, entry('corri 30 minutos'))).toBe(false);
  });
});

describe('orientações', () => {
  it('limite semanal: só orienta quando passa de N dias', () => {
    const recent = [entry('comi bolo', 2), entry('comi um brigadeiro', 1)];
    const today = entry('comi sorvete');
    expect(guidanceFor([today], recent.slice(1), seed, [], NOW).some((x) => x.guideline.id === 'base-doces')).toBe(false);
    const g = guidanceFor([today], recent, seed, [], NOW).find((x) => x.guideline.id === 'base-doces');
    expect(g?.daysThisWeek).toBe(3);
  });

  it('referências ligadas a objetivo só aparecem com o objetivo ativo', () => {
    const today = entry('tomei café', 0, 17);
    expect(guidanceFor([today], [], seed, [], NOW).some((x) => x.guideline.id === 'base-cafe-tarde')).toBe(false);
    const g = guidanceFor([today], [], seed, [goal('melhorar_sono')], NOW).find((x) => x.guideline.id === 'base-cafe-tarde');
    expect(g?.goal?.kind).toBe('melhorar_sono');
  });

  it('referência desligada não aparece', () => {
    const off = seed.map((g) => (g.id === 'base-sono-curto' ? { ...g, active: false } : g));
    expect(guidanceFor([entry('dormi 4 horas')], [], off, [], NOW)).toHaveLength(0);
  });
});

describe('referências da pasta de saúde', () => {
  it('refeição sem proteína orienta quem quer emagrecer', () => {
    const g = byId('guia-proteina-refeicao');
    expect(matchesTrigger(g, entry('almocei macarrão e salada'))).toBe(true);
    expect(matchesTrigger(g, entry('almocei macarrão, salada e frango'))).toBe(false);
    expect(guidanceFor([entry('almocei macarrão e salada')], [], seed, [], NOW).some((x) => x.guideline.id === g.id)).toBe(false);
    expect(guidanceFor([entry('almocei macarrão e salada')], [], seed, [goal('perder_peso')], NOW).some((x) => x.guideline.id === g.id)).toBe(true);
  });

  it('herpes: só orienta quem acompanha a condição', () => {
    const recent = [entry('comi castanhas', 2), entry('comi pasta de amendoim', 1)];
    const today = entry('comi um chocolate');
    const herpes = { id: 'c1', label: 'herpes', key: 'herpes', aliases: ['herpes'], createdAt: 0, active: true };
    const find = (cs: (typeof herpes)[]) => guidanceFor([today], recent, seed, [], NOW, cs).find((x) => x.guideline.id === 'guia-herpes-arginina');
    expect(find([])).toBeUndefined();
    expect(find([herpes])?.condition?.key).toBe('herpes');
  });
});

describe('importação', () => {
  it('lê blocos de texto e volta ao mesmo texto', () => {
    const txt = `## Evitar pão branco
categoria: alimentação
quando: pão branco, bisnaguinha
limite: 2 por semana
objetivos: perder_peso
por que: Pouca fibra.
orientação: Prefira pão integral
ou ovos.
fonte: Nutricionista`;
    const { guidelines, errors } = parseGuidelines(txt, () => 'x');
    expect(errors).toEqual([]);
    expect(guidelines[0]).toMatchObject({
      title: 'Evitar pão branco',
      category: 'alimentacao',
      trigger: { terms: ['pao branco', 'bisnaguinha'] },
      maxDaysPerWeek: 2,
      goalKinds: ['perder_peso'],
      advice: 'Prefira pão integral ou ovos.',
      origin: 'importada',
    });
    expect(parseGuidelines(toBlockText(guidelines[0]), () => 'x').guidelines[0].advice).toBe('Prefira pão integral ou ovos.');
    expect(matchesTrigger(guidelines[0], entry('comi pão branco com manteiga'))).toBe(true);
  });

  it('aceita JSON exportado e aponta erros', () => {
    const json = JSON.stringify([{ title: 'A', advice: 'B', category: 'sono', trigger: { terms: ['x'] } }, { title: 'sem conselho' }]);
    const res = parseGuidelines(json, () => 'id');
    expect(res.guidelines).toHaveLength(1);
    expect(res.errors).toHaveLength(1);
    expect(parseGuidelines('## Só título', () => 'id').errors[0]).toMatch(/orientação/);
  });
});
