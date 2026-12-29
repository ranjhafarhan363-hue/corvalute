import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { PRODUCT_CATEGORIES, CONDITION_OPTIONS, TESTING_OPTIONS } from '../src/lib/categories.ts';

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const SAFE_UPLOAD_FILENAME = /^[a-f0-9-]+\.(jpg|png|webp)$/;
const MAX_REMOTE_IMAGE_BYTES = 8 * 1024 * 1024;
const DEFAULT_GEMINI_MODEL = 'gemini-helium';

let sharedClient: GoogleGenAI | null = null;
let cachedStorageBucket: string | null = null;

function getStorageBucket(): string {
  if (cachedStorageBucket !== null) return cachedStorageBucket;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { storageBucket?: string };
    cachedStorageBucket = (parsed.storageBucket || '').trim();
  } catch {
    cachedStorageBucket = '';
  }
  return cachedStorageBucket;
}

export function isStorageBucketConfigured(): boolean {
  return getStorageBucket().length > 0;
}

export function getConfiguredModels() {
  const base = (process.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
  return {
    default: base,
    vision: (process.env.GEMINI_MODEL_VISION || '').trim() || base,
    research: (process.env.GEMINI_MODEL_RESEARCH || '').trim() || base,
    listing: (process.env.GEMINI_MODEL_LISTING || '').trim() || base,
  };
}

// Lightweight in-memory usage & reliability telemetry (admin-only diagnostics, never exposes secrets)
interface OperationStats {
  calls: number;
  succeeded: number;
  failed: number;
}

const aiStats = {
  totalCalls: 0,
  succeeded: 0,
  failed: 0,
  retries: 0,
  lastUsedAt: null as string | null,
  lastError: null as string | null,
  lastErrorAt: null as string | null,
  byOperation: {
    analyze: { calls: 0, succeeded: 0, failed: 0 } as OperationStats,
    research: { calls: 0, succeeded: 0, failed: 0 } as OperationStats,
    generateListing: { calls: 0, succeeded: 0, failed: 0 } as OperationStats,
  },
};

export function getAiDiagnostics() {
  return {
    configured: isAiConfigured(),
    models: getConfiguredModels(),
    usage: {
      totalCalls: aiStats.totalCalls,
      succeeded: aiStats.succeeded,
      failed: aiStats.failed,
      retries: aiStats.retries,
      lastUsedAt: aiStats.lastUsedAt,
      lastError: aiStats.lastError,
      lastErrorAt: aiStats.lastErrorAt,
      byOperation: aiStats.byOperation,
    },
  };
}

function recordAiStart(op: keyof typeof aiStats.byOperation) {
  aiStats.totalCalls += 1;
  aiStats.byOperation[op].calls += 1;
  aiStats.lastUsedAt = new Date().toISOString();
}

function recordAiSuccess(op: keyof typeof aiStats.byOperation) {
  aiStats.succeeded += 1;
  aiStats.byOperation[op].succeeded += 1;
}

function recordAiFailure(op: keyof typeof aiStats.byOperation, err: unknown) {
  aiStats.failed += 1;
  aiStats.byOperation[op].failed += 1;
  const rawMsg = err instanceof Error ? err.message : String(err);
  aiStats.lastError = rawMsg.slice(0, 220);
  aiStats.lastErrorAt = new Date().toISOString();
}

function isRetryableError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    msg.includes('not configured') ||
    msg.includes('invalid') ||
    msg.includes('api key') ||
    msg.includes('400') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('only images') ||
    msg.includes('blocked unsafe')
  ) {
    return false;
  }
  return (
    msg.includes('429') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('resource_exhausted') ||
    msg.includes('unavailable') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt += 1;
      if (attempt > maxRetries || !isRetryableError(err)) {
        throw err;
      }
      aiStats.retries += 1;
      const delayMs = 600 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'AI service is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI analysis.'
    );
  }
  if (!sharedClient) {
    sharedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedClient;
}

export function isAiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && key !== 'MY_GEMINI_API_KEY');
}

