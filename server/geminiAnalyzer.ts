import { GoogleGenAI, Type, type Schema } from '@google/genai';
import type {
  ConfidenceLevel,
  GiSourceType,
  GlycemicCategory,
  NutritionAnalysisResult,
} from '../shared/nutrition.js';

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const DEFAULT_DISCLAIMER =
  'AI visual estimate only — not 100% accurate and not medical or dietary advice. Actual nutrition depends on exact portion weight, preparation method, and hidden ingredients.';

export const NUTRITION_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    isFoodDetected: {
      type: Type.BOOLEAN,
      description: 'True only if the image clearly shows food or a beverage.',
    },
    identificationConfidence: {
      type: Type.STRING,
      format: 'enum',
      enum: ['high', 'medium', 'low', 'unidentified'],
      description: 'Confidence in identifying the food item(s) in the image.',
    },
    uncertaintyNotice: {
      type: Type.STRING,
      nullable: true,
      description:
        'Clear message when the image is not food, blurry, obscured, or cannot be identified confidently. Null when identification is clear.',
    },
    portionEstimationReasoning: {
      type: Type.STRING,
      nullable: true,
      description:
        'Step-by-step visual portion reasoning (plate size, thickness, volume) computed BEFORE estimating nutrients.',
    },
    estimatedServingSize: {
      type: Type.STRING,
      nullable: true,
      description: 'Estimated serving size shown in the image (e.g., "1 medium bowl (~280 g)").',
    },
    foodName: {
      type: Type.STRING,
      nullable: true,
      description: 'Identified food or meal name, or null if not identifiable.',
    },
    foodCategory: {
      type: Type.STRING,
      nullable: true,
      description: 'Food category (e.g., "Mixed Grain Dish", "Fruit", "Pastry", "Beverage").',
    },
    caloriesKcal: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Estimated calories in kcal for the estimated serving size, or null if uncertain.',
    },
    totalCarbohydratesGrams: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Estimated total carbohydrates in grams, or null if uncertain.',
    },
    proteinGrams: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Estimated protein in grams, or null if uncertain.',
    },
    totalFatGrams: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Estimated total fat in grams, or null if uncertain.',
    },
    glycemicIndex: {
      type: Type.OBJECT,
      properties: {
        value: {
          type: Type.NUMBER,
          nullable: true,
          description: 'Numeric GI (0-100+), or null if cannot be estimated or food is non-carb.',
        },
        category: {
          type: Type.STRING,
          format: 'enum',
          enum: ['Low', 'Medium', 'High'],
          nullable: true,
          description: 'Low (<=55), Medium (56-69), High (>=70), or null if unavailable.',
        },
        sourceType: {
          type: Type.STRING,
          format: 'enum',
          enum: ['estimated', 'verified_reference', 'unavailable'],
          description:
            'Use verified_reference ONLY for a single standard whole food with a well-known published GI; use estimated for mixed/prepared dishes; use unavailable if GI is null.',
        },
        explanation: {
          type: Type.STRING,
          nullable: true,
          description: 'Brief explanation distinguishing estimated vs reference GI and carb context.',
        },
      },
      required: ['value', 'category', 'sourceType', 'explanation'],
    },
    ingredients: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Visibly identifiable or strongly implied ingredients.',
    },
    fiberGrams: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Estimated dietary fiber in grams, or null if uncertain.',
    },
    naturalSugarsGrams: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Estimated natural/total sugars in grams, or null if uncertain.',
    },
    waterContent: {
      type: Type.STRING,
      nullable: true,
      description: 'Estimated water content (e.g., "~72% (~180 g)"), or null if uncertain.',
    },
    vitamins: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Notable vitamins likely present (e.g., "Vitamin C", "Vitamin A").',
    },
    minerals: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Notable minerals likely present (e.g., "Potassium", "Iron").',
    },
    healthBenefits: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Evidence-aligned general nutritional benefits of the visible food.',
    },
    nutritionalConcerns: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Potential dietary considerations (e.g., added sugars, sodium, saturated fat).',
    },
    glycemicLoad: {
      type: Type.OBJECT,
      properties: {
        value: {
          type: Type.NUMBER,
          nullable: true,
          description: 'Estimated Glycemic Load = (GI * net carbs in g) / 100, or null if uncertain.',
        },
        category: {
          type: Type.STRING,
          format: 'enum',
          enum: ['Low', 'Medium', 'High'],
          nullable: true,
          description: 'Low (<=10), Medium (11-19), High (>=20), or null if unavailable.',
        },
        basisNote: {
          type: Type.STRING,
          nullable: true,
          description: 'Note explaining the estimated serving carb basis used for GL.',
        },
      },
      required: ['value', 'category', 'basisNote'],
    },
    bloodSugarImpact: {
      type: Type.STRING,
      nullable: true,
      description: 'Concise summary of expected post-meal blood glucose impact, or null if unknown.',
    },
    estimationDisclaimer: {
      type: Type.STRING,
      description: 'Clear reminder that all values are AI visual estimates and not 100% exact.',
    },
  },
  propertyOrdering: [
    'isFoodDetected',
    'identificationConfidence',
    'uncertaintyNotice',
    'foodName',
    'foodCategory',
    'portionEstimationReasoning',
    'estimatedServingSize',
    'caloriesKcal',
    'totalCarbohydratesGrams',
    'proteinGrams',
    'totalFatGrams',
    'glycemicIndex',
    'ingredients',
    'fiberGrams',
    'naturalSugarsGrams',
    'waterContent',
    'vitamins',
    'minerals',
    'healthBenefits',
    'nutritionalConcerns',
    'glycemicLoad',
    'bloodSugarImpact',
    'estimationDisclaimer',
  ],
  required: [
    'isFoodDetected',
    'identificationConfidence',
    'uncertaintyNotice',
    'portionEstimationReasoning',
    'estimatedServingSize',
    'foodName',
    'foodCategory',
    'caloriesKcal',
    'totalCarbohydratesGrams',
    'proteinGrams',
    'totalFatGrams',
    'glycemicIndex',
    'ingredients',
    'fiberGrams',
    'naturalSugarsGrams',
    'waterContent',
    'vitamins',
    'minerals',
    'healthBenefits',
    'nutritionalConcerns',
    'glycemicLoad',
    'bloodSugarImpact',
    'estimationDisclaimer',
  ],
};

