import { useCallback, useEffect, useState } from 'react';
import { stt } from './ai/stt';
import { getSetting } from './db/db';
import { STT_MODEL } from './ai/models';

export interface ModelsState {
  sttStatus: 'idle' | 'loading' | 'ready' | 'error';
  sttProgress: number; // 0..1
  sttDevice?: string;
  error?: string;
  loadStt: (device: 'webgpu' | 'wasm') => Promise<void>;
}

/**
 * Estado do modelo de voz. Após o setup, recarrega o Whisper do cache local a
 * cada abertura do app (sem rede).
 */
export function useModels(autoload: boolean): ModelsState {
  const [s, set] = useState<Omit<ModelsState, 'loadStt'>>({ sttStatus: 'idle', sttProgress: 0 });

  const loadStt = useCallback(async (device: 'webgpu' | 'wasm') => {
    set((x) => ({ ...x, sttStatus: 'loading', error: undefined }));
    stt.onProgress = (l, t) => t && set((x) => ({ ...x, sttProgress: l / t }));
    try {
      const dev = await stt.load(STT_MODEL.id, device);
      set((x) => ({ ...x, sttStatus: 'ready', sttProgress: 1, sttDevice: dev }));
    } catch (e) {
      set((x) => ({ ...x, sttStatus: 'error', error: String(e) }));
      throw e;
    }
  }, []);

  useEffect(() => {
    if (!autoload) return;
    (async () => {
      const voice = await getSetting('voiceEnabled', true);
      if (!voice) return;
      const device = await getSetting<'webgpu' | 'wasm'>('sttDevice', 'wasm');
      loadStt(device).catch(() => {});
    })();
  }, [autoload, loadStt]);

  return { ...s, loadStt };
}