function detectMimeFromBuffer(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function getMimeFromExt(filename: string): string {
  if (filename.endsWith('.png')) return 'image/png';
  if (filename.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Reads an image from either:
 *  - Local CoreVault upload path: /api/uploads/<uuid>.(jpg|png|webp)
 *  - Strictly allowlisted Firebase Storage bucket URL for this exact project
 */
async function readImageAsBase64(imageUrl: string): Promise<{ mime_type: string; data: string }> {
  const localPrefix = '/api/uploads/';
  if (imageUrl.startsWith(localPrefix)) {
    const filename = imageUrl.slice(localPrefix.length);
    if (!SAFE_UPLOAD_FILENAME.test(filename)) {
      throw new Error('Invalid uploaded image reference.');
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      throw new Error('Blocked unsafe image path.');
    }
    if (!fs.existsSync(resolved)) {
      throw new Error(`Uploaded image not found: ${filename}`);
    }
    const buf = fs.readFileSync(resolved);
    const mime = detectMimeFromBuffer(buf) || getMimeFromExt(filename);
    return { mime_type: mime, data: buf.toString('base64') };
  }

  // Strictly allowlist HTTPS Firebase Storage URLs for our configured bucket (prevents SSRF)
  const bucket = getStorageBucket();
  if (bucket && imageUrl.startsWith('https://firebasestorage.googleapis.com/')) {
    let parsed: URL;
    try {
      parsed = new URL(imageUrl);
    } catch {
      throw new Error('Invalid image URL.');
    }
    const expectedPrefix = `/v0/b/${bucket}/o/`;
    if (
      parsed.origin !== 'https://firebasestorage.googleapis.com' ||
      !parsed.pathname.startsWith(expectedPrefix)
    ) {
      throw new Error('Blocked image URL outside the CoreVault storage bucket.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const resp = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'error',
        signal: controller.signal,
      });
      if (!resp.ok) {
        throw new Error(`Unable to read image from Firebase Storage (HTTP ${resp.status}).`);
      }
      const contentLen = Number(resp.headers.get('content-length') || '0');
      if (contentLen > MAX_REMOTE_IMAGE_BYTES) {
        throw new Error('Uploaded image exceeds the 8 MB analysis limit.');
      }
      const arr = await resp.arrayBuffer();
      if (arr.byteLength === 0 || arr.byteLength > MAX_REMOTE_IMAGE_BYTES) {
        throw new Error('Uploaded image size is invalid for analysis.');
      }
      const buf = Buffer.from(arr);
      const detectedMime = detectMimeFromBuffer(buf);
      if (!detectedMime) {
        throw new Error('Storage file is not a valid JPG, PNG, or WebP photograph.');
      }
      return { mime_type: detectedMime, data: buf.toString('base64') };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Only images uploaded directly to CoreVault storage can be analyzed.');
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

export interface ProductIdentificationResult {
  categorySlug: string;
  group: 'desktop' | 'laptop';
  brand: string;
  model: string;
  modelNumber: string;
  title: string;
  specs: Array<{ key: string; value: string }>;
  compatibility: string;
  visibleConditionNotes: string;
  visibleDamageDetected: string[];
  ocrTextDetected: string[];
  missingInfo: string[];
  clarificationQuestions: string[];
  needsMorePhotos: boolean;
  needsManualConfirmation: boolean;
  confidenceScore: number;
  confidenceReason: string;
}

const VALID_SLUGS = PRODUCT_CATEGORIES.map((c) => c.slug);

export async function analyzeHardwarePhotos(params: {
  imageUrls: string[];
  adminNotes?: string;
}): Promise<ProductIdentificationResult> {
  recordAiStart('analyze');
  try {
    const ai = getAiClient();
    const models = getConfiguredModels();
    const imageBlocks = await Promise.all(
      params.imageUrls.map(async (url) => {
        const img = await readImageAsBase64(url);
        return {
          type: 'image' as const,
          mime_type: img.mime_type,
          data: img.data,
        };
      })
    );

    const categoryListText = PRODUCT_CATEGORIES.map(
      (c) => `- ${c.slug} (${c.group}): ${c.name}`
    ).join('\n');

    const promptText = [
      'Analyze these photographs of a single second-hand PC or laptop hardware component for CoreVault Pakistan.',
      'Cross-reference ALL provided angles together and perform careful OCR on every visible label, barcode, sticker, PCB marking, heat spreader, and logo.',
      params.adminNotes ? `Admin notes / clarification: ${params.adminNotes}` : '',
      '',
      'Valid categorySlug values (pick the closest exact match):',
      categoryListText,
      '',
      'STRICT ACCURACY RULES:',
      '1. NEVER invent, estimate, or guess missing specifications (e.g., VRAM size, capacity, speed, socket, wattage, health %, panel resolution) if not clearly readable or unambiguously proven by the exact confirmed model number.',
      '2. If the exact model or variant is ambiguous from the photos, leave modelNumber empty, lower confidenceScore below 75, list missingInfo, and ask crisp clarificationQuestions requesting specific extra photos (e.g. rear sticker, PCB label, port I/O, IHS close-up).',
      '3. NEVER assume testing status (working/untested) or warranty — those require manual admin confirmation.',
      '4. Report every visible physical flaw honestly (bent pins, cracked shroud, corrosion, missing screws, burn marks, frayed cables, heavy dust, broken bezel).',
      '5. Set confidenceScore from 0 to 100 strictly based on label readability and visual certainty.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: models.vision,
        system_instruction:
          'You are CoreVault Hardware Vision AI, a senior PC & laptop component technician specializing in used hardware identification, OCR label reading, and physical damage inspection. Never hallucinate specifications, part numbers, or condition claims.',
        input: [...imageBlocks, { type: 'text', text: promptText }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              categorySlug: { type: 'string', description: 'Exact slug from the valid list.' },
              group: { type: 'string', enum: ['desktop', 'laptop'] },
              brand: { type: 'string' },
              model: { type: 'string' },
              modelNumber: { type: 'string' },
              title: { type: 'string' },
              specs: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    key: { type: 'string' },
                    value: { type: 'string' },
                  },
                  required: ['key', 'value'],
                },
              },
              compatibility: { type: 'string' },
              visibleConditionNotes: { type: 'string' },
              visibleDamageDetected: { type: 'array', items: { type: 'string' } },
              ocrTextDetected: { type: 'array', items: { type: 'string' } },
              missingInfo: { type: 'array', items: { type: 'string' } },
              clarificationQuestions: { type: 'array', items: { type: 'string' } },
              needsMorePhotos: { type: 'boolean' },
              confidenceScore: { type: 'number' },
              confidenceReason: { type: 'string' },
            },
            required: [
              'categorySlug',
              'group',
              'brand',
              'model',
              'modelNumber',
              'title',
              'specs',
              'compatibility',
              'visibleConditionNotes',
              'visibleDamageDetected',
              'ocrTextDetected',
              'missingInfo',
              'clarificationQuestions',
              'needsMorePhotos',
              'confidenceScore',
              'confidenceReason',
            ],
          },
        },
      })
    );

    const parsed = safeJsonParse<Omit<ProductIdentificationResult, 'needsManualConfirmation'> | null>(
      interaction.output_text,
      null
    );
    if (!parsed) {
      throw new Error('AI returned an unreadable identification payload. Please retry analysis.');
    }

    const normalizedSlug = VALID_SLUGS.includes(parsed.categorySlug)
      ? parsed.categorySlug
      : parsed.group === 'laptop'
      ? 'laptop-other'
      : 'desktop-other';

    const normalizedGroup: 'desktop' | 'laptop' = normalizedSlug.startsWith('laptop-')
      ? 'laptop'
      : 'desktop';

    const confidenceScore = Math.max(0, Math.min(100, Math.round(Number(parsed.confidenceScore) || 0)));
    const cleanMissing = Array.isArray(parsed.missingInfo) ? parsed.missingInfo.filter(Boolean) : [];
    const cleanQuestions = Array.isArray(parsed.clarificationQuestions)
      ? parsed.clarificationQuestions.filter(Boolean)
      : [];
    const cleanSpecs = Array.isArray(parsed.specs)
      ? parsed.specs.filter(
          (s) =>
            s &&
            typeof s.key === 'string' &&
            typeof s.value === 'string' &&
            s.key.trim().length > 0 &&
            s.value.trim().length > 0 &&
            !/^(unknown|n\/a|tbd|maybe|unsure|guessed)/i.test(s.value.trim())
        )
      : [];

    const needsManualConfirmation =
      confidenceScore < 75 ||
      Boolean(parsed.needsMorePhotos) ||
      cleanMissing.length > 0 ||
      !parsed.model?.trim() ||
      !parsed.modelNumber?.trim();

    recordAiSuccess('analyze');
    return {
      ...parsed,
      specs: cleanSpecs,
      missingInfo: cleanMissing,
      clarificationQuestions: cleanQuestions,
      categorySlug: normalizedSlug,
      group: normalizedGroup,
      confidenceScore,
      needsManualConfirmation,
    };
  } catch (err) {
    recordAiFailure('analyze', err);
    throw err;
  }
}

