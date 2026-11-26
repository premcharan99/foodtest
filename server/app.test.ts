// @vitest-environment node
import http from 'node:http';
import type net from 'node:net';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';
import { createApp } from './app.js';
import { normalizeNutritionResult, type ImageAnalyzer } from './geminiAnalyzer.js';
import type { NutritionAnalysisResult } from '../shared/nutrition.js';

interface InMemoryResponse {
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  body: Record<string, unknown>;
}

async function dispatchInMemory(
  app: Express,
  options: {
    method: 'GET' | 'POST';
    url: string;
    headers?: Record<string, string>;
    body?: Buffer;
  }
): Promise<InMemoryResponse> {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket as unknown as net.Socket);
    req.method = options.method;
    req.url = options.url;
    req.headers = options.headers ?? {};

    const res = new http.ServerResponse(req);
    const chunks: Buffer[] = [];

    const originalWrite = res.write.bind(res);
    res.write = ((chunk: unknown, ...args: unknown[]) => {
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      return (originalWrite as (...a: unknown[]) => boolean)(chunk, ...args);
    }) as typeof res.write;

    const originalEnd = res.end.bind(res);
    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const result = (originalEnd as (...a: unknown[]) => http.ServerResponse)(chunk, ...args);
      const rawText = Buffer.concat(chunks).toString('utf8');
      let parsedBody: Record<string, unknown> = {};
      if (rawText) {
        try {
          parsedBody = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          parsedBody = { raw: rawText };
        }
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: parsedBody,
      });
      return result;
    }) as typeof res.end;

    const handler = app as unknown as (
      req: http.IncomingMessage,
      res: http.ServerResponse,
      next: (err?: unknown) => void
    ) => void;
    handler(req, res, (err?: unknown) => {
      if (err) reject(err);
    });

    if (options.body) {
      req.push(options.body);
    }
    req.complete = true;
    req.push(null);
  });
}

