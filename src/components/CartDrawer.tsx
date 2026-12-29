import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, Minus, Trash2, MessageCircle, ArrowRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { buildCartWhatsAppMessage, buildWhatsAppUrl, formatPkr } from '../lib/format';
import { HardwareImage } from './HardwareImage';
import { CV_EASE } from './motion/MotionPrimitives';

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotalPkr,
    cartShippingPkr,
    cartTotalPkr,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    settings,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCartOpen) setIsCartOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCartOpen, setIsCartOpen]);

  const waMessage = buildCartWhatsAppMessage({
    items: cart,
    subtotalPkr: cartSubtotalPkr,
    shippingPkr: cartShippingPkr,
  });
  const waHref = buildWhatsAppUrl(settings.whatsappDigits, waMessage);

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Cart">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: CV_EASE }}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setIsCartOpen(false)}
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: CV_EASE }}
            className="relative z-10 flex flex-col w-full max-w-md bg-[#0E1219] border-l border-[#232A38] h-full shadow-2xl"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#232A38]">
              <div>
                <h2 className="text-base font-semibold text-white">Your Cart</h2>
                <p className="text-xs text-[#8A93A5] tabular-nums">{cartCount} item{cartCount === 1 ? '' : 's'}</p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setIsCartOpen(false)}
                aria-label="Close cart"
                className="cv-focus p-2 rounded-md text-[#C5CBD5] hover:text-white hover:bg-[#19202D] transition-colors"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {cart.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: CV_EASE }}
                  className="h-full flex flex-col items-center justify-center text-center py-12 gap-4"
                >
                  <p className="text-sm text-[#C5CBD5]">Your cart is currently empty.</p>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/products');
                    }}
                    className="cv-focus px-5 py-2.5 text-sm font-medium rounded-md bg-[#2878FF] text-white hover:bg-[#1C66E6] transition-colors"
                  >
                    Browse Hardware
                  </motion.button>
                </motion.div>
              ) : (
                <AnimatePresence initial={false}>
                  {cart.map((item) => (
                    <motion.div
                      key={item.productId}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 40, height: 0, marginBottom: 0, paddingBottom: 0 }}
                      transition={{ duration: 0.22, ease: CV_EASE }}
                      className="flex gap-3.5 pb-4 border-b border-[#1D2330] last:border-b-0 overflow-hidden"
                    >
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setIsCartOpen(false)}
                        className="w-20 h-20 rounded-md overflow-hidden shrink-0 border border-[#232A38]"
                      >
                        <HardwareImage src={item.imageUrl} alt={item.title} className="w-full h-full" />
                      </Link>
                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <Link
                          to={`/product/${item.slug}`}
                          onClick={() => setIsCartOpen(false)}
                          className="text-sm font-medium text-white hover:text-[#2878FF] truncate transition-colors"
                        >
                          {item.title}
                        </Link>
                        <div className="text-xs text-[#8A93A5] font-mono tabular-nums">
                          {formatPkr(item.unitPricePkr)} each · {item.sku}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-[#232A38] rounded-md bg-[#11151D]">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.86 }}
                              aria-label="Decrease quantity"
                              onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                              className="p-1.5 text-[#C5CBD5] hover:text-white transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </motion.button>
                            <span className="px-2.5 text-xs font-mono tabular-nums text-white">
                              {item.quantity}
                            </span>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.86 }}
                              aria-label="Increase quantity"
                              disabled={item.quantity >= item.maxStock}
                              onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                              className="p-1.5 text-[#C5CBD5] hover:text-white disabled:opacity-40 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </motion.button>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-mono tabular-nums text-white font-medium">
                              {formatPkr(item.unitPricePkr * item.quantity)}
                            </span>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.86 }}
                              aria-label={`Remove ${item.title}`}
                              onClick={() => removeFromCart(item.productId)}
                              className="p-1 text-[#8A93A5] hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </motion.button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>

            {cart.length > 0 && (
              <div className="px-6 py-5 border-t border-[#232A38] bg-[#11151D] space-y-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#C5CBD5]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatPkr(cartSubtotalPkr)}</span>
                  </div>
                  <div className="flex justify-between text-[#C5CBD5]">
                    <span>Shipping</span>
                    <span className="font-mono tabular-nums">
                      {cartShippingPkr === 0 ? 'Free' : formatPkr(cartShippingPkr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-white font-semibold pt-2 border-t border-[#232A38]">
                    <span>Estimated Total</span>
                    <span className="font-mono tabular-nums">{formatPkr(cartTotalPkr)}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/checkout');
                    }}
                    className="cv-focus w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium transition-colors"
                  >
                    Proceed to Checkout
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cv-focus w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md border border-[#232A38] text-[#C5CBD5] hover:text-white hover:border-[#25D366]/60 hover:bg-[#25D366]/10 text-sm font-medium transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Send Cart on WhatsApp
                  </a>
                </div>
                <p className="text-[11px] text-[#8A93A5] text-center">
                  WhatsApp messages are inquiries until confirmed by our team.
                </p>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
