import { useCallback, useEffect, useState } from 'react';
import { stt } from './ai/stt';
import { loadLlm } from './ai/llm';
import { getSetting } from './db/db';
import { DEFAULT_STT } from './ai/models';

export interface ModelsState {
  sttStatus: 'idle' | 'loading' | 'ready' | 'error';
  sttProgress: number; // 0..1
  sttDevice?: string;
  llmStatus: 'off' | 'loading' | 'ready' | 'error';
  llmProgress: number;
  llmText?: string;
  error?: string;
  loadStt: (model: string, device: 'webgpu' | 'wasm') => Promise<void>;
  loadLlm: (model: string) => Promise<void>;
}

/**
 * Estado global dos modelos. Após o setup, recarrega os modelos do cache local
 * a cada abertura do app (sem rede).
 */
export function useModels(autoload: boolean): ModelsState {
  const [s, set] = useState<Omit<ModelsState, 'loadStt' | 'loadLlm'>>({
    sttStatus: 'idle',
    sttProgress: 0,
    llmStatus: 'off',
    llmProgress: 0,
  });

  const loadStt = useCallback(async (model: string, device: 'webgpu' | 'wasm') => {
    set((x) => ({ ...x, sttStatus: 'loading', error: undefined }));
    stt.onProgress = (l, t) => t && set((x) => ({ ...x, sttProgress: l / t }));
    try {
      const dev = await stt.load(model, device);
      set((x) => ({ ...x, sttStatus: 'ready', sttProgress: 1, sttDevice: dev }));
    } catch (e) {
      set((x) => ({ ...x, sttStatus: 'error', error: String(e) }));
      throw e;
    }
  }, []);

  const loadLlmCb = useCallback(async (model: string) => {
    set((x) => ({ ...x, llmStatus: 'loading', error: undefined }));
    try {
      await loadLlm(model, (p, text) => set((x) => ({ ...x, llmProgress: p, llmText: text })));
      set((x) => ({ ...x, llmStatus: 'ready', llmProgress: 1 }));
    } catch (e) {
      set((x) => ({ ...x, llmStatus: 'error', error: String(e) }));
      throw e;
    }
  }, []);

  useEffect(() => {
    if (!autoload) return;
    (async () => {
      const sttModel = await getSetting('sttModel', DEFAULT_STT);
      const device = await getSetting<'webgpu' | 'wasm'>('sttDevice', 'wasm');
      const llmModel = await getSetting<string | null>('llmModel', null);
      loadStt(sttModel, device).catch(() => {});
      if (llmModel) loadLlmCb(llmModel).catch(() => {});
    })();
  }, [autoload, loadStt, loadLlmCb]);

  return { ...s, loadStt, loadLlm: loadLlmCb };
}
