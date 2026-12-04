/**
 * O app usa UM modelo de IA: Whisper Base (OpenAI, licença MIT), convertido para
 * ONNX pela comunidade e executado pelo Transformers.js (Apache-2.0) dentro do
 * navegador. Download único (~80 MB); depois fica em cache e roda sem internet.
 *
 * Por que só ele:
 *  - português é um dos idiomas mais fortes do Whisper (fala livre, números, pontuação);
 *  - roda em CPU (WASM) em qualquer navegador moderno e acelera com WebGPU quando existe;
 *  - não há servidor, chave de API ou conexão envolvidos depois do download.
 */
export const STT_MODEL = {
  id: 'onnx-community/whisper-base',
  label: 'Whisper Base',
  sizeMB: 80,
  license: 'MIT',
} as const;

export async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu) return false;
  try {
    return !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}
