import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Package, ShieldCheck, User } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  cancelOwnOrder,
  fetchCustomerOrders,
  fetchOrderItems,
  submitBankPaymentReference,
  updateUserProfile,
} from '../lib/firestoreApi';
import { formatDateTime, formatPkr } from '../lib/format';
import type { OrderItemRecord, OrderRecord } from '../lib/types';
import {
  CV_EASE,
  HardwareSkeleton,
  PageHeaderReveal,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives';

export function LoginPage() {
  const { user, signInWithGoogle, isAdmin } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Sign In – CoreVault Pakistan';
  }, []);

  if (user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: CV_EASE }}
          className="rounded-xl border border-[#232A38] bg-[#11151D] p-8 space-y-5 text-center shadow-[0_24px_60px_-24px_rgba(40,120,255,0.22)]"
        >
          <h1 className="text-xl font-semibold text-white">Signed in</h1>
          <p className="text-sm text-[#C5CBD5]">{user.email}</p>
          <div className="flex flex-col gap-2">
            <Link
              to="/dashboard"
              className="py-2.5 px-4 rounded-md bg-[#2878FF] text-white text-sm font-medium hover:bg-[#1C66E6] transition-colors"
            >
              Open Customer Dashboard
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="py-2.5 px-4 rounded-md border border-[#2A3344] text-white text-sm font-medium hover:border-[#2878FF] transition-colors"
              >
                Open Admin Dashboard
              </Link>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.34, ease: CV_EASE }}
        className="rounded-xl border border-[#232A38] bg-[#11151D] p-8 space-y-6 shadow-[0_24px_60px_-24px_rgba(40,120,255,0.22)]"
      >
        <div className="relative h-20 aspect-[1.9/1] overflow-hidden mx-auto">
          <img
            src="/assets/aistudio/CoreVault_Monogram_Logo_967e3960.png"
            alt="CoreVault"
            className="absolute left-1/2 top-1/2 w-[106%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
          />
        </div>
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold text-white font-display">Sign in or Register</h1>
          <p className="text-sm text-[#8A93A5] leading-relaxed">
            Use your Google account to create a CoreVault customer account, save your delivery address, place COD orders, and track shipments.
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={async () => {
            const u = await signInWithGoogle();
            if (u) navigate('/dashboard');
          }}
          className="cv-focus w-full py-3 px-4 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium transition-colors shadow-[0_0_24px_-10px_rgba(40,120,255,0.75)]"
        >
          Continue with Google
        </motion.button>
        <p className="text-xs text-[#8A93A5] leading-relaxed">
          Prefer not to create an account? You can inquire or order any listed component directly on WhatsApp.
        </p>
      </motion.div>
    </div>
  );
}

