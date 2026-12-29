import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { getAdminConfigSummary, requireAdmin } from './server/auth.ts';
import {
  analyzeHardwarePhotos,
  generateProductDraftListing,
  getAiDiagnostics,
  getConfiguredModels,
  isAiConfigured,
  isStorageBucketConfigured,
  researchPakistanMarketPrice,
} from './server/ai.ts';
import { PRODUCT_CATEGORIES } from './src/lib/categories.ts';

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const SAFE_UPLOAD_FILENAME = /^[a-f0-9-]+\.(jpg|png|webp)$/;

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function detectImageExtension(buffer: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 6 * 1024 * 1024, // 6MB max per photo
    files: 6,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP photographs are supported.'));
    }
  },
});

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    frameguard: false, // Required for AI Studio preview iframe
  })
);

app.use(express.json({ limit: '2mb' }));

const generalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
});

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI rate limit reached. Please wait a minute before retrying.' },
});

const uploadRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many uploads. Please wait a minute.' },
});

app.use('/api', generalApiLimiter);

// Health endpoint (non-secret readiness summary)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'CoreVault API',
    aiConfigured: isAiConfigured(),
    storageBucketConfigured: isStorageBucketConfigured(),
    models: getConfiguredModels(),
  });
});

// Admin-only AI diagnostics & usage stats
app.get('/api/ai/stats', requireAdmin, (_req, res) => {
  res.json({
    ok: true,
    ai: getAiDiagnostics(),
    auth: getAdminConfigSummary(),
    storageBucketConfigured: isStorageBucketConfigured(),
  });
});

