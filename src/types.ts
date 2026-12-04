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
  createdAt: number; // epoch ms
  day: string; // AAAA-MM-DD no fuso local (índice para análises por dia)
  source: EntrySource;
  transcript: string;
  data: Extraction;
  /** Chaves normalizadas usadas nas correlações, ex.: "food:cafe", "symptom:dor de cabeca". */
  factors: string[];
  photoIds: string[];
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
