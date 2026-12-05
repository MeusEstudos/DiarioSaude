import type { Guideline } from '../types';

/**
 * Referências iniciais que acompanham o app. São resumos educativos de
 * diretrizes públicas (não substituem orientação de profissional de saúde):
 *  - Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014)
 *  - Diretrizes da OMS para atividade física e comportamento sedentário (2020)
 *  - Guia de Atividade Física para a População Brasileira (Ministério da Saúde, 2021)
 *  - Recomendações de sono para adultos (AASM / Sleep Research Society, 2015)
 *  - Guia Prático de Alimentação Saudável (material de referência da pasta de saúde
 *    da usuária, versão 2): emagrecimento sem dieta radical, rotina fora de casa
 *    com marmita/lanche na bolsa, proteína em toda refeição, regra do prato,
 *    bebidas, lanches práticos e cuidados alimentares para quem tem herpes.
 *    Dados pessoais (medidas, peso etc.) NÃO entram aqui: ficam só no aparelho,
 *    no formulário "Minhas medidas" da aba Objetivos.
 *
 * A pessoa pode desativar, editar ou complementar tudo pela aba "Guia".
 * Para atualizar estas referências numa nova versão do app, aumente SEED_VERSION:
 * as de origem 'base' são reescritas e as criadas/importadas pela pessoa ficam intactas.
 */
export const SEED_VERSION = 2;

type Seed = Omit<Guideline, 'createdAt' | 'origin' | 'active'>;

const GUIA_ALIMENTAR = 'Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014)';
const OMS_ATIVIDADE = 'OMS: Diretrizes de atividade física e comportamento sedentário (2020)';
const SONO = 'AASM / Sleep Research Society: sono recomendado para adultos (2015)';
const GUIA_PRATICO = 'Guia Prático de Alimentação Saudável (pasta de saúde)';