export function CustomerDashboardPage() {
  const { user, profile, isAdmin, signOutUser, refreshProfile, toast, authReady } = useApp();
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'My Account – CoreVault';
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setCity(profile.city || '');
      setAddress(profile.address || '');
    }
  }, [profile]);

  if (!authReady) return null;
  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">Customer Dashboard</h1>
        <p className="text-sm text-[#8A93A5]">Please sign in to manage your profile and orders.</p>
        <Link to="/login" className="inline-block px-5 py-2.5 rounded-md bg-[#2878FF] text-white text-sm font-medium">
          Sign In
        </Link>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile(user.uid, { displayName, phone, city, address });
      await refreshProfile();
      toast('Profile details saved.', 'success');
    } catch {
      toast('Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <PageHeaderReveal className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E2533] pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white font-display">My Account</h1>
          <p className="text-sm text-[#8A93A5] mt-1">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#2878FF]/60 text-sm text-white hover:bg-[#2878FF]/10 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#2878FF]" />
              Admin Dashboard
            </Link>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => signOutUser()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#232A38] text-sm text-[#C5CBD5] hover:text-white hover:border-[#344055] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </motion.button>
        </div>
      </PageHeaderReveal>

      <StaggerGrid inView={false} className="grid grid-cols-1 md:grid-cols-3 gap-6" stagger={0.06}>
        <StaggerItem className="space-y-3">
          <Link
            to="/orders"
            className="flex items-center gap-3 p-4 rounded-lg border border-[#232A38] bg-[#11151D] cv-card-glow transition-colors"
          >
            <Package className="w-5 h-5 text-[#2878FF]" />
            <div>
              <div className="text-sm font-semibold text-white">Order History</div>
              <div className="text-xs text-[#8A93A5]">View &amp; track your purchases</div>
            </div>
          </Link>
          <div className="flex items-center gap-3 p-4 rounded-lg border border-[#232A38] bg-[#11151D]">
            <User className="w-5 h-5 text-[#C5CBD5]" />
            <div>
              <div className="text-sm font-semibold text-white">Account Type</div>
              <div className="text-xs text-[#8A93A5]">{isAdmin ? 'Store Administrator' : 'Customer'}</div>
            </div>
          </div>
        </StaggerItem>

        <StaggerItem className="md:col-span-2">
        <form onSubmit={handleSave} className="rounded-xl border border-[#232A38] bg-[#11151D] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">Default Delivery Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-[#C5CBD5]">Full Name</label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#C5CBD5]">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300 1234567"
                className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#C5CBD5]">City</label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Lahore"
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#C5CBD5]">Shipping Address</label>
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
            />
          </div>
          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            disabled={saving}
            className="cv-focus px-5 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </motion.button>
        </form>
        </StaggerItem>
      </StaggerGrid>
    </div>
  );
}

export function OrdersPage({ trackMode = false }: { trackMode?: boolean }) {
  const { user, authReady, settings, toast } = useApp();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderItemRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [searchNum, setSearchNum] = useState('');
  const [refDrafts, setRefDrafts] = useState<Record<string, string>>({});
  const [submittingRefId, setSubmittingRefId] = useState<string | null>(null);

  useEffect(() => {
    document.title = trackMode ? 'Track Order – CoreVault' : 'Order History – CoreVault';
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    fetchCustomerOrders(user.uid)
      .then((list) => {
        if (!active) return;
        const sorted = [...list].sort(
          (a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
        );
        setOrders(sorted);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, authReady, trackMode]);

  const loadItems = async (orderId: string) => {
    if (itemsByOrder[orderId]) return;
    const list = await fetchOrderItems(orderId);
    setItemsByOrder((prev) => ({ ...prev, [orderId]: list }));
  };

  const handleCancel = async (order: OrderRecord) => {
    try {
      await cancelOwnOrder(order.id);
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: 'cancelled' } : o))
      );
      toast(`Order ${order.orderNumber} cancelled.`, 'info');
    } catch {
      toast('Could not cancel this order.', 'error');
    }
  };

  const handleSubmitReference = async (order: OrderRecord) => {
    const value = (refDrafts[order.id] || '').trim();
    if (value.length < 4) {
      toast('Enter a valid transaction reference (at least 4 characters).', 'error');
      return;
    }
    setSubmittingRefId(order.id);
    try {
      await submitBankPaymentReference(order.id, value);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, paymentReference: value, paymentStatus: 'awaiting_verification' }
            : o
        )
      );
      setRefDrafts((prev) => ({ ...prev, [order.id]: '' }));
      toast(`Reference submitted for ${order.orderNumber}. Awaiting admin verification.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit payment reference.', 'error');
    } finally {
      setSubmittingRefId(null);
    }
  };

  const visible = searchNum.trim()
    ? orders.filter((o) =>
        o.orderNumber.toLowerCase().includes(searchNum.trim().toLowerCase())
      )
    : orders;

  if (!authReady) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <PageHeaderReveal className="space-y-1.5">
        <h1 className="text-3xl font-bold text-white font-display">
          {trackMode ? 'Track Order' : 'Order History'}
        </h1>
        <p className="text-sm text-[#8A93A5]">
          Review status updates and item breakdowns for your CoreVault orders.
        </p>
      </PageHeaderReveal>

      {!user ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: CV_EASE }}
          className="rounded-xl border border-[#232A38] bg-[#11151D] p-10 text-center space-y-4"
        >
          <p className="text-sm text-[#C5CBD5]">
            Sign in with the Google account used at checkout to view and track your orders securely.
          </p>
          <Link
            to="/login"
            className="inline-block px-5 py-2.5 rounded-md bg-[#2878FF] text-white text-sm font-medium hover:bg-[#1C66E6] transition-colors"
          >
            Sign In
          </Link>
        </motion.div>
      ) : (
        <div className="space-y-6">
          <input
            type="text"
            value={searchNum}
            onChange={(e) => setSearchNum(e.target.value)}
            placeholder="Filter by order number (e.g. CV-26...)"
            className="cv-focus w-full max-w-sm h-10 px-3.5 rounded-md border border-[#232A38] bg-[#11151D] text-sm text-white"
          />

          {loading ? (
            <div className="space-y-4">
              <HardwareSkeleton className="h-32 w-full rounded-xl" />
              <HardwareSkeleton className="h-32 w-full rounded-xl" />
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-lg border border-[#232A38] bg-[#11151D] p-10 text-center space-y-2">
              <p className="text-sm text-[#C5CBD5]">No orders found.</p>
              <Link to="/products" className="text-xs text-[#2878FF] hover:underline">
                Browse used hardware
              </Link>
            </div>
          ) : (
            <StaggerGrid inView={false} className="space-y-4" stagger={0.045}>
              {visible.map((order) => (
                <StaggerItem key={order.id}>
                <div
                  className="rounded-xl border border-[#232A38] bg-[#11151D] p-5 space-y-4 cv-card-glow"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1D2330]">
                    <div>
                      <div className="text-base font-mono font-semibold text-white">
                        {order.orderNumber}
                      </div>
                      <div className="text-xs text-[#8A93A5]">
                        Placed {formatDateTime(order.createdAt)} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="capitalize font-medium text-[#C5CBD5]">
                        Status: <span className="text-white">{order.status}</span>
                      </span>
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {formatPkr(order.totalPkr)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#8A93A5]">
                    <span>
                      Ship to: {order.city} · Payment:{' '}
                      {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Bank Transfer'} (
                      <span className="text-white">{order.paymentStatus.replace(/_/g, ' ')}</span>)
                      {order.paymentReference && (
                        <> · Ref: <span className="font-mono text-[#C5CBD5]">{order.paymentReference}</span></>
                      )}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => loadItems(order.id)}
                        className="text-[#2878FF] hover:underline font-medium"
                      >
                        {itemsByOrder[order.id] ? 'Items Loaded' : 'View Line Items'}
                      </button>
                      {order.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancel(order)}
                          className="text-red-300 hover:underline font-medium"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>

                  {order.paymentMethod === 'bank_transfer' &&
                    order.status !== 'cancelled' &&
                    (order.paymentStatus === 'pending' || order.paymentStatus === 'rejected') && (
                      <div className="p-3.5 rounded-lg border border-[#232A38] bg-[#0B0D12] space-y-2.5 text-xs">
                        <div className="text-[#C5CBD5]">
                          {order.paymentStatus === 'rejected'
                            ? 'Previous payment reference could not be verified. Please double-check and submit a valid transaction ID.'
                            : 'Complete your bank transfer and submit the Transaction ID (TID) for manual verification.'}
                        </div>
                        {(settings.bankName || settings.bankAccountNumber || settings.bankIban) && (
                          <div className="text-[#8A93A5]">
                            {[settings.bankName, settings.bankAccountTitle, settings.bankAccountNumber, settings.bankIban]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={refDrafts[order.id] || ''}
                            onChange={(e) =>
                              setRefDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            placeholder="Enter Bank TID / Raast Reference"
                            maxLength={100}
                            className="cv-focus flex-1 h-9 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-white font-mono text-xs"
                          />
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            disabled={submittingRefId === order.id}
                            onClick={() => handleSubmitReference(order)}
                            className="cv-focus h-9 px-4 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] disabled:opacity-60 text-white text-xs font-medium whitespace-nowrap transition-colors"
                          >
                            {submittingRefId === order.id ? 'Submitting...' : 'Submit Reference'}
                          </motion.button>
                        </div>
                      </div>
                    )}

                  <AnimatePresence initial={false}>
                    {itemsByOrder[order.id] && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: CV_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="pt-2 divide-y divide-[#1D2330] border-t border-[#1D2330]">
                          {itemsByOrder[order.id].map((it) => (
                            <div key={it.id} className="py-2 flex items-center justify-between text-xs gap-4">
                              <span className="text-[#C5CBD5] truncate">
                                {it.title} ({it.sku}) × {it.quantity}
                              </span>
                              <span className="font-mono text-white tabular-nums shrink-0">
                                {formatPkr(it.lineTotalPkr)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </div>
      )}
    </div>
  );
}
