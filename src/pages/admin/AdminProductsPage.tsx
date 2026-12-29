import React, { useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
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
  createProductAdmin,
  deleteProductAdmin,
  fetchAllProductsAdmin,
  updateProductAdmin,
} from '../../lib/firestoreApi';
import { formatPkr, slugify } from '../../lib/format';
import type { FeaturedGroup, ProductInput, ProductRecord, ProductStatus } from '../../lib/types';
import { HardwareImage } from '../../components/HardwareImage';
import { deleteProductImage, uploadProductImages } from '../../lib/storage';
import { CV_EASE, HardwareSkeleton, RevealSection } from '../../components/motion/MotionPrimitives';

function emptyForm(): ProductInput & { specsText: string } {
  return {
    title: '',
    slug: '',
    sku: `CV-${Date.now().toString().slice(-6)}`,
    categorySlug: 'desktop-gpus',
    group: 'desktop',
    brand: '',
    model: '',
    modelNumber: '',
    condition: 'Good',
    testingStatus: 'Untested',
    pricePkr: 0,
    stockQuantity: 1,
    warranty: '7-day checking warranty',
    returnEligible: true,
    compatibility: '',
    description: '',
    specs: {},
    specsText: '',
    images: [],
    featured: false,
    featuredGroup: 'none',
    status: 'draft',
    seoTitle: '',
    seoDescription: '',
    keywords: [],
  };
}

