![Diário de Saúde: fale do seu dia, o app registra, cruza os dados e orienta hábitos mais saudáveis](public/thumbnail.png)

[![Licença CC BY-NC-SA 4.0](assets/selos/licenca-cc-by-nc-sa-4.0.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Aplicativo que acompanha os registros diários da pessoa para manter seus objetivos alinhados.

**Abrir o app:** https://meusestudos.github.io/DiarioSaude/

> [!IMPORTANT]
> **🔒 Onde os dados cadastrados são salvos:** só no navegador do aparelho onde você usa o app, num banco **IndexedDB** chamado `saude`. **Não existe servidor nem nuvem:** nada é enviado para a internet, e o áudio nunca é gravado. Outro navegador ou outro celular não enxerga os mesmos dados, e limpar os dados do site, desinstalar o app ou usar aba anônima apaga tudo. Faça backup pelo botão de exportar na aba Histórico. Detalhes em [Onde ficam os seus dados](#onde-ficam-os-seus-dados).
>
> O app mostra esse mesmo aviso na tela inicial (configuração e aba Hoje).

**Diário de Saúde** é um PWA mobile-first que funciona **100% offline** depois de instalado. Com o app aberto, a pessoa só fala naturalmente, sem tocar em nada; a voz é transcrita no próprio aparelho por um único modelo aberto (Whisper Base), vira dados estruturados (comida, sintomas, humor, sono, atividades, água, peso) e fica guardada só no dispositivo (IndexedDB). Cada condição monitorada (ex.: herpes, candidíase) tem um check diário de sim/não, cruzado com a alimentação e a rotina; quando faltam registros, o app explica por que a constância melhora as orientações.

## Sumário

- [O que o app faz](#o-que-o-app-faz)
- [Stack](#stack)
- [Rodando no computador](#rodando-no-computador)
- [Como funciona por dentro](#como-funciona-por-dentro)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Onde ficam os seus dados](#onde-ficam-os-seus-dados)
- [Manutenção manual (guia rápido)](#manutenção-manual-guia-rápido)
- [Publicação no GitHub Pages](#publicação-no-github-pages)
- [Imagem de compartilhamento (thumbnail)](#imagem-de-compartilhamento-thumbnail)
- [Privacidade](#privacidade)
- [Licença](#licença)

Documentos de apoio:

- Voz sem toque e check diário: [docs/VOZ-E-CHECK-DIARIO.md](docs/VOZ-E-CHECK-DIARIO.md)
- Orientações de hábitos e aba Guia: [docs/ORIENTACOES.md](docs/ORIENTACOES.md)
- Análise técnica original da Fase 1 (histórico; parte dela foi substituída): [docs/ARQUITETURA.md](docs/ARQUITETURA.md)

## O que o app faz

| Aba | O que tem | Arquivo |
| --- | --- | --- |
| **Configuração** (só na 1ª vez) | Explica a escuta e a privacidade, baixa o modelo de voz (~80 MB) e pede o microfone. Dá para pular e usar só digitação. | `src/screens/Setup.tsx` |
| **Hoje** | Aviso de onde os dados ficam, faixa da escuta automática, orientações do dia, lembretes, check diário das condições, campo de texto com foto e os registros de hoje. | `src/screens/Today.tsx` |
| **Histórico** | Registros agrupados por dia e botão de exportar o backup em JSON. | `src/screens/History.tsx` |
| **Insights** | Possíveis gatilhos de sintomas, análise de cada condição do check diário e andamento dos objetivos. | `src/screens/Insights.tsx` |
| **Objetivos** | Objetivos (perder peso, ganhar massa, dormir melhor, reduzir um sintoma, mais atividade, beber água, livre), condições monitoradas e "Minhas medidas". | `src/screens/Goals.tsx` |
| **Guia** | Base de referências de hábitos que alimenta as orientações: ligar/desligar, criar, editar, importar e exportar. | `src/screens/Guide.tsx` |

## Stack

React 19 · Vite 8 · TypeScript 7 · vite-plugin-pwa (Workbox) · Dexie.js 4 (IndexedDB) · Transformers.js 4 (Whisper Base, único modelo de IA) · Vitest (testes) · fake-indexeddb (banco falso nos testes)

## Rodando no computador

Requisito: **Node.js 22** (a mesma versão usada no GitHub Actions).

```bash
npm install
npm run dev        # servidor de desenvolvimento em http://localhost:5173
npm test           # testes unitários (extração, detector de fala, checks, correlações, orientações, captura)
npm run typecheck  # só checa os tipos do TypeScript
npm run build      # checa os tipos e gera dist/ com o Service Worker
npm run preview    # serve o dist/ (o Service Worker e o modo offline só funcionam no build)
```

O microfone e o Service Worker exigem HTTPS ou `localhost`. Para testar no celular na mesma rede, use `npm run build && npx vite preview --host` atrás de um túnel HTTPS.

O arquivo `.npmrc` pula o download do `onnxruntime-node` (~400 MB de binários que só serviriam para rodar IA no Node). O app roda a IA no navegador, então isso não faz falta e evita que o `npm ci` falhe por tempo esgotado.

## Como funciona por dentro

```
microfone ─► src/audio/handsfree.ts (escuta contínua, 16 kHz mono)
          ─► src/audio/vad.ts (detector de fala: só trechos com voz seguem; o resto é descartado)
          ─► src/ai/stt.worker.ts (Whisper Base no Web Worker, WebGPU ou WASM)
          ─► src/voice/capture.ts (descarta ruído e conversa sem relação com saúde)
          ─► src/ai/extract.ts (regras em português: comida, sintomas, humor, sono, água, peso…)
          ─► src/db/*.ts (grava no IndexedDB "saude")
          ─► src/analysis/*.ts e src/guidance/engine.ts (correlações, objetivos, lembretes, orientações)
          ─► telas em src/screens/
```

- **Texto digitado** entra direto em `captureText` (sempre é salvo, porque a pessoa quis registrar).
- **Fatores**: cada registro vira chaves normalizadas (`food:cafe`, `symptom:dor de cabeca`, `mood:estressado`, `activity:corrida`, `sleep:pouco`, `water:pouca`), usadas nas correlações e nas orientações (`toFactors` em `src/ai/extract.ts`).
- **Correlações** (`src/analysis/correlations.ts`): para cada sintoma, compara a frequência de cada fator no dia do sintoma e no dia anterior com os demais dias ("lift" com suavização). Só mostra a partir de 2 episódios e lift ≥ 1,5. Nas condições do check diário, compara o início de cada crise com os dias marcados "não".
- **Orientações** (`src/guidance/engine.ts`): quando um registro "bate" com o gatilho de uma referência da aba Guia, aparece um cartão com o porquê e o que fazer. É só regra, sem IA.
- **Atualização do app**: o Service Worker é registrado em `src/pwa.ts` e só atualiza quando a pessoa toca em "Atualizar".

## Estrutura de pastas

```
.github/workflows/  ci.yml (testes e build em cada PR), deploy.yml (publica no GitHub Pages a cada push na main)
docs/               documentação de apoio; docs/assets/thumbnail.html é a fonte da imagem de compartilhamento
assets/selos/       selo da licença (usado no README e no rodapé do app)
public/             arquivos copiados como estão: thumbnail.png e icons/ (SVG e PNG do app instalado)
index.html          página base, tags de compartilhamento (og:*) e ícones
vite.config.ts      caminho base, manifest do PWA e regras do Service Worker (Workbox)
src/
  main.tsx          ponto de entrada (monta o React)
  App.tsx           decide entre a configuração e as abas; banners de atualização/escuta/offline
  pwa.ts            registro do Service Worker
  useModels.ts      estado do modelo de voz (carrega do cache a cada abertura)
  types.ts          tipos de todos os dados (Entry, Goal, Condition, DailyCheck, Guideline, Profile…)
  styles.css        todo o visual (cores em variáveis no topo, com modo escuro)
  ai/         models.ts (qual modelo), stt.ts + stt.worker.ts (Whisper), extract.ts (regras PT-BR), pipeline.ts
  audio/      handsfree.ts (escuta contínua → 16 kHz), vad.ts (detector de fala)
  voice/      capture.ts (o que vira registro), useHandsFree.ts (liga a escuta ao Whisper)
  db/         db.ts (Dexie, tabelas e backup), entries.ts (registros e fotos), checks.ts (condições e check diário), guidelines.ts (referências)
  analysis/   correlations.ts (gatilhos e análise por condição), conditions.ts (sugestões e detecção na fala), adherence.ts (lembretes), goals.ts (avaliação de objetivos)
  guidance/   engine.ts (motor de orientações), seed.ts (referências de base), importer.ts (importar/exportar texto e JSON)
  screens/    Setup, Today, History, Insights, Goals, Guide
  components/ BottomNav, DataLocation, Footer, EntryCard, ProgressBar, ListeningBar, DailyChecks, Nudges, Guidance, ProfileForm
```

Os testes ficam ao lado do código, com o final `.test.ts`.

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

## Manutenção manual (guia rápido)

Depois de qualquer mudança, rode `npm test` e `npm run build`. Se os dois passarem, pode publicar.

| Quero… | Onde mexer |
| --- | --- |
| Ensinar uma palavra nova de comida, sintoma, humor ou atividade | Dicionários `FOODS`, `SYMPTOMS`, `MOODS` e `ACTIVITIES` em `src/ai/extract.ts`. A chave é o nome canônico; a lista são as formas de falar, **sem acento e em minúsculas**. Para mostrar o nome com acento na tela, some em `DISPLAY` no mesmo arquivo. Acrescente um caso em `src/ai/extract.test.ts`. |
| Mudar como o app entende sono, água ou peso | Expressões regulares em `extractHeuristic` (`src/ai/extract.ts`). |
| Ignorar uma frase que o Whisper "inventa" no silêncio | Lista `HALLUCINATIONS` em `src/voice/capture.ts`. |
| Sugerir uma condição nova no check diário | `CONDITION_PRESETS` em `src/analysis/conditions.ts` (nome + formas de falar, sem acento). |
| Mudar as referências que vêm com o app (aba Guia) | `SEED_GUIDELINES` em `src/guidance/seed.ts`, e **aumente `SEED_VERSION`** para o app reescrever as referências de base em quem já usa. As criadas ou importadas pela pessoa não são tocadas. Formato de importação em `src/guidance/importer.ts` e em [docs/ORIENTACOES.md](docs/ORIENTACOES.md). |
| Ajustar a sensibilidade das correlações | Valores padrão em `findTriggers` (`windowDays`, `minEpisodes`, `minHits`, `minLift`) em `src/analysis/correlations.ts`. |
| Ajustar o detector de fala (ambiente barulhento, cortes) | Opções no topo de `src/audio/vad.ts` (cada uma está comentada). |
| Trocar o modelo de voz | `STT_MODEL` em `src/ai/models.ts` (precisa ser um modelo Whisper em ONNX do Hugging Face). |
| Criar uma aba nova | Some o id em `Tab` e um item em `TABS` em `src/components/BottomNav.tsx`, e a tela em `src/App.tsx`. |
| Criar ou alterar uma tabela do banco | Nova `this.version(N).stores({...})` em `src/db/db.ts`. Nunca edite uma versão antiga, e não troque o nome do banco (`saude`): os dados de quem já usa sumiriam. |
| Mudar cores e visual | Variáveis no topo de `src/styles.css` (claro e escuro). |
| Mudar nome, ícones ou cor do app instalado | `manifest` em `vite.config.ts` e arquivos em `public/icons/`. |
| Mudar o texto do aviso de dados | `src/components/DataLocation.tsx` e o aviso no topo deste README (mantenha os dois iguais). |
| Mudar o rodapé ou a licença | `src/components/Footer.tsx`, `assets/selos/`, a seção [Licença](#licença), o arquivo `LICENSE.md` e o campo `license` do `package.json`. |

## Publicação no GitHub Pages

O workflow `.github/workflows/deploy.yml` roda os testes, gera o build e publica no GitHub Pages a cada push na `main` (ou manualmente, em **Actions → Deploy no GitHub Pages → Run workflow**).

- Em **Settings → Pages → Source**, deixe **GitHub Actions**. Com "Deploy from a branch", o GitHub publica o código-fonte cru por cima e o app não abre.
- O caminho base é ajustado automaticamente para `/<nome-do-repositório>/` (hoje `/DiarioSaude/`, com D e S maiúsculos: o GitHub Pages diferencia maiúsculas de minúsculas no caminho).
- Se o repositório mudar de nome, o endereço do app muda junto e o antigo para de funcionar. Atualize o link no topo deste README e os endereços absolutos do `index.html` (veja a próxima seção). Quem já instalou precisa reinstalar pelo link novo; os dados continuam no aparelho, porque o domínio (`meusestudos.github.io`) é o mesmo.

## Imagem de compartilhamento (thumbnail)

A imagem `public/thumbnail.png` (1280×640, PNG) aparece no topo deste README, ao compartilhar o link do app (WhatsApp, redes sociais, e-mail) e na tela de instalação do PWA.

- As tags ficam no `<head>` do `index.html`: `og:title`, `og:description`, `og:url`, `og:image` (com largura, altura, tipo e texto alternativo) e as equivalentes `twitter:*`. As redes exigem **endereço absoluto**, por isso aparece `https://meusestudos.github.io/DiarioSaude/` escrito por extenso.
- Para editar a imagem, altere `docs/assets/thumbnail.html`, abra no navegador em 1280×640, tire um print e salve por cima de `public/thumbnail.png`. Mantenha abaixo de 300 KB (limite do WhatsApp).
- WhatsApp e redes guardam a prévia em cache. Depois de trocar a imagem, use o [Sharing Debugger do Facebook](https://developers.facebook.com/tools/debug/) para forçar a atualização.
- Para usar a mesma imagem como prévia do repositório no GitHub, envie o arquivo em **Settings → General → Social preview**.

## Privacidade

Nenhum dado de saúde nem áudio sai do aparelho; o áudio nem é gravado. A escuta só acontece com o app aberto na tela e pode ser pausada a qualquer momento. A internet só é usada uma vez, para baixar o app e o modelo de voz. As correlações e orientações são observações e conteúdo educativo a partir dos seus registros e das suas referências, não diagnóstico; o app não substitui orientação médica.

## Licença

Copyright © 2026 Marina Micas Jardim | marinamicas

Este projeto está licenciado sob a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0).

- ✅ **Compartilhar e adaptar:** você pode copiar, redistribuir e criar modificações a partir deste código.
- 📌 **Dar os devidos créditos:** atribua a autoria a Marina Micas Jardim | marinamicas, indique se houve alterações e inclua um link para https://github.com/meusestudos/DiarioSaude.
- 🚫 **Uso não comercial:** não é permitido usar este material ou suas modificações para fins comerciais.
- 🔄 **Compartilha igual:** modificações devem ser distribuídas sob esta mesma licença.

Consulte o arquivo [LICENSE](./LICENSE.md) ou o [texto oficial da licença](https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode).

As bibliotecas e o modelo Whisper usados pelo app seguem as suas próprias licenças.

O rodapé de todas as telas do app mostra "© 2026 Desenvolvido por Marina Micas Jardim." e, na linha de baixo, o selo da licença, que leva ao texto da licença (`src/components/Footer.tsx`). O selo é o arquivo `assets/selos/licenca-cc-by-nc-sa-4.0.svg`, o mesmo usado no topo deste README; o Vite o empacota junto com o app, então ele aparece também offline.
