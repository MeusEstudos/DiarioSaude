/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Para GitHub Pages em https://<usuario>.github.io/<repo>/ use VITE_BASE=/<repo>/
const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false, // registramos manualmente em src/pwa.ts
      includeAssets: ['icons/*.svg'],
      manifest: {
        name: 'Diário de Saúde',
        short_name: 'Saúde',
        description: 'Registro diário de saúde por voz, 100% offline e privado.',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F7F5F0',
        theme_color: '#2F7D6D',
        icons: [
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icons/maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell (HTML/JS/CSS/ícones) entra no precache: abre offline desde a 1ª visita.
        // Inclui os workers de IA e o runtime ONNX (.wasm ~27 MB, ~7 MB com gzip):
        // tudo que o app precisa para rodar offline fica versionado no precache,
        // inclusive após atualizações.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,wasm}'],
        maximumFileSizeToCacheInBytes: 32 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        // Pesos dos modelos NÃO passam pelo Service Worker: Transformers.js e WebLLM
        // já os guardam no Cache API com chaves próprias. Cachear aqui duplicaria GBs.
      },
      devOptions: { enabled: false },
    }),
  ],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@huggingface/transformers', '@mlc-ai/web-llm'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 7000 },
  test: { environment: 'node', setupFiles: ['fake-indexeddb/auto'] },
});
