# DiarioSaude

![Diário de Saúde: fale do seu dia, o app registra, cruza os dados e orienta hábitos mais saudáveis](public/thumbnail.png)

Aplicativo que acompanha os registros diários da pessoa para manter seus objetivos alinhados.

**Abrir o app:** https://meusestudos.github.io/DiarioSaude/

> [!IMPORTANT]
> **🔒 Onde os dados cadastrados são salvos:** só no navegador do aparelho onde você usa o app, num banco **IndexedDB** chamado `saude`. **Não existe servidor nem nuvem:** nada é enviado para a internet, e o áudio nunca é gravado. Outro navegador ou outro celular não enxerga os mesmos dados, e limpar os dados do site, desinstalar o app ou usar aba anônima apaga tudo. Faça backup pelo botão de exportar na aba Histórico. Detalhes em [Onde ficam os seus dados](#onde-ficam-os-seus-dados).
>
> O app mostra esse mesmo aviso na tela inicial (configuração e aba Hoje).

**Diário de Saúde** é um PWA mobile-first que funciona **100% offline** depois de instalado. Com o app aberto, a pessoa só fala naturalmente, sem tocar em nada; a voz é transcrita no próprio aparelho por um único modelo aberto (Whisper Base), vira dados estruturados (comida, sintomas, humor, sono, atividades) e fica guardada só no dispositivo (IndexedDB). Cada condição monitorada (ex.: herpes, candidíase) tem um check diário de sim/não, cruzado com a alimentação e a rotina; quando faltam registros, o app explica por que a constância melhora as orientações.

- Voz sem toque e check diário: [docs/VOZ-E-CHECK-DIARIO.md](docs/VOZ-E-CHECK-DIARIO.md)
- Arquitetura e decisões técnicas (Fase 1): [docs/ARQUITETURA.md](docs/ARQUITETURA.md)
- Orientações de hábitos e aba Guia: [docs/ORIENTACOES.md](docs/ORIENTACOES.md)

## Stack

React 19 · Vite 8 · TypeScript · vite-plugin-pwa (Workbox) · Dexie.js (IndexedDB) · Transformers.js (Whisper Base, único modelo de IA)

## Rodando

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # testes unitários (extração, detector de fala, checks, correlações, orientações)
npm run build     # gera dist/ com Service Worker
npm run preview   # testa o build (o Service Worker só funciona no build)
```

O microfone e o Service Worker exigem HTTPS ou `localhost`. Para testar no celular na mesma rede, use `npm run build && npx vite preview --host` atrás de um túnel HTTPS.

## Publicação

A imagem de pré-visualização (`public/thumbnail.png`, 1280×640) aparece no topo deste README, ao compartilhar o link do app (tags `og:image` no `index.html`) e na tela de instalação do PWA. Para usá-la também como prévia do repositório no GitHub, envie o mesmo arquivo em **Settings → General → Social preview**.


O workflow `.github/workflows/deploy.yml` publica no GitHub Pages a cada push na `main`. Ative em **Settings → Pages → Source: GitHub Actions**. O caminho base é ajustado automaticamente para `/<nome-do-repositório>/` (hoje `/DiarioSaude/`, com D e S maiúsculos: o GitHub Pages diferencia maiúsculas de minúsculas no caminho).

## Estrutura

```
src/
  ai/         extract.ts (regras PT-BR), stt.worker.ts (Whisper), pipeline.ts, models.ts
  analysis/   correlations.ts (gatilhos e análise por condição), conditions.ts, adherence.ts (lembretes), goals.ts
  audio/      vad.ts (detector de fala), handsfree.ts (escuta contínua → 16 kHz)
  voice/      capture.ts (o que vira registro), useHandsFree.ts
  db/         db.ts (Dexie), entries.ts (registros e fotos), checks.ts (condições e check diário), guidelines.ts (referências)
  guidance/   engine.ts (motor de orientações), seed.ts (referências de base), importer.ts (importar/exportar texto e JSON)
  screens/    Setup, Today, History, Insights, Goals, Guide
  components/ BottomNav, EntryCard, ProgressBar, ListeningBar, DailyChecks, Nudges, Guidance
```

## Onde ficam os seus dados

Todos os registros do dia a dia ficam **só no navegador do aparelho onde você usa o app**, num banco **IndexedDB** chamado `saude` (criado com a biblioteca Dexie em [`src/db/db.ts`](src/db/db.ts)). Não existe servidor nem nuvem: nada é enviado para a internet.

| Tabela (IndexedDB `saude`) | O que guarda | Código |
| --- | --- | --- |
| `entries` | Cada registro: texto falado/digitado, data e hora, dia (`AAAA-MM-DD`), dados extraídos (comida, sintomas, humor, atividades, sono, água, peso) e os fatores usados nas análises | `src/db/entries.ts` |
| `photos` | Fotos dos registros (imagem comprimida + miniatura), ligadas ao registro e ao dia | `src/db/entries.ts` |
| `goals` | Objetivos (tipo, meta numérica, status) | `src/screens/Goals.tsx` |
| `conditions` | Condições acompanhadas no check diário (ex.: herpes, candidíase) | `src/db/checks.ts` |
| `checks` | Resposta do check diário (teve/não teve), uma por condição por dia | `src/db/checks.ts` |
| `guidelines` | Referências de hábitos da aba **Guia** (as que vêm com o app e as que você cria ou importa) | `src/db/guidelines.ts` |
| `settings` | Preferências: `setupDone`, `voiceEnabled`, `sttDevice`, `nudgesDismissed`, `guidanceDismissed`, `guidelinesSeedVersion`, e `perfil` (suas medidas: idade, altura, peso, % de gordura, cintura, quadril) | `src/db/db.ts`, `src/components/ProfileForm.tsx` |

Outros lugares no navegador:

- **Cache API `transformers-cache`**: o modelo de voz Whisper (~80 MB), baixado uma vez.
- **Cache do Service Worker (Workbox)**: os arquivos do próprio app, para abrir sem internet.
- O **áudio nunca é gravado**: só o texto transcrito vira registro.

**Como ver os dados:** no Chrome/Edge do computador, abra o app, aperte F12 → aba *Application* (Aplicativo) → *IndexedDB* → `saude`. No Firefox: F12 → *Armazenamento* → *IndexedDB*.

**Backup:** na aba **Histórico**, o botão de exportar baixa um JSON com registros, objetivos, condições, checks e referências (sem as fotos). Na aba **Guia**, dá para exportar só as referências em JSON ou em texto.

**Cuidados:** os dados ficam presos àquele navegador naquele aparelho. Limpar os dados do site, desinstalar o PWA ou usar aba anônima apaga tudo; outro navegador ou outro celular não enxerga os mesmos registros. O app pede ao navegador armazenamento persistente (`navigator.storage.persist()`) para reduzir o risco de limpeza automática, mas faça backups de vez em quando.

**Mudar a estrutura:** para criar ou alterar uma tabela, adicione uma nova `this.version(N).stores({...})` em `src/db/db.ts` (nunca edite uma versão antiga, para não perder dados de quem já usa o app).

## Privacidade

Nenhum dado de saúde nem áudio sai do aparelho; o áudio nem é gravado. A escuta só acontece com o app aberto na tela e pode ser pausada a qualquer momento. A internet só é usada uma vez, para baixar o app e o modelo de voz. As correlações e orientações são observações e conteúdo educativo a partir dos seus registros e das suas referências, não diagnóstico; o app não substitui orientação médica.
