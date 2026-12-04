# saude

Aplicativo que acompanha os registros diários da pessoa para manter seus objetivos alinhados.

**Diário de Saúde** é um PWA mobile-first que funciona **100% offline** depois de instalado. Com o app aberto, a pessoa só fala naturalmente, sem tocar em nada; a voz é transcrita no próprio aparelho por um único modelo aberto (Whisper Base), vira dados estruturados (comida, sintomas, humor, sono, atividades) e fica guardada só no dispositivo (IndexedDB). Cada condição monitorada (ex.: herpes, candidíase) tem um check diário de sim/não, cruzado com a alimentação e a rotina; quando faltam registros, o app explica por que a constância melhora as orientações.

- Voz sem toque e check diário: [docs/VOZ-E-CHECK-DIARIO.md](docs/VOZ-E-CHECK-DIARIO.md)
- Arquitetura e decisões técnicas (Fase 1): [docs/ARQUITETURA.md](docs/ARQUITETURA.md)

## Stack

React 19 · Vite 8 · TypeScript · vite-plugin-pwa (Workbox) · Dexie.js (IndexedDB) · Transformers.js (Whisper Base, único modelo de IA)

## Rodando

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # testes unitários (extração, detector de fala, checks, correlações)
npm run build     # gera dist/ com Service Worker
npm run preview   # testa o build (o Service Worker só funciona no build)
```

O microfone e o Service Worker exigem HTTPS ou `localhost`. Para testar no celular na mesma rede, use `npm run build && npx vite preview --host` atrás de um túnel HTTPS.

## Publicação

O workflow `.github/workflows/deploy.yml` publica no GitHub Pages a cada push na `main`. Ative em **Settings → Pages → Source: GitHub Actions**. O caminho base é ajustado automaticamente para `/<nome-do-repositório>/`.

## Estrutura

```
src/
  ai/         extract.ts (regras PT-BR), stt.worker.ts (Whisper), pipeline.ts, models.ts
  analysis/   correlations.ts (gatilhos e análise por condição), conditions.ts, adherence.ts (lembretes), goals.ts
  audio/      vad.ts (detector de fala), handsfree.ts (escuta contínua → 16 kHz)
  voice/      capture.ts (o que vira registro), useHandsFree.ts
  db/         db.ts (Dexie), entries.ts (registros e fotos), checks.ts (condições e check diário)
  screens/    Setup, Today, History, Insights, Goals
  components/ BottomNav, EntryCard, ProgressBar, ListeningBar, DailyChecks, Nudges
```

## Privacidade

Nenhum dado de saúde nem áudio sai do aparelho; o áudio nem é gravado. A escuta só acontece com o app aberto na tela e pode ser pausada a qualquer momento. A internet só é usada uma vez, para baixar o app e o modelo de voz. As correlações são observações dos seus registros, não diagnóstico; o app não substitui orientação médica.
