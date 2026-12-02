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