export interface GroundedSource {
  url: string;
  title: string;
}

export interface MarketComparisonItem {
  sourceName: string;
  sourceUrl: string;
  sourceDomain?: string;
  listingTitle: string;
  pricePkr: number;
  itemCondition: 'used' | 'refurbished' | 'new' | 'unknown';
  priceType: 'advertised' | 'confirmed_sold';
  notes: string;
  suspicious?: boolean;
  suspiciousReason?: string;
}

export interface MarketResearchResult {
  researchedAt: string;
  marketSummary: string;
  insufficientData: boolean;
  dataConfidence: 'high' | 'medium' | 'low' | 'insufficient';
  independentUsedCount: number;
  suspiciousCount: number;
  sources: GroundedSource[];
  comparisons: MarketComparisonItem[];
  pricing: {
    minMarketPkr: number | null;
    medianMarketPkr: number | null;
    avgMarketPkr: number | null;
    recommendedSellingPkr: number | null;
    quickSalePkr: number | null;
    minAcceptablePkr: number | null;
    evidenceSummary: string;
    adjustments: string[];
  };
  warnings: string[];
}

function normalizeDomain(urlStr: string, fallbackName: string): string {
  if (urlStr) {
    try {
      const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
      if (host) return host;
    } catch {
      // fall through
    }
  }
  return fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 40) || 'unknown';
}

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function roundNicePkr(val: number): number {
  if (val >= 20000) return Math.round(val / 500) * 500;
  if (val >= 5000) return Math.round(val / 100) * 100;
  return Math.round(val / 50) * 50;
}