// Serve validated uploaded images securely
app.get('/api/uploads/:filename', (req, res) => {
  const filename = req.params.filename || '';
  if (!SAFE_UPLOAD_FILENAME.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, filename);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// Admin image deletion for legacy/fallback server uploads
app.delete('/api/uploads/:filename', uploadRateLimiter, requireAdmin, (req, res) => {
  const filename = req.params.filename || '';
  if (!SAFE_UPLOAD_FILENAME.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, filename);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  try {
    fs.unlinkSync(resolved);
    res.json({ ok: true, deleted: filename });
  } catch (err) {
    console.error('Upload delete error:', err);
    res.status(500).json({ error: 'Unable to delete image file.' });
  }
});

// Admin image upload endpoint
app.post(
  '/api/uploads',
  uploadRateLimiter,
  requireAdmin,
  (req, res, next) => {
    upload.array('photos', 6)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Upload validation failed.' });
        return;
      }
      next();
    });
  },
  (req, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Please select at least one photograph to upload.' });
      return;
    }

    const saved: Array<{ url: string; mimeType: string; size: number; originalName: string }> = [];
    for (const file of files) {
      const detected = detectImageExtension(file.buffer);
      if (!detected) {
        res.status(400).json({
          error: `File "${file.originalname}" is not a valid JPG, PNG, or WebP image.`,
        });
        return;
      }
      const filename = `${crypto.randomUUID()}.${detected.ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, filename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Unsafe destination path.' });
        return;
      }
      fs.writeFileSync(targetPath, file.buffer);
      saved.push({
        url: `/api/uploads/${filename}`,
        mimeType: detected.mime,
        size: file.size,
        originalName: file.originalname.slice(0, 120),
      });
    }

    res.status(201).json({ files: saved });
  }
);

function mapAiErrorStatus(err: unknown): number {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (msg.includes('not configured')) return 503;
  if (msg.includes('429') || msg.includes('rate limit') || msg.includes('resource_exhausted')) {
    return 429;
  }
  if (msg.includes('blocked') || msg.includes('only images') || msg.includes('invalid')) {
    return 400;
  }
  return 502;
}

// Zod schemas for AI routes
const AnalyzeSchema = z.object({
  imageUrls: z.array(z.string().min(5).max(1200)).min(1).max(6),
  adminNotes: z.string().max(1500).optional(),
});

app.post('/api/ai/analyze', aiRateLimiter, requireAdmin, async (req, res) => {
  const parsed = AnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide 1 to 6 uploaded photo URLs.' });
    return;
  }
  try {
    const result = await analyzeHardwarePhotos({
      imageUrls: parsed.data.imageUrls,
      adminNotes: parsed.data.adminNotes,
    });
    res.json({ ok: true, identification: result });
  } catch (err) {
    console.error('AI analyze error:', err);
    const message = err instanceof Error ? err.message : 'AI photo analysis failed.';
    res.status(mapAiErrorStatus(err)).json({ error: message });
  }
});

const ResearchSchema = z.object({
  brand: z.string().min(1).max(120),
  model: z.string().min(1).max(180),
  modelNumber: z.string().max(120).optional(),
  categoryName: z.string().min(1).max(120),
  condition: z.string().max(60).optional(),
  testingStatus: z.string().max(60).optional(),
  warranty: z.string().max(160).optional(),
  notes: z.string().max(1000).optional(),
});

app.post('/api/ai/research', aiRateLimiter, requireAdmin, async (req, res) => {
  const parsed = ResearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Brand, model, and category are required for market research.' });
    return;
  }
  try {
    const result = await researchPakistanMarketPrice(parsed.data);
    res.json({ ok: true, research: result });
  } catch (err) {
    console.error('AI research error:', err);
    const message =
      err instanceof Error ? err.message : 'Pakistani market price research failed.';
    res.status(mapAiErrorStatus(err)).json({ error: message });
  }
});

const GenerateListingSchema = z.object({
  identification: z.object({
    categorySlug: z.string().min(1).max(80),
    group: z.enum(['desktop', 'laptop']),
    brand: z.string().max(120),
    model: z.string().max(180),
    modelNumber: z.string().max(120),
    title: z.string().max(180),
    specs: z.array(z.object({ key: z.string().max(80), value: z.string().max(200) })).max(30),
    compatibility: z.string().max(600),
    visibleConditionNotes: z.string().max(1000),
    visibleDamageDetected: z.array(z.string().max(200)).max(20),
    ocrTextDetected: z.array(z.string().max(200)).max(30),
    missingInfo: z.array(z.string().max(200)).max(20),
    clarificationQuestions: z.array(z.string().max(250)).max(15),
    needsMorePhotos: z.boolean(),
    needsManualConfirmation: z.boolean().optional(),
    confidenceScore: z.number().min(0).max(100),
    confidenceReason: z.string().max(500),
  }),
  marketResearch: z.any().optional().nullable(),
  confirmedCondition: z.string().min(1).max(60),
  confirmedTestingStatus: z.string().min(1).max(60),
  confirmedWarranty: z.string().max(200),
  manualPricePkr: z.number().positive().max(10000000).optional().nullable(),
});

app.post('/api/ai/generate-listing', aiRateLimiter, requireAdmin, async (req, res) => {
  const parsed = GenerateListingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid listing generation payload.' });
    return;
  }
  try {
    const draft = await generateProductDraftListing({
      identification: {
        ...parsed.data.identification,
        needsManualConfirmation: Boolean(parsed.data.identification.needsManualConfirmation),
      },
      marketResearch: parsed.data.marketResearch ?? null,
      confirmedCondition: parsed.data.confirmedCondition,
      confirmedTestingStatus: parsed.data.confirmedTestingStatus,
      confirmedWarranty: parsed.data.confirmedWarranty,
      manualPricePkr: parsed.data.manualPricePkr ?? null,
    });
    res.json({ ok: true, draft });
  } catch (err) {
    console.error('AI generate listing error:', err);
    const message = err instanceof Error ? err.message : 'Draft listing generation failed.';
    res.status(mapAiErrorStatus(err)).json({ error: message });
  }
});

// SEO: robots.txt and sitemap.xml
function getBaseUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL;
  if (envUrl && envUrl.startsWith('http')) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

app.get('/robots.txt', (req, res) => {
  const base = getBaseUrl(req);
  res
    .type('text/plain')
    .send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /checkout',
        'Disallow: /orders',
        'Disallow: /dashboard',
        `Sitemap: ${base}/sitemap.xml`,
      ].join('\n')
    );
});

app.get('/sitemap.xml', (req, res) => {
  const base = getBaseUrl(req);
  const staticPaths = [
    '/',
    '/products',
    '/categories',
    '/about',
    '/contact',
    '/track',
    '/policies/privacy',
    '/policies/terms',
    '/policies/returns',
  ];
  const categoryPaths = PRODUCT_CATEGORIES.map((c) => `/category/${c.slug}`);
  const urls = [...staticPaths, ...categoryPaths];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((p) => `  <url><loc>${base}${p}</loc></url>`).join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CoreVault server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CoreVault server:', err);
  process.exit(1);
});
