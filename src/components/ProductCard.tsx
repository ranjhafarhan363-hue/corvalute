import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, MessageCircle, ShoppingBag } from 'lucide-react';
import { CATEGORY_BY_SLUG } from '../lib/categories';
import { buildProductWhatsAppMessage, buildWhatsAppUrl, formatPkr } from '../lib/format';
import type { ProductRecord } from '../lib/types';
import { useApp } from '../contexts/AppContext';
import { HardwareImage } from './HardwareImage';
import { TiltCard } from './TiltCard';
import { CV_SPRING } from './motion/MotionPrimitives';

export function ProductCard({ product }: { product: ProductRecord }) {
  const { addToCart, settings } = useApp();
  const [justAdded, setJustAdded] = useState(false);
  const categoryName = CATEGORY_BY_SLUG[product.categorySlug]?.name || product.categorySlug;
  const inStock = product.stockQuantity > 0;
  const waHref = buildWhatsAppUrl(settings.whatsappDigits, buildProductWhatsAppMessage(product));

  useEffect(() => {
    if (!justAdded) return;
    const t = window.setTimeout(() => setJustAdded(false), 1200);
    return () => window.clearTimeout(t);
  }, [justAdded]);

  const handleAdd = () => {
    const ok = addToCart(product, 1);
    if (ok) setJustAdded(true);
  };

  return (
    <TiltCard maxTilt={4.5} lift={3} className="rounded-lg">
      <article className="group flex flex-col h-full rounded-lg border border-[#232A38] bg-[#11151D] overflow-hidden cv-card-glow">
        <Link
          to={`/product/${product.slug}`}
          className="block aspect-[4/3] w-full overflow-hidden bg-[#141923]"
        >
          <HardwareImage
            src={product.images?.[0]}
            alt={product.title}
            className="w-full h-full"
            imgClassName="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        </Link>

        <div className="flex flex-col flex-1 p-4 gap-3">
          <div className="space-y-1.5">
            <div className="text-xs text-[#8A93A5] flex items-center gap-1.5 truncate">
              <span className="truncate">{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{categoryName}</span>
            </div>
            <Link
              to={`/product/${product.slug}`}
              className="block text-[15px] font-semibold text-white leading-snug line-clamp-2 hover:text-[#2878FF] transition-colors min-h-[2.6rem]"
            >
              {product.title}
            </Link>
            <div className="text-xs text-[#C5CBD5]/85 flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
              <span>{product.condition}</span>
              <span aria-hidden="true">·</span>
              <span>{product.testingStatus}</span>
            </div>
          </div>

          <div className="mt-auto pt-3 border-t border-[#1D2330] flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-base font-semibold text-white tabular-nums font-mono">
                {formatPkr(product.pricePkr)}
              </span>
              <span className={`text-xs ${inStock ? 'text-[#C5CBD5]' : 'text-[#8A93A5]'}`}>
                {inStock ? `${product.stockQuantity} in stock` : 'Out of stock'}
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2">
              <motion.button
                type="button"
                whileTap={inStock ? { scale: 0.95 } : undefined}
                disabled={!inStock}
                onClick={handleAdd}
                className={`cv-focus inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap disabled:bg-[#1C2230] disabled:text-[#6B7487] disabled:cursor-not-allowed ${
                  justAdded
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#2878FF] text-white hover:bg-[#1C66E6]'
                }`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {justAdded ? (
                    <motion.span
                      key="added"
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      transition={CV_SPRING}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Added
                    </motion.span>
                  ) : (
                    <motion.span
                      key="add"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {inStock ? 'Add to Cart' : 'Sold Out'}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
              <motion.a
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.92 }}
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                title="Order on WhatsApp"
                aria-label={`Order ${product.title} on WhatsApp`}
                className="cv-focus inline-flex items-center justify-center py-2 px-3 rounded-md border border-[#2A3344] text-[#C5CBD5] hover:text-white hover:border-[#25D366]/60 hover:bg-[#25D366]/10 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
              </motion.a>
            </div>
          </div>
        </div>
      </article>
    </TiltCard>
  );
}
