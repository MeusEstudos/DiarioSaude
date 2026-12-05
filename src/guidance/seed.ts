import type { Guideline } from '../types';

/**
 * Referências iniciais que acompanham o app. São resumos educativos de
 * diretrizes públicas (não substituem orientação de profissional de saúde):
 *  - Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014)
 *  - Diretrizes da OMS para atividade física e comportamento sedentário (2020)
 *  - Guia de Atividade Física para a População Brasileira (Ministério da Saúde, 2021)
 *  - Recomendações de sono para adultos (AASM / Sleep Research Society, 2015)
 *
 * A pessoa pode desativar, editar ou complementar tudo pela aba "Guia".
 * Para atualizar estas referências numa nova versão do app, aumente SEED_VERSION:
 * as de origem 'base' são reescritas e as criadas/importadas pela pessoa ficam intactas.
 */
export const SEED_VERSION = 1;

type Seed = Omit<Guideline, 'createdAt' | 'origin' | 'active'>;

const GUIA_ALIMENTAR = 'Guia Alimentar para a População Brasileira (Ministério da Saúde, 2014)';
const OMS_ATIVIDADE = 'OMS: Diretrizes de atividade física e comportamento sedentário (2020)';
const SONO = 'AASM / Sleep Research Society: sono recomendado para adultos (2015)';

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
    advice: 'Faça da comida in natura ou minimamente processada a base das refeições (arroz, feijão, legumes, verduras, frutas, ovos, carnes). Deixe os ultraprocessados para exceções e, quando bater a vontade, prefira uma versão caseira.',
    source: GUIA_ALIMENTAR,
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
];
