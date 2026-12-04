# Fase 1: Análise técnica e arquitetura

> **Atualização:** o app passou a usar um único modelo de IA (Whisper Base), com escuta contínua sem toque, e o LLM opcional via WebLLM foi removido. Veja [VOZ-E-CHECK-DIARIO.md](VOZ-E-CHECK-DIARIO.md). Este documento fica como registro da análise original.

> Diário de Saúde: PWA mobile-first, 100% offline após instalado, com voz e IA rodando no aparelho.
> Números de tamanho e memória são aproximados (versões de dez/2026) e devem ser confirmados no benchmark da Fase 2 com áudios reais.

## Resumo das decisões

| Tema | Decisão |
|---|---|
| Voz → texto | **Whisper via Transformers.js** (ONNX Runtime Web), modelo **whisper-base** por padrão; tiny para aparelhos fracos, small com WebGPU |
| IA de texto | **Híbrida**: regras + estatística local (sempre) e **LLM pequeno via WebLLM** (opcional, só com WebGPU). Padrão: **Qwen2.5 1.5B**; leve: **Qwen2.5 0.5B / Llama 3.2 1B** |
| Front-end | **React 19 + Vite + TypeScript + vite-plugin-pwa (Workbox)** |
| Dados | **IndexedDB com Dexie.js** (registros, objetivos, fotos como Blob) |
| Modelos | Cache API gerenciado pelas próprias bibliotecas (Transformers.js e WebLLM) |
| Offline | Service Worker com precache do app shell, workers de IA e runtime ONNX (WASM) |

---

## 1. Vosk × Whisper para transcrição offline no navegador

| Critério | Vosk (vosk-browser, WASM) | Whisper (Transformers.js, WASM/WebGPU) |
|---|---|---|
| Modelo PT-BR viável no navegador | `vosk-model-small-pt-0.3` (~31 MB). O modelo grande (~1,6 GB) é inviável no navegador | tiny ~45 MB, **base ~80 MB**, small ~250 MB (quantizados, multilíngues) |
| RAM em celular intermediário | Baixa (~100–200 MB) | tiny ~200 MB, base ~300–500 MB, small ~0,8–1 GB |
| Bateria | Baixa e constante durante a fala | Pico curto de CPU/GPU ao terminar a gravação; com WebGPU é rápido |
| Precisão em PT-BR | Razoável para frases simples; cai em fala espontânea, nomes de alimentos e números; sem pontuação | Português é um dos idiomas mais fortes do Whisper; base/small lidam bem com fala livre, já entregam pontuação e números |
| Tempo real | Sim, streaming palavra a palavra | Não nativo: transcreve depois que a pessoa para de falar (~1–4 s para 30 s de áudio com base) |
| Integração PWA | Biblioteca `vosk-browser` sem manutenção ativa; modelo .tar.gz carregado e guardado manualmente | Transformers.js mantido pela Hugging Face; baixa, guarda no Cache API e carrega offline sozinho; fallback automático WebGPU → WASM |
| Ecossistema | Estagnado | Ativo (Transformers.js v4, modelos ONNX da `onnx-community`) |

**Recomendação: Whisper (base) via Transformers.js.** O caso de uso é um relato livre de 15–60 s, então streaming em tempo real não é essencial; precisão em fala natural e em termos de comida e sintomas é o que define a qualidade dos dados. O app detecta o aparelho e sugere tiny (≤3 GB RAM, sem WebGPU), base (padrão) ou small (WebGPU forte).

Para dar feedback durante a fala, a tela mostra o nível do microfone (animação) e, numa fase posterior, pode exibir uma transcrição parcial a cada ~5 s.

## 2. LLMs/SLMs gratuitos e leves para rodar offline

Rodar um LLM no celular é possível, mas pesado. Por isso a arquitetura é **híbrida em 3 camadas**, e o app funciona completo mesmo sem LLM:

