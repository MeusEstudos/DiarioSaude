/** Dados estruturados extraídos de um relato (voz ou texto). */
export interface Extraction {
  foods: string[];
  symptoms: { name: string; intensity?: number }[];
  moods: string[];
  activities: { name: string; minutes?: number }[];
  sleep?: { hours?: number; quality?: 'ruim' | 'regular' | 'boa' };
  waterLiters?: number;
  weightKg?: number;
  notes?: string;
}

export type EntrySource = 'voz' | 'texto';

export interface Entry {
  id: string;
  createdAt: number; // data e hora em milissegundos desde 1970 (Date.now())
  day: string; // AAAA-MM-DD no fuso local (índice para análises por dia)
  source: EntrySource;
  transcript: string;
  data: Extraction;
  /** Chaves normalizadas usadas nas correlações, ex.: "food:cafe", "symptom:dor de cabeca". */
  factors: string[];
  photoIds: string[];
  /** Quem estruturou o relato. Hoje é sempre 'regras'; 'llm' só aparece em registros antigos, da época do LLM opcional. */
  extractedBy: 'regras' | 'llm';
}

export interface Photo {
  id: string;
  entryId?: string;
  createdAt: number;
  day: string;
  kind: 'refeicao' | 'sintoma' | 'progresso' | 'outro';
  blob: Blob;
  thumb: Blob;
}

export type GoalKind =
  | 'perder_peso'
  | 'ganhar_massa'
  | 'melhorar_sono'
  | 'reduzir_sintoma'
  | 'mais_atividade'
  | 'beber_agua'
  | 'livre';

export interface Goal {
  id: string;
  kind: GoalKind;
  title: string;
  /** Alvo numérico, quando faz sentido (kg, horas de sono, dias de treino/semana, litros/dia, episódios/semana). */
  target?: number;
  /** Para reduzir_sintoma: qual sintoma acompanhar. */
  symptom?: string;
  createdAt: number;
  status: 'ativo' | 'concluido' | 'pausado';
}

export interface Setting {
  key: string;
  value: unknown;
}

/**
 * Condição que a pessoa quer acompanhar dia a dia (ex.: herpes, candidíase).
 * Cada condição ganha um "check" diário de sim/não.
 */
export interface Condition {
  id: string;
  /** Nome para exibição, ex.: "candidíase". */
  label: string;
  /** Chave normalizada (sem acento, minúscula), ex.: "candidiase". */
  key: string;
  /** Formas de falar a condição, já normalizadas (usadas para entender a voz). */
  aliases: string[];
  createdAt: number;
  active: boolean;
}

/** Resposta do check diário: "hoje teve a condição?". Um por condição por dia. */
export interface DailyCheck {
  id: string; // `${conditionId}|${day}`
  conditionId: string;
  day: string; // AAAA-MM-DD
  occurred: boolean;
  /** 'manual' = a pessoa marcou; 'voz' = o app entendeu de uma fala (pode ser corrigido). */
  source: 'manual' | 'voz';
  updatedAt: number;
}

/** Área de hábito de uma referência/diretriz. */
export type GuidelineCategory = 'alimentacao' | 'atividade' | 'sono' | 'hidratacao' | 'bem-estar' | 'outro';

/** Medida numérica de um registro que uma diretriz pode checar. */
export type GuidelineMetric = 'sono_horas' | 'agua_litros' | 'atividade_minutos';

/**
 * Referência de hábito saudável (base de conhecimento local).
 * Quando um registro "bate" com o gatilho, o app mostra a orientação.
 * Tudo fica no aparelho; a pessoa pode criar, editar, importar e exportar.
 */
export interface Guideline {
  id: string;
  title: string;
  category: GuidelineCategory;
  /** Gatilho: basta UM fator OU UM termo (ou a métrica) para disparar. */
  trigger: {
    /** Fatores do extrator, ex.: "food:doce", "activity:corrida", "symptom:febre". */
    factors?: string[];
    /** Palavras/frases livres procuradas no relato (sem acento, minúsculas), ex.: "refrigerante". */
    terms?: string[];
    /** Fatores que precisam aparecer JUNTOS no mesmo registro, ex.: ["symptom:febre", "activity:corrida"]. */
    allFactors?: string[];
    /** Só dispara se o registro foi feito a partir desta hora (0–23), ex.: café depois das 15h. */
    afterHour?: number;
    /** Só dispara se o registro NÃO tem nenhum destes fatores (ex.: refeição sem proteína). */
    missingFactors?: string[];
    /** Checagem numérica, ex.: sono_horas < 7. */
    metric?: { name: GuidelineMetric; op: '<' | '>'; value: number };
  };
  /** Só dispara quando o hábito aparece em MAIS de N dias nos últimos 7 (evita bronca por um deslize). */
  maxDaysPerWeek?: number;
  /** Se preenchido, só vale quando a pessoa tem um desses objetivos ativos. Vazio = vale sempre. */
  goalKinds?: GoalKind[];
  /** Se preenchido, só vale quando a pessoa acompanha uma destas condições no check diário (chave sem acento, ex.: "herpes"). */
  conditionKeys?: string[];
  /** Por que o hábito registrado não combina com a referência. */
  why: string;
  /** O que fazer no lugar (orientação prática). */
  advice: string;
  /** De onde veio a informação (guia, profissional, artigo, anotação pessoal). */
  source?: string;
  /** 'base' = veio com o app; 'usuario' = criada no app; 'importada' = veio de arquivo/texto colado. */
  origin: 'base' | 'usuario' | 'importada';
  active: boolean;
  createdAt: number;
}

/** Medidas pessoais digitadas pela pessoa (ficam só no aparelho, em settings 'perfil'). */
export interface Profile {
  idade?: number;
  sexo?: 'F' | 'M' | 'outro';
  alturaM?: number;
  pesoKg?: number;
  gorduraPct?: number;
  cinturaCm?: number;
  quadrilCm?: number;
  atualizadoEm?: number;
}