export const SEED_GUIDELINES: Seed[] = [
  {
    id: 'base-ultraprocessados',
    title: 'Ultraprocessados',
    category: 'alimentacao',
    trigger: {
      factors: ['food:fast food', 'food:embutidos'],
      terms: ['refrigerante', 'biscoito recheado', 'salgadinho', 'miojo', 'macarrao instantaneo', 'nuggets', 'suco de caixinha', 'congelado pronto'],
    },
    maxDaysPerWeek: 2,
    why: 'Ultraprocessados apareceram em vários dias da semana. Eles costumam ter muito açúcar, sal, gordura e aditivos, e tendem a substituir refeições de verdade.',
    advice: 'Faça da comida in natura ou minimamente processada a base das refeições (arroz, feijão, legumes, verduras, frutas, ovos, carnes). Deixe os ultraprocessados hiperpalatáveis para exceções e, quando bater a vontade, prefira uma versão caseira.',
    source: `${GUIA_ALIMENTAR}; ${GUIA_PRATICO}`,
  },
  {
    id: 'base-doces',
    title: 'Doces e bebidas açucaradas',
    category: 'alimentacao',
    trigger: { factors: ['food:doce', 'food:chocolate'], terms: ['refrigerante', 'suco adocado'] },
    maxDaysPerWeek: 2,
    why: 'Doces apareceram em vários dias da semana. O consumo frequente de açúcar está ligado a ganho de peso e oscilações de energia.',
    advice: 'Troque a sobremesa do dia a dia por uma fruta, e guarde o doce para uma ocasião escolhida. Evite ter doces à vista em casa e não use bebidas açucaradas para matar a sede: água primeiro.',
    source: GUIA_ALIMENTAR,
  },
  {
    id: 'base-frituras',
    title: 'Frituras frequentes',
    category: 'alimentacao',
    trigger: { factors: ['food:fritura'] },
    maxDaysPerWeek: 2,
    why: 'Frituras apareceram em vários dias da semana. Elas concentram muitas calorias e gordura, o que pesa para quase qualquer objetivo de saúde.',
    advice: 'Prefira preparações assadas, cozidas, grelhadas ou na airfryer. Use óleo em pequena quantidade para temperar e cozinhar, sem imersão.',
    source: GUIA_ALIMENTAR,
  },
  {
    id: 'base-alcool',
    title: 'Bebida alcoólica',
    category: 'alimentacao',
    trigger: { factors: ['food:alcool'] },
    maxDaysPerWeek: 1,
    why: 'Bebida alcoólica apareceu em mais de um dia da semana. O álcool piora a qualidade do sono, adiciona calorias e não tem nível de consumo considerado totalmente seguro.',
    advice: 'Escolha dias sem álcool na semana e, quando beber, alterne cada dose com um copo de água e coma antes. Se a meta é sono ou peso, reduzir o álcool costuma ser uma das mudanças de maior efeito.',
    source: 'OMS: declaração sobre consumo de álcool (2023)',
  },
  {
    id: 'base-pular-refeicao',
    title: 'Pular refeições',
    category: 'alimentacao',
    trigger: { terms: ['pulei o almoco', 'pulei o jantar', 'pulei o cafe', 'nao almocei', 'nao jantei', 'nao tomei cafe da manha', 'fiquei sem comer', 'esqueci de comer'] },
    why: 'Você registrou que ficou sem uma refeição. Longos períodos sem comer costumam levar a mais fome e escolhas impulsivas depois.',
    advice: 'Procure comer em horários parecidos todos os dias. Se o dia estiver corrido, deixe opções simples à mão (fruta, castanhas, iogurte natural, sanduíche caseiro).',
    source: GUIA_ALIMENTAR,
  },
  {
    id: 'base-comer-com-atencao',
    title: 'Comer com distração ou com pressa',
    category: 'alimentacao',
    trigger: { terms: ['comi assistindo', 'comi no celular', 'comi correndo', 'comi rapido', 'comi em pe', 'belisquei', 'beliscando', 'comi de madrugada', 'ataquei a geladeira'] },
    why: 'Comer com distração, com pressa ou beliscando dificulta perceber a saciedade e aumenta a quantidade sem perceber.',
    advice: 'Sempre que possível, coma sentado(a), devagar, sem telas e, se der, em companhia. Sirva a porção no prato em vez de comer direto do pacote.',
    source: GUIA_ALIMENTAR,
  },
  {
    id: 'base-cafe-tarde',
    title: 'Café no fim do dia',
    category: 'sono',
    trigger: { factors: ['food:cafe'], afterHour: 15 },
    goalKinds: ['melhorar_sono'],
    why: 'Você registrou café depois das 15h. A cafeína pode continuar agindo por 6 horas ou mais e atrapalhar o sono.',
    advice: 'Concentre o café na manhã e no começo da tarde. Depois das 15h, prefira descafeinado, chás sem cafeína ou água.',
    source: SONO,
  },
  {
    id: 'base-sono-curto',
    title: 'Sono abaixo de 7 horas',
    category: 'sono',
    trigger: { metric: { name: 'sono_horas', op: '<', value: 7 } },
    why: 'Você registrou menos de 7 horas de sono. Adultos precisam de 7 horas ou mais por noite com regularidade.',
    advice: 'Tente deitar 20 a 30 minutos mais cedo hoje, mantenha horários parecidos todos os dias (inclusive no fim de semana) e diminua as telas na última hora antes de dormir.',
    source: SONO,
  },
  {
    id: 'base-telas-noite',
    title: 'Telas antes de dormir',
    category: 'sono',
    trigger: { terms: ['celular na cama', 'fiquei no celular ate tarde', 'maratonei', 'vi serie ate tarde', 'dormi tarde', 'fui dormir tarde'] },
    why: 'Telas e horários tardios atrasam o relógio biológico e encurtam o sono.',
    advice: 'Crie um "desligamento" de 30 a 60 minutos antes de deitar: luz baixa, celular longe da cama, leitura ou alongamento leve.',
    source: SONO,
  },
  {
    id: 'base-sedentarismo',
    title: 'Muito tempo sentado(a)',
    category: 'atividade',
    trigger: { terms: ['fiquei sentado', 'fiquei sentada', 'o dia todo sentado', 'o dia todo sentada', 'nao sai do sofa', 'sedentario', 'sedentaria', 'nao me mexi', 'fiquei deitado o dia', 'fiquei deitada o dia'] },
    why: 'Longos períodos parado(a) fazem mal à saúde mesmo para quem treina em outros momentos.',
    advice: 'Levante e se movimente por 2 a 3 minutos a cada hora. A meta semanal é de 150 a 300 minutos de atividade moderada (uma caminhada rápida conta) e qualquer quantidade já ajuda.',
    source: OMS_ATIVIDADE,
  },
  {
    id: 'base-treino-com-febre',
    title: 'Treinar com febre',
    category: 'atividade',
    trigger: {
      allFactors: ['symptom:febre'],
      factors: ['activity:corrida', 'activity:musculacao', 'activity:futebol', 'activity:natacao', 'activity:bicicleta'],
    },
    why: 'Você registrou febre junto com atividade física intensa. Exercício forte com febre sobrecarrega o corpo e pode atrasar a recuperação.',
    advice: 'Com febre, priorize descanso e hidratação e volte aos treinos aos poucos depois de estar sem febre. Se a febre persistir, procure atendimento.',
    source: OMS_ATIVIDADE,
  },
  {
    id: 'base-agua-pouca',
    title: 'Pouca água',
    category: 'hidratacao',
    trigger: { metric: { name: 'agua_litros', op: '<', value: 1.2 } },
    maxDaysPerWeek: 2,
    goalKinds: ['beber_agua', 'perder_peso', 'mais_atividade'],
    why: 'Seus registros de água ficaram baixos em vários dias da semana, e isso pesa para o seu objetivo.',
    advice: 'Deixe uma garrafa à vista, beba um copo ao acordar e um a cada refeição. Em dias de treino ou calor, aumente. A água é a melhor bebida para matar a sede.',
    source: GUIA_ALIMENTAR,
  },
  {
    id: 'guia-proteina-refeicao',
    title: 'Proteína em toda refeição principal',
    category: 'alimentacao',
    trigger: {
      terms: ['almocei', 'jantei', 'marmita'],
      missingFactors: ['food:carne', 'food:ovos', 'food:laticinios', 'food:arroz e feijao'],
    },
    goalKinds: ['perder_peso', 'ganhar_massa'],
    why: 'Neste registro de refeição não apareceu nenhuma fonte de proteína. Proteína em cada refeição principal dá saciedade e ajuda a preservar músculo enquanto se perde gordura.',
    advice: 'Inclua uma porção de proteína no almoço e no jantar: ovos, frango, atum ou sardinha, iogurte natural ou grego, queijo branco ou cottage, carne magra, peixe ou feijão.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-regra-do-prato',
    title: 'Regra do prato ao comer fora',
    category: 'alimentacao',
    trigger: { terms: ['comi fora', 'restaurante', 'self service', 'por quilo', 'rodizio', 'buffet', 'almocei fora', 'jantei fora'] },
    goalKinds: ['perder_peso'],
    why: 'Comer fora facilita exagerar nas porções e nos acompanhamentos sem perceber.',
    advice: 'Monte o prato assim: metade com salada e legumes, um quarto com proteína e um quarto com arroz, batata ou mandioca, mais feijão em quantidade moderada.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-carbo-moderado',
    title: 'Cortar carboidrato de vez',
    category: 'alimentacao',
    trigger: { terms: ['cortei o carboidrato', 'cortei carboidrato', 'sem carboidrato', 'zero carbo', 'low carb', 'cortei o arroz', 'so comi salada', 'dieta da proteina', 'dieta radical'] },
    why: 'O objetivo é perder gordura sem dieta radical. Cortar carboidrato de vez costuma ser difícil de manter e leva a compensações depois.',
    advice: 'Mantenha os carboidratos em porções moderadas, sem eliminar: arroz, feijão, batata, batata-doce, aveia. O que faz diferença é proteína, fibras, porções, atividade física e sono.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-suco-fruta',
    title: 'Suco no lugar da fruta',
    category: 'alimentacao',
    trigger: { terms: ['suco', 'suco de laranja', 'suco natural', 'suco de caixinha', 'nectar'] },
    maxDaysPerWeek: 2,
    goalKinds: ['perder_peso'],
    why: 'Suco apareceu em vários dias da semana. Mesmo natural, o suco concentra o açúcar de várias frutas, perde fibra e sacia pouco: são calorias líquidas.',
    advice: 'Prefira a fruta inteira. Para beber, a ordem é: água, água com gás, café sem açúcar, chá sem açúcar. Refrigerante e sucos industrializados ficam para ocasiões.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-calorias-liquidas',
    title: 'Calorias líquidas',
    category: 'hidratacao',
    trigger: { terms: ['refrigerante', 'coca', 'guarana', 'cha gelado', 'energetico', 'cafe com acucar', 'achocolatado', 'milkshake', 'frappuccino'] },
    maxDaysPerWeek: 1,
    why: 'Bebidas açucaradas apareceram em mais de um dia da semana. Elas somam calorias sem dar saciedade.',
    advice: 'Troque por água, água com gás (com limão, se quiser), café sem açúcar ou chá sem açúcar. Deixe refrigerante e sucos de caixinha para ocasiões.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-nao-compensar',
    title: 'Pular refeição para compensar',
    category: 'alimentacao',
    trigger: { terms: ['pra compensar', 'para compensar', 'vou pular o jantar', 'nao vou jantar', 'vou ficar sem jantar', 'vou pular o almoco', 'exagerei no almoco'] },
    why: 'Pular a próxima refeição para "compensar" uma maior costuma gerar mais fome e mais exagero depois.',
    advice: 'Siga o plano normal na próxima refeição, com proteína e salada, e porções habituais. Um almoço maior não precisa ser corrigido com jejum.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-lanche-pratico',
    title: 'Fome fora de casa',
    category: 'alimentacao',
    trigger: { terms: ['fiquei com fome', 'passei fome', 'morrendo de fome', 'esqueci o lanche', 'sem lanche', 'comprei salgado', 'comi na rua', 'comprei bolacha'] },
    why: 'Nos dias longos fora de casa, chegar com muita fome leva a escolhas rápidas e ultraprocessadas.',
    advice: 'Leve lanche na bolsa: 2 ovos cozidos e uma maçã; iogurte com fruta; queijo branco com pera; sanduíche de frango com folhas e tomate; ou atum com salada e um pouco de carboidrato. Tenha um kit de emergência: fruta, ovos cozidos ou queijo em bolsa térmica e uma lata de atum.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-queima-gordura',
    title: 'Alimento que "queima gordura"',
    category: 'alimentacao',
    trigger: { terms: ['termogenico', 'queima gordura', 'seca barriga', 'detox', 'cha verde para emagrecer', 'cha para emagrecer', 'shot matinal'] },
    why: 'Nenhum alimento queima gordura sozinho. O efeito de café, pimenta ou chá verde no metabolismo é pequeno.',
    advice: 'Gaste a energia no que funciona: proteína e fibras em todas as refeições, porções adequadas, atividade física regular e sono suficiente.',
    source: GUIA_PRATICO,
  },
  {
    id: 'guia-herpes-arginina',
    title: 'Herpes: castanhas, amendoim e chocolate',
    category: 'alimentacao',
    trigger: { factors: ['food:oleaginosas', 'food:chocolate'], terms: ['cacau', 'sementes de girassol', 'semente de abobora'] },
    maxDaysPerWeek: 2,
    conditionKeys: ['herpes'],
    why: 'Castanhas, amendoim, pasta de amendoim, sementes e chocolate/cacau apareceram em vários dias da semana. Eles têm muita arginina em relação à lisina e algumas pessoas percebem que precedem as crises de herpes.',
    advice: 'Deixe esses alimentos para ocasiões, em pequena quantidade, principalmente se a aba Insights mostrar que eles aparecem antes das suas crises. Não precisa cortar feijão, aveia ou grãos integrais: a evidência para dietas muito pobres em arginina é limitada. Com crises frequentes, procure um médico; alimentação não substitui o tratamento antiviral.',
    source: GUIA_PRATICO,
  },
];