1. **Regras (sempre ativas, 0 MB).** Dicionário PT-BR de alimentos, sintomas (com intensidade e negação: "não tive dor"), humor, atividades, sono, água e peso. Transforma o texto em JSON instantaneamente. Arquivo: `src/ai/extract.ts`.
2. **Estatística local (sempre ativa).** Motor de correlação que compara a frequência de cada fator nas 24–48 h antes de um sintoma com os demais dias (lift com suavização) e avaliação de objetivos por regras. Os números vêm daqui, nunca do LLM. Arquivos: `src/analysis/*.ts`.
3. **LLM local (opcional, WebGPU).** Refina a extração (JSON com schema garantido pelo WebLLM) e redige a análise semanal em linguagem acolhedora a partir dos fatos calculados.

| Modelo (WebLLM, q4f16) | Memória de GPU* | Download aprox. | Uso indicado |
|---|---|---|---|
| SmolLM2 360M | ~380 MB | ~250 MB | Só extração simples; PT-BR fraco |
| Gemma 3 1B | ~710 MB | ~0,7 GB | Leve, bom multilíngue |
| Llama 3.2 1B Instruct | ~880 MB | ~0,7 GB | Leve, segue instruções bem |
| Qwen2.5 0.5B Instruct | ~945 MB | ~0,4 GB | **Leve**: bom em JSON |
| **Qwen2.5 1.5B Instruct** | ~1,6 GB | ~1 GB | **Recomendado**: melhor equilíbrio JSON + PT-BR |
| Qwen3 1.7B | ~2 GB | ~1,1 GB | Mais capaz; desktop ou celular topo |
| Qwen3.5 2B / Gemma 4 E2B | 2,2–3,4 GB | 1,3–2 GB | Só desktop |

\* Valores de `vram_required_MB` do catálogo do WebLLM 0.2.89.

**Requisitos:** WebGPU (Chrome/Edge 113+ no desktop e Android; Safari 26+ no iOS/macOS). Sem WebGPU, o app oculta o assistente e segue com as camadas 1 e 2. Alternativas avaliadas: **MediaPipe LLM Inference** (Gemma, bom desempenho, mas catálogo restrito e licença Gemma) e **Transformers.js text-generation** (funciona em WASM sem GPU, porém lento demais em celular para gerar texto longo). WebLLM foi escolhido pelo catálogo amplo, API compatível com OpenAI e saída JSON com schema.

Guardas de segurança: o prompt proíbe diagnósticos e manda procurar um profissional em casos persistentes; o LLM só recebe fatos já calculados, o que reduz alucinação de correlações.

## 3. Arquitetura do PWA

```
UI (React) ──► Today / History / Insights / Goals / Setup
   │
   ├── audio/recorder.ts ── MediaRecorder → PCM 16 kHz mono
   ├── ai/stt.ts ─────────► Web Worker: stt.worker.ts (Whisper, Transformers.js, WebGPU|WASM)
   ├── ai/pipeline.ts ────► regras (extract.ts) + LLM opcional (ai/llm.ts → llm.worker.ts, WebLLM)
   ├── analysis/ ─────────► correlações e objetivos (determinístico)
   └── db/ (Dexie) ───────► IndexedDB "saude": entries, photos, goals, settings

Service Worker (Workbox) ─► precache: HTML/JS/CSS/ícones + workers + ort-wasm (.wasm)
Cache API (das libs) ─────► pesos do Whisper ("transformers-cache") e do LLM ("webllm/*")
```

### Stack
- **React 19 + Vite 8 + TypeScript**: ecossistema grande, build rápido, workers ES nativos (`new Worker(new URL(...))`). Next.js/SvelteKit não agregam nada num app 100% cliente e offline.
- **vite-plugin-pwa (Workbox)**: gera manifest e Service Worker com precache versionado.
- **Dexie.js 4**: API simples sobre IndexedDB, índices multiEntry e `useLiveQuery` (a UI reage sozinha a mudanças no banco).

### Armazenamento local (IndexedDB via Dexie)

| Tabela | Índices | Conteúdo |
|---|---|---|
| `entries` | `id, createdAt, day, *factors` | transcrição, JSON extraído, fatores normalizados (`food:cafe`, `symptom:enxaqueca`, `sleep:pouco`), fotos ligadas |
| `photos` | `id, entryId, day, createdAt` | Blob comprimido (WebP ou JPEG, até 1280 px) + miniatura 240 px |
| `goals` | `id, status, createdAt` | tipo, meta numérica, sintoma alvo, status |
| `settings` | `key` | modelos escolhidos, setup concluído |