export function AdminProductsPage() {
  const { user, getIdToken, toast } = useApp();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllProductsAdmin(200);
      list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      setProducts(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Manage Products – CoreVault Admin';
    load();
  }, [load]);

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowEditor(true);
  };

  const openEdit = (p: ProductRecord) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      slug: p.slug,
      sku: p.sku,
      categorySlug: p.categorySlug,
      group: p.group,
      brand: p.brand,
      model: p.model,
      modelNumber: p.modelNumber || '',
      condition: p.condition,
      testingStatus: p.testingStatus,
      pricePkr: p.pricePkr,
      stockQuantity: p.stockQuantity,
      warranty: p.warranty,
      returnEligible: p.returnEligible,
      compatibility: p.compatibility || '',
      description: p.description,
      specs: p.specs || {},
      specsText: Object.entries(p.specs || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n'),
      images: p.images || [],
      featured: p.featured,
      featuredGroup: p.featuredGroup || 'none',
      status: p.status,
      seoTitle: p.seoTitle || '',
      seoDescription: p.seoDescription || '',
      keywords: p.keywords || [],
    });
    setShowEditor(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Missing authentication token.');
      const result = await uploadProductImages({
        files: Array.from(files).slice(0, 6),
        folder: 'products',
        idToken: token,
      });
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...result.uploaded.map((f) => f.url)].slice(0, 10),
      }));
      toast(
        result.usedFallback
          ? 'Uploaded via temporary server storage (enable Firebase Storage to persist permanently).'
          : 'Images uploaded to Firebase Storage.',
        result.usedFallback ? 'info' : 'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = async (idx: number) => {
    const targetUrl = form.images[idx];
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
    const token = await getIdToken();
    if (token && targetUrl) {
      await deleteProductImage({ url: targetUrl, idToken: token });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const specs: Record<string, string> = {};
      form.specsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .forEach((line) => {
          const i = line.indexOf(':');
          if (i > 0) specs[line.slice(0, i).trim()] = line.slice(i + 1).trim();
        });

      const payload: ProductInput = {
        ...form,
        slug: slugify(form.slug || form.title),
        group: form.categorySlug.startsWith('laptop-') ? 'laptop' : 'desktop',
        specs,
      };
      if (editingId) {
        await updateProductAdmin(editingId, payload, { uid: user.uid, email: user.email || '' });
        toast('Product updated.', 'success');
      } else {
        await createProductAdmin(payload, { uid: user.uid, email: user.email || '' });
        toast('Product created.', 'success');
      }
      setShowEditor(false);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed saving product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (p: ProductRecord) => {
    if (!user) return;
    const nextStatus: ProductStatus = p.status === 'published' ? 'draft' : 'published';
    await updateProductAdmin(
      p.id,
      { ...p, status: nextStatus },
      { uid: user.uid, email: user.email || '' },
      `Changed "${p.title}" status to ${nextStatus}`
    );
    await load();
    toast(`Listing marked ${nextStatus}.`, 'info');
  };

  const handleDelete = async (p: ProductRecord) => {
    if (!user) return;
    await deleteProductAdmin(p.id, p.title, { uid: user.uid, email: user.email || '' });
    await load();
    toast(`Deleted "${p.title}".`, 'info');
  };

  return (
    <AdminLayout
      title="Products & Inventory"
      subtitle="Manage published stock, drafts, pricing, testing status, and warranties."
      actions={
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={openNew}
          className="cv-focus inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-xs font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Product Manually
        </motion.button>
      }
    >
      <AnimatePresence initial={false}>
      {showEditor && (
        <motion.form
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.28, ease: CV_EASE }}
          onSubmit={handleSave}
          className="overflow-hidden rounded-xl border border-[#2878FF]/60 bg-[#11151D] shadow-[0_18px_40px_-20px_rgba(40,120,255,0.3)]"
        >
          <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E2533] pb-3">
            <h2 className="text-base font-semibold text-white">
              {editingId ? 'Edit Hardware Listing' : 'Create Hardware Listing'}
            </h2>
            <button type="button" onClick={() => setShowEditor(false)} className="text-[#8A93A5] hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-[#8A93A5]">Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">SKU *</label>
              <input
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Brand *</label>
              <input
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Model *</label>
              <input
                required
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Category *</label>
              <select
                value={form.categorySlug}
                onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.group === 'laptop' ? 'Laptop · ' : 'Desktop · '}
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Selling Price (PKR) *</label>
              <input
                required
                type="number"
                min="1"
                value={form.pricePkr || ''}
                onChange={(e) => setForm({ ...form, pricePkr: Number(e.target.value) })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Stock Quantity *</label>
              <input
                required
                type="number"
                min="0"
                value={form.stockQuantity}
                onChange={(e) => setForm({ ...form, stockQuantity: Number(e.target.value) })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Condition</label>
              <select
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value as ProductCondition })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
              >
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Testing Status</label>
              <select
                value={form.testingStatus}
                onChange={(e) =>
                  setForm({ ...form, testingStatus: e.target.value as TestingStatus })
                }
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
              >
                {TESTING_OPTIONS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Warranty</label>
              <input
                value={form.warranty}
                onChange={(e) => setForm({ ...form, warranty: e.target.value })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProductStatus })}
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
              >
                <option value="draft">Draft (Hidden)</option>
                <option value="published">Published (Live)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#8A93A5]">Homepage Featured Group</label>
              <select
                value={form.featuredGroup}
                onChange={(e) =>
                  setForm({ ...form, featuredGroup: e.target.value as FeaturedGroup })
                }
                className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-xs"
              >
                <option value="none">None</option>
                <option value="gpu">Featured GPU</option>
                <option value="cpu">Featured CPU</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 space-y-1">
              <label className="text-xs text-[#8A93A5]">Description *</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3 space-y-1">
              <label className="text-xs text-[#8A93A5]">Specs (Key: Value per line)</label>
              <textarea
                rows={3}
                value={form.specsText}
                onChange={(e) => setForm({ ...form, specsText: e.target.value })}
                placeholder={'VRAM: 8GB GDDR6\nPower Connector: 1x 8-pin'}
                className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#2A3344] text-xs text-white cursor-pointer hover:border-[#2878FF]">
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              Upload Product Photos
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleUpload} className="hidden" />
            </label>
            {form.images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <AnimatePresence initial={false}>
                  {form.images.map((url, idx) => (
                    <motion.div
                      layout
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.18, ease: CV_EASE }}
                      key={`${url}-${idx}`}
                      className="relative w-16 h-16 rounded overflow-hidden border border-[#232A38]"
                    >
                      <HardwareImage src={url} alt="Product" className="w-full h-full" />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        className="absolute top-0.5 right-0.5 bg-black/80 rounded p-0.5 text-white hover:bg-red-600/90 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={saving}
              className="cv-focus px-5 py-2 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-xs font-medium disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Product'}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setShowEditor(false)}
              className="px-4 py-2 rounded-md border border-[#232A38] text-[#C5CBD5] hover:text-white hover:border-[#344055] text-xs transition-colors"
            >
              Cancel
            </motion.button>
          </div>
          </div>
        </motion.form>
      )}
      </AnimatePresence>

      {loading ? (
        <HardwareSkeleton className="h-52 w-full rounded-xl" />
      ) : products.length === 0 ? (
        <RevealSection className="rounded-xl border border-[#232A38] bg-[#11151D] p-10 text-center text-sm text-[#8A93A5]">
          No products in the database yet. Add stock manually or use the AI Listing Workspace.
        </RevealSection>
      ) : (
        <RevealSection className="overflow-x-auto rounded-xl border border-[#232A38]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0D12] text-[#8A93A5] border-b border-[#232A38]">
              <tr>
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">Condition / Testing</th>
                <th className="py-3 px-4 font-medium text-right">Price</th>
                <th className="py-3 px-4 font-medium text-right">Stock</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2330] bg-[#11151D]">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-[#151B27] transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <HardwareImage
                        src={p.images?.[0]}
                        alt={p.title}
                        className="w-10 h-10 rounded border border-[#232A38] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate max-w-xs">{p.title}</div>
                        <div className="text-[#8A93A5]">
                          {CATEGORY_BY_SLUG[p.categorySlug]?.name || p.categorySlug} · {p.sku}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#C5CBD5]">
                    {p.condition} · {p.testingStatus}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-white tabular-nums whitespace-nowrap">
                    {formatPkr(p.pricePkr)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#C5CBD5]">
                    {p.stockQuantity}
                  </td>
                  <td className="py-3 px-4 capitalize text-white">{p.status}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => togglePublish(p)}
                        title={p.status === 'published' ? 'Unpublish' : 'Publish'}
                        className="p-1.5 rounded border border-[#232A38] text-[#C5CBD5] hover:text-white hover:border-[#2878FF]/60 transition-colors"
                      >
                        {p.status === 'published' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => openEdit(p)}
                        title="Edit"
                        className="p-1.5 rounded border border-[#232A38] text-[#C5CBD5] hover:text-white hover:border-[#2878FF]/60 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => handleDelete(p)}
                        title="Delete"
                        className="p-1.5 rounded border border-[#232A38] text-red-300 hover:bg-red-950/30 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </RevealSection>
      )}
    </AdminLayout>
  );
}