/**
 * Pure deterministic Pakistani used-hardware market valuation engine.
 * Enforces >= 3 independent non-suspicious USED listings before returning a confident estimate.
 */
export function computeMarketEstimate(params: {
  comparisons: MarketComparisonItem[];
  condition?: string;
  testingStatus?: string;
  warranty?: string;
  modelDisclaimedInsufficient?: boolean;
}): {
  sanitizedComparisons: MarketComparisonItem[];
  independentUsedCount: number;
  suspiciousCount: number;
  insufficientData: boolean;
  dataConfidence: 'high' | 'medium' | 'low' | 'insufficient';
  pricing: MarketResearchResult['pricing'];
  warnings: string[];
} {
  const warnings: string[] = [];

  // 1. Deduplicate comparisons
  const seenKeys = new Set<string>();
  const deduped: MarketComparisonItem[] = [];
  for (const item of params.comparisons) {
    if (!Number.isFinite(item.pricePkr) || item.pricePkr <= 0) continue;
    const pricePkr = Math.round(item.pricePkr);
    const domain = normalizeDomain(item.sourceUrl, item.sourceName);
    const titleKey = (item.listingTitle || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const key = `${domain}|${titleKey}|${pricePkr}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push({
      ...item,
      sourceDomain: domain,
      pricePkr,
      suspicious: false,
      suspiciousReason: '',
    });
  }

  // 2. Separate used comparisons and flag extreme price outliers deterministically
  const usedItems = deduped.filter((c) => c.itemCondition === 'used');
  if (usedItems.length >= 3) {
    const rawMedian = computeMedian(usedItems.map((u) => u.pricePkr));
    for (const item of usedItems) {
      if (item.pricePkr < rawMedian * 0.35) {
        item.suspicious = true;
        item.suspiciousReason = 'Abnormally low vs peer median (possible parts-only, box-only, or fake ad).';
      } else if (item.pricePkr > rawMedian * 2.5) {
        item.suspicious = true;
        item.suspiciousReason = 'Abnormally high vs peer median (possible bundle or retail/new mislabeling).';
      }
    }
  }

  const suspiciousCount = deduped.filter((c) => c.suspicious).length;
  if (suspiciousCount > 0) {
    warnings.push(
      `Excluded ${suspiciousCount} suspicious outlier listing(s) from the market average and pricing recommendation.`
    );
  }

  const cleanUsed = usedItems.filter((c) => !c.suspicious);
  const independentDomains = new Set(cleanUsed.map((c) => c.sourceDomain || 'unknown'));
  const independentUsedCount = independentDomains.size;

  const refNewCount = deduped.filter((c) => c.itemCondition === 'new').length;
  const refRefurbCount = deduped.filter((c) => c.itemCondition === 'refurbished').length;
  if (refNewCount > 0 || refRefurbCount > 0) {
    warnings.push(
      `Kept ${refNewCount} new and ${refRefurbCount} refurbished listing(s) strictly as reference context — excluded from used pricing math.`
    );
  }

  // 3. Enforce minimum 3 independent used comparisons before claiming a reliable estimate
  if (params.modelDisclaimedInsufficient || independentUsedCount < 3) {
    const reason =
      independentUsedCount === 0
        ? 'No verified Pakistani used-hardware listings found for this exact model.'
        : `Only ${independentUsedCount} independent Pakistani used-hardware source(s) found (minimum 3 required for a reliable market estimate).`;
    warnings.push(`${reason} Enter selling price manually after verifying local market rates.`);
    return {
      sanitizedComparisons: deduped,
      independentUsedCount,
      suspiciousCount,
      insufficientData: true,
      dataConfidence: 'insufficient',
      pricing: {
        minMarketPkr: null,
        medianMarketPkr: null,
        avgMarketPkr: null,
        recommendedSellingPkr: null,
        quickSalePkr: null,
        minAcceptablePkr: null,
        evidenceSummary: `Insufficient market data — ${reason} Available evidence is shown below for reference only; do not rely on it as a verified market average.`,
        adjustments: [],
      },
      warnings,
    };
  }

  // 4. Deterministic statistics from clean used listings
  const prices = cleanUsed.map((c) => c.pricePkr);
  const minMarketPkr = Math.min(...prices);
  const medianRaw = computeMedian(prices);
  const avgRaw = prices.reduce((a, b) => a + b, 0) / prices.length;
  const medianMarketPkr = roundNicePkr(medianRaw);
  const avgMarketPkr = roundNicePkr(avgRaw);

  // Condition, testing & warranty adjustments
  const adjustments: string[] = [];
  let adjMultiplier = 0;

  if (params.condition === 'Like New') {
    adjMultiplier += 0.04;
    adjustments.push('+4% adjustment for Like New physical condition.');
  } else if (params.condition === 'Good') {
    adjMultiplier -= 0.04;
    adjustments.push('-4% adjustment for Good (normal used wear) condition.');
  } else if (params.condition === 'Fair') {
    adjMultiplier -= 0.14;
    adjustments.push('-14% discount for Fair cosmetic/physical condition.');
  } else if (params.condition === 'For Parts / Repair') {
    adjMultiplier -= 0.35;
    adjustments.push('-35% discount for For Parts / Repair classification.');
  } else {
    adjustments.push('0% condition adjustment (baseline Excellent used unit).');
  }

  if (params.testingStatus === 'Tested with Limitations') {
    adjMultiplier -= 0.08;
    adjustments.push('-8% discount for known testing limitations.');
  } else if (params.testingStatus === 'Untested') {
    adjMultiplier -= 0.15;
    adjustments.push('-15% discount because unit is untested.');
  } else if (params.testingStatus === 'Fully Tested') {
    adjustments.push('0% testing penalty (unit confirmed Fully Tested).');
  }

  const wLower = (params.warranty || '').toLowerCase();
  if (!wLower || wLower.includes('no warranty') || wLower.includes('as-is') || wLower.includes('none')) {
    adjMultiplier -= 0.03;
    adjustments.push('-3% adjustment for no stated warranty.');
  }

  const recommendedSellingPkr = roundNicePkr(medianRaw * (1 + adjMultiplier));
  const quickSalePkr = roundNicePkr(recommendedSellingPkr * 0.9);
  const minAcceptablePkr = roundNicePkr(recommendedSellingPkr * 0.82);

  let dataConfidence: 'high' | 'medium' | 'low' =
    independentUsedCount >= 5 ? 'high' : 'medium';
  if (params.condition === 'For Parts / Repair' || params.testingStatus === 'Untested') {
    dataConfidence = dataConfidence === 'high' ? 'medium' : 'low';
  }

  const hasOnlyAdvertised = cleanUsed.every((c) => c.priceType === 'advertised');
  if (hasOnlyAdvertised) {
    warnings.push(
      'Prices reflect advertised asking listings (negotiation margins of 5–10% are common in Pakistan).'
    );
  }

  return {
    sanitizedComparisons: deduped,
    independentUsedCount,
    suspiciousCount,
    insufficientData: false,
    dataConfidence,
    pricing: {
      minMarketPkr,
      medianMarketPkr,
      avgMarketPkr,
      recommendedSellingPkr,
      quickSalePkr,
      minAcceptablePkr,
      evidenceSummary: `Calculated deterministically from ${cleanUsed.length} clean used listing(s) across ${independentUsedCount} independent Pakistani source(s). Recommended price anchors to the median (Rs. ${medianMarketPkr.toLocaleString()}) with condition/testing adjustments applied.`,
      adjustments,
    },
    warnings,
  };
}

export async function researchPakistanMarketPrice(params: {
  brand: string;
  model: string;
  modelNumber?: string;
  categoryName: string;
  condition?: string;
  testingStatus?: string;
  warranty?: string;
  notes?: string;
}): Promise<MarketResearchResult> {
  recordAiStart('research');
  try {
    const ai = getAiClient();
    const models = getConfiguredModels();
    const queryTarget = [params.brand, params.model, params.modelNumber]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (!queryTarget) {
      throw new Error('Brand or model name is required before researching Pakistani market prices.');
    }

    // Step 1: Grounded web search using Google Search tool
    const researchPrompt = [
      `Research current second-hand / used market prices in Pakistan (in PKR / Rs.) for: ${queryTarget} (${params.categoryName}).`,
      params.condition ? `Unit physical condition: ${params.condition}` : '',
      params.testingStatus ? `Testing status: ${params.testingStatus}` : '',
      params.warranty ? `Warranty offered: ${params.warranty}` : '',
      params.notes ? `Additional context: ${params.notes}` : '',
      '',
      'Search across MULTIPLE independent Pakistani computer hardware marketplaces, classifieds, forums, and local retailers (e.g. OLX Pakistan, PakGamers, CZone, JunaidTech, IndusTech, TechMatched, Daraz, RB Tech & Games, Paklap, LaptopWala, Techarc, Zestro Gaming).',
      'Rules:',
      '- Search for the EXACT model first.',
      '- Aim to collect at least 3 independent USED listings in Pakistan with exact source URLs.',
      '- Clearly separate USED vs REFURBISHED vs NEW retail prices.',
      '- Mark every listing as advertised asking price unless verified as a confirmed sold transaction.',
      '- Exclude irrelevant, damaged-only, bundle-only, or clearly fake listings.',
      '- If fewer than 3 reliable independent Pakistani USED listings exist for this exact model, explicitly include "INSUFFICIENT_MARKET_DATA".',
    ]
      .filter(Boolean)
      .join('\n');

    const searchInteraction = await withRetry(() =>
      ai.interactions.create({
        model: models.research,
        system_instruction:
          'You are CoreVault Market Intelligence Analyst specializing in the Pakistani used PC and laptop hardware market. Only cite listings and prices actually returned by Google Search. Never fabricate listings, URLs, or sold confirmations.',
        input: researchPrompt,
        tools: [{ type: 'google_search' }],
        store: false,
      })
    );

    const rawReport = searchInteraction.output_text || '';
    const sourceMap = new Map<string, GroundedSource>();
    for (const step of searchInteraction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                try {
                  const parsedUrl = new URL(ann.url);
                  if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
                    sourceMap.set(ann.url, {
                      url: ann.url,
                      title: ann.title || parsedUrl.hostname,
                    });
                  }
                } catch {
                  // Skip invalid URLs
                }
              }
            }
          }
        }
      }
    }
    const verifiedSources = Array.from(sourceMap.values());

    // Step 2: Structured extraction strictly grounded in the search report & verified URLs
    const allowedUrlsText = verifiedSources.length
      ? verifiedSources.map((s, i) => `${i + 1}. ${s.title} -> ${s.url}`).join('\n')
      : 'NONE';

    const extractPrompt = [
      `Extract structured comparison items from the Pakistani hardware market research report below for ${queryTarget}.`,
      'Verified Google Search source URLs:',
      allowedUrlsText,
      '',
      'Research report:',
      rawReport,
      '',
      'STRICT RULES:',
      '1. Every comparison sourceUrl MUST exactly match one of the verified URLs listed above (or empty string if unmatched). NEVER invent URLs.',
      '2. Every pricePkr MUST appear explicitly in the research report above. Do NOT fabricate numbers.',
      '3. Label itemCondition honestly as "used", "refurbished", "new", or "unknown".',
      '4. Mark priceType="advertised" unless the report explicitly confirms a completed sold transaction.',
      '5. Include marketSummary summarizing the findings neutrally.',
      '6. Set insufficientData=true if the report explicitly states INSUFFICIENT_MARKET_DATA or lacks exact-model used listings.',
    ].join('\n');

    const extractInteraction = await withRetry(() =>
      ai.interactions.create({
        model: models.research,
        input: extractPrompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              marketSummary: { type: 'string' },
              insufficientData: { type: 'boolean' },
              comparisons: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sourceName: { type: 'string' },
                    sourceUrl: { type: 'string' },
                    listingTitle: { type: 'string' },
                    pricePkr: { type: 'number' },
                    itemCondition: {
                      type: 'string',
                      enum: ['used', 'refurbished', 'new', 'unknown'],
                    },
                    priceType: { type: 'string', enum: ['advertised', 'confirmed_sold'] },
                    notes: { type: 'string' },
                  },
                  required: [
                    'sourceName',
                    'sourceUrl',
                    'listingTitle',
                    'pricePkr',
                    'itemCondition',
                    'priceType',
                    'notes',
                  ],
                },
              },
              warnings: { type: 'array', items: { type: 'string' } },
            },
            required: ['marketSummary', 'insufficientData', 'comparisons', 'warnings'],
          },
        },
      })
    );

    const extracted = safeJsonParse<{
      marketSummary: string;
      insufficientData: boolean;
      comparisons: MarketComparisonItem[];
      warnings: string[];
    } | null>(extractInteraction.output_text, null);

    if (!extracted) {
      recordAiSuccess('research');
      return {
        researchedAt: new Date().toISOString(),
        marketSummary: rawReport || 'Unable to extract structured Pakistani market comparisons.',
        insufficientData: true,
        dataConfidence: 'insufficient',
        independentUsedCount: 0,
        suspiciousCount: 0,
        sources: verifiedSources,
        comparisons: [],
        pricing: {
          minMarketPkr: null,
          medianMarketPkr: null,
          avgMarketPkr: null,
          recommendedSellingPkr: null,
          quickSalePkr: null,
          minAcceptablePkr: null,
          evidenceSummary: 'Insufficient structured data extracted. Please enter pricing manually.',
          adjustments: [],
        },
        warnings: ['Structured parsing could not verify reliable Pakistani used prices.'],
      };
    }

    // Filter comparison sourceUrls strictly against verified Google Search citations
    const verifiedUrlSet = new Set(verifiedSources.map((s) => s.url));
    const groundedComparisons = (extracted.comparisons || []).map((c) => ({
      ...c,
      sourceUrl: verifiedUrlSet.has(c.sourceUrl) ? c.sourceUrl : '',
    }));

    const estimated = computeMarketEstimate({
      comparisons: groundedComparisons,
      condition: params.condition,
      testingStatus: params.testingStatus,
      warranty: params.warranty,
      modelDisclaimedInsufficient: Boolean(extracted.insufficientData) && groundedComparisons.filter((c) => c.itemCondition === 'used').length < 3,
    });

    const combinedWarnings = [
      ...(Array.isArray(extracted.warnings) ? extracted.warnings : []),
      ...estimated.warnings,
    ];

    recordAiSuccess('research');
    return {
      researchedAt: new Date().toISOString(),
      marketSummary: extracted.marketSummary,
      insufficientData: estimated.insufficientData,
      dataConfidence: estimated.dataConfidence,
      independentUsedCount: estimated.independentUsedCount,
      suspiciousCount: estimated.suspiciousCount,
      sources: verifiedSources,
      comparisons: estimated.sanitizedComparisons,
      pricing: estimated.pricing,
      warnings: Array.from(new Set(combinedWarnings)),
    };
  } catch (err) {
    recordAiFailure('research', err);
    throw err;
  }
}

export interface GeneratedDraftListing {
  title: string;
  slug: string;
  sku: string;
  categorySlug: string;
  group: 'desktop' | 'laptop';
  brand: string;
  model: string;
  modelNumber: string;
  description: string;
  specs: Array<{ key: string; value: string }>;
  compatibility: string;
  condition: string;
  testingStatus: string;
  warranty: string;
  recommendedPricePkr: number | null;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
}

export async function generateProductDraftListing(params: {
  identification: ProductIdentificationResult;
  marketResearch?: MarketResearchResult | null;
  confirmedCondition: string;
  confirmedTestingStatus: string;
  confirmedWarranty: string;
  manualPricePkr?: number | null;
}): Promise<GeneratedDraftListing> {
  recordAiStart('generateListing');
  try {
    const ai = getAiClient();
    const models = getConfiguredModels();

    const cond = CONDITION_OPTIONS.includes(
      params.confirmedCondition as (typeof CONDITION_OPTIONS)[number]
    )
      ? params.confirmedCondition
      : 'Good';
    const test = TESTING_OPTIONS.includes(
      params.confirmedTestingStatus as (typeof TESTING_OPTIONS)[number]
    )
      ? params.confirmedTestingStatus
      : 'Untested';

    const priceHint =
      params.manualPricePkr ??
      (params.marketResearch && !params.marketResearch.insufficientData
        ? params.marketResearch.pricing?.recommendedSellingPkr
        : null) ??
      null;

    const prompt = [
      'Generate a crisp, honest, professional e-commerce DRAFT listing for CoreVault Pakistan (second-hand PC & laptop hardware store).',
      'STRICT RULE: DO NOT invent specifications, warranty terms, or test claims not provided below.',
      '',
      `Identified Product: ${JSON.stringify(params.identification)}`,
      `Admin-confirmed Condition: ${cond}`,
      `Admin-confirmed Testing Status: ${test}`,
      `Admin-confirmed Warranty: ${params.confirmedWarranty || 'No warranty specified'}`,
      priceHint ? `Suggested PKR Price: Rs. ${priceHint}` : 'Price: To be set manually by admin',
      params.marketResearch?.marketSummary
        ? `Market Context: ${params.marketResearch.marketSummary}`
        : '',
      '',
      'Requirements:',
      '- Professional title without hype or fake words (e.g. "ASUS Dual RTX 3060 Ti 8GB GDDR6 – Used").',
      '- Clean URL slug (lowercase alphanumeric hyphens only).',
      '- SKU format: CV-<CAT>-<SHORTMODEL>-<3DIGITS>.',
      '- Honest description summarizing confirmed specs, visible physical notes, testing status, and compatibility.',
      '- SEO title (35–60 chars) targeting Pakistani buyers.',
      '- SEO description (120–155 chars).',
      '- Up to 10 relevant search keywords.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: models.listing,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              slug: { type: 'string' },
              sku: { type: 'string' },
              description: { type: 'string' },
              specs: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    key: { type: 'string' },
                    value: { type: 'string' },
                  },
                  required: ['key', 'value'],
                },
              },
              compatibility: { type: 'string' },
              seoTitle: { type: 'string' },
              seoDescription: { type: 'string' },
              keywords: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'title',
              'slug',
              'sku',
              'description',
              'specs',
              'compatibility',
              'seoTitle',
              'seoDescription',
              'keywords',
            ],
          },
        },
      })
    );

    const parsed = safeJsonParse<{
      title: string;
      slug: string;
      sku: string;
      description: string;
      specs: Array<{ key: string; value: string }>;
      compatibility: string;
      seoTitle: string;
      seoDescription: string;
      keywords: string[];
    } | null>(interaction.output_text, null);

    if (!parsed) {
      throw new Error('AI returned an invalid draft listing payload. Please retry.');
    }

    const cleanSlug = (parsed.slug || parsed.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 90);

    recordAiSuccess('generateListing');
    return {
      title: parsed.title.slice(0, 140),
      slug: cleanSlug || `part-${Date.now()}`,
      sku: (parsed.sku || `CV-${Date.now().toString().slice(-6)}`).toUpperCase().slice(0, 40),
      categorySlug: params.identification.categorySlug,
      group: params.identification.group,
      brand: params.identification.brand,
      model: params.identification.model,
      modelNumber: params.identification.modelNumber,
      description: parsed.description.slice(0, 2500),
      specs: (parsed.specs || []).slice(0, 20),
      compatibility: (parsed.compatibility || '').slice(0, 600),
      condition: cond,
      testingStatus: test,
      warranty: (params.confirmedWarranty || 'Check warranty terms with CoreVault').slice(0, 200),
      recommendedPricePkr: priceHint,
      seoTitle: (parsed.seoTitle || parsed.title).slice(0, 70),
      seoDescription: (parsed.seoDescription || '').slice(0, 180),
      keywords: (parsed.keywords || []).slice(0, 12),
    };
  } catch (err) {
    recordAiFailure('generateListing', err);
    throw err;
  }
}
