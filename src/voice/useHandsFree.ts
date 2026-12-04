import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { HandsFreeListener, type ListenState } from '../audio/handsfree';
import { stt } from '../ai/stt';
import { db, setSetting } from '../db/db';
import { hasWebGPU } from '../ai/models';
import { captureText, type CaptureResult } from './capture';
import type { ModelsState } from '../useModels';

export interface LastCapture extends CaptureResult {
  text: string;
  at: number;
}

export interface HandsFree {
  enabled: boolean | undefined;
  state: ListenState;
  processing: boolean;
  last?: LastCapture;
  listener: HandsFreeListener;
  setEnabled: (on: boolean) => Promise<void>;
  dismissLast: () => void;
}

/**
 * Liga a escuta contínua ao Whisper: cada trecho de fala detectado é transcrito
 * no aparelho e passa pelo filtro de saúde (captureText). Roda no nível do App,
 * então continua ouvindo em qualquer aba enquanto o app está aberto.
 */
export function useHandsFree(models: ModelsState, active: boolean): HandsFree {
  const enabled = useLiveQuery(async () => (await db.settings.get('voiceEnabled'))?.value !== false, []);
  const listener = useRef(new HandsFreeListener()).current;
  const [state, setState] = useState<ListenState>('desligado');
  const [processing, setProcessing] = useState(false);
  const [last, setLast] = useState<LastCapture>();
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    listener.onState = setState;
    listener.onSegment = (audio) => {
      if (!stt.loaded) return;
      queue.current = queue.current.then(async () => {
        setProcessing(true);
        try {
          const text = await stt.transcribe(audio);
          const r = await captureText(text, 'voz');
          setLast({ ...r, text, at: Date.now() });
        } catch {
          /* trecho perdido: segue ouvindo */
        } finally {
          setProcessing(false);
        }
      });
    };
  }, [listener]);

  const shouldListen = active && enabled === true && models.sttStatus === 'ready';
  useEffect(() => {
    if (shouldListen) listener.start();
    else if (enabled === false) listener.pause();
    else listener.stop();
    return () => listener.stop();
  }, [shouldListen, enabled, listener]);

  const setEnabled = useCallback(
    async (on: boolean) => {
      await setSetting('voiceEnabled', on);
      if (on && models.sttStatus !== 'ready' && models.sttStatus !== 'loading') {
        const device = (await hasWebGPU()) ? 'webgpu' : 'wasm';
        await setSetting('sttDevice', device);
        models.loadStt(device).catch(() => {});
      }
    },
    [models],
  );

  return { enabled, state, processing, last, listener, setEnabled, dismissLast: () => setLast(undefined) };
}
