import { normalize } from '../ai/extract';
import type { GoalKind, Guideline, GuidelineCategory, GuidelineMetric } from '../types';

/**
 * Importação de referências a partir de texto colado ou arquivo.
 * Aceita dois formatos:
 *
 * 1) JSON: um array de Guideline (o mesmo que o botão "Exportar" gera).
 *
 * 2) Texto simples, um bloco por referência, começando com "## Título":
 *
 *    ## Evitar pão branco no café da manhã
 *    categoria: alimentacao
 *    quando: pao branco, torrada, bisnaguinha
 *    fatores: food:gluten
 *    juntos: symptom:febre, activity:corrida
 *    faltando: food:carne, food:ovos
 *    condições: herpes
 *    depois das: 15
 *    medida: sono_horas < 7
 *    limite: 2 por semana
 *    objetivos: perder_peso, melhorar_sono
 *    por que: Pão branco tem pouca fibra e dá fome logo depois.
 *    orientação: Prefira pão integral, ovos ou tapioca com recheio de proteína.
 *    fonte: Nutricionista, consulta de março
 *
 * Só "## Título" e "orientação" são obrigatórios; o resto é opcional.
 * Linhas que não seguem "chave: valor" são somadas ao campo anterior,
 * então dá para colar parágrafos longos.
 */

const CATEGORIES: GuidelineCategory[] = ['alimentacao', 'atividade', 'sono', 'hidratacao', 'bem-estar', 'outro'];
const GOALS: GoalKind[] = ['perder_peso', 'ganhar_massa', 'melhorar_sono', 'reduzir_sintoma', 'mais_atividade', 'beber_agua', 'livre'];
const METRICS: GuidelineMetric[] = ['sono_horas', 'agua_litros', 'atividade_minutos'];

// Nomes de campo aceitos (já normalizados) -> campo interno.
const KEYS: Record<string, string> = {
  categoria: 'categoria', area: 'categoria',
  quando: 'quando', termos: 'quando', palavras: 'quando',
  fatores: 'fatores',
  juntos: 'juntos',
  faltando: 'faltando', 'sem nenhum': 'faltando',
  condicoes: 'condicoes', condicao: 'condicoes',
  'depois das': 'depois', depois: 'depois', 'a partir das': 'depois',
  medida: 'medida', metrica: 'medida',
  limite: 'limite', frequencia: 'limite',
  objetivos: 'objetivos', objetivo: 'objetivos',
  'por que': 'porque', porque: 'porque', motivo: 'porque',
  orientacao: 'orientacao', 'o que fazer': 'orientacao', conselho: 'orientacao', recomendacao: 'orientacao',
  fonte: 'fonte', referencia: 'fonte',
};

const list = (s?: string) => (s ?? '').split(/[,;]/).map((x) => x.trim()).filter(Boolean);

export interface ImportResult {
  guidelines: Guideline[];
  errors: string[];
}

export function parseGuidelines(input: string, makeId: () => string, now = Date.now()): ImportResult {
  const text = input.trim();
  if (!text) return { guidelines: [], errors: ['Nada para importar.'] };
  if (text.startsWith('[') || text.startsWith('{')) return parseJSON(text, makeId, now);
  return parseBlocks(text, makeId, now);
}

function parseJSON(text: string, makeId: () => string, now: number): ImportResult {
  try {
    const raw = JSON.parse(text);
    // Aceita o array puro ou o backup completo do app ({ guidelines: [...] }).
    const arr: unknown[] = Array.isArray(raw) ? raw : Array.isArray(raw?.guidelines) ? raw.guidelines : [];
    const errors: string[] = [];
    const guidelines: Guideline[] = [];
    arr.forEach((item, i) => {
      const g = item as Partial<Guideline>;
      if (!g?.title || !g?.advice) {
        errors.push(`Item ${i + 1}: precisa de "title" e "advice".`);
        return;
      }
      guidelines.push({
        id: g.origin === 'base' || !g.id ? makeId() : g.id,
        title: String(g.title),
        category: CATEGORIES.includes(g.category as GuidelineCategory) ? (g.category as GuidelineCategory) : 'outro',
        trigger: g.trigger ?? {},
        maxDaysPerWeek: g.maxDaysPerWeek,
        goalKinds: g.goalKinds?.filter((k) => GOALS.includes(k)),
        conditionKeys: g.conditionKeys,
        why: g.why ?? '',
        advice: String(g.advice),
        source: g.source,
        origin: 'importada',
        active: g.active ?? true,
        createdAt: now,
      });
    });
    return { guidelines, errors };
  } catch {
    return { guidelines: [], errors: ['JSON inválido.'] };
  }
}

