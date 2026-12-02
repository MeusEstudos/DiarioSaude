import type { WebWorkerMLCEngine } from '@mlc-ai/web-llm';
import type { Extraction } from '../types';
import type { Trigger } from '../analysis/correlations';
import type { GoalStatus } from '../analysis/goals';

/**
 * Camada 2 da IA híbrida: LLM pequeno local (WebLLM + WebGPU).
 * Usado para (a) refinar a extração em JSON e (b) redigir análises/recomendações
 * a partir dos números já calculados pelas regras. Nunca é obrigatório:
 * sem WebGPU, o app continua 100% funcional com as regras.
 */

// O WebLLM (~6 MB) só é carregado sob demanda, fora do bundle inicial.
const webllm = () => import('@mlc-ai/web-llm');

let engine: WebWorkerMLCEngine | null = null;
let loadingModel: string | null = null;

export async function isLlmCached(model: string) {
  try {
    return await (await webllm()).hasModelInCache(model);
  } catch {
    return false;
  }
}

export async function loadLlm(model: string, onProgress?: (p: number, text: string) => void) {
  if (engine && loadingModel === model) return engine;
  loadingModel = model;
  const { CreateWebWorkerMLCEngine } = await webllm();
  engine = await CreateWebWorkerMLCEngine(new Worker(new URL('./llm.worker.ts', import.meta.url), { type: 'module' }), model, {
    initProgressCallback: (r) => onProgress?.(r.progress, r.text),
  });
  return engine;
}

export const llmReady = () => engine !== null;

const EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    foods: { type: 'array', items: { type: 'string' } },
    symptoms: {
      type: 'array',
      items: { type: 'object', properties: { name: { type: 'string' }, intensity: { type: 'integer', minimum: 1, maximum: 5 } }, required: ['name'] },
    },
    moods: { type: 'array', items: { type: 'string' } },
    activities: {
      type: 'array',
      items: { type: 'object', properties: { name: { type: 'string' }, minutes: { type: 'number' } }, required: ['name'] },
    },
    notes: { type: 'string' },
  },
  required: ['foods', 'symptoms', 'moods', 'activities'],
};

const SYSTEM_EXTRACT = `Você extrai dados de saúde de relatos em português do Brasil.
Responda SOMENTE com JSON válido no formato pedido. Use termos curtos, em minúsculas e no singular
(ex.: "café", "pão", "dor de cabeça", "ansioso", "caminhada"). Não invente nada que não foi dito.
Ignore itens negados ("não tive dor" => não incluir).`;

export async function extractWithLlm(transcript: string): Promise<Partial<Extraction> | null> {
  if (!engine) return null;
  const res = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: SYSTEM_EXTRACT },
      { role: 'user', content: transcript },
    ],
    temperature: 0,
    max_tokens: 400,
    response_format: { type: 'json_object', schema: JSON.stringify(EXTRACTION_SCHEMA) },
  });
  try {
    return JSON.parse(res.choices[0]?.message?.content ?? '') as Partial<Extraction>;
  } catch {
    return null;
  }
}

const SYSTEM_COACH = `Você é um assistente de bem-estar acolhedor que escreve em português do Brasil.
Baseie-se APENAS nos dados fornecidos. Não faça diagnósticos médicos; quando algo parecer sério
ou persistente, sugira procurar um profissional de saúde. Seja breve (até 120 palavras), prático e gentil.`;

/** Redige uma análise a partir de fatos calculados pelas regras (o LLM não calcula nada). */
export async function* coachStream(goals: GoalStatus[], triggers: Trigger[]): AsyncGenerator<string> {
  if (!engine) return;
  const facts = {
    objetivos: goals.map((g) => ({ objetivo: g.goal.title, situacao: g.summary, tendencia: g.trend, sugestoes: g.advice })),
    possiveis_gatilhos: triggers.slice(0, 5).map((t) => ({
      sintoma: t.symptom,
      fator: t.label,
      vezes: `${t.hits} de ${t.episodes} episódios`,
      confianca: t.confidence,
    })),
  };
  const stream = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: SYSTEM_COACH },
      { role: 'user', content: `Dados da semana (JSON):\n${JSON.stringify(facts)}\n\nEscreva um resumo e 2 a 3 ações para a próxima semana.` },
    ],
    temperature: 0.4,
    max_tokens: 350,
    stream: true,
  });
  for await (const chunk of stream) {
    const t = chunk.choices[0]?.delta?.content;
    if (t) yield t;
  }
}
