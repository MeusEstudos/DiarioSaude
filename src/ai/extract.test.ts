// Testes do extrator por regras: frases em português -> dados estruturados.
import { describe, expect, it } from 'vitest';
import { extractHeuristic, toFactors } from './extract';

describe('extractHeuristic', () => {
  it('extrai comida, sintoma com intensidade, humor e sono', () => {
    const d = extractHeuristic('Dormi 5 horas e meia, tomei café com pão e à tarde tive uma dor de cabeça forte. Estou ansiosa.');
    expect(d.sleep).toEqual({ hours: 5.5, quality: 'ruim' });
    expect(d.foods).toEqual(expect.arrayContaining(['cafe', 'gluten']));
    expect(d.symptoms).toEqual([{ name: 'dor de cabeca', intensity: 4 }]);
    expect(d.moods).toEqual(['ansioso']);
  });

  it('ignora sintomas negados', () => {
    const d = extractHeuristic('Hoje não tive dor de cabeça e estou sem enjoo');
    expect(d.symptoms).toEqual([]);
  });

  it('entende atividade com duração, água e peso', () => {
    const d = extractHeuristic('Caminhei 40 minutos, bebi 6 copos de água e pesei 72,5 kg');
    expect(d.activities).toEqual([{ name: 'caminhada', minutes: 40 }]);
    expect(d.waterLiters).toBe(1.5);
    expect(d.weightKg).toBe(72.5);
  });

  it('números por extenso', () => {
    expect(extractHeuristic('dormi sete horas, acordei bem').sleep?.hours).toBe(7);
  });

  it('gera fatores normalizados', () => {
    const f = toFactors(extractHeuristic('dormi mal, bebi cerveja e fiquei com enxaqueca'));
    expect(f).toEqual(expect.arrayContaining(['sleep:pouco', 'food:alcool', 'symptom:enxaqueca']));
  });
});

describe('condições monitoradas no extrator', () => {
  it('reconhece herpes e candidíase como sintomas', () => {
    expect(extractHeuristic('Apareceu herpes no lábio').symptoms.map((s) => s.name)).toEqual(['herpes']);
    expect(extractHeuristic('a cândida voltou').symptoms.map((s) => s.name)).toEqual(['candidiase']);
    expect(extractHeuristic('não tive candidíase').symptoms).toEqual([]);
  });
});
