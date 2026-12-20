import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { requireAuth, type AuthedRequest } from './server/auth.ts';
import { ensureSchema, isMysqlConfigured } from './server/db.ts';
import { createApiRouter } from './server/routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_BUDGET_MODEL = process.env.GEMINI_BUDGET_MODEL || 'gemini-2.5-flash';
const GEMINI_TRANSCRIBE_MODEL = process.env.GEMINI_TRANSCRIBE_MODEL || 'gemini-2.5-flash';

interface RateBucket {
  count: number;
  resetAt: number;
}
const aiRateLimits = new Map<string, RateBucket>();
const AI_RATE_LIMIT_MAX = Number(process.env.AI_RATE_LIMIT_MAX) || 25;
const AI_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

function requireAiAuthAndQuota(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    const uid = req.authUser?.uid || req.ip || 'anon';
    const now = Date.now();
    const bucket = aiRateLimits.get(uid);
    if (!bucket || now >= bucket.resetAt) {
      aiRateLimits.set(uid, { count: 1, resetAt: now + AI_RATE_LIMIT_WINDOW_MS });
    } else if (bucket.count >= AI_RATE_LIMIT_MAX) {
      res.status(429).json({
        error: 'Has alcanzado el límite temporal de peticiones IA. Espera unos minutos e inténtalo de nuevo.',
      });
      return;
    } else {
      bucket.count += 1;
    }
    next();
  });
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en el entorno del servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getHttpStatusFromError(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
  return 500;
}

function formatAiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return 'Falta la clave de Gemini en Settings > Secrets.';
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return 'La clave de Gemini no es válida o no tiene permisos. Revisa Settings > Secrets.';
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return 'Se ha alcanzado el límite de cuota de Gemini. Inténtalo de nuevo en unos segundos o revisa tu plan en Settings > Secrets.';
  }
  return `No se pudo completar la operación con IA: ${raw}`;
}

