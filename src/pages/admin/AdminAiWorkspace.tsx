import React, { useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import {
  CATEGORY_BY_SLUG,
  CONDITION_OPTIONS,
  PRODUCT_CATEGORIES,
  TESTING_OPTIONS,
  type ProductCondition,
  type TestingStatus,
} from '../../lib/categories';
import {
  createAiAnalysisJob,
  createProductAdmin,
  fetchAiAnalysisJobsAdmin,
  updateAiAnalysisJob,
  writeAuditLog,
} from '../../lib/firestoreApi';
import { formatDateTime, formatPkr, safeHttpUrl, slugify } from '../../lib/format';
import type {
  AiAnalysisJob,
  AiJobStatus,
  GeneratedDraft,
  MarketResearch,
  ProductIdentification,
} from '../../lib/types';
import { HardwareImage } from '../../components/HardwareImage';
import { deleteProductImage, uploadProductImages } from '../../lib/storage';
import {
  AiScanBar,
  CV_EASE,
  HardwareSkeleton,
} from '../../components/motion/MotionPrimitives';

interface AiDiagnosticsPayload {
  configured: boolean;
  models: { default: string; vision: string; research: string; listing: string };
  usage: {
    totalCalls: number;
    succeeded: number;
    failed: number;
    retries: number;
    lastUsedAt: string | null;
    lastError: string | null;
  };
}

const STATUS_LABELS: Record<AiJobStatus, string> = {
  uploading: 'Uploading',
  analyzing: 'Analyzing',
  identifying: 'Identifying',
  researching: 'Researching Prices',
  generating: 'Generating Listing',
  ready_for_review: 'Ready for Review',
  approved: 'Approved & Published',
  rejected: 'Rejected',
  failed: 'Failed',
};

export function AdminAiWorkspace() {
  const { user, getIdToken, toast } = useApp();

  const [jobs, setJobs] = useState<AiAnalysisJob[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  // Active workflow state
  const [status, setStatus] = useState<AiJobStatus | 'idle'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [busyStep, setBusyStep] = useState<string | null>(null);

  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [adminNotes, setAdminNotes] = useState('');
  const [storageNotice, setStorageNotice] = useState('');
  const [aiStats, setAiStats] = useState<AiDiagnosticsPayload | null>(null);

  const [identification, setIdentification] = useState<ProductIdentification | null>(null);
  const [research, setResearch] = useState<MarketResearch | null>(null);

  // Admin-confirmed fields (never auto-assumed!)
  const [confirmedCondition, setConfirmedCondition] = useState<ProductCondition>('Good');
  const [confirmedTesting, setConfirmedTesting] = useState<TestingStatus>('Untested');
  const [confirmedWarranty, setConfirmedWarranty] = useState('');
  const [stockQty, setStockQty] = useState(1);
  const [returnEligible, setReturnEligible] = useState(true);

  // Editable draft fields
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [draftPrice, setDraftPrice] = useState<string>('');
  const [draftSpecsText, setDraftSpecsText] = useState<string>('');

  const loadJobs = useCallback(async () => {
    try {
      const list = await fetchAiAnalysisJobsAdmin();
      const sorted = [...list].sort(
        (a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
      );
      setJobs(sorted);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  const loadAiStats = useCallback(async () => {
    try {
      const token = await getIdToken();
      if (!token) return;
      const resp = await fetch('/api/ai/stats', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      const json = (await resp.json()) as { ai?: AiDiagnosticsPayload };
      if (json.ai) setAiStats(json.ai);
    } catch {
      // ignore non-critical stats refresh errors
    }
  }, [getIdToken]);

  useEffect(() => {
    document.title = 'AI Listing Workspace – CoreVault Admin';
    loadJobs();
    loadAiStats();
  }, [loadJobs, loadAiStats]);

  const hydrateJob = (job: AiAnalysisJob) => {
    setActiveJobId(job.id);
    setStatus(job.status);
    setErrorMsg(job.errorMessage || '');
    setUploadedImages(job.uploadedImages || []);
    setAdminNotes(job.adminNotes || '');
    setIdentification(job.identification || null);
    setResearch(job.marketResearch || null);
    setConfirmedCondition(job.confirmedCondition || 'Good');
    setConfirmedTesting(job.confirmedTestingStatus || 'Untested');
    setConfirmedWarranty(job.confirmedWarranty || '');
    setStockQty(job.stockQuantity ?? 1);
    setDraft(job.draftListing || null);
    if (job.draftListing) {
      setDraftPrice(
        job.confirmedPricePkr
          ? String(job.confirmedPricePkr)
          : job.draftListing.recommendedPricePkr
          ? String(job.draftListing.recommendedPricePkr)
          : ''
      );
      setDraftSpecsText(
        (job.draftListing.specs || []).map((s) => `${s.key}: ${s.value}`).join('\n')
      );
    } else {
      setDraftPrice(job.confirmedPricePkr ? String(job.confirmedPricePkr) : '');
      setDraftSpecsText('');
    }
  };

  const resetWorkspace = () => {
    setActiveJobId(null);
    setStatus('idle');
    setErrorMsg('');
    setUploadedImages([]);
    setAdminNotes('');
    setIdentification(null);
    setResearch(null);
    setConfirmedCondition('Good');
    setConfirmedTesting('Untested');
    setConfirmedWarranty('');
    setStockQty(1);
    setReturnEligible(true);
    setDraft(null);
    setDraftPrice('');
    setDraftSpecsText('');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !user) return;
    setErrorMsg('');
    setStorageNotice('');
    setBusyStep('uploading');
    setStatus('uploading');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Missing authentication token.');

      const result = await uploadProductImages({
        files: Array.from(files).slice(0, 6),
        folder: 'ai-uploads',
        idToken: token,
      });

      if (result.usedFallback && result.fallbackReason) {
        setStorageNotice(result.fallbackReason);
      }

      const nextUrls = [...uploadedImages, ...result.uploaded.map((f) => f.url)].slice(0, 6);
      setUploadedImages(nextUrls);

      let jobId = activeJobId;
      if (!jobId) {
        jobId = await createAiAnalysisJob({
          uploadedImages: nextUrls,
          adminNotes,
          createdByUid: user.uid,
        });
        setActiveJobId(jobId);
      } else {
        await updateAiAnalysisJob(jobId, { uploadedImages: nextUrls, status: 'uploading' });
      }
      await loadJobs();
      toast(
        result.usedFallback
          ? `Uploaded ${result.uploaded.length} photo(s) via temporary server storage.`
          : `Uploaded ${result.uploaded.length} photo(s) to Firebase Storage.`,
        'success'
      );
      setStatus('idle');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      setErrorMsg(msg);
      setStatus('failed');
      toast(msg, 'error');
    } finally {
      setBusyStep(null);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async (idx: number) => {
    const targetUrl = uploadedImages[idx];
    const nextUrls = uploadedImages.filter((_, i) => i !== idx);
    setUploadedImages(nextUrls);
    try {
      const token = await getIdToken();
      if (token && targetUrl) {
        await deleteProductImage({ url: targetUrl, idToken: token });
      }
      if (activeJobId) {
        await updateAiAnalysisJob(activeJobId, { uploadedImages: nextUrls });
      }
    } catch {
      // keep UI responsive even if remote cleanup fails
    }
  };

  const runAnalyze = async () => {
    if (!user || uploadedImages.length === 0) {
      setErrorMsg('Upload at least one real photograph of the hardware component first.');
      return;
    }
    setErrorMsg('');
    setBusyStep('analyzing');
    setStatus('analyzing');
    let jobId = activeJobId;
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired. Please sign in again.');

      if (!jobId) {
        jobId = await createAiAnalysisJob({
          uploadedImages,
          adminNotes,
          createdByUid: user.uid,
        });
        setActiveJobId(jobId);
      }
      await updateAiAnalysisJob(jobId, { status: 'identifying', adminNotes, errorMessage: '' });
      setStatus('identifying');

      const resp = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ imageUrls: uploadedImages, adminNotes }),
      });
      const json = (await resp.json()) as {
        identification?: ProductIdentification;
        error?: string;
      };
      if (!resp.ok || !json.identification) {
        throw new Error(json.error || 'AI identification failed.');
      }

      setIdentification(json.identification);
      await updateAiAnalysisJob(jobId, {
        status: 'identifying',
        identification: json.identification,
        errorMessage: '',
      });
      await writeAuditLog({
        action: 'ai_analyzed',
        actorUid: user.uid,
        actorEmail: user.email || '',
        targetType: 'aiAnalysis',
        targetId: jobId,
        summary: `AI identified "${json.identification.brand} ${json.identification.model}" (${json.identification.confidenceScore}% confidence)`,
      });
      await loadJobs();
      loadAiStats();
      toast('Product identified from photographs.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI analysis failed.';
      setErrorMsg(msg);
      setStatus('failed');
      if (jobId) {
        await updateAiAnalysisJob(jobId, { status: 'failed', errorMessage: msg });
        await loadJobs();
      }
      toast(msg, 'error');
    } finally {
      setBusyStep(null);
    }
  };

  const runResearch = async () => {
    if (!user || !identification) return;
    setErrorMsg('');
    setBusyStep('researching');
    setStatus('researching');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');

      const catName =
        CATEGORY_BY_SLUG[identification.categorySlug]?.name || identification.categorySlug;

      const resp = await fetch('/api/ai/research', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          brand: identification.brand,
          model: identification.model,
          modelNumber: identification.modelNumber,
          categoryName: catName,
          condition: confirmedCondition,
          testingStatus: confirmedTesting,
          warranty: confirmedWarranty,
          notes: adminNotes,
        }),
      });
      const json = (await resp.json()) as { research?: MarketResearch; error?: string };
      if (!resp.ok || !json.research) {
        throw new Error(json.error || 'Market research failed.');
      }

      setResearch(json.research);
      if (json.research.pricing?.recommendedSellingPkr) {
        setDraftPrice(String(json.research.pricing.recommendedSellingPkr));
      }
      if (activeJobId) {
        await updateAiAnalysisJob(activeJobId, {
          status: 'researching',
          marketResearch: json.research,
          confirmedCondition,
          confirmedTestingStatus: confirmedTesting,
          confirmedWarranty,
          errorMessage: '',
        });
        await writeAuditLog({
          action: 'ai_researched',
          actorUid: user.uid,
          actorEmail: user.email || '',
          targetType: 'aiAnalysis',
          targetId: activeJobId,
          summary: json.research.insufficientData
            ? `Market research found insufficient Pakistani used data for ${identification.model}`
            : `Market research found ${json.research.comparisons.length} Pakistani listing(s) for ${identification.model}`,
        });
      }
      await loadJobs();
      loadAiStats();
      toast(
        json.research.insufficientData
          ? 'Insufficient reliable market data found — enter price manually.'
          : 'Pakistani market research complete.',
        json.research.insufficientData ? 'info' : 'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Market research failed.';
      setErrorMsg(msg);
      setStatus('failed');
      if (activeJobId) {
        await updateAiAnalysisJob(activeJobId, { status: 'failed', errorMessage: msg });
        await loadJobs();
      }
      toast(msg, 'error');
    } finally {
      setBusyStep(null);
    }
  };

  const runGenerateDraft = async () => {
    if (!user || !identification) return;
    setErrorMsg('');
    setBusyStep('generating');
    setStatus('generating');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session expired.');

      const manualPrice = draftPrice ? Number(draftPrice) : null;
      const resp = await fetch('/api/ai/generate-listing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          identification,
          marketResearch: research,
          confirmedCondition,
          confirmedTestingStatus: confirmedTesting,
          confirmedWarranty,
          manualPricePkr: manualPrice && manualPrice > 0 ? manualPrice : null,
        }),
      });
      const json = (await resp.json()) as { draft?: GeneratedDraft; error?: string };
      if (!resp.ok || !json.draft) {
        throw new Error(json.error || 'Draft generation failed.');
      }

      setDraft(json.draft);
      setDraftSpecsText(
        (json.draft.specs || []).map((s) => `${s.key}: ${s.value}`).join('\n')
      );
      if (!draftPrice && json.draft.recommendedPricePkr) {
        setDraftPrice(String(json.draft.recommendedPricePkr));
      }
      setStatus('ready_for_review');

      if (activeJobId) {
        await updateAiAnalysisJob(activeJobId, {
          status: 'ready_for_review',
          draftListing: json.draft,
          confirmedCondition,
          confirmedTestingStatus: confirmedTesting,
          confirmedWarranty,
          confirmedPricePkr: manualPrice,
          stockQuantity: stockQty,
          errorMessage: '',
        });
        await writeAuditLog({
          action: 'ai_generated',
          actorUid: user.uid,
          actorEmail: user.email || '',
          targetType: 'aiAnalysis',
          targetId: activeJobId,
          summary: `Generated draft listing "${json.draft.title}" (awaiting admin approval)`,
        });
      }
      await loadJobs();
      loadAiStats();
      toast('Draft listing ready for your review.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Draft generation failed.';
      setErrorMsg(msg);
      setStatus('failed');
      if (activeJobId) {
        await updateAiAnalysisJob(activeJobId, { status: 'failed', errorMessage: msg });
        await loadJobs();
      }
      toast(msg, 'error');
    } finally {
      setBusyStep(null);
    }
  };

  const parseSpecsText = (): Record<string, string> => {
    const out: Record<string, string> = {};
    draftSpecsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .forEach((line) => {
        const idx = line.indexOf(':');
        if (idx > 0) {
          const k = line.slice(0, idx).trim();
          const v = line.slice(idx + 1).trim();
          if (k && v) out[k] = v;
        }
      });
    return out;
  };

  const commitDraftToCatalog = async (publishStatus: 'draft' | 'published') => {
    if (!user || !draft) return;
    const priceNum = Number(draftPrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setErrorMsg('Please enter a valid selling price in PKR before saving or publishing.');
      return;
    }
    setErrorMsg('');
    setBusyStep(publishStatus);
    try {
      const productId = await createProductAdmin(
        {
          title: draft.title,
          slug: slugify(draft.slug || draft.title),
          sku: draft.sku,
          categorySlug: draft.categorySlug,
          group: draft.categorySlug.startsWith('laptop-') ? 'laptop' : 'desktop',
          brand: draft.brand,
          model: draft.model,
          modelNumber: draft.modelNumber,
          condition: confirmedCondition,
          testingStatus: confirmedTesting,
          pricePkr: Math.round(priceNum),
          stockQuantity: Math.max(0, stockQty),
          warranty: confirmedWarranty || 'No warranty specified',
          returnEligible,
          compatibility: draft.compatibility,
          description: draft.description,
          specs: parseSpecsText(),
          images: uploadedImages,
          featured: publishStatus === 'published' && draft.categorySlug === 'desktop-gpus',
          featuredGroup:
            draft.categorySlug === 'desktop-gpus'
              ? 'gpu'
              : draft.categorySlug === 'desktop-cpus'
              ? 'cpu'
              : 'none',
          status: publishStatus,
          aiAnalysisId: activeJobId || undefined,
          seoTitle: draft.seoTitle,
          seoDescription: draft.seoDescription,
          keywords: draft.keywords,
        },
        { uid: user.uid, email: user.email || '' }
      );

      if (activeJobId) {
        await updateAiAnalysisJob(activeJobId, {
          status: publishStatus === 'published' ? 'approved' : 'ready_for_review',
          confirmedPricePkr: Math.round(priceNum),
          confirmedCondition,
          confirmedTestingStatus: confirmedTesting,
          confirmedWarranty,
          stockQuantity: stockQty,
          draftListing: draft,
          approvedProductId: productId,
        });
      }
      setStatus(publishStatus === 'published' ? 'approved' : 'ready_for_review');
      await loadJobs();
      toast(
        publishStatus === 'published'
          ? `Approved & published "${draft.title}" to CoreVault storefront.`
          : `Saved "${draft.title}" as a draft product.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed saving product.';
      setErrorMsg(msg);
      toast(msg, 'error');
    } finally {
      setBusyStep(null);
    }
  };

  const rejectJob = async () => {
    if (!user || !activeJobId) return;
    await updateAiAnalysisJob(activeJobId, { status: 'rejected' });
    await writeAuditLog({
      action: 'rejected',
      actorUid: user.uid,
      actorEmail: user.email || '',
      targetType: 'aiAnalysis',
      targetId: activeJobId,
      summary: `Rejected AI draft listing (${identification?.model || 'unidentified'})`,
    });
    setStatus('rejected');
    await loadJobs();
    toast('AI draft listing rejected.', 'info');
  };

  return (
    <AdminLayout
      title="AI Photo-to-Listing Workspace"
      subtitle="Upload real hardware photos -> Identify -> Research Pakistan market prices -> Generate Draft -> Approve to Publish."
      actions={
        <button
          type="button"
          onClick={resetWorkspace}
          className="cv-focus px-3.5 py-2 rounded-md border border-[#232A38] text-xs font-medium text-[#C5CBD5] hover:text-white"
        >
          New Analysis
        </button>
      }
    >
      {/* Workflow State Strip */}
      <div className="space-y-2.5 border-b border-[#1E2533] pb-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8A93A5]">
          <span>Current State:</span>
          <span className="font-medium text-white">
            {status === 'idle' ? 'Ready to Upload' : STATUS_LABELS[status]}
          </span>
          {activeJobId && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{activeJobId.slice(0, 10)}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>AI never publishes automatically</span>
        </div>
        <AnimatePresence initial={false}>
          {Boolean(busyStep) && (
            <motion.div
              key="ai-scan-bar"
              initial={{ opacity: 0, scaleX: 0.96 }}
              animate={{ opacity: 1, scaleX: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: CV_EASE }}
            >
              <AiScanBar />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {storageNotice && (
          <motion.div
            key="storage-notice"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: CV_EASE }}
            className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-950/20 flex items-start gap-2.5 text-xs text-amber-100"
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{storageNotice}</span>
          </motion.div>
        )}

        {errorMsg && (
          <motion.div
            key="error-msg"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: CV_EASE }}
            className="p-4 rounded-lg border border-red-500/50 bg-red-950/30 flex items-start gap-3 text-sm text-red-200"
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Main Pipeline Column */}
        <div className="xl:col-span-8 space-y-6">
          {/* Step 1: Upload Original Product Photos */}
          <section className="rounded-xl border border-[#232A38] bg-[#11151D] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">
                01. Upload Original Product Photographs
              </h2>
              <span className="text-xs text-[#8A93A5] tabular-nums">
                {uploadedImages.length}/6 photos
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="cv-focus inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-xs font-medium cursor-pointer">
                {busyStep === 'uploading' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                {busyStep === 'uploading' ? 'Uploading...' : 'Select Photos (JPG/PNG/WebP)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={Boolean(busyStep)}
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-[#8A93A5]">
                Include front view, model sticker, rear PCB label, and port side for accurate OCR.
              </span>
            </div>

            {uploadedImages.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-2">
                {uploadedImages.map((url, idx) => (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.22, ease: CV_EASE }}
                    key={`${url}-${idx}`}
                    className="relative group aspect-square rounded-md overflow-hidden border border-[#232A38]"
                  >
                    <HardwareImage src={url} alt={`Upload ${idx + 1}`} className="w-full h-full" />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => handleRemovePhoto(idx)}
                      className="absolute top-1 right-1 p-1 rounded bg-black/80 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="h-28 rounded-lg border border-dashed border-[#2A3344] bg-[#0B0D12] flex flex-col items-center justify-center gap-1.5 text-xs text-[#8A93A5]">
                <ImagePlus className="w-5 h-5 opacity-70" />
                <span>No photographs uploaded yet</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="ai-notes" className="text-xs text-[#C5CBD5]">
                Optional Technician Notes / Clarification
              </label>
              <textarea
                id="ai-notes"
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="e.g., Pulled from Lenovo ThinkPad T480, 100% health in CrystalDiskInfo, slight scratch on backplate..."
                className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white placeholder-[#6D778B]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={uploadedImages.length === 0 || Boolean(busyStep)}
                onClick={runAnalyze}
                className="cv-focus inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] disabled:bg-[#1C2230] disabled:text-[#6B7487] text-white text-xs font-medium transition-colors"
              >
                {busyStep === 'analyzing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {identification ? 'Re-analyze Photos' : 'Analyze Product'}
              </motion.button>
            </div>
          </section>

          {/* Step 2: Identification & OCR Output */}
          {identification && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: CV_EASE }}
              className="rounded-xl border border-[#232A38] bg-[#11151D] p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E2533] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    02. AI Identification &amp; OCR Findings
                  </h2>
                  <p className="text-xs text-[#8A93A5] mt-0.5">
                    {identification.confidenceReason}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-[#8A93A5] block">Confidence Score</span>
                  <span className="text-lg font-mono font-bold text-white tabular-nums">
                    {identification.confidenceScore}%
                  </span>
                </div>
              </div>

              {(identification.needsManualConfirmation || identification.confidenceScore < 75) && (
                <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-950/20 flex items-start gap-2.5 text-xs text-amber-100">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    <strong>Manual Confirmation Required:</strong> Confidence is {identification.confidenceScore}% or key label details are missing. Verify brand, exact model/part number, and specifications before researching prices.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">Brand</label>
                  <input
                    value={identification.brand}
                    onChange={(e) =>
                      setIdentification({ ...identification, brand: e.target.value })
                    }
                    className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">Model</label>
                  <input
                    value={identification.model}
                    onChange={(e) =>
                      setIdentification({ ...identification, model: e.target.value })
                    }
                    className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">Model / Part Number</label>
                  <input
                    value={identification.modelNumber}
                    onChange={(e) =>
                      setIdentification({ ...identification, modelNumber: e.target.value })
                    }
                    className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">Category</label>
                  <select
                    value={identification.categorySlug}
                    onChange={(e) => {
                      const slug = e.target.value;
                      setIdentification({
                        ...identification,
                        categorySlug: slug,
                        group: slug.startsWith('laptop-') ? 'laptop' : 'desktop',
                      });
                    }}
                    className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.group === 'laptop' ? 'Laptop · ' : 'Desktop · '}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {identification.ocrTextDetected.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs text-[#8A93A5] block">OCR Label Text Read</span>
                  <div className="text-xs font-mono text-[#C5CBD5] bg-[#0B0D12] border border-[#1E2533] rounded-md p-3 break-words">
                    {identification.ocrTextDetected.join(' · ')}
                  </div>
                </div>
              )}

              {(identification.visibleDamageDetected.length > 0 ||
                identification.missingInfo.length > 0 ||
                identification.clarificationQuestions.length > 0) && (
                <div className="p-4 rounded-lg border border-amber-500/40 bg-amber-950/20 space-y-2 text-xs text-amber-100">
                  {identification.visibleDamageDetected.length > 0 && (
                    <p>
                      <strong className="font-semibold">Visible Damage Notes:</strong>{' '}
                      {identification.visibleDamageDetected.join('; ')}
                    </p>
                  )}
                  {identification.missingInfo.length > 0 && (
                    <p>
                      <strong className="font-semibold">Missing Info:</strong>{' '}
                      {identification.missingInfo.join('; ')}
                    </p>
                  )}
                  {identification.clarificationQuestions.length > 0 && (
                    <p>
                      <strong className="font-semibold">Clarification Needed:</strong>{' '}
                      {identification.clarificationQuestions.join(' ')} Add notes above and click Re-analyze.
                    </p>
                  )}
                </div>
              )}

              {/* Mandatory Admin Confirmation Before Research/Listing */}
              <div className="pt-4 border-t border-[#1E2533] space-y-4">
                <p className="text-xs text-[#C5CBD5]">
                  Confirm unit condition, testing status, and warranty manually before researching prices or generating the listing:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div className="space-y-1">
                    <label className="text-xs text-[#8A93A5]">Condition (Admin Confirmed)</label>
                    <select
                      value={confirmedCondition}
                      onChange={(e) =>
                        setConfirmedCondition(e.target.value as ProductCondition)
                      }
                      className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
                    >
                      {CONDITION_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#8A93A5]">Testing Status (Admin Confirmed)</label>
                    <select
                      value={confirmedTesting}
                      onChange={(e) => setConfirmedTesting(e.target.value as TestingStatus)}
                      className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
                    >
                      {TESTING_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#8A93A5]">Warranty Terms</label>
                    <input
                      value={confirmedWarranty}
                      onChange={(e) => setConfirmedWarranty(e.target.value)}
                      placeholder="e.g., 7-day checking warranty"
                      className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={Boolean(busyStep)}
                    onClick={runResearch}
                    className="cv-focus inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] disabled:opacity-60 text-white text-xs font-medium transition-colors"
                  >
                    {busyStep === 'researching' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    Research Market Prices (Pakistan)
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={Boolean(busyStep)}
                    onClick={runGenerateDraft}
                    className="cv-focus inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[#2A3344] text-white hover:border-[#2878FF] text-xs font-medium transition-colors"
                  >
                    {busyStep === 'generating' && <Loader2 className="w-4 h-4 animate-spin" />}
                    Skip to Generate Draft
                  </motion.button>
                </div>
              </div>
            </motion.section>
          )}

          {/* Step 3: Pakistani Market Research & Pricing Recommendation */}
          {research && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: CV_EASE }}
              className="rounded-xl border border-[#232A38] bg-[#11151D] p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E2533] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    03. Pakistani Used Market Research
                  </h2>
                  <p className="text-xs text-[#8A93A5] mt-0.5">
                    Researched {formatDateTime(research.researchedAt)} · Confidence:{' '}
                    <span className="capitalize text-white">{research.dataConfidence}</span>
                    {typeof research.independentUsedCount === 'number' && (
                      <> · Independent Used Sources: <span className="font-mono text-white">{research.independentUsedCount}</span></>
                    )}
                    {typeof research.suspiciousCount === 'number' && research.suspiciousCount > 0 && (
                      <> · Outliers Excluded: <span className="font-mono text-amber-300">{research.suspiciousCount}</span></>
                    )}
                  </p>
                </div>
                {research.insufficientData && (
                  <span className="text-xs font-medium text-amber-300">
                    Insufficient Market Data (&lt;3 independent used listings) — Manual Pricing Required
                  </span>
                )}
              </div>

              <p className="text-sm text-[#C5CBD5] leading-relaxed">{research.marketSummary}</p>

              {/* Price Recommendations (only shown when >=3 independent used listings verified) */}
              {!research.insufficientData && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[
                    { label: 'Est. Min', val: research.pricing.minMarketPkr },
                    { label: 'Median Used', val: research.pricing.medianMarketPkr ?? research.pricing.avgMarketPkr },
                    { label: 'Est. Avg', val: research.pricing.avgMarketPkr },
                    { label: 'Recommended', val: research.pricing.recommendedSellingPkr, accent: true },
                    { label: 'Quick Sale', val: research.pricing.quickSalePkr },
                    { label: 'Min Accept.', val: research.pricing.minAcceptablePkr },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className={`p-3 rounded-lg border ${
                        item.accent
                          ? 'border-[#2878FF] bg-[#0E1624]'
                          : 'border-[#1E2533] bg-[#0B0D12]'
                      }`}
                    >
                      <span className="text-[11px] text-[#8A93A5] block">{item.label}</span>
                      <span className="text-sm font-mono font-semibold text-white tabular-nums">
                        {formatPkr(item.val)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {research.pricing.adjustments?.length > 0 && (
                <ul className="text-xs text-[#C5CBD5] list-disc list-inside space-y-0.5">
                  {research.pricing.adjustments.map((adj, i) => (
                    <li key={i}>{adj}</li>
                  ))}
                </ul>
              )}

              <p className="text-xs text-[#8A93A5] leading-relaxed">
                {research.pricing.evidenceSummary}{' '}
                (AI recommendations are suggestions based on advertised asking prices unless noted as confirmed sold.)
              </p>

              {research.warnings?.length > 0 && (
                <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-950/15 space-y-1 text-xs text-amber-100">
                  {research.warnings.map((w, i) => (
                    <p key={i}>• {w}</p>
                  ))}
                </div>
              )}

              {research.comparisons.length > 0 && (
                <div className="overflow-x-auto border border-[#1E2533] rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0B0D12] text-[#8A93A5] border-b border-[#1E2533]">
                      <tr>
                        <th className="py-2.5 px-3 font-medium">Source &amp; Listing</th>
                        <th className="py-2.5 px-3 font-medium">Type</th>
                        <th className="py-2.5 px-3 font-medium">Basis</th>
                        <th className="py-2.5 px-3 font-medium text-right">PKR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1D2330]">
                      {research.comparisons.map((c, idx) => (
                        <tr
                          key={`${c.sourceName}-${idx}`}
                          className={c.suspicious ? 'bg-amber-950/20' : 'bg-[#11151D]'}
                        >
                          <td className="py-2.5 px-3">
                            <div className="text-white font-medium">
                              {c.sourceName}
                              {c.suspicious && (
                                <span className="ml-2 text-[10px] font-medium text-amber-300">
                                  Outlier Excluded
                                </span>
                              )}
                            </div>
                            <div className="text-[#8A93A5] max-w-xs truncate">{c.listingTitle}</div>
                            {c.suspiciousReason && (
                              <div className="text-[11px] text-amber-200/80 mt-0.5">
                                {c.suspiciousReason}
                              </div>
                            )}
                            {safeHttpUrl(c.sourceUrl) && (
                              <a
                                href={safeHttpUrl(c.sourceUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#2878FF] hover:underline mt-0.5"
                              >
                                View source <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </td>
                          <td className="py-2.5 px-3 capitalize text-[#C5CBD5]">
                            {c.itemCondition}
                          </td>
                          <td className="py-2.5 px-3 text-[#C5CBD5]">
                            {c.priceType === 'confirmed_sold' ? 'Confirmed Sold' : 'Advertised'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-white tabular-nums whitespace-nowrap">
                            {formatPkr(c.pricePkr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {research.sources.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <span className="text-xs text-[#8A93A5] block">Verified Search Citations</span>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {research.sources.slice(0, 8).map((s) => (
                      <a
                        key={s.url}
                        href={safeHttpUrl(s.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#2878FF] hover:underline truncate max-w-[260px]"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{s.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={Boolean(busyStep)}
                onClick={runGenerateDraft}
                className="cv-focus inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] disabled:opacity-60 text-white text-xs font-medium transition-colors"
              >
                {busyStep === 'generating' && <Loader2 className="w-4 h-4 animate-spin" />}
                Generate Complete Draft Listing
              </motion.button>
            </motion.section>
          )}

          {/* Step 4: Admin Review & Mandatory Approval Gate */}
          {draft && (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: CV_EASE }}
              className="cv-card-glow rounded-xl border border-[#2878FF]/60 bg-[#11151D] p-6 space-y-5"
            >
              <div className="border-b border-[#1E2533] pb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    04. Review &amp; Approval Gate
                  </h2>
                  <p className="text-xs text-[#8A93A5]">
                    Edit any field below. Listing only goes live when you click Approve &amp; Publish.
                  </p>
                </div>
                {status === 'approved' && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2878FF]">
                    <CheckCircle2 className="w-4 h-4" /> Published Live
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-[#8A93A5]">Listing Title</label>
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">Final Selling Price (PKR) *</label>
                  <input
                    type="number"
                    min="1"
                    value={draftPrice}
                    onChange={(e) => setDraftPrice(e.target.value)}
                    placeholder="Enter price in Rs."
                    className="cv-focus w-full h-10 px-3 rounded-md border border-[#2878FF]/50 bg-[#0B0D12] text-white font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={stockQty}
                    onChange={(e) => setStockQty(Math.max(0, Number(e.target.value) || 0))}
                    className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">SKU</label>
                  <input
                    value={draft.sku}
                    onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                    className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">URL Slug</label>
                  <input
                    value={draft.slug}
                    onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                    className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-[#8A93A5]">Description</label>
                  <textarea
                    rows={4}
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-[#8A93A5]">
                    Specifications (one per line: Key: Value)
                  </label>
                  <textarea
                    rows={5}
                    value={draftSpecsText}
                    onChange={(e) => setDraftSpecsText(e.target.value)}
                    className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-[#8A93A5]">Compatibility</label>
                  <input
                    value={draft.compatibility}
                    onChange={(e) => setDraft({ ...draft, compatibility: e.target.value })}
                    className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">SEO Title</label>
                  <input
                    value={draft.seoTitle}
                    onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
                    className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#8A93A5]">SEO Description</label>
                  <input
                    value={draft.seoDescription}
                    onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })}
                    className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#C5CBD5]">
                <input
                  type="checkbox"
                  checked={returnEligible}
                  onChange={(e) => setReturnEligible(e.target.checked)}
                  className="accent-[#2878FF]"
                />
                Eligible for return under CoreVault Return &amp; Warranty Policy
              </label>

              <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#1E2533]">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={Boolean(busyStep)}
                  onClick={() => commitDraftToCatalog('published')}
                  className="cv-focus inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-xs font-medium disabled:opacity-60 transition-colors"
                >
                  {busyStep === 'published' && <Loader2 className="w-4 h-4 animate-spin" />}
                  Approve &amp; Publish
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={Boolean(busyStep)}
                  onClick={() => commitDraftToCatalog('draft')}
                  className="cv-focus px-4 py-2.5 rounded-md border border-[#2A3344] text-white hover:border-[#2878FF] text-xs font-medium transition-colors"
                >
                  Save Draft
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={Boolean(busyStep)}
                  onClick={runAnalyze}
                  className="cv-focus inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-[#2A3344] text-[#C5CBD5] hover:text-white hover:border-[#344055] text-xs font-medium transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Re-analyze
                </motion.button>
                {activeJobId && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={Boolean(busyStep)}
                    onClick={rejectJob}
                    className="cv-focus px-4 py-2.5 rounded-md border border-red-500/40 text-red-300 hover:bg-red-950/30 text-xs font-medium transition-colors"
                  >
                    Reject Listing
                  </motion.button>
                )}
              </div>
            </motion.section>
          )}
        </div>

        {/* History & Queue Sidebar */}
        <aside className="xl:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#232A38] bg-[#11151D] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Previous Analyses &amp; Drafts</h2>
            {loadingJobs ? (
              <div className="space-y-2.5">
                <HardwareSkeleton className="h-[72px] w-full rounded-lg" />
                <HardwareSkeleton className="h-[72px] w-full rounded-lg" />
              </div>
            ) : jobs.length === 0 ? (
              <p className="text-xs text-[#8A93A5]">
                No AI analyses recorded yet. Upload real component photos to start.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                {jobs.map((job) => (
                  <motion.button
                    key={job.id}
                    type="button"
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => hydrateJob(job)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors flex gap-3 ${
                      activeJobId === job.id
                        ? 'border-[#2878FF] bg-[#0E1624] shadow-[0_0_16px_-8px_rgba(40,120,255,0.65)]'
                        : 'border-[#1E2533] bg-[#0B0D12] hover:border-[#344055]'
                    }`}
                  >
                    <HardwareImage
                      src={job.uploadedImages?.[0]}
                      alt="Analysis thumbnail"
                      className="w-12 h-12 rounded shrink-0 border border-[#232A38]"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-medium text-white truncate">
                        {job.draftListing?.title ||
                          (job.identification
                            ? `${job.identification.brand} ${job.identification.model}`
                            : 'Unidentified hardware')}
                      </div>
                      <div className="text-[11px] text-[#8A93A5]">
                        {STATUS_LABELS[job.status]}
                      </div>
                      <div className="text-[11px] text-[#6D778B]">
                        {formatDateTime(job.createdAt)}
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
          </div>

          {aiStats && (
            <div className="rounded-xl border border-[#232A38] bg-[#11151D] p-5 space-y-3 text-xs">
              <h2 className="text-sm font-semibold text-white">AI Runtime Diagnostics</h2>
              <div className="space-y-1.5 text-[#8A93A5]">
                <div className="flex justify-between gap-2">
                  <span>API Configured</span>
                  <span className="text-white font-medium">{aiStats.configured ? 'Yes' : 'No'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Vision Model</span>
                  <span className="font-mono text-[#C5CBD5]">{aiStats.models.vision}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Research Model</span>
                  <span className="font-mono text-[#C5CBD5]">{aiStats.models.research}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Calls (OK / Err / Retry)</span>
                  <span className="font-mono text-white tabular-nums">
                    {aiStats.usage.succeeded} / {aiStats.usage.failed} / {aiStats.usage.retries}
                  </span>
                </div>
              </div>
              {aiStats.usage.lastError && (
                <p className="text-[11px] text-amber-200/90 break-words border-t border-[#1E2533] pt-2">
                  Last error: {aiStats.usage.lastError}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </AdminLayout>
  );
}
