# Orientações de hábitos e aba Guia

Quando você registra um hábito alimentar ou físico que foge das suas referências ou dos seus objetivos, a tela **Hoje** mostra um cartão de **Orientação** com o motivo, **o que fazer no lugar** e a fonte. "Entendi" esconde o cartão até o dia seguinte.

As orientações são **educativas**. Elas vêm das referências que estão no app; não são diagnóstico nem prescrição.

## Como funciona

1. Você fala ou escreve normalmente ("almocei pastel e refrigerante").
2. O extrator (`src/ai/extract.ts`) transforma o texto em fatores, ex.: `food:fritura`.
3. O motor (`src/guidance/engine.ts`) compara os registros de hoje com cada referência ativa:
   - **gatilho**: algum fator (`food:doce`), alguma palavra livre (`refrigerante`), uma medida (`sono_horas < 7`), fatores que precisam aparecer juntos (`symptom:febre` + treino) ou um horário mínimo (café depois das 15h);
   - **limite semanal** (opcional): só orienta se o hábito apareceu em mais de N dos últimos 7 dias, para não dar bronca por um deslize;
   - **objetivos** (opcional): a referência só vale se você tem um desses objetivos ativos.
4. Negações são respeitadas: "não tomei refrigerante" não dispara nada.

Tudo roda no aparelho, sem internet.

## Aba Guia

- Lista as referências por área (alimentação, atividade, sono, hidratação…), com liga/desliga.
- **+ Nova referência**: título, área, palavras que disparam, itens que o app reconhece, limite por semana, objetivos, por que, o que fazer e fonte.
- **Fazer minha versão**: copia uma referência do app para você ajustar (a original é desligada).
- **Importar**: cole texto ou escolha um arquivo `.md`, `.txt` ou `.json`.
- **Exportar**: baixa as referências em JSON (para backup ou levar a outro aparelho) ou em texto.

### Formato de texto para importar

Um bloco por referência, começando com `## Título`. Só o título e `orientação` são obrigatórios.

```
## Trocar pão branco no café da manhã
categoria: alimentacao
quando: pao branco, bisnaguinha
fatores: food:gluten
limite: 2 por semana
objetivos: perder_peso
por que: Pão branco tem pouca fibra e dá fome logo depois.
orientação: Prefira pão integral, ovos ou tapioca com recheio de proteína.
fonte: Minha nutricionista
```

Campos opcionais extras: `juntos: symptom:febre, activity:corrida`, `faltando: food:carne, food:ovos` (só dispara se nenhum aparecer), `condições: herpes` (só vale para quem acompanha a condição no check diário), `depois das: 15`, `medida: sono_horas < 7` (medidas: `sono_horas`, `agua_litros`, `atividade_minutos`).

Categorias: `alimentacao`, `atividade`, `sono`, `hidratacao`, `bem-estar`, `outro`.
Objetivos: `perder_peso`, `ganhar_massa`, `melhorar_sono`, `reduzir_sintoma`, `mais_atividade`, `beber_agua`, `livre`.

## Referências que vêm com o app

Ficam em `src/guidance/seed.ts`. Desde a versão 2 incluem as regras do Guia Prático de Alimentação Saudável da pasta de saúde (proteína em toda refeição, regra do prato, carboidrato moderado, fruta em vez de suco, bebidas, não compensar pulando refeição, lanches para levar na bolsa, nada "queima gordura" e cuidados para quem tem herpes), sem nenhum dado pessoal. As demais são resumidas de fontes públicas: Guia Alimentar para a População Brasileira (2014), diretrizes de atividade física da OMS (2020), recomendações de sono para adultos (AASM/SRS, 2015) e declaração da OMS sobre álcool (2023). Para mudar essas referências numa nova versão do app, edite o arquivo e aumente `SEED_VERSION`: as de origem "base" são atualizadas e as suas ficam intactas.

## Onde ficam

Na tabela `guidelines` do IndexedDB `saude` (veja a seção "Onde ficam os seus dados" do README).