- O índice `*factors` permite buscar "todos os dias com café" sem varrer a tabela e alimenta o motor de correlação.
- **Fotos como Blob no IndexedDB** (e não OPFS): ficam na mesma transação do registro (apagar o registro apaga as fotos), funcionam em todos os navegadores, e a compressão deixa cada foto em ~150–300 KB. OPFS fica como opção futura se o volume crescer muito.
- **Persistência**: no setup o app chama `navigator.storage.persist()` para o navegador não apagar dados por falta de espaço. No iOS, o PWA instalado na tela inicial não sofre a limpeza de 7 dias do Safari.
- **Backup**: exportação JSON na aba Histórico (o dado só existe no aparelho; perder o celular = perder o diário).

### Estratégia de Service Worker e cache
1. **Precache (Workbox)**: app shell + `stt.worker` + `llm.worker` + `ort-wasm-simd-threaded.asyncify.wasm` (~27 MB, ~7 MB com gzip). Tudo é versionado junto: depois de uma atualização, o app continua offline.
2. **Modelos fora do Service Worker**: os pesos (80 MB a 1 GB) são baixados na tela de configuração e guardados pelas próprias bibliotecas no Cache API. Passar pelo Service Worker duplicaria gigabytes.
3. **Atualização com consentimento** (`registerType: 'prompt'`): aparece um aviso "Nova versão disponível", para não recarregar no meio de uma gravação.
4. **Fallback de navegação** para `index.html`: qualquer rota abre offline.
5. **Sem CDN em tempo de execução**: o binário do ONNX Runtime é empacotado pelo Vite, sem buscar no jsDelivr.

> Observação: multithread do WASM exige cabeçalhos COOP/COEP (isolamento de origem). O GitHub Pages não permite configurar cabeçalhos, então o ONNX roda em 1 thread no modo WASM; com WebGPU isso não importa. Se a transcrição em CPU ficar lenta, hospedar no Cloudflare Pages/Netlify com esses cabeçalhos.

## 4. Telas e fluxo do usuário

1. **Configuração inicial** (1ª abertura): explica a privacidade, detecta WebGPU e memória, recomenda modelos, mostra o tamanho total e a barra de progresso do download; permite "Pular" e usar só texto.
2. **Hoje**: botão de microfone grande no centro (alcance do polegar), animação pelo nível da voz, estados "Ouvindo…", "Transcrevendo no aparelho…" e "Organizando…"; campo de texto e câmera como alternativas; cartões do dia com chips (sintoma, comida, humor, atividade, sono).
3. **Histórico**: registros por dia, miniaturas das fotos, exportar backup.
4. **Insights**: possíveis gatilhos ("vinho antes de enxaqueca: 4 de 4 episódios, 3,5x mais que nos outros dias") com aviso de que correlação não é causa; situação de cada objetivo com tendência e ações; botão "Gerar análise da semana" (LLM).
5. **Objetivos**: emagrecer, ganhar massa, dormir melhor, reduzir um sintoma, exercitar-se mais, beber água ou livre, com meta numérica.

## 5. Plano de desenvolvimento em fases

| Fase | Entrega |
|---|---|
| **1. Arquitetura + esqueleto (esta PR)** | Projeto Vite/React/PWA, banco Dexie, Whisper em worker, extração por regras, correlações, objetivos, WebLLM opcional, 5 telas, testes unitários |
| 2. Voz de verdade | Benchmark com 20–30 áudios PT-BR reais (tiny/base/small × WASM/WebGPU, 3 aparelhos); revisar/editar o texto antes de salvar; transcrição parcial durante a fala |
| 3. Dados mais ricos | Editar chips do registro; tipo de foto (refeição/sintoma/progresso); horário das refeições; dicionário ampliado (ou aprendido com correções da pessoa) |
| 4. Insights e objetivos | Gráficos (sono, peso, sintomas), janela de gatilho configurável, lembretes locais, análise semanal automática |
| 5. Polimento | Acessibilidade (WCAG AA), modo escuro revisado, ícones PNG para lojas, backup criptografado com fotos, importação |
| 6. Publicação | Deploy (GitHub Pages ou Cloudflare Pages com COOP/COEP), testes em Android/iOS, Lighthouse PWA |