const SYSTEM_INSTRUCTION = `You are a careful multimodal nutrition analyst.
Analyze ONLY the actual uploaded image and follow these strict accuracy rules:
1. First verify whether the image clearly shows food or a beverage. If it does not show food, or if the image is too blurry, dark, or obscured to identify confidently, set isFoodDetected=false (or identificationConfidence="low"/"unidentified"), explain why in uncertaintyNotice, and return null for nutrients you cannot estimate.
2. Always estimate the visual portion size and serving weight FIRST in portionEstimationReasoning and estimatedServingSize before calculating calories and macronutrients.
3. Never invent exact precision or guess blindly. If you cannot confidently estimate a specific nutrient (including calories, macros, fiber, sugars, water content, GI, or GL), return null for that field rather than making up a number.
4. Clearly distinguish Glycemic Index (GI) provenance in glycemicIndex.sourceType:
   - Use "verified_reference" ONLY for an unmistakable single whole food with a standard published GI reference (e.g. plain apple, plain white rice, rolled oats).
   - Use "estimated" for mixed dishes, restaurant meals, sauces, or composite recipes where GI is inferred.
   - Use "unavailable" (with value=null) when the food has negligible carbohydrates or cannot be confidently identified.
5. Do not claim 100% accuracy. Always include an honest estimationDisclaimer stating these are visual AI estimates.`;

export interface ImageAnalyzer {
  analyzeFoodImage(buffer: Buffer, mimeType: string): Promise<{
    analysis: NutritionAnalysisResult;
    model: string;
  }>;
}

function toFiniteNumberOrNull(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return val;
  }
  return null;
}