function buildMultipartBody(
  fieldName: string,
  filename: string,
  contentType: string,
  fileData: Buffer
): { body: Buffer; contentTypeHeader: string } {
  const boundary = '----NutriScanTestBoundary12345';
  const headerPart = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`,
    'utf8'
  );
  const footerPart = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  const body = Buffer.concat([headerPart, fileData, footerPart]);
  return {
    body,
    contentTypeHeader: `multipart/form-data; boundary=${boundary}`,
  };
}

const SAMPLE_ANALYSIS: NutritionAnalysisResult = {
  isFoodDetected: true,
  identificationConfidence: 'high',
  uncertaintyNotice: null,
  portionEstimationReasoning:
    'Standard 24 cm plate with ~150 g grilled salmon fillet and ~120 g steamed broccoli.',
  estimatedServingSize: '1 plate (~270 g total)',
  foodName: 'Grilled Salmon with Steamed Broccoli',
  foodCategory: 'Seafood & Vegetable Meal',
  caloriesKcal: 355,
  totalCarbohydratesGrams: 8.5,
  proteinGrams: 34,
  totalFatGrams: 20,
  glycemicIndex: {
    value: 15,
    category: 'Low',
    sourceType: 'estimated',
    explanation: 'Estimated low GI due to minimal digestible carbohydrate from broccoli and zero-carb salmon.',
  },
  ingredients: ['Atlantic salmon fillet', 'Broccoli florets', 'Light olive oil'],
  fiberGrams: 3.8,
  naturalSugarsGrams: 2.1,
  waterContent: '~68% (~184 g)',
  vitamins: ['Vitamin D', 'Vitamin B12', 'Vitamin C', 'Vitamin K'],
  minerals: ['Selenium', 'Potassium', 'Phosphorus'],
  healthBenefits: ['Rich in omega-3 fatty acids and complete protein', 'High dietary fiber from broccoli'],
  nutritionalConcerns: ['Moderate fat content depending on added cooking oil'],
  glycemicLoad: {
    value: 1,
    category: 'Low',
    basisNote: 'Based on ~4.7 g estimated net carbs per serving.',
  },
  bloodSugarImpact: 'Minimal expected post-meal blood glucose rise.',
  estimationDisclaimer: 'AI visual estimate only — not 100% accurate.',
};

describe('NutriScan Live API (Zero-Storage)', () => {
  it('returns stateless health status with no-store headers', async () => {
    const app = createApp();
    const res = await dispatchInMemory(app, { method: 'GET', url: '/api/health' });

    expect(res.status).toBe(200);
    expect(res.body.storage).toBe('none');
    expect(res.body.mode).toBe('ephemeral-gemini-only');
    expect(String(res.headers['cache-control'])).toContain('no-store');
  });

  it('rejects missing image uploads', async () => {
    const app = createApp();
    const res = await dispatchInMemory(app, { method: 'POST', url: '/api/analyze' });

    expect(res.status).toBe(400);
    expect(String(res.body.error)).toMatch(/no food image/i);
  });

  it('rejects non-image uploads', async () => {
    const app = createApp();
    const multipart = buildMultipartBody(
      'image',
      'notes.txt',
      'text/plain',
      Buffer.from('not an image')
    );

    const res = await dispatchInMemory(app, {
      method: 'POST',
      url: '/api/analyze',
      headers: {
        'content-type': multipart.contentTypeHeader,
        'content-length': String(multipart.body.length),
      },
      body: multipart.body,
    });

    expect(res.status).toBe(400);
    expect(String(res.body.error)).toMatch(/unsupported image format/i);
  });

  it('returns 503 safely when GEMINI_API_KEY is not configured', async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const app = createApp();
      const multipart = buildMultipartBody(
        'image',
        'meal.jpg',
        'image/jpeg',
        Buffer.from([0xff, 0xd8, 0xff, 0xe0])
      );

      const res = await dispatchInMemory(app, {
        method: 'POST',
        url: '/api/analyze',
        headers: {
          'content-type': multipart.contentTypeHeader,
          'content-length': String(multipart.body.length),
        },
        body: multipart.body,
      });

      expect(res.status).toBe(503);
      expect(String(res.body.error)).toMatch(/GEMINI_API_KEY/i);
    } finally {
      if (previousKey !== undefined) {
        process.env.GEMINI_API_KEY = previousKey;
      }
    }
  });

  it('analyzes image in memory via Gemini analyzer and wipes buffer afterward', async () => {
    let capturedBufferRef: Buffer | null = null;
    const mockAnalyzer: ImageAnalyzer = {
      analyzeFoodImage: vi.fn(async (buffer: Buffer, mimeType: string) => {
        capturedBufferRef = buffer;
        expect(mimeType).toBe('image/jpeg');
        expect(buffer.length).toBeGreaterThan(0);
        return { analysis: SAMPLE_ANALYSIS, model: 'gemini-2.5-flash' };
      }),
    };

    const app = createApp({ analyzer: mockAnalyzer });
    const multipart = buildMultipartBody(
      'image',
      'salmon.jpg',
      'image/jpeg',
      Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x01, 0x02])
    );

    const res = await dispatchInMemory(app, {
      method: 'POST',
      url: '/api/analyze',
      headers: {
        'content-type': multipart.contentTypeHeader,
        'content-length': String(multipart.body.length),
      },
      body: multipart.body,
    });

    expect(res.status).toBe(200);
    expect(String(res.headers['cache-control'])).toContain('no-store');
    expect((res.body.analysis as NutritionAnalysisResult).foodName).toBe(
      'Grilled Salmon with Steamed Broccoli'
    );
    expect(String(res.body.ephemeralNotice)).toMatch(/not stored/i);

    // Ensure uploaded in-memory buffer was zeroed out after request
    expect(capturedBufferRef).not.toBeNull();
    expect(capturedBufferRef!.every((byte) => byte === 0)).toBe(true);
  });
});

describe('normalizeNutritionResult accuracy & null handling', () => {
  it('preserves null instead of fabricating 0 when nutrients are unavailable', () => {
    const normalized = normalizeNutritionResult({
      isFoodDetected: false,
      identificationConfidence: 'unidentified',
      uncertaintyNotice: 'Image is too blurry to identify any food.',
      caloriesKcal: null,
      totalCarbohydratesGrams: undefined,
      proteinGrams: 'invalid',
      totalFatGrams: null,
      glycemicIndex: {
        value: null,
        category: 'High',
        sourceType: 'verified_reference',
        explanation: null,
      },
      glycemicLoad: {
        value: null,
        category: 'Low',
        basisNote: null,
      },
    });

    expect(normalized.isFoodDetected).toBe(false);
    expect(normalized.identificationConfidence).toBe('unidentified');
    expect(normalized.caloriesKcal).toBeNull();
    expect(normalized.totalCarbohydratesGrams).toBeNull();
    expect(normalized.proteinGrams).toBeNull();
    expect(normalized.totalFatGrams).toBeNull();
    expect(normalized.glycemicIndex.value).toBeNull();
    expect(normalized.glycemicIndex.category).toBeNull();
    expect(normalized.glycemicIndex.sourceType).toBe('unavailable');
    expect(normalized.glycemicLoad.value).toBeNull();
    expect(normalized.glycemicLoad.category).toBeNull();
  });

  it('distinguishes verified_reference GI from estimated GI', () => {
    const verified = normalizeNutritionResult({
      isFoodDetected: true,
      identificationConfidence: 'high',
      glycemicIndex: {
        value: 36,
        category: 'Low',
        sourceType: 'verified_reference',
        explanation: 'Standard reference GI for a whole raw apple.',
      },
    });
    expect(verified.glycemicIndex.sourceType).toBe('verified_reference');
    expect(verified.glycemicIndex.value).toBe(36);
  });
});
