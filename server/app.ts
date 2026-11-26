import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AnalyzeApiResponse } from '../shared/nutrition.js';
import {
  DEFAULT_GEMINI_MODEL,
  GeminiFoodAnalyzer,
  type ImageAnalyzer,
} from './geminiAnalyzer.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB in-memory cap

export interface CreateAppOptions {
  analyzer?: ImageAnalyzer;
  serveStatic?: boolean;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'blob:', 'data:'],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: ["'self'"],
        },
      },
    })
  );

  // Strict in-memory upload only — zero temporary disk files
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_IMAGE_BYTES,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
        cb(new Error('Unsupported image format. Please capture a JPEG, PNG, or WebP photo.'));
        return;
      }
      cb(null, true);
    },
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: 'none',
      mode: 'ephemeral-gemini-only',
      geminiConfigured: Boolean(options.analyzer || process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/analyze', upload.single('image'), async (req: Request, res: Response) => {
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      res.status(400).json({ error: 'No food image was provided for analysis.' });
      return;
    }

    try {
      const analyzer = resolveAnalyzer(options.analyzer);
      const { analysis, model } = await analyzer.analyzeFoodImage(file.buffer, file.mimetype);

      const payload: AnalyzeApiResponse = {
        analysis,
        analyzedAt: new Date().toISOString(),
        model,
        ephemeralNotice:
          'Processed in volatile memory only. Image and nutritional results were not stored.',
      };

      res.status(200).json(payload);
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        res.status(503).json({
          error:
            'Server Gemini API key is not configured. Set GEMINI_API_KEY in backend environment variables.',
        });
        return;
      }

      // Log only high-level redacted error message; never log image bytes or secrets
      const rawMessage = err instanceof Error ? err.message : 'Gemini analysis failed.';
      const safeMessage = rawMessage.replace(/(AIza|AQ\.)[A-Za-z0-9._-]+/g, '[REDACTED_KEY]');
      console.error('[analyze] Analysis error:', safeMessage);
      res.status(502).json({
        error: 'Real-time Gemini analysis could not be completed. Please try capturing again.',
        detail: safeMessage,
      });
    } finally {
      // Wipe in-memory image buffer immediately after processing
      if (file.buffer && Buffer.isBuffer(file.buffer)) {
        file.buffer.fill(0);
      }
    }
  });

  // Multer / upload error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Image is too large. Maximum allowed size is 8 MB.' });
        return;
      }
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }

    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }

    next(err);
  });

  if (options.serveStatic) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDistDir = path.resolve(__dirname, '../dist');
    app.use(express.static(clientDistDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}

class MissingApiKeyError extends Error {
  constructor() {
    super('GEMINI_API_KEY is missing');
  }
}

function resolveAnalyzer(injected?: ImageAnalyzer): ImageAnalyzer {
  if (injected) return injected;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new MissingApiKeyError();
  }
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return new GeminiFoodAnalyzer(apiKey, model);
}