function parseBlocks(text: string, makeId: () => string, now: number): ImportResult {
  const errors: string[] = [];
  const guidelines: Guideline[] = [];
  const blocks = text.split(/^#{1,3}\s+/m).map((b) => b.trim()).filter(Boolean);
  if (!/^#{1,3}\s+/m.test(text)) return { guidelines, errors: ['Comece cada referência com "## Título".'] };

  for (const block of blocks) {
    const [titleLine, ...lines] = block.split('\n');
    const title = titleLine.trim();
    const fields: Record<string, string> = {};
    let last: string | undefined;
    for (const line of lines) {
      const m = line.match(/^\s*[-*]?\s*([^:]{2,30}):\s*(.*)$/);
      const key = m ? KEYS[normalize(m[1])] : undefined;
      if (key) {
        fields[key] = m![2].trim();
        last = key;
      } else if (last && line.trim()) {
        fields[last] += ` ${line.trim()}`;
      }
    }
    if (!fields.orientacao) {
      errors.push(`"${title}": falta a linha "orientação: ...".`);
      continue;
    }
    const cat = normalize(fields.categoria ?? '').replace('alimentar', 'alimentacao') as GuidelineCategory;
    const limit = fields.limite?.match(/\d+/);
    const after = fields.depois?.match(/\d{1,2}/);
    const metric = fields.medida?.match(/([a-z_]+)\s*([<>])\s*(\d+(?:[.,]\d+)?)/);
    guidelines.push({
      id: makeId(),
      title,
      category: CATEGORIES.includes(cat) ? cat : 'outro',
      trigger: {
        terms: list(fields.quando).map(normalize),
        factors: list(fields.fatores),
        allFactors: list(fields.juntos).length ? list(fields.juntos) : undefined,
        missingFactors: list(fields.faltando).length ? list(fields.faltando) : undefined,
        afterHour: after ? Number(after[0]) : undefined,
        metric:
          metric && METRICS.includes(metric[1] as GuidelineMetric)
            ? { name: metric[1] as GuidelineMetric, op: metric[2] as '<' | '>', value: Number(metric[3].replace(',', '.')) }
            : undefined,
      },
      maxDaysPerWeek: limit ? Number(limit[0]) : undefined,
      goalKinds: list(fields.objetivos).map(normalize).filter((k): k is GoalKind => GOALS.includes(k as GoalKind)),
      conditionKeys: list(fields.condicoes).length ? list(fields.condicoes).map(normalize) : undefined,
      why: fields.porque ?? '',
      advice: fields.orientacao,
      source: fields.fonte,
      origin: 'importada',
      active: true,
      createdAt: now,
    });
  }
  return { guidelines, errors };
}

/** Gera o texto simples de uma referência (inverso de parseBlocks), útil para editar fora do app. */
export function toBlockText(g: Guideline): string {
  const t = g.trigger;
  const lines = [`## ${g.title}`, `categoria: ${g.category}`];
  if (t.terms?.length) lines.push(`quando: ${t.terms.join(', ')}`);
  if (t.factors?.length) lines.push(`fatores: ${t.factors.join(', ')}`);
  if (t.allFactors?.length) lines.push(`juntos: ${t.allFactors.join(', ')}`);
  if (t.missingFactors?.length) lines.push(`faltando: ${t.missingFactors.join(', ')}`);
  if (t.afterHour !== undefined) lines.push(`depois das: ${t.afterHour}`);
  if (t.metric) lines.push(`medida: ${t.metric.name} ${t.metric.op} ${t.metric.value}`);
  if (g.maxDaysPerWeek !== undefined) lines.push(`limite: ${g.maxDaysPerWeek} por semana`);
  if (g.goalKinds?.length) lines.push(`objetivos: ${g.goalKinds.join(', ')}`);
  if (g.conditionKeys?.length) lines.push(`condições: ${g.conditionKeys.join(', ')}`);
  if (g.why) lines.push(`por que: ${g.why}`);
  lines.push(`orientação: ${g.advice}`);
  if (g.source) lines.push(`fonte: ${g.source}`);
  return lines.join('\n');
}
