import type { Extraction } from '../types';

/**
 * Extrator por regras (PT-BR): instantâneo, sem download, funciona em qualquer
 * celular. Transforma o texto transcrito pelo Whisper em dados estruturados.
 */

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

// Termos canônicos -> variações (já normalizadas, sem acento).
const SYMPTOMS: Record<string, string[]> = {
  'dor de cabeca': ['dor de cabeca', 'cefaleia', 'cabeca doendo', 'cabeca doeu'],
  enxaqueca: ['enxaqueca'],
  cansaco: ['cansaco', 'cansado', 'cansada', 'exausto', 'exausta', 'fadiga', 'sem energia', 'indisposto', 'indisposta'],
  nausea: ['nausea', 'enjoo', 'enjoado', 'enjoada', 'vontade de vomitar'],
  'dor de estomago': ['dor de estomago', 'dor na barriga', 'dor de barriga', 'estomago doendo', 'gastrite', 'azia', 'queimacao'],
  'mal-estar gastrico': ['mal estar gastrico', 'mal-estar gastrico', 'estufado', 'estufada', 'inchaco', 'gases', 'barriga inchada'],
  diarreia: ['diarreia', 'intestino solto'],
  'prisao de ventre': ['prisao de ventre', 'intestino preso'],
  insonia: ['insonia', 'nao consegui dormir', 'nao dormi'],
  'dor muscular': ['dor muscular', 'dor nas costas', 'dor no corpo', 'dor nas pernas', 'musculo doendo'],
  febre: ['febre', 'febril'],
  gripe: ['gripe', 'gripado', 'gripada', 'resfriado', 'resfriada', 'coriza', 'nariz entupido'],
  tontura: ['tontura', 'tonto', 'tonta'],
  'dor de garganta': ['dor de garganta', 'garganta doendo', 'garganta inflamada'],
  herpes: ['herpes', 'bolha no labio', 'bolhinha no labio', 'ferida no labio'],
  candidiase: ['candidiase', 'candida', 'coceira intima', 'monilia'],
  afta: ['afta', 'aftas'],
  'crise de alergia': ['crise de alergia', 'alergia', 'urticaria', 'rinite'],
};

const MOODS: Record<string, string[]> = {
  feliz: ['feliz', 'alegre', 'contente', 'animado', 'animada', 'otimo humor', 'bem disposto', 'bem disposta'],
  tranquilo: ['tranquilo', 'tranquila', 'calmo', 'calma', 'relaxado', 'relaxada', 'em paz'],
  ansioso: ['ansioso', 'ansiosa', 'ansiedade', 'nervoso', 'nervosa', 'preocupado', 'preocupada'],
  estressado: ['estressado', 'estressada', 'estresse', 'stress', 'sobrecarregado', 'sobrecarregada'],
  triste: ['triste', 'tristeza', 'desanimado', 'desanimada', 'pra baixo', 'deprimido', 'deprimida'],
  irritado: ['irritado', 'irritada', 'raiva', 'bravo', 'brava', 'impaciente'],
};

const ACTIVITIES: Record<string, string[]> = {
  caminhada: ['caminhei', 'caminhada', 'andei', 'caminhar'],
  corrida: ['corri', 'corrida', 'correr'],
  musculacao: ['musculacao', 'academia', 'treino de forca', 'puxei ferro', 'malhei', 'treinei'],
  bicicleta: ['bicicleta', 'pedalei', 'bike', 'pedal'],
  yoga: ['yoga', 'ioga'],
  natacao: ['nadei', 'natacao', 'piscina'],
  alongamento: ['alonguei', 'alongamento', 'pilates'],
  meditacao: ['meditei', 'meditacao'],
  danca: ['dancei', 'danca'],
  futebol: ['futebol', 'bola', 'pelada'],
};

