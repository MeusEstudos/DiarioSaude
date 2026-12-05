import { hasTerm, isNegated, normalize } from '../ai/extract';
import type { Condition, Entry, Goal, Guideline } from '../types';

/**
 * Motor de orientações: compara cada registro com a base de referências
 * (Guideline) e com os objetivos ativos, e devolve o que mostrar.
 * É só regra determinística: roda offline, na hora, em qualquer aparelho.
 * O conteúdo é educativo; não é diagnóstico nem prescrição.
 */

export interface Guidance {
  guideline: Guideline;
  /** Registro que disparou a orientação. */
  entry: Entry;
  /** Em quantos dias dos últimos 7 o hábito apareceu (para regras de frequência). */
  daysThisWeek?: number;
  /** Objetivo ativo que tornou a orientação relevante, quando houver. */
  goal?: Goal;
  /** Condição monitorada que tornou a orientação relevante, quando houver. */
  condition?: Condition;
}

const DAY = 86_400_000;

/** Valor numérico do registro para a métrica pedida (undefined = registro não fala disso). */
function metricValue(entry: Entry, name: NonNullable<Guideline['trigger']['metric']>['name']): number | undefined {
  const d = entry.data;
  if (name === 'sono_horas') return d.sleep?.hours;
  if (name === 'agua_litros') return d.waterLiters;
  if (name === 'atividade_minutos') {
    const mins = d.activities.flatMap((a) => (a.minutes !== undefined ? [a.minutes] : []));
    return mins.length ? mins.reduce((a, b) => a + b, 0) : undefined;
  }
  return undefined;
}

/** Diz se UM registro bate com o gatilho da referência (sem olhar frequência nem objetivos). */
export function matchesTrigger(g: Guideline, entry: Entry): boolean {
  const t = g.trigger;
  if (t.allFactors?.length && !t.allFactors.every((f) => entry.factors.includes(f))) return false;
  if (t.afterHour !== undefined && new Date(entry.createdAt).getHours() < t.afterHour) return false;
  if (t.missingFactors?.some((f) => entry.factors.includes(f))) return false;

  const text = normalize(entry.transcript);
  const byFactor = t.factors?.some((f) => entry.factors.includes(f)) ?? false;
  const byTerm =
    t.terms?.some((raw) => {
      const term = normalize(raw);
      return term.length > 0 && hasTerm(text, term) && !isNegated(text, term);
    }) ?? false;

  let byMetric = false;
  if (t.metric) {
    const v = metricValue(entry, t.metric.name);
    byMetric = v !== undefined && (t.metric.op === '<' ? v < t.metric.value : v > t.metric.value);
  }

  const hasAnyOf = Boolean(t.factors?.length || t.terms?.length || t.metric);
  // Sem gatilho "qualquer um", basta o allFactors (já checado acima) ter algo.
  if (!hasAnyOf) return Boolean(t.allFactors?.length);
  return byFactor || byTerm || byMetric;
}

/**
 * Orientações para um conjunto de registros (normalmente os de hoje).
 * @param targets registros a avaliar
 * @param recent registros dos últimos 7 dias (para as regras de frequência)
 * @param guidelines base de referências
 * @param goals objetivos da pessoa
 * @param conditions condições acompanhadas no check diário
 */
export function guidanceFor(
  targets: Entry[],
  recent: Entry[],
  guidelines: Guideline[],
  goals: Goal[],
  now = Date.now(),
  conditions: Condition[] = [],
): Guidance[] {
  const activeGoals = goals.filter((g) => g.status === 'ativo');
  const activeConditions = conditions.filter((c) => c.active);
  const week = recent.filter((e) => e.createdAt >= now - 7 * DAY);
  const out: Guidance[] = [];
  const seen = new Set<string>();

  // Do registro mais recente para o mais antigo: cada referência aparece uma vez só.
  const ordered = [...targets].sort((a, b) => b.createdAt - a.createdAt);
  for (const g of guidelines) {
    if (!g.active) continue;
    let goal: Goal | undefined;
    if (g.goalKinds?.length) {
      goal = activeGoals.find((x) => g.goalKinds!.includes(x.kind));
      if (!goal) continue;
    }
    let condition: Condition | undefined;
    if (g.conditionKeys?.length) {
      condition = activeConditions.find((c) => g.conditionKeys!.includes(c.key));
      if (!condition) continue;
    }
    for (const entry of ordered) {
      if (seen.has(g.id) || !matchesTrigger(g, entry)) continue;
      let daysThisWeek: number | undefined;
      if (g.maxDaysPerWeek !== undefined) {
        daysThisWeek = new Set([...week, entry].filter((e) => matchesTrigger(g, e)).map((e) => e.day)).size;
        if (daysThisWeek <= g.maxDaysPerWeek) continue;
      }
      seen.add(g.id);
      out.push({ guideline: g, entry, daysThisWeek, goal, condition });
    }
  }
  // Primeiro as ligadas a objetivos (mais pessoais), depois as gerais.
  const personal = (x: Guidance) => Number(Boolean(x.goal || x.condition));
  return out.sort((a, b) => personal(b) - personal(a) || b.entry.createdAt - a.entry.createdAt);
}

/** Lista de fatores que o extrator reconhece, para escolher no formulário. */
export const FACTOR_OPTIONS: { value: string; label: string }[] = [
  ['food:cafe', 'café'], ['food:alcool', 'álcool'], ['food:chocolate', 'chocolate'], ['food:doce', 'doces/refrigerante'],
  ['food:fritura', 'frituras'], ['food:fast food', 'fast food'], ['food:laticinios', 'laticínios'], ['food:gluten', 'glúten/pão/massa'],
  ['food:embutidos', 'embutidos'], ['food:frutas', 'frutas'], ['food:verduras', 'verduras/legumes'], ['food:arroz e feijao', 'arroz e feijão'],
  ['food:carne', 'carnes'], ['food:ovos', 'ovos'], ['food:comida apimentada', 'comida apimentada'], ['food:oleaginosas', 'castanhas/amendoim'],
  ['activity:caminhada', 'caminhada'], ['activity:corrida', 'corrida'], ['activity:musculacao', 'musculação'], ['activity:bicicleta', 'bicicleta'],
  ['activity:yoga', 'yoga'], ['activity:natacao', 'natação'], ['activity:futebol', 'futebol'],
  ['sleep:pouco', 'dormi pouco/mal'], ['water:pouca', 'pouca água'],
  ['mood:ansioso', 'ansiedade'], ['mood:estressado', 'estresse'], ['mood:triste', 'tristeza'],
  ['symptom:febre', 'febre'], ['symptom:dor de cabeca', 'dor de cabeça'], ['symptom:cansaco', 'cansaço'], ['symptom:dor de estomago', 'dor de estômago'],
].map(([value, label]) => ({ value, label }));

export const CATEGORY_LABEL: Record<Guideline['category'], string> = {
  alimentacao: 'Alimentação',
  atividade: 'Atividade física',
  sono: 'Sono',
  hidratacao: 'Hidratação',
  'bem-estar': 'Bem-estar',
  outro: 'Outro',
};
