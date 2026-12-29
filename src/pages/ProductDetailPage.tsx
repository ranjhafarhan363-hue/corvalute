import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, MessageCircle, Minus, Plus, ShoppingBag, ShieldCheck, Truck } from 'lucide-react';
import { CATEGORY_BY_SLUG } from '../lib/categories';
import { fetchPublishedProductBySlug } from '../lib/firestoreApi';
import {
  buildProductWhatsAppMessage,
  buildWhatsAppUrl,
  formatDate,
  formatPkr,
} from '../lib/format';
import type { ProductRecord } from '../lib/types';
import { useApp } from '../contexts/AppContext';
import { HardwareImage } from '../components/HardwareImage';
import {
  CV_EASE,
  CV_SPRING,
  HardwareSkeleton,
  PageHeaderReveal,
  RevealSection,
} from '../components/motion/MotionPrimitives';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart, settings } = useApp();
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!justAdded) return;
    const t = window.setTimeout(() => setJustAdded(false), 1200);
    return () => window.clearTimeout(t);
  }, [justAdded]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    fetchPublishedProductBySlug(slug)
      .then((found) => {
        if (!active) return;
        setProduct(found);
        setActiveImg(0);
        setQty(1);
        if (found) {
          document.title = found.seoTitle || `${found.title} – CoreVault`;
        }
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <HardwareSkeleton className="lg:col-span-7 aspect-[4/3] w-full rounded-xl" />
        <div className="lg:col-span-5 space-y-4">
          <HardwareSkeleton className="h-4 w-1/3" />
          <HardwareSkeleton className="h-8 w-5/6" />
          <HardwareSkeleton className="h-10 w-1/2" />
          <HardwareSkeleton className="h-28 w-full" />
          <HardwareSkeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Component not found</h1>
        <p className="text-sm text-[#8A93A5]">
          This listing may have been removed or is not currently published.
        </p>
        <Link
          to="/products"
          className="cv-focus inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#2878FF] text-white text-sm font-medium hover:bg-[#1C66E6]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Catalog
        </Link>
      </div>
    );
  }

  const categoryName = CATEGORY_BY_SLUG[product.categorySlug]?.name || product.categorySlug;
  const inStock = product.stockQuantity > 0;
  const waHref = buildWhatsAppUrl(
    settings.whatsappDigits,
    buildProductWhatsAppMessage(product)
  );
  const specsEntries = Object.entries(product.specs || {});
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    sku: product.sku,
    brand: { '@type': 'Brand', name: product.brand },
    description: product.description,
    itemCondition: 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer',
      priceCurrency: 'PKR',
      price: String(product.pricePkr),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <PageHeaderReveal className="text-xs text-[#8A93A5] flex items-center flex-wrap gap-1.5">
        <Link to="/" className="hover:text-white transition-colors">Home</Link>
        <span>/</span>
        <Link to={`/category/${product.categorySlug}`} className="hover:text-white transition-colors">
          {categoryName}
        </Link>
        <span>/</span>
        <span className="text-[#C5CBD5] truncate max-w-xs">{product.title}</span>
      </PageHeaderReveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Gallery */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, ease: CV_EASE }}
          className="lg:col-span-7 space-y-4"
        >
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#232A38] bg-[#11151D] relative">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${product.id}-img-${activeImg}`}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.01 }}
                transition={{ duration: 0.24, ease: CV_EASE }}
                className="w-full h-full"
              >
                <HardwareImage
                  src={product.images?.[activeImg] || product.images?.[0]}
                  alt={product.title}
                  className="w-full h-full"
                  imgClassName="object-contain bg-[#11151D]"
                />
              </motion.div>
            </AnimatePresence>
          </div>

          {product.images && product.images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {product.images.map((img, i) => (
                <motion.button
                  key={`${img}-${i}`}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setActiveImg(i)}
                  className={`aspect-square rounded-md overflow-hidden border transition-all duration-200 ${
                    activeImg === i
                      ? 'border-[#2878FF] ring-2 ring-[#2878FF]/25'
                      : 'border-[#232A38] opacity-75 hover:opacity-100'
                  }`}
                >
                  <HardwareImage src={img} alt={`${product.title} photo ${i + 1}`} className="w-full h-full" />
                </motion.button>
              ))}
            </div>
          )}
        </motion.div>

        {/* Sticky Purchase Module */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.05, ease: CV_EASE }}
          className="lg:col-span-5 lg:sticky lg:top-24 rounded-xl border border-[#232A38] bg-[#11151D] p-6 space-y-6"
        >
          <div className="space-y-2">
            <div className="text-xs text-[#8A93A5] flex items-center gap-1.5 flex-wrap">
              <span>{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span>{categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>
            <h1 className="text-2xl font-bold text-white leading-snug font-display">
              {product.title}
            </h1>
            <p className="text-xs text-[#C5CBD5]">
              Model: {product.model}
              {product.modelNumber ? ` (${product.modelNumber})` : ''}
            </p>
          </div>

          <div className="pt-4 border-t border-[#1E2533] flex items-baseline justify-between gap-4">
            <span className="text-3xl font-bold text-white font-mono tabular-nums">
              {formatPkr(product.pricePkr)}
            </span>
            <span className={`text-xs font-medium ${inStock ? 'text-[#C5CBD5]' : 'text-red-300'}`}>
              {inStock ? `${product.stockQuantity} available` : 'Out of stock'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs py-4 border-y border-[#1E2533]">
            <div>
              <span className="text-[#8A93A5] block">Condition</span>
              <span className="text-white font-medium">{product.condition}</span>
            </div>
            <div>
              <span className="text-[#8A93A5] block">Testing Status</span>
              <span className="text-white font-medium">{product.testingStatus}</span>
            </div>
            <div>
              <span className="text-[#8A93A5] block">Warranty</span>
              <span className="text-white font-medium">{product.warranty || 'Not specified'}</span>
            </div>
            <div>
              <span className="text-[#8A93A5] block">Return Eligible</span>
              <span className="text-white font-medium">
                {product.returnEligible ? 'Yes (see policy)' : 'No'}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {inStock && (
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-[#C5CBD5]">Quantity</span>
                <div className="inline-flex items-center border border-[#232A38] rounded-md bg-[#0B0D12]">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    aria-label="Decrease quantity"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-2 text-[#C5CBD5] hover:text-white transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </motion.button>
                  <motion.span
                    key={qty}
                    initial={{ scale: 0.82, opacity: 0.6 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={CV_SPRING}
                    className="px-4 text-sm font-mono tabular-nums text-white"
                  >
                    {qty}
                  </motion.span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    aria-label="Increase quantity"
                    onClick={() => setQty((q) => Math.min(product.stockQuantity, q + 1))}
                    className="p-2 text-[#C5CBD5] hover:text-white transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </motion.button>
                </div>
              </div>
            )}

            <motion.button
              type="button"
              whileTap={inStock ? { scale: 0.97 } : undefined}
              disabled={!inStock}
              onClick={() => {
                const ok = addToCart(product, qty);
                if (ok) setJustAdded(true);
              }}
              className={`cv-focus w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-md text-white text-sm font-medium transition-colors disabled:bg-[#1C2230] disabled:text-[#6B7487] shadow-[0_0_24px_-10px_rgba(40,120,255,0.75)] ${
                justAdded ? 'bg-emerald-600' : 'bg-[#2878FF] hover:bg-[#1C66E6]'
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {justAdded ? (
                  <motion.span
                    key="pd-added"
                    initial={{ opacity: 0, scale: 0.78 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.82 }}
                    transition={CV_SPRING}
                    className="inline-flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    Added to Cart
                  </motion.span>
                ) : (
                  <motion.span
                    key="pd-add"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="inline-flex items-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {inStock ? 'Add to Cart' : 'Out of Stock'}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            <motion.a
              whileTap={{ scale: 0.97 }}
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="cv-focus w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-md border border-[#2A3344] text-white hover:border-[#25D366]/70 hover:bg-[#25D366]/10 text-sm font-medium transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
              Order on WhatsApp
            </motion.a>
          </div>

          <div className="space-y-2 text-xs text-[#8A93A5] pt-2">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#C5CBD5] shrink-0" />
              <span>
                Cash on Delivery across Pakistan · Flat {formatPkr(settings.shippingFlatPkr)}
                {settings.freeShippingThresholdPkr > 0
                  ? ` (Free over ${formatPkr(settings.freeShippingThresholdPkr)})`
                  : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C5CBD5] shrink-0" />
              <span>Second-hand unit · Listed {formatDate(product.createdAt)}</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Description & Specifications */}
      <RevealSection className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-[#1E2533] pt-10">
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <h2 className="text-xl font-semibold text-white">Description</h2>
            <p className="text-sm text-[#C5CBD5] leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>
          {product.compatibility && (
            <div className="space-y-2 pt-4 border-t border-[#1E2533]">
              <h3 className="text-base font-semibold text-white">Compatibility Information</h3>
              <p className="text-sm text-[#C5CBD5] leading-relaxed">{product.compatibility}</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-xl font-semibold text-white">Technical Specifications</h2>
          {specsEntries.length === 0 ? (
            <p className="text-sm text-[#8A93A5]">No detailed specifications recorded.</p>
          ) : (
            <div className="rounded-lg border border-[#232A38] overflow-hidden divide-y divide-[#1D2330]">
              {specsEntries.map(([key, val], idx) => (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, x: -8 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.22, delay: Math.min(idx * 0.025, 0.25), ease: CV_EASE }}
                  className="grid grid-cols-2 gap-4 px-4 py-3 text-sm bg-[#11151D] hover:bg-[#141A24] transition-colors"
                >
                  <span className="text-[#8A93A5]">{key}</span>
                  <span className="text-white font-mono text-xs sm:text-sm break-words">{val}</span>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </RevealSection>
    </div>
  );
}