// Alimentos e bebidas frequentemente associados a gatilhos.
const FOODS: Record<string, string[]> = {
  cafe: ['cafe', 'cafezinho', 'expresso', 'capuccino', 'cappuccino'],
  alcool: ['cerveja', 'vinho', 'cachaca', 'caipirinha', 'drink', 'drinque', 'alcool', 'whisky', 'vodka', 'bebi muito'],
  chocolate: ['chocolate', 'brigadeiro'],
  doce: ['doce', 'bolo', 'sorvete', 'sobremesa', 'acucar', 'biscoito recheado', 'refrigerante'],
  fritura: ['fritura', 'frito', 'frita', 'batata frita', 'pastel', 'coxinha', 'salgado'],
  'fast food': ['hamburguer', 'lanche', 'fast food', 'pizza', 'cachorro quente'],
  laticinios: ['leite', 'queijo', 'iogurte', 'requeijao', 'laticinio'],
  gluten: ['pao', 'macarrao', 'massa', 'trigo', 'bolacha', 'torrada'],
  embutidos: ['presunto', 'salame', 'mortadela', 'salsicha', 'linguica', 'bacon'],
  frutas: ['fruta', 'banana', 'maca', 'laranja', 'mamao', 'morango', 'abacaxi', 'melancia', 'uva', 'manga'],
  verduras: ['salada', 'verdura', 'legume', 'alface', 'brocolis', 'cenoura', 'tomate', 'couve'],
  'arroz e feijao': ['arroz', 'feijao', 'feijoada'],
  carne: ['carne', 'bife', 'frango', 'peixe', 'porco'],
  ovos: ['ovo', 'ovos', 'omelete'],
  'comida apimentada': ['pimenta', 'apimentado', 'apimentada'],
  oleaginosas: ['castanha', 'castanhas', 'amendoim', 'pasta de amendoim', 'nozes', 'amendoa', 'amendoas', 'sementes', 'mix de castanhas', 'pacoca'],
};

const NUM_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, meia: 0.5, meio: 0.5, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60,
};

const NUM = String.raw`(\d+(?:[.,]\d+)?|${Object.keys(NUM_WORDS).join('|')})`;