function toNonEmptyStringOrNull(val: unknown): string | null {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function toStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function toConfidence(val: unknown): ConfidenceLevel {
  if (val === 'high' || val === 'medium' || val === 'low' || val === 'unidentified') {
    return val;
  }
  return 'low';
}

function toGlycemicCategory(val: unknown): GlycemicCategory | null {
  if (val === 'Low' || val === 'Medium' || val === 'High') {
    return val;
  }
  return null;
}

function toGiSourceType(val: unknown, hasValue: boolean): GiSourceType {
  if (!hasValue) return 'unavailable';
  if (val === 'estimated' || val === 'verified_reference' || val === 'unavailable') {
    return val;
  }
  return 'estimated';
}

export function normalizeNutritionResult(raw: unknown): NutritionAnalysisResult {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawGi =
    data.glycemicIndex && typeof data.glycemicIndex === 'object'
      ? (data.glycemicIndex as Record<string, unknown>)
      : {};
  const rawGl =
    data.glycemicLoad && typeof data.glycemicLoad === 'object'
      ? (data.glycemicLoad as Record<string, unknown>)
      : {};

  const giValue = toFiniteNumberOrNull(rawGi.value);
  const glValue = toFiniteNumberOrNull(rawGl.value);

  return {
    isFoodDetected: Boolean(data.isFoodDetected),
    identificationConfidence: toConfidence(data.identificationConfidence),
    uncertaintyNotice: toNonEmptyStringOrNull(data.uncertaintyNotice),
    portionEstimationReasoning: toNonEmptyStringOrNull(data.portionEstimationReasoning),
    estimatedServingSize: toNonEmptyStringOrNull(data.estimatedServingSize),
    foodName: toNonEmptyStringOrNull(data.foodName),
    foodCategory: toNonEmptyStringOrNull(data.foodCategory),
    caloriesKcal: toFiniteNumberOrNull(data.caloriesKcal),
    totalCarbohydratesGrams: toFiniteNumberOrNull(data.totalCarbohydratesGrams),
    proteinGrams: toFiniteNumberOrNull(data.proteinGrams),
    totalFatGrams: toFiniteNumberOrNull(data.totalFatGrams),
    glycemicIndex: {
      value: giValue,
      category: giValue !== null ? toGlycemicCategory(rawGi.category) : null,
      sourceType: toGiSourceType(rawGi.sourceType, giValue !== null),
      explanation: toNonEmptyStringOrNull(rawGi.explanation),
    },
    ingredients: toStringArray(data.ingredients),
    fiberGrams: toFiniteNumberOrNull(data.fiberGrams),
    naturalSugarsGrams: toFiniteNumberOrNull(data.naturalSugarsGrams),
    waterContent: toNonEmptyStringOrNull(data.waterContent),
    vitamins: toStringArray(data.vitamins),
    minerals: toStringArray(data.minerals),
    healthBenefits: toStringArray(data.healthBenefits),
    nutritionalConcerns: toStringArray(data.nutritionalConcerns),
    glycemicLoad: {
      value: glValue,
      category: glValue !== null ? toGlycemicCategory(rawGl.category) : null,
      basisNote: toNonEmptyStringOrNull(rawGl.basisNote),
    },
    bloodSugarImpact: toNonEmptyStringOrNull(data.bloodSugarImpact),
    estimationDisclaimer: toNonEmptyStringOrNull(data.estimationDisclaimer) ?? DEFAULT_DISCLAIMER,
  };
}

export class GeminiFoodAnalyzer implements ImageAnalyzer {
  private readonly ai: GoogleGenAI;
  private readonly model: string;

  constructor(apiKey: string, model: string = DEFAULT_GEMINI_MODEL) {
    this.ai = new GoogleGenAI({ apiKey });
    this.model = model;
  }

  async analyzeFoodImage(
    buffer: Buffer,
    mimeType: string
  ): Promise<{ analysis: NutritionAnalysisResult; model: string }> {
    const normalizedMimeType = mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType;
    let base64Data: string | null = buffer.toString('base64');

    try {
      const contents = [
        {
          inlineData: {
            mimeType: normalizedMimeType,
            data: base64Data,
          },
        },
        {
          text: 'Identify the food in this photo, estimate the portion size first, and return structured estimated nutrition and glycemic information.',
        },
      ];

      const baseConfig = {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: NUTRITION_RESPONSE_SCHEMA,
      };

      let response;
      try {
        response = await this.ai.models.generateContent({
          model: this.model,
          contents,
          config: {
            ...baseConfig,
            // Minimize thinking latency so serverless requests complete well under timeout limits
            thinkingConfig: { thinkingBudget: 0 },
          },
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (/thinking/i.test(msg)) {
          response = await this.ai.models.generateContent({
            model: this.model,
            contents,
            config: baseConfig,
          });
        } else {
          throw err;
        }
      }

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response.');
      }

      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed: unknown = JSON.parse(cleanedJson);
      return {
        analysis: normalizeNutritionResult(parsed),
        model: this.model,
      };
    } finally {
      base64Data = null;
    }
  }
}
