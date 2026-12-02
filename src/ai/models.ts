/**
 * Catálogo de modelos locais. Tamanhos aproximados (download único; depois
 * tudo fica em cache no dispositivo e roda offline).
 */

export interface SttModel {
  id: string; // repositório ONNX no Hugging Face (Transformers.js)
  label: string;
  sizeMB: number;
  note: string;
}

export const STT_MODELS: SttModel[] = [
  { id: 'onnx-community/whisper-tiny', label: 'Whisper Tiny', sizeMB: 45, note: 'Mais leve. Bom para celulares simples; erra mais em nomes e números.' },
  { id: 'onnx-community/whisper-base', label: 'Whisper Base', sizeMB: 80, note: 'Recomendado: bom equilíbrio entre precisão em PT-BR, tamanho e velocidade.' },
  { id: 'onnx-community/whisper-small', label: 'Whisper Small', sizeMB: 250, note: 'Mais preciso. Ideal com WebGPU (desktop ou celular topo de linha).' },
];
export const DEFAULT_STT = 'onnx-community/whisper-base';

export interface LlmModel {
  id: string; // id do catálogo pré-compilado do WebLLM
  label: string;
  vramMB: number; // memória de GPU exigida segundo o WebLLM
  note: string;
}

export const LLM_MODELS: LlmModel[] = [
  { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 0.5B', vramMB: 945, note: 'Leve. Bom para estruturar JSON; textos simples.' },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', label: 'Llama 3.2 1B', vramMB: 880, note: 'Leve, bom português, segue instruções bem.' },
  { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 1.5B', vramMB: 1630, note: 'Recomendado: melhor JSON e análises em PT-BR no tamanho.' },
  { id: 'Qwen3-1.7B-q4f16_1-MLC', label: 'Qwen3 1.7B', vramMB: 2040, note: 'Mais capaz para análises; pede GPU de desktop ou celular topo.' },
];
export const DEFAULT_LLM = 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';

/** Escolhe modelos de acordo com o aparelho (heurística simples). */
export async function recommendModels(): Promise<{ stt: string; llm: string | null; webgpu: boolean }> {
  const webgpu = await hasWebGPU();
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (!webgpu) return { stt: mem <= 3 ? 'onnx-community/whisper-tiny' : DEFAULT_STT, llm: null, webgpu };
  if (mem <= 4) return { stt: DEFAULT_STT, llm: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', webgpu };
  return { stt: DEFAULT_STT, llm: DEFAULT_LLM, webgpu };
}

export async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu) return false;
  try {
    return !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}