function toNumber(raw: string): number | undefined {
  if (raw in NUM_WORDS) return NUM_WORDS[raw];
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

export function hasTerm(text: string, term: string) {
  return new RegExp(`(^|[^a-z])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(text);
}

/** Verifica se o termo aparece negado logo antes ("não tive dor de cabeça", "sem dor"). */
export function isNegated(text: string, term: string) {
  return new RegExp(`(nao|nem|sem|nenhum|nenhuma)( \\w+){0,2} ${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text);
}

function matchDict(text: string, dict: Record<string, string[]>, checkNegation = false): string[] {
  const found: string[] = [];
  for (const [canon, variants] of Object.entries(dict)) {
    const v = variants.find((t) => hasTerm(text, t));
    if (v && !(checkNegation && isNegated(text, v))) found.push(canon);
  }
  return found;
}

function intensityNear(text: string, term: string): number | undefined {
  const i = text.indexOf(term);
  if (i < 0) return undefined;
  const ctx = text.slice(Math.max(0, i - 25), i + term.length + 25);
  if (/(muito forte|insuportavel|terrivel|horrivel|fortissim)/.test(ctx)) return 5;
  if (/(forte|bastante|muita)/.test(ctx)) return 4;
  if (/(leve|pouca|fraca|levinha)/.test(ctx)) return 2;
  return 3;
}

export function extractHeuristic(raw: string): Extraction {
  const text = normalize(raw);
  const out: Extraction = { foods: [], symptoms: [], moods: [], activities: [] };

  for (const s of matchDict(text, SYMPTOMS, true)) {
    const variant = SYMPTOMS[s].find((t) => hasTerm(text, t))!;
    out.symptoms.push({ name: s, intensity: intensityNear(text, variant) });
  }
  out.moods = matchDict(text, MOODS, true);
  out.foods = matchDict(text, FOODS);

  for (const a of matchDict(text, ACTIVITIES, true)) {
    const variant = ACTIVITIES[a].find((t) => hasTerm(text, t))!;
    const i = text.indexOf(variant);
    const ctx = text.slice(i, i + 60);
    const min = ctx.match(new RegExp(`${NUM} ?(minutos|min)`));
    const hr = ctx.match(new RegExp(`${NUM} ?(horas?|h)\\b`));
    const minutes = min ? toNumber(min[1]) : hr ? (toNumber(hr[1]) ?? 0) * 60 : undefined;
    out.activities.push({ name: a, minutes });
  }

  // Sono: "dormi 6 horas", "dormi seis horas e meia", "dormi mal/bem"
  const sleepH = text.match(new RegExp(`dormi (?:umas |cerca de |so |apenas )?${NUM} ?(?:horas?|h)( e meia)?`));
  type Quality = NonNullable<Extraction['sleep']>['quality'];
  const sleepQ: Quality = /dormi (muito )?mal|sono ruim|noite ruim|acordei varias vezes|insonia|nao dormi/.test(text)
    ? 'ruim'
    : /dormi (muito )?bem|sono bom|noite tranquila|descansei bem/.test(text)
      ? 'boa'
      : undefined;
  if (sleepH || sleepQ) {
    const hours = sleepH ? (toNumber(sleepH[1]) ?? 0) + (sleepH[2] ? 0.5 : 0) : undefined;
    let quality: Quality = sleepQ;
    if (!quality && hours !== undefined) quality = hours < 6 ? 'ruim' : hours < 7 ? 'regular' : 'boa';
    out.sleep = { hours, quality };
  }

  // Água: "bebi 2 litros de água", "tomei 6 copos de água"
  const liters = text.match(new RegExp(`${NUM} ?(litros?|l) de agua`));
  const cups = text.match(new RegExp(`${NUM} copos? de agua`));
  if (liters) out.waterLiters = toNumber(liters[1]);
  else if (cups) out.waterLiters = Math.round((toNumber(cups[1]) ?? 0) * 0.25 * 100) / 100;

  // Peso: "pesei 72,5 kg", "estou com 80 quilos"
  const w = text.match(new RegExp(`(?:pesei|peso|pesando|estou com|to com) ${NUM} ?(kg|quilos?|kilos?)`));
  if (w) out.weightKg = toNumber(w[1]);

  return out;
}

/** Converte a extração em chaves de fator usadas pelo motor de correlação. */
export function toFactors(d: Extraction): string[] {
  const f = new Set<string>();
  d.foods.forEach((x) => f.add(`food:${normalize(x)}`));
  d.symptoms.forEach((x) => f.add(`symptom:${normalize(x.name)}`));
  d.moods.forEach((x) => f.add(`mood:${normalize(x)}`));
  d.activities.forEach((x) => f.add(`activity:${normalize(x.name)}`));
  if (d.sleep?.quality === 'ruim' || (d.sleep?.hours !== undefined && d.sleep.hours < 6)) f.add('sleep:pouco');
  if (d.waterLiters !== undefined && d.waterLiters < 1.2) f.add('water:pouca');
  return [...f];
}

/** Junta duas extrações (regras + LLM), sem duplicar itens. */
export function mergeExtractions(a: Extraction, b: Partial<Extraction>): Extraction {
  const uniq = <T>(arr: T[], key: (x: T) => string) => {
    const seen = new Set<string>();
    return arr.filter((x) => {
      const k = normalize(key(x));
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  return {
    foods: uniq([...a.foods, ...(b.foods ?? [])], (x) => x),
    symptoms: uniq([...a.symptoms, ...(b.symptoms ?? [])], (x) => x.name),
    moods: uniq([...a.moods, ...(b.moods ?? [])], (x) => x),
    activities: uniq([...a.activities, ...(b.activities ?? [])], (x) => x.name),
    sleep: a.sleep ?? b.sleep,
    waterLiters: a.waterLiters ?? b.waterLiters,
    weightKg: a.weightKg ?? b.weightKg,
    notes: b.notes ?? a.notes,
  };
}

/** Rótulos com acento para exibição (as chaves internas ficam sem acento). */
const DISPLAY: Record<string, string> = {
  cafe: 'café', alcool: 'álcool', 'dor de cabeca': 'dor de cabeça', cansaco: 'cansaço', nausea: 'náusea',
  'dor de estomago': 'dor de estômago', 'mal-estar gastrico': 'mal-estar gástrico', 'prisao de ventre': 'prisão de ventre',
  insonia: 'insônia', musculacao: 'musculação', natacao: 'natação', meditacao: 'meditação', danca: 'dança',
  laticinios: 'laticínios', gluten: 'glúten', 'arroz e feijao': 'arroz e feijão', oleaginosas: 'castanhas/amendoim',
  candidiase: 'candidíase', 'crise de alergia': 'crise de alergia',
};
export const display = (key: string) => DISPLAY[key] ?? key;
