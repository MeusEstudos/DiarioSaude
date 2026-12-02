# saude

Aplicativo que acompanha os registros diários da pessoa para manter seus objetivos alinhados.

**Diário de Saúde** é um PWA mobile-first que funciona **100% offline** depois de instalado. A pessoa fala como foi o dia; a voz é transcrita no próprio aparelho (Whisper), vira dados estruturados (comida, sintomas, humor, sono, atividades) e fica guardada só no dispositivo (IndexedDB). O app cruza o histórico para apontar possíveis gatilhos de sintomas e acompanha objetivos com recomendações.

- Arquitetura e decisões técnicas (Fase 1): [docs/ARQUITETURA.md](docs/ARQUITETURA.md)

## Stack

React 19 · Vite 8 · TypeScript · vite-plugin-pwa (Workbox) · Dexie.js (IndexedDB) · Transformers.js (Whisper) · WebLLM (LLM local opcional, WebGPU)

## Rodando

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # testes unitários (extração e correlações)
npm run build     # gera dist/ com Service Worker
npm run preview   # testa o build (o Service Worker só funciona no build)
```

O microfone e o Service Worker exigem HTTPS ou `localhost`. Para testar no celular na mesma rede, use `npm run build && npx vite preview --host` atrás de um túnel HTTPS.

## Publicação

O workflow `.github/workflows/deploy.yml` publica no GitHub Pages a cada push na `main`. Ative em **Settings → Pages → Source: GitHub Actions**. O caminho base é ajustado automaticamente para `/<nome-do-repositório>/`.

## Estrutura

```
src/
  ai/         extract.ts (regras PT-BR), stt.worker.ts (Whisper), llm.ts + llm.worker.ts (WebLLM), pipeline.ts, models.ts
  analysis/   correlations.ts (gatilhos), goals.ts (progresso e recomendações)
  audio/      recorder.ts (microfone → PCM 16 kHz)
  db/         db.ts (Dexie), entries.ts (registros e fotos)
  screens/    Setup, Today, History, Insights, Goals
  components/ BottomNav, EntryCard, ProgressBar
```

## Privacidade

Nenhum dado de saúde sai do aparelho. A internet só é usada uma vez, para baixar o app e os modelos de IA. O app não substitui orientação médica.