interface MediaPartInput {
  mimeType: string;
  data: string;
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const ALLOWED_AUDIO_MIMES = new Set(['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']);

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'obraflow-api',
      mysqlConfigured: isMysqlConfigured(),
    });
  });

  if (isMysqlConfigured()) {
    void ensureSchema().catch((err) => {
      console.error('Warning initializing MySQL schema on boot:', err);
    });
  }

  app.post('/api/ai/generate-budget', requireAiAuthAndQuota, async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        prompt?: unknown;
        method?: unknown;
        qualityTier?: unknown;
        ivaRate?: unknown;
        images?: unknown;
      };

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt || prompt.length < 5) {
        res.status(400).json({ error: 'Describe la obra con al menos 5 caracteres para generar el presupuesto.' });
        return;
      }
      if (prompt.length > 4000) {
        res.status(400).json({ error: 'La descripción excede el máximo de 4.000 caracteres.' });
        return;
      }

      const method = typeof body.method === 'string' ? body.method.slice(0, 40) : 'Con IA';
      const qualityTier =
        body.qualityTier === 'economico' || body.qualityTier === 'premium' ? body.qualityTier : 'estandar';
      const ivaRate = typeof body.ivaRate === 'number' && body.ivaRate >= 0 && body.ivaRate <= 21 ? body.ivaRate : 10;

      const mediaParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
      if (Array.isArray(body.images)) {
        for (const item of body.images.slice(0, 3)) {
          if (
            item &&
            typeof item === 'object' &&
            typeof (item as MediaPartInput).mimeType === 'string' &&
            typeof (item as MediaPartInput).data === 'string' &&
            ALLOWED_IMAGE_MIMES.has((item as MediaPartInput).mimeType)
          ) {
            mediaParts.push({
              inlineData: {
                mimeType: (item as MediaPartInput).mimeType,
                data: (item as MediaPartInput).data,
              },
            });
          }
        }
      }

      const ai = getAiClient();
      const qualityGuidance =
        qualityTier === 'economico'
          ? 'Gama Económica: materiales funcionales de entrada y precios ajustados.'
          : qualityTier === 'premium'
            ? 'Gama Premium: materiales porcelánicos rectificados, grifería de alta gama y acabados de diseño.'
            : 'Gama Estándar: equilibrio profesional calidad-precio habitual en reformas en España.';

      const instruction = `Eres un jefe de obra y técnico de mediciones en España (normativa CTE, precios reales de mercado español en euros).
Analiza la solicitud del profesional (método: ${method}) y genera una propuesta técnica estructurada por capítulos y partidas.
${qualityGuidance}
El IVA habitual para reformas de vivienda en España es ${ivaRate} %.
Reglas estrictas:
- Devuelve entre 2 y 5 capítulos lógicos (ej. "01. Demoliciones", "02. Fontanería", "03. Sanitarios", "04. Revestimientos").
- Devuelve entre 4 y 10 partidas técnicas detalladas y realistas.
- Para cada partida, laborCost es el coste unitario de mano de obra (€), materialCost es el coste unitario de material (€), y unitPrice es el precio de venta unitario al cliente (€), siempre mayor que (laborCost + materialCost) para asegurar un margen realista del 25%-35%.
- Incluye códigos técnicos cortos (DEM-001, FON-014, ALB-003, REV-022, ELE-010, etc.) y unidades estándar (m², ud, ml, pa).`;

      const parts = [
        ...mediaParts,
        {
          text: `Descripción de la reforma o proyecto:\n${prompt}`,
        },
      ];

      const response = await ai.models.generateContent({
        model: GEMINI_BUDGET_MODEL,
        contents: { parts },
        config: {
          systemInstruction: instruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Título breve del presupuesto, ej. Reforma integral baño 6 m²' },
              summary: { type: Type.STRING, description: 'Resumen técnico breve de la propuesta' },
              chapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    name: { type: Type.STRING },
                  },
                  required: ['code', 'name'],
                },
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    chapterCode: { type: Type.STRING },
                    code: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    unit: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    laborCost: { type: Type.NUMBER },
                    materialCost: { type: Type.NUMBER },
                    unitPrice: { type: Type.NUMBER },
                    vatRate: { type: Type.NUMBER },
                    isOptional: { type: Type.BOOLEAN },
                  },
                  required: [
                    'chapterCode',
                    'code',
                    'title',
                    'description',
                    'unit',
                    'quantity',
                    'laborCost',
                    'materialCost',
                    'unitPrice',
                    'vatRate',
                    'isOptional',
                  ],
                },
              },
            },
            required: ['title', 'summary', 'chapters', 'items'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'El modelo no devolvió contenido para el presupuesto.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({ error: formatAiErrorMessage(err) });
    }
  });

  app.use('/api', createApiRouter());

  app.post('/api/ai/transcribe-audio', requireAiAuthAndQuota, async (req: Request, res: Response) => {
    try {
      const body = req.body as { mimeType?: unknown; data?: unknown };
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim() : '';
      const data = typeof body.data === 'string' ? body.data.trim() : '';

      if (!mimeType || !ALLOWED_AUDIO_MIMES.has(mimeType) || !data) {
        res.status(400).json({ error: 'Formato de audio no válido o grabación vacía.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_TRANSCRIBE_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data,
              },
            },
            {
              text: 'Transcribe este audio en español de España. Es un dictado técnico de un profesional de reformas o construcción describiendo mediciones, partidas y materiales. Devuelve únicamente el texto transcrito limpio.',
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(502).json({ error: 'No se pudo transcribir el audio.' });
        return;
      }
      res.json({ transcript });
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({ error: formatAiErrorMessage(err) });
    }
  });

  app.use('/api', createApiRouter());

  app.post('/api/ai/scan-ticket', requireAiAuthAndQuota, async (req: Request, res: Response) => {
    try {
      const body = req.body as { mimeType?: unknown; data?: unknown };
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const data = typeof body.data === 'string' ? body.data.trim() : '';

      if (!mimeType || !ALLOWED_IMAGE_MIMES.has(mimeType) || !data) {
        res.status(400).json({ error: 'Adjunta una imagen o PDF válido del ticket o albarán.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_BUDGET_MODEL,
        contents: {
          parts: [
            { inlineData: { mimeType, data } },
            { text: 'Extrae los datos contables de este ticket o albarán de materiales de obra en España.' },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              supplier: { type: Type.STRING },
              date: { type: Type.STRING },
              concept: { type: Type.STRING },
              category: { type: Type.STRING },
              totalAmount: { type: Type.NUMBER },
              vatAmount: { type: Type.NUMBER },
            },
            required: ['supplier', 'date', 'concept', 'category', 'totalAmount', 'vatAmount'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'No se pudieron leer los datos del documento.' });
        return;
      }
      res.json(JSON.parse(rawText));
    } catch (err) {
      const status = getHttpStatusFromError(err);
      res.status(status).json({ error: formatAiErrorMessage(err) });
    }
  });

  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ObraFlow server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start ObraFlow server:', err);
  process.exit(1);
});
