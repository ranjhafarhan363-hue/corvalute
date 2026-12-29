import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, MessageCircle, Minus, Plus, Trash2, ArrowRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { placeOrderTransactional } from '../lib/firestoreApi';
import { buildCartWhatsAppMessage, buildWhatsAppUrl, formatPkr } from '../lib/format';
import type { PaymentMethod } from '../lib/types';
import { HardwareImage } from '../components/HardwareImage';
import { CV_EASE, PageHeaderReveal, RevealSection } from '../components/motion/MotionPrimitives';

export function CheckoutPage() {
  const {
    user,
    profile,
    signInWithGoogle,
    cart,
    cartSubtotalPkr,
    cartShippingPkr,
    cartTotalPkr,
    updateCartQty,
    removeFromCart,
    clearCart,
    settings,
    toast,
  } = useApp();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [bankReference, setBankReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmed, setConfirmed] = useState<{
    orderNumber: string;
    totalPkr: number;
    paymentMethod: PaymentMethod;
    paymentReference?: string;
  } | null>(null);

  const bankEnabled = settings.bankTransferEnabled !== false;
  const hasBankDetails = Boolean(
    settings.bankName || settings.bankAccountTitle || settings.bankAccountNumber || settings.bankIban
  );

  useEffect(() => {
    document.title = 'Checkout – CoreVault Pakistan';
  }, []);

  useEffect(() => {
    if (profile) {
      setCustomerName((v) => v || profile.displayName || '');
      setCustomerPhone((v) => v || profile.phone || '');
      setCity((v) => v || profile.city || '');
      setShippingAddress((v) => v || profile.address || '');
    }
  }, [profile]);

  const waHref = buildWhatsAppUrl(
    settings.whatsappDigits,
    buildCartWhatsAppMessage({
      items: cart,
      subtotalPkr: cartSubtotalPkr,
      shippingPkr: cartShippingPkr,
      customerName,
      phone: customerPhone,
      city,
      address: shippingAddress,
      notes,
    })
  );

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      setErrorMsg('Please sign in with Google to place a tracked database order, or use Order on WhatsApp below.');
      return;
    }
    if (!user.emailVerified) {
      setErrorMsg('A verified email account is required to place orders.');
      return;
    }
    if (cart.length === 0) {
      setErrorMsg('Your cart is empty.');
      return;
    }
    if (customerName.trim().length < 2 || customerPhone.trim().length < 6 || city.trim().length < 2 || shippingAddress.trim().length < 5) {
      setErrorMsg('Please complete your name, phone number, city, and full shipping address.');
      return;
    }

    if (paymentMethod === 'bank_transfer' && bankReference.trim().length > 0 && bankReference.trim().length < 4) {
      setErrorMsg('Transaction reference (TID) must be at least 4 characters, or leave it blank to submit later.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await placeOrderTransactional({
        customerUid: user.uid,
        customerEmail: user.email || '',
        customerName,
        customerPhone,
        city,
        shippingAddress,
        postalCode,
        notes,
        paymentMethod,
        paymentReference: paymentMethod === 'bank_transfer' ? bankReference.trim() : undefined,
        cartItems: cart,
        shippingFlatPkr: settings.shippingFlatPkr,
        freeShippingThresholdPkr: settings.freeShippingThresholdPkr,
      });
      setConfirmed({
        orderNumber: result.orderNumber,
        totalPkr: result.totalPkr,
        paymentMethod,
        paymentReference: paymentMethod === 'bank_transfer' ? bankReference.trim() : undefined,
      });
      clearCart();
      toast(`Order ${result.orderNumber} placed successfully.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to place order right now.';
      setErrorMsg(msg);
      toast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.34, ease: CV_EASE }}
          className="rounded-xl border border-[#232A38] bg-[#11151D] p-8 space-y-6 shadow-[0_24px_60px_-24px_rgba(40,120,255,0.28)]"
        >
          <div className="flex items-center gap-3">
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.08, ease: CV_EASE }}
            >
              <CheckCircle2 className="w-7 h-7 text-[#2878FF] shrink-0" />
            </motion.div>
            <h1 className="text-2xl font-bold text-white font-display">Order Confirmed</h1>
          </div>
          <p className="text-sm text-[#C5CBD5] leading-relaxed">
            Your order has been recorded and stock has been reserved. Our dispatch team will contact you to confirm shipment.
          </p>
          <div className="p-4 rounded-lg border border-[#1E2533] bg-[#0B0D12] grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-xs text-[#8A93A5] block">Order Number</span>
              <span className="font-mono font-semibold text-white">{confirmed.orderNumber}</span>
            </div>
            <div>
              <span className="text-xs text-[#8A93A5] block">Total Payable</span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {formatPkr(confirmed.totalPkr)}
              </span>
            </div>
          </div>
          {confirmed.paymentMethod === 'bank_transfer' && (
            <div className="p-4 rounded-lg border border-amber-500/40 bg-amber-950/20 space-y-2 text-xs text-amber-100">
              <p className="font-semibold text-white">Bank Transfer — Manual Verification Required</p>
              {confirmed.paymentReference ? (
                <p>
                  Reference submitted: <span className="font-mono">{confirmed.paymentReference}</span>. Status is set to <strong>awaiting_verification</strong> until CoreVault confirms receipt in our bank account.
                </p>
              ) : (
                <p>
                  Transfer {formatPkr(confirmed.totalPkr)} and submit your Transaction ID (TID) on the Order History page, or share your receipt on WhatsApp. Orders are not marked paid automatically.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Link
              to="/orders"
              className="cv-focus inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#2878FF] text-white text-sm font-medium hover:bg-[#1C66E6]"
            >
              View Order History
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={buildWhatsAppUrl(
                settings.whatsappDigits,
                `Assalam-o-Alaikum CoreVault, I just placed order ${confirmed.orderNumber} (Total: ${formatPkr(confirmed.totalPkr)}). Please share dispatch timeline.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="cv-focus inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#232A38] text-sm font-medium text-white hover:border-[#25D366]/60"
            >
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
              Confirm on WhatsApp
            </a>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <PageHeaderReveal>
        <h1 className="text-3xl font-bold text-white font-display">Cart &amp; Checkout</h1>
        <p className="text-sm text-[#8A93A5] mt-1">
          Complete your order with Cash on Delivery, Bank Transfer, or send an inquiry via WhatsApp.
        </p>
      </PageHeaderReveal>

      {cart.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: CV_EASE }}
          className="rounded-xl border border-[#232A38] bg-[#11151D] p-12 text-center space-y-4"
        >
          <h2 className="text-lg font-semibold text-white">Your cart is empty</h2>
          <p className="text-sm text-[#8A93A5]">Add second-hand hardware components to check out.</p>
          <Link
            to="/products"
            className="cv-focus inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#2878FF] text-white text-sm font-medium hover:bg-[#1C66E6] transition-colors"
          >
            Browse Catalog
          </Link>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Shipping Form */}
          <RevealSection className="lg:col-span-7">
          <form onSubmit={handleSubmitOrder} className="space-y-6 rounded-xl border border-[#232A38] bg-[#11151D] p-6">
            {!user && (
              <div className="p-4 rounded-lg border border-[#2878FF]/30 bg-[#0E1624] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-[#C5CBD5]">
                  Sign in with Google to save &amp; track your order online, or send your cart directly on WhatsApp without an account.
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => signInWithGoogle()}
                  className="cv-focus px-4 py-2 rounded-md bg-[#2878FF] text-white text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#1C66E6] transition-colors"
                >
                  Sign In
                </motion.button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C5CBD5]" htmlFor="co-name">
                  Full Name *
                </label>
                <input
                  id="co-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ali Raza"
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C5CBD5]" htmlFor="co-phone">
                  Phone / WhatsApp Number *
                </label>
                <input
                  id="co-phone"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0300 1234567"
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C5CBD5]" htmlFor="co-city">
                  City *
                </label>
                <input
                  id="co-city"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Lahore / Karachi / Islamabad"
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#C5CBD5]" htmlFor="co-postal">
                  Postal Code
                </label>
                <input
                  id="co-postal"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="54000"
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C5CBD5]" htmlFor="co-addr">
                Complete Shipping Address *
              </label>
              <textarea
                id="co-addr"
                required
                rows={3}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="House / Office number, Street, Block / Sector, Area"
                className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
              />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-[#C5CBD5]">Payment Method</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-start gap-3 p-3.5 rounded-md border cursor-pointer transition-all duration-200 ${
                    paymentMethod === 'cod'
                      ? 'border-[#2878FF] bg-[#0E1624] shadow-[0_0_20px_-10px_rgba(40,120,255,0.65)]'
                      : 'border-[#232A38] bg-[#0B0D12] hover:border-[#344055]'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 accent-[#2878FF]"
                  />
                  <span className="text-sm">
                    <span className="block font-medium text-white">Cash on Delivery (COD)</span>
                    <span className="text-xs text-[#8A93A5]">Pay when courier delivers</span>
                  </span>
                </label>

                {bankEnabled && (
                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-md border cursor-pointer transition-all duration-200 ${
                      paymentMethod === 'bank_transfer'
                        ? 'border-[#2878FF] bg-[#0E1624] shadow-[0_0_20px_-10px_rgba(40,120,255,0.65)]'
                        : 'border-[#232A38] bg-[#0B0D12] hover:border-[#344055]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'bank_transfer'}
                      onChange={() => setPaymentMethod('bank_transfer')}
                      className="mt-1 accent-[#2878FF]"
                    />
                    <span className="text-sm">
                      <span className="block font-medium text-white">Bank Transfer</span>
                      <span className="text-xs text-[#8A93A5]">Verified manually by admin</span>
                    </span>
                  </label>
                )}
              </div>

              <AnimatePresence initial={false}>
                {paymentMethod === 'bank_transfer' && bankEnabled && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.24, ease: CV_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 p-4 rounded-lg border border-[#232A38] bg-[#0B0D12] space-y-3 text-xs">
                      {hasBankDetails ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#C5CBD5]">
                          {settings.bankName && (
                            <div>
                              <span className="text-[#8A93A5] block">Bank</span>
                              <span className="text-white font-medium">{settings.bankName}</span>
                            </div>
                          )}
                          {settings.bankAccountTitle && (
                            <div>
                              <span className="text-[#8A93A5] block">Account Title</span>
                              <span className="text-white font-medium">{settings.bankAccountTitle}</span>
                            </div>
                          )}
                          {settings.bankAccountNumber && (
                            <div>
                              <span className="text-[#8A93A5] block">Account Number</span>
                              <span className="text-white font-mono">{settings.bankAccountNumber}</span>
                            </div>
                          )}
                          {settings.bankIban && (
                            <div className="sm:col-span-2">
                              <span className="text-[#8A93A5] block">IBAN</span>
                              <span className="text-white font-mono break-all">{settings.bankIban}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-[#C5CBD5]">
                          Bank account details are not published yet. After placing your order, contact us on WhatsApp ({settings.whatsappDisplay}) to receive payment instructions.
                        </p>
                      )}

                      {settings.bankInstructions && (
                        <p className="text-[#8A93A5] leading-relaxed">{settings.bankInstructions}</p>
                      )}

                      <div className="space-y-1 pt-2 border-t border-[#1E2533]">
                        <label htmlFor="co-tid" className="text-[#C5CBD5] block">
                          Transaction ID / Reference (Optional now — can submit after placing order)
                        </label>
                        <input
                          id="co-tid"
                          value={bankReference}
                          onChange={(e) => setBankReference(e.target.value)}
                          placeholder="e.g. IBFT-84920173 or Raast reference"
                          maxLength={100}
                          className="cv-focus w-full h-9 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-white font-mono text-xs"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#C5CBD5]" htmlFor="co-notes">
                Order Notes (Optional)
              </label>
              <textarea
                id="co-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery preference or benchmark video request"
                className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
              />
            </div>

            <AnimatePresence initial={false}>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: CV_EASE }}
                  className="p-3 rounded-md border border-red-500/50 bg-red-950/30 text-xs text-red-200"
                >
                  {errorMsg}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={submitting}
                className="cv-focus flex-1 py-3 px-5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] disabled:opacity-60 text-white text-sm font-medium transition-colors"
              >
                {submitting ? 'Placing Order...' : `Place Order (${formatPkr(cartTotalPkr)})`}
              </motion.button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cv-focus inline-flex items-center justify-center gap-2 py-3 px-5 rounded-md border border-[#2A3344] text-white hover:border-[#25D366]/70 hover:bg-[#25D366]/10 text-sm font-medium transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#25D366]" />
                Order on WhatsApp
              </a>
            </div>
            <p className="text-[11px] text-[#8A93A5]">
              WhatsApp order inquiries open a prefilled chat and are never recorded as confirmed orders until verified by CoreVault staff.
            </p>
          </form>
          </RevealSection>

          {/* Order Summary */}
          <RevealSection delay={0.06} className="lg:col-span-5">
          <aside className="rounded-xl border border-[#232A38] bg-[#11151D] p-6 space-y-5">
            <h2 className="text-base font-semibold text-white">Order Summary</h2>
            <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
              {cart.map((item) => (
                <motion.div
                  key={item.productId}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 24, height: 0, paddingBottom: 0 }}
                  transition={{ duration: 0.2, ease: CV_EASE }}
                  className="flex gap-3 pb-3 border-b border-[#1D2330] last:border-b-0 overflow-hidden"
                >
                  <HardwareImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-16 h-16 rounded-md border border-[#232A38] shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <Link
                      to={`/product/${item.slug}`}
                      className="text-sm font-medium text-white hover:text-[#2878FF] block truncate"
                    >
                      {item.title}
                    </Link>
                    <div className="text-xs text-[#8A93A5] font-mono tabular-nums">
                      {formatPkr(item.unitPricePkr)} × {item.quantity}
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-[#232A38] rounded bg-[#0B0D12]">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                          className="p-1 text-[#C5CBD5] hover:text-white transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </motion.button>
                        <span className="px-2 text-xs font-mono tabular-nums">{item.quantity}</span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                          className="p-1 text-[#C5CBD5] hover:text-white disabled:opacity-40 transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </motion.button>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        onClick={() => removeFromCart(item.productId)}
                        className="text-[#8A93A5] hover:text-red-400 transition-colors"
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>

            <div className="space-y-2 text-sm pt-3 border-t border-[#1E2533]">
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
              {settings.freeShippingThresholdPkr > 0 && cartShippingPkr > 0 && (
                <p className="text-[11px] text-[#8A93A5]">
                  Free shipping on orders above {formatPkr(settings.freeShippingThresholdPkr)}.
                </p>
              )}
              <div className="flex justify-between text-white font-semibold pt-2 border-t border-[#232A38]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatPkr(cartTotalPkr)}</span>
              </div>
            </div>
          </aside>
          </RevealSection>
        </div>
      )}
    </div>
  );
}
