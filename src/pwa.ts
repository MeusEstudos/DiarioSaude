import { registerSW } from 'virtual:pwa-register';

/** Registra o Service Worker. Atualização só com consentimento (não interrompe uma gravação). */
export function setupPWA(onNeedRefresh: (update: () => void) => void) {
  if (!('serviceWorker' in navigator)) return;
  const update = registerSW({
    immediate: true,
    onNeedRefresh: () => onNeedRefresh(() => update(true)),
  });
}
