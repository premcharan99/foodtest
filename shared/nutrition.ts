export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'unidentified';
export type GlycemicCategory = 'Low' | 'Medium' | 'High';
export type GiSourceType = 'estimated' | 'verified_reference' | 'unavailable';

export interface GlycemicIndexInfo {
  value: number | null;
  category: GlycemicCategory | null;
  sourceType: GiSourceType;
  explanation: string | null;
}

export interface GlycemicLoadInfo {
  value: number | null;
  category: GlycemicCategory | null;
  basisNote: string | null;
}

export interface NutritionAnalysisResult {
  isFoodDetected: boolean;
  identificationConfidence: ConfidenceLevel;
  uncertaintyNotice: string | null;

  // Portion estimation is performed first before macro calculations
  portionEstimationReasoning: string | null;
  estimatedServingSize: string | null;

  // 7 primary nutritional metrics
  foodName: string | null;
  foodCategory: string | null;
  caloriesKcal: number | null;
  totalCarbohydratesGrams: number | null;
  proteinGrams: number | null;
  totalFatGrams: number | null;
  glycemicIndex: GlycemicIndexInfo;

  // Additional detailed nutritional breakdown
  ingredients: string[];
  fiberGrams: number | null;
  naturalSugarsGrams: number | null;
  waterContent: string | null;
  vitamins: string[];
  minerals: string[];
  healthBenefits: string[];
  nutritionalConcerns: string[];
  glycemicLoad: GlycemicLoadInfo;
  bloodSugarImpact: string | null;

  estimationDisclaimer: string;
}

export interface AnalyzeApiResponse {
  analysis: NutritionAnalysisResult;
  analyzedAt: string;
  model: string;
  ephemeralNotice: string;
}
