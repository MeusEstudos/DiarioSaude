# Voz sem toque e check diário de condições

> Evolução da Fase 1. Substitui a escolha de modelos (Whisper tiny/base/small + LLM opcional via WebLLM) por **um único modelo de voz** e adiciona o **check diário** das condições que a pessoa acompanha.

## 1. Um só modelo de voz, sem conexão e sem toque

| Peça | Escolha | Licença | Download | Por quê |
|---|---|---|---|---|
| Voz → texto | **Whisper Base** (`onnx-community/whisper-base`) via **Transformers.js** | MIT / Apache-2.0 | ~80 MB, uma vez | Português forte em fala livre (números, nomes de comida, pontuação); roda em CPU (WASM) em qualquer navegador moderno e acelera com WebGPU quando existe |
| Detectar quando a pessoa fala | **Detector por energia** próprio (`src/audio/vad.ts`) | código do app | 0 MB | Não é um segundo modelo: mede o volume da voz contra o ruído do ambiente, com piso adaptativo |
| Texto → dados | Regras PT-BR (`src/ai/extract.ts`) | código do app | 0 MB | Instantâneo e determinístico; não depende de GPU |

**O que saiu:** o WebLLM e os modelos Qwen/Llama. Eram opcionais, pediam WebGPU e 0,4–1 GB extras, e eram o ponto mais frágil para aparelhos simples e para conexão ruim. As análises e recomendações já vinham das regras e da estatística local, então nada de funcionalidade se perdeu além do texto "análise da semana" redigido pelo LLM.

**Alternativas avaliadas e descartadas:**
- *Vosk*: modelo PT-BR leve (~31 MB) e streaming, mas precisão baixa em fala espontânea e biblioteca web sem manutenção.
- *Modelos de fala ponta a ponta (ex.: Ultravox, Qwen2-Audio, Moshi)*: entendem áudio direto, mas pedem vários GB e GPU; inviáveis num celular dentro do navegador.
- *Silero VAD*: excelente detector de fala, mas seria um segundo modelo (e outro runtime ONNX) para baixar; o detector por energia resolve o caso de uso sem isso.

### Fluxo da escuta contínua

```
microfone (só com o app aberto e visível)
  → AudioWorklet (blocos de 2048 amostras)
  → EnergyVad: começa após ~120 ms de voz, termina após 1,2 s de silêncio, descarta < 0,6 s
  → reamostra para 16 kHz → Whisper (Web Worker)
  → filtro: frases "fantasmas" do Whisper ("Legendas pela comunidade Amara.org", "Obrigado.")
  → regras PT-BR: tem comida, sono, sintoma, humor, atividade, água, peso ou condição monitorada?
        sim → salva o registro e preenche o check do dia (fonte "voz")
        não → descarta (nem o texto é guardado)
```

### Privacidade da escuta sempre ligada

- O áudio nunca é gravado em disco nem sai do aparelho. Só o trecho de fala fica na memória até ser transcrito.
- Conversas sem relação com saúde são descartadas; a tela mostra "ouvi uma fala sem relação com saúde e não guardei nada".
- Cada anotação feita pela voz aparece na hora com **Desfazer**.
- O microfone só fica aberto com o app **em primeiro plano**: ao trocar de app ou bloquear a tela, é liberado (o indicador do sistema apaga). Em outras abas do app aparece a faixa "Escuta automática ligada · Pausar".
- **Pausar** fica salvo: nada é ouvido até a pessoa retomar.
- Limitação honesta: o microfone capta outras pessoas e a TV. A tela de configuração avisa para pausar em conversas privadas. Uma frase de outra pessoa com "herpes", por exemplo, pode marcar o check; por isso o check feito pela voz aparece como "entendido pela sua fala" e uma marcação manual nunca é sobrescrita pela voz.

### Limitações de plataforma

- Navegadores não permitem microfone com o PWA em segundo plano. "Sempre ligado" significa: sempre que o app estiver aberto na tela.
- Alguns navegadores só liberam áudio após um toque na página. Nesse caso a faixa pede "toque em qualquer lugar da tela" (uma vez por abertura).
- Em CPU (sem WebGPU), cada trecho de 10 s leva ~1–3 s para transcrever num celular intermediário; os trechos entram numa fila e não se perdem.

## 2. Check diário das condições monitoradas

- Em **Objetivos → O que eu monitoro**, a pessoa escolhe condições (sugestões: herpes, candidíase, enxaqueca, dor de cabeça, afta, crise de alergia, azia, intestino preso) ou digita outra. Criar o objetivo "Reduzir um sintoma" também adiciona a condição.
- Na aba **Hoje**, o card "Check de hoje" pergunta "Hoje teve herpes? Sim / Não" para cada uma.
- Pela voz: "a herpes voltou" marca **sim**; "hoje não tive candidíase" marca **não**.
- Banco: tabelas `conditions` e `checks` (Dexie v2). Um check por condição por dia (`id = condição|dia`).

## 3. Cruzamento com alimentação e rotina

`analyzeCondition` (`src/analysis/correlations.ts`) usa as respostas explícitas:

- **Episódio = início** de uma sequência de dias "sim". Uma crise de 5 dias conta 1 vez, e o que se compara é o que veio **antes dela começar** (janela de 2 dias + o próprio dia).
- **Comparação = dias marcados "não"**, e não os dias sem resposta (que são desconhecidos). Por isso marcar "não" importa.
- Mesmo cálculo de *lift* da Fase 1 (frequência antes dos episódios ÷ frequência antes dos dias "não", com suavização). Só mostra resultados com ≥ 2 episódios e ≥ 5 dias "não".
- Na aba **Insights**, cada condição tem um card "o que aparece antes", com cobertura do check e o aviso: são associações observadas nos registros, não diagnóstico nem prova de causa; episódios frequentes, intensos ou com mudança de padrão pedem um profissional de saúde.

## 4. Quando a pessoa deixa de registrar

`adherence` (`src/analysis/adherence.ts`) gera lembretes na aba **Hoje**:

| Situação | Lembrete |
|---|---|
| Algum dia dos últimos 7 sem check | "Ficaram alguns dias sem check" (ou "Faz N dias sem o check de herpes" a partir de 3), explicando que os dias sem sintoma são a base de comparação, com botões Sim/Não para preencher na hora até 3 dias por condição |
| Dias com sintoma sem registro de comida/rotina antes, ou 3 dias sem nenhum registro | "Conte também como está sua rotina": sem isso o app não tem o que cruzar |

"Agora não" esconde o lembrete até o dia seguinte. O tom é sempre de convite, sem culpa.

## Arquivos

```
src/audio/vad.ts            detector de fala por energia (+ testes)
src/audio/handsfree.ts      microfone → VAD → 16 kHz, pausa ao sair da tela
src/voice/capture.ts        filtro de ruído/alucinação, decide o que salvar, preenche checks (+ testes)
src/voice/useHandsFree.ts   liga escuta + Whisper + captura no nível do App
src/analysis/conditions.ts  sugestões e detecção de "teve / não teve" na fala
src/analysis/adherence.ts   percebe lacunas e monta os lembretes
src/db/checks.ts            condições e checks (Dexie v2)
src/components/ListeningBar.tsx, DailyChecks.tsx, Nudges.tsx
```
