import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, RefreshCw, Sparkles } from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import {
  AnimatedNumber,
  CV_EASE,
  HardwareSkeleton,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from '../../components/motion/MotionPrimitives';
import {
  fetchAllOrdersAdmin,
  fetchAllProductsAdmin,
  fetchAuditLogsAdmin,
  fetchCategories,
  fetchContactInquiriesAdmin,
  fetchOrderItems,
  listAllUsersAdmin,
  saveCategoryAdmin,
  saveStoreSettings,
  syncDefaultCategoriesAdmin,
  updateInquiryStatusAdmin,
  updateOrderStatusAdmin,
  verifyOrderPaymentAdmin,
} from '../../lib/firestoreApi';
import { buildWhatsAppUrl, formatDateTime, formatPkr, sanitizeDigits } from '../../lib/format';
import { PRODUCT_CATEGORIES } from '../../lib/categories';
import type {
  AuditLogRecord,
  CategoryRecord,
  ContactInquiryRecord,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  ProductRecord,
  UserProfile,
} from '../../lib/types';

export function AdminOverviewPage() {
  const { getIdToken } = useApp();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [aiDiag, setAiDiag] = useState<{
    configured: boolean;
    models: { vision: string; research: string; listing: string };
    usage: { totalCalls: number; succeeded: number; failed: number; retries: number };
    storageBucketConfigured: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Admin Overview – CoreVault';
    Promise.all([fetchAllProductsAdmin(200), fetchAllOrdersAdmin()])
      .then(([prods, ords]) => {
        setProducts(prods);
        ords.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setOrders(ords);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));

    getIdToken()
      .then((token) => {
        if (!token) return null;
        return fetch('/api/ai/stats', { headers: { Authorization: `Bearer ${token}` } });
      })
      .then((resp) => (resp && resp.ok ? resp.json() : null))
      .then((json: { ai?: { configured: boolean; models: { vision: string; research: string; listing: string }; usage: { totalCalls: number; succeeded: number; failed: number; retries: number } }; storageBucketConfigured?: boolean } | null) => {
        if (json?.ai) {
          setAiDiag({
            configured: json.ai.configured,
            models: json.ai.models,
            usage: json.ai.usage,
            storageBucketConfigured: Boolean(json.storageBucketConfigured),
          });
        }
      })
      .catch(() => {
        // non-blocking
      });
  }, [getIdToken]);

  const available = products.filter((p) => p.status === 'published' && p.stockQuantity > 0).length;
  const lowStock = products.filter((p) => p.status === 'published' && p.stockQuantity > 0 && p.stockQuantity <= 2).length;
  const soldUnits = products.reduce((s, p) => s + (p.salesCount || 0), 0);
  const pendingOrders = orders.filter((o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'processing').length;
  const completedOrders = orders.filter((o) => o.status === 'delivered').length;
  const actualRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((s, o) => s + (o.totalPkr || 0), 0);

  return (
    <AdminLayout
      title="Admin Overview"
      subtitle="Live CoreVault inventory, order pipeline, and revenue metrics from Firestore."
      actions={
        <Link
          to="/admin/ai"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-xs font-medium"
        >
          <Sparkles className="w-3.5 h-3.5" />
          New AI Listing
        </Link>
      }
    >
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <HardwareSkeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          <StaggerGrid inView={false} className="grid grid-cols-2 lg:grid-cols-4 gap-4" stagger={0.04}>
            {[
              { label: 'Total Products', value: products.length },
              { label: 'Available Listed', value: available },
              { label: 'Sold Units', value: soldUnits },
              { label: 'Low Stock (<=2)', value: lowStock },
              { label: 'Active Orders', value: pendingOrders },
              { label: 'Delivered Orders', value: completedOrders },
              { label: 'Recorded Revenue', value: actualRevenue, isPkr: true },
              { label: 'Total Orders', value: orders.length },
            ].map((kpi) => (
              <StaggerItem key={kpi.label}>
                <div className="p-4 rounded-xl border border-[#232A38] bg-[#11151D] cv-card-glow hover:-translate-y-0.5 space-y-1">
                  <span className="text-xs text-[#8A93A5] block">{kpi.label}</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-white block">
                    <AnimatedNumber
                      value={kpi.value}
                      formatter={kpi.isPkr ? (v) => formatPkr(v) : (v) => String(Math.round(v))}
                    />
                  </span>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>

          {aiDiag && (
            <RevealSection>
              <section className="rounded-xl border border-[#232A38] bg-[#11151D] cv-card-glow p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-white">AI &amp; Storage Configuration</h2>
                  <p className="text-[#8A93A5]">
                    Gemini Key: <span className="text-white">{aiDiag.configured ? 'Configured' : 'Missing'}</span> · Models:{' '}
                    <span className="font-mono text-[#C5CBD5]">{aiDiag.models.vision}</span> · Storage Bucket:{' '}
                    <span className="text-white">{aiDiag.storageBucketConfigured ? 'Configured' : 'Unset'}</span>
                  </p>
                </div>
                <div className="flex items-center gap-4 font-mono tabular-nums text-[#C5CBD5]">
                  <span>Calls: <strong className="text-white">{aiDiag.usage.totalCalls}</strong></span>
                  <span>OK: <strong className="text-white">{aiDiag.usage.succeeded}</strong></span>
                  <span>Err: <strong className="text-white">{aiDiag.usage.failed}</strong></span>
                  <span>Retries: <strong className="text-white">{aiDiag.usage.retries}</strong></span>
                </div>
              </section>
            </RevealSection>
          )}

          <RevealSection className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Recent Orders</h2>
              <Link to="/admin/orders" className="text-xs text-[#2878FF] hover:underline">
                Manage All Orders
              </Link>
            </div>
            {orders.length === 0 ? (
              <div className="p-6 rounded-xl border border-[#232A38] bg-[#11151D] text-sm text-[#8A93A5]">
                No customer orders recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#232A38]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B0D12] text-[#8A93A5] border-b border-[#232A38]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Order</th>
                      <th className="py-2.5 px-4 font-medium">Customer</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D2330] bg-[#11151D]">
                    {orders.slice(0, 6).map((o) => (
                      <tr key={o.id} className="hover:bg-[#151B27] transition-colors">
                        <td className="py-2.5 px-4 font-mono text-white">{o.orderNumber}</td>
                        <td className="py-2.5 px-4 text-[#C5CBD5]">
                          {o.customerName} · {o.city}
                        </td>
                        <td className="py-2.5 px-4 capitalize text-white">{o.status}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-white tabular-nums">
                          {formatPkr(o.totalPkr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </RevealSection>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminOrdersPage() {
  const { user, toast } = useApp();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [itemsMap, setItemsMap] = useState<Record<string, OrderItemRecord[]>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllOrdersAdmin();
      list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setOrders(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Manage Orders – CoreVault Admin';
    load();
  }, [load]);

  const handleUpdate = async (
    order: OrderRecord,
    status: OrderStatus,
    paymentStatus: PaymentStatus
  ) => {
    if (!user) return;
    await updateOrderStatusAdmin(order.id, order.orderNumber, status, paymentStatus, {
      uid: user.uid,
      email: user.email || '',
    });
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, status, paymentStatus } : o))
    );
    toast(`Order ${order.orderNumber} updated.`, 'success');
  };

  const handleVerifyPayment = async (order: OrderRecord, decision: 'paid' | 'rejected') => {
    if (!user) return;
    await verifyOrderPaymentAdmin(order.id, order.orderNumber, decision, {
      uid: user.uid,
      email: user.email || '',
    });
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              paymentStatus: decision,
              status: decision === 'paid' ? 'confirmed' : o.status,
              paymentVerifiedBy: user.email || '',
            }
          : o
      )
    );
    toast(
      decision === 'paid'
        ? `Payment verified & ${order.orderNumber} confirmed.`
        : `Payment reference rejected for ${order.orderNumber}.`,
      decision === 'paid' ? 'success' : 'info'
    );
  };

  const toggleItems = async (orderId: string) => {
    if (itemsMap[orderId]) return;
    const list = await fetchOrderItems(orderId);
    setItemsMap((prev) => ({ ...prev, [orderId]: list }));
  };

  return (
    <AdminLayout title="Order Management" subtitle="Confirm, process, ship, and track real customer orders.">
      {loading ? (
        <div className="space-y-4">
          <HardwareSkeleton className="h-36 w-full rounded-xl" />
          <HardwareSkeleton className="h-36 w-full rounded-xl" />
        </div>
      ) : orders.length === 0 ? (
        <div className="p-10 rounded-xl border border-[#232A38] bg-[#11151D] text-center text-sm text-[#8A93A5]">
          No orders yet.
        </div>
      ) : (
        <StaggerGrid inView={false} className="space-y-4" stagger={0.04}>
          {orders.map((order) => (
            <StaggerItem key={order.id}>
            <div className="rounded-xl border border-[#232A38] bg-[#11151D] cv-card-glow p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1D2330] pb-3">
                <div>
                  <div className="font-mono font-semibold text-white">{order.orderNumber}</div>
                  <div className="text-xs text-[#8A93A5]">
                    {order.customerName} · {order.customerPhone} · {order.customerEmail}
                  </div>
                  <div className="text-xs text-[#C5CBD5] mt-1">
                    {order.shippingAddress}, {order.city} {order.postalCode || ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-semibold text-white tabular-nums">
                    {formatPkr(order.totalPkr)}
                  </div>
                  <div className="text-xs text-[#8A93A5]">{formatDateTime(order.createdAt)}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <select
                  aria-label="Order status"
                  value={order.status}
                  onChange={(e) =>
                    handleUpdate(order, e.target.value as OrderStatus, order.paymentStatus)
                  }
                  className="cv-focus h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
                >
                  {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map(
                    (s) => (
                      <option key={s} value={s}>
                        Order: {s}
                      </option>
                    )
                  )}
                </select>

                <select
                  aria-label="Payment status"
                  value={order.paymentStatus}
                  onChange={(e) =>
                    handleUpdate(order, order.status, e.target.value as PaymentStatus)
                  }
                  className="cv-focus h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
                >
                  {['pending', 'awaiting_verification', 'paid', 'rejected', 'refunded'].map((s) => (
                    <option key={s} value={s}>
                      Payment: {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>

                <span className="text-[#8A93A5]">
                  Method: <span className="text-white">{order.paymentMethod === 'cod' ? 'COD' : 'Bank Transfer'}</span>
                </span>

                <button
                  type="button"
                  onClick={() => toggleItems(order.id)}
                  className="text-[#2878FF] hover:underline font-medium"
                >
                  {itemsMap[order.id] ? 'Line Items Loaded' : 'Show Line Items'}
                </button>
              </div>

              {order.paymentMethod === 'bank_transfer' && (
                <div className="p-3 rounded-lg border border-[#232A38] bg-[#0B0D12] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <span className="text-[#8A93A5]">
                      Bank Reference (TID):{' '}
                      <span className="font-mono text-white">
                        {order.paymentReference || 'Not submitted yet'}
                      </span>
                    </span>
                    {order.paymentVerifiedBy && (
                      <div className="text-[11px] text-[#8A93A5]">
                        Reviewed by: {order.paymentVerifiedBy}
                      </div>
                    )}
                  </div>
                  {(order.paymentStatus === 'awaiting_verification' ||
                    order.paymentStatus === 'pending') && (
                    <div className="flex items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleVerifyPayment(order, 'paid')}
                        className="cv-focus px-3 py-1.5 rounded bg-[#2878FF] hover:bg-[#1C66E6] text-white font-medium transition-colors"
                      >
                        Verify Payment
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleVerifyPayment(order, 'rejected')}
                        className="cv-focus px-3 py-1.5 rounded border border-red-500/40 text-red-300 hover:bg-red-950/30 font-medium transition-colors"
                      >
                        Reject
                      </motion.button>
                    </div>
                  )}
                </div>
              )}

              <AnimatePresence initial={false}>
                {itemsMap[order.id] && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: CV_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="pt-2 border-t border-[#1D2330] divide-y divide-[#1D2330] text-xs">
                      {itemsMap[order.id].map((it) => (
                        <div key={it.id} className="py-2 flex justify-between gap-4">
                          <span className="text-[#C5CBD5]">
                            {it.title} ({it.sku}) × {it.quantity}
                          </span>
                          <span className="font-mono text-white tabular-nums">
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
    </AdminLayout>
  );
}

export function AdminCustomersPage() {
  const { toast } = useApp();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Customers & Inquiries – CoreVault Admin';
    Promise.all([listAllUsersAdmin(), fetchContactInquiriesAdmin()])
      .then(([u, i]) => {
        setUsers(u);
        i.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setInquiries(i);
      })
      .finally(() => setLoading(false));
  }, []);

  const updateStatus = async (id: string, status: 'new' | 'replied' | 'closed') => {
    await updateInquiryStatusAdmin(id, status);
    setInquiries((prev) => prev.map((x) => (x.id === id ? { ...x, status } : x)));
    toast('Inquiry status updated.', 'info');
  };

  return (
    <AdminLayout title="Customers & Inquiries" subtitle="Registered customer accounts and contact form messages.">
      {loading ? (
        <HardwareSkeleton className="h-44 w-full rounded-xl" />
      ) : (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">Contact Inquiries ({inquiries.length})</h2>
            {inquiries.length === 0 ? (
              <p className="text-sm text-[#8A93A5]">No contact inquiries yet.</p>
            ) : (
              <StaggerGrid inView={false} className="space-y-3" stagger={0.035}>
                {inquiries.map((inq) => (
                  <StaggerItem key={inq.id}>
                    <div className="p-4 rounded-xl border border-[#232A38] bg-[#11151D] cv-card-glow space-y-2 text-xs">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="text-white font-semibold">{inq.subject}</span>
                        <select
                          value={inq.status}
                          onChange={(e) =>
                            updateStatus(inq.id, e.target.value as 'new' | 'replied' | 'closed')
                          }
                          className="h-7 px-2 rounded border border-[#232A38] bg-[#0B0D12] text-white"
                        >
                          <option value="new">New</option>
                          <option value="replied">Replied</option>
                          <option value="closed">Closed</option>
                        </select>
                      </div>
                      <div className="text-[#8A93A5]">
                        {inq.name} · {inq.email} {inq.phone ? `· ${inq.phone}` : ''}
                      </div>
                      <p className="text-[#C5CBD5] leading-relaxed">{inq.message}</p>
                    </div>
                  </StaggerItem>
                ))}
              </StaggerGrid>
            )}
          </section>

          <RevealSection className="space-y-3">
            <h2 className="text-base font-semibold text-white">Registered Users ({users.length})</h2>
            <div className="overflow-x-auto rounded-xl border border-[#232A38]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B0D12] text-[#8A93A5] border-b border-[#232A38]">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Name</th>
                    <th className="py-2.5 px-4 font-medium">Email</th>
                    <th className="py-2.5 px-4 font-medium">City / Phone</th>
                    <th className="py-2.5 px-4 font-medium">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D2330] bg-[#11151D]">
                  {users.map((u) => (
                    <tr key={u.uid} className="hover:bg-[#151B27] transition-colors">
                      <td className="py-2.5 px-4 text-white">{u.displayName}</td>
                      <td className="py-2.5 px-4 text-[#C5CBD5]">{u.email}</td>
                      <td className="py-2.5 px-4 text-[#8A93A5]">
                        {u.city || '—'} · {u.phone || '—'}
                      </td>
                      <td className="py-2.5 px-4 capitalize text-[#C5CBD5]">{u.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </RevealSection>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminCategoriesPage() {
  const { toast } = useApp();
  const [cats, setCats] = useState<CategoryRecord[]>([]);
  const [name, setName] = useState('');
  const [group, setGroup] = useState<'desktop' | 'laptop'>('desktop');
  const [description, setDescription] = useState('');
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    const list = await fetchCategories();
    setCats(list);
  }, []);

  useEffect(() => {
    document.title = 'Categories – CoreVault Admin';
    load();
  }, [load]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const count = await syncDefaultCategoriesAdmin();
      await load();
      toast(`Synced ${count} default categories into Firestore.`, 'success');
    } finally {
      setSyncing(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await saveCategoryAdmin({
      slug: name,
      name,
      group,
      description,
      sortOrder: cats.length,
    });
    setName('');
    setDescription('');
    await load();
    toast('Category saved.', 'success');
  };

  return (
    <AdminLayout
      title="Categories"
      subtitle={`Storefront uses ${PRODUCT_CATEGORIES.length} core Desktop & Laptop categories. Sync or add custom entries here.`}
      actions={
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          disabled={syncing}
          onClick={handleSync}
          className="cv-focus inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#2A3344] text-xs font-medium text-white hover:border-[#2878FF] transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          Sync 24 Core Categories
        </motion.button>
      }
    >
      <RevealSection>
      <form onSubmit={handleAdd} className="rounded-xl border border-[#232A38] bg-[#11151D] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Category name"
          className="cv-focus h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
        />
        <select
          value={group}
          onChange={(e) => setGroup(e.target.value as 'desktop' | 'laptop')}
          className="cv-focus h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
        >
          <option value="desktop">Desktop</option>
          <option value="laptop">Laptop</option>
        </select>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description"
          className="cv-focus h-9 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-sm text-white"
        />
        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          className="cv-focus h-9 px-4 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-xs font-medium transition-colors"
        >
          Add / Update Category
        </motion.button>
      </form>
      </RevealSection>

      <RevealSection delay={0.05} className="overflow-x-auto rounded-xl border border-[#232A38]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#0B0D12] text-[#8A93A5] border-b border-[#232A38]">
            <tr>
              <th className="py-2.5 px-4 font-medium">Name</th>
              <th className="py-2.5 px-4 font-medium">Slug</th>
              <th className="py-2.5 px-4 font-medium">Group</th>
              <th className="py-2.5 px-4 font-medium">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D2330] bg-[#11151D]">
            {(cats.length > 0 ? cats : PRODUCT_CATEGORIES.map((c, i) => ({ ...c, id: c.slug, sortOrder: i }))).map(
              (c) => (
                <tr key={c.slug} className="hover:bg-[#151B27] transition-colors">
                  <td className="py-2.5 px-4 text-white font-medium">{c.name}</td>
                  <td className="py-2.5 px-4 font-mono text-[#8A93A5]">{c.slug}</td>
                  <td className="py-2.5 px-4 capitalize text-[#C5CBD5]">{c.group}</td>
                  <td className="py-2.5 px-4 text-[#8A93A5]">{c.description}</td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </RevealSection>
    </AdminLayout>
  );
}

export function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Audit Log – CoreVault Admin';
    fetchAuditLogsAdmin()
      .then((list) => {
        list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setLogs(list);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout title="Audit History" subtitle="Immutable log of AI recommendations, approvals, edits, and order decisions.">
      {loading ? (
        <HardwareSkeleton className="h-44 w-full rounded-xl" />
      ) : logs.length === 0 ? (
        <div className="p-8 rounded-xl border border-[#232A38] bg-[#11151D] text-sm text-[#8A93A5]">
          No audit events recorded yet.
        </div>
      ) : (
        <RevealSection className="overflow-x-auto rounded-xl border border-[#232A38]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B0D12] text-[#8A93A5] border-b border-[#232A38]">
              <tr>
                <th className="py-2.5 px-4 font-medium">When</th>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2330] bg-[#11151D]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#151B27] transition-colors">
                  <td className="py-2.5 px-4 text-[#8A93A5] whitespace-nowrap">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-white whitespace-nowrap">{log.action}</td>
                  <td className="py-2.5 px-4 text-[#C5CBD5]">{log.actorEmail}</td>
                  <td className="py-2.5 px-4 text-[#C5CBD5]">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </RevealSection>
      )}
    </AdminLayout>
  );
}

export function AdminSettingsPage() {
  const { settings, refreshSettings, user, toast } = useApp();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'Store Settings – CoreVault Admin';
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const digits = sanitizeDigits(form.whatsappDigits || form.whatsappDisplay);
      await saveStoreSettings(
        {
          ...form,
          whatsappDigits: digits || '923349851756',
        },
        { uid: user.uid, email: user.email || '' }
      );
      await refreshSettings();
      toast('Store settings saved and WhatsApp links updated.', 'success');
    } catch {
      toast('Failed saving store settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Store Settings" subtitle="Configure WhatsApp business ordering, shipping charges, banners, and return policy.">
      <RevealSection className="max-w-3xl">
      <form onSubmit={handleSave} className="rounded-xl border border-[#232A38] bg-[#11151D] p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">Store Name</label>
            <input
              required
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">Tagline</label>
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">WhatsApp Display Number</label>
            <input
              required
              value={form.whatsappDisplay}
              onChange={(e) =>
                setForm({
                  ...form,
                  whatsappDisplay: e.target.value,
                  whatsappDigits: sanitizeDigits(e.target.value),
                })
              }
              placeholder="+92 334 9851756"
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">Generated WhatsApp Link</label>
            <a
              href={buildWhatsAppUrl(form.whatsappDigits)}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-3 rounded-md border border-[#1E2533] bg-[#0B0D12] text-xs font-mono text-[#2878FF] flex items-center gap-2 truncate"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
              {buildWhatsAppUrl(form.whatsappDigits)}
            </a>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">Flat Shipping Charge (PKR)</label>
            <input
              type="number"
              min="0"
              value={form.shippingFlatPkr}
              onChange={(e) => setForm({ ...form, shippingFlatPkr: Number(e.target.value) })}
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">Free Shipping Threshold (PKR)</label>
            <input
              type="number"
              min="0"
              value={form.freeShippingThresholdPkr}
              onChange={(e) =>
                setForm({ ...form, freeShippingThresholdPkr: Number(e.target.value) })
              }
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">Support Email</label>
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8A93A5]">City</label>
            <input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#8A93A5]">Business Address / Dispatch Desk</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#8A93A5]">Top Announcement Banner Text</label>
            <input
              value={form.heroBannerText}
              onChange={(e) => setForm({ ...form, heroBannerText: e.target.value })}
              className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="flex items-center gap-2 text-xs text-[#C5CBD5]">
              <input
                type="checkbox"
                checked={form.bannerEnabled}
                onChange={(e) => setForm({ ...form, bannerEnabled: e.target.checked })}
                className="accent-[#2878FF]"
              />
              Show announcement banner at top of storefront
            </label>
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#8A93A5]">Return &amp; Warranty Policy</label>
            <textarea
              rows={4}
              value={form.returnPolicy}
              onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })}
              className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
            />
          </div>

          <div className="sm:col-span-2 pt-4 border-t border-[#1E2533] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Bank Transfer Payment Details</h2>
              <label className="flex items-center gap-2 text-xs text-[#C5CBD5]">
                <input
                  type="checkbox"
                  checked={form.bankTransferEnabled !== false}
                  onChange={(e) =>
                    setForm({ ...form, bankTransferEnabled: e.target.checked })
                  }
                  className="accent-[#2878FF]"
                />
                Enable Bank Transfer at Checkout
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-[#8A93A5]">Bank Name</label>
                <input
                  value={form.bankName || ''}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  placeholder="e.g. Meezan Bank / HBL / SadaPay"
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#8A93A5]">Account Title</label>
                <input
                  value={form.bankAccountTitle || ''}
                  onChange={(e) => setForm({ ...form, bankAccountTitle: e.target.value })}
                  placeholder="Account holder name"
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#8A93A5]">Account Number</label>
                <input
                  value={form.bankAccountNumber || ''}
                  onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#8A93A5]">IBAN</label>
                <input
                  value={form.bankIban || ''}
                  onChange={(e) => setForm({ ...form, bankIban: e.target.value })}
                  placeholder="PK00XXXX0000000000000000"
                  className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#0B0D12] text-white font-mono"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-[#8A93A5]">Transfer Instructions</label>
                <textarea
                  rows={2}
                  value={form.bankInstructions || ''}
                  onChange={(e) => setForm({ ...form, bankInstructions: e.target.value })}
                  className="cv-focus w-full px-3 py-2 rounded-md border border-[#232A38] bg-[#0B0D12] text-white text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          disabled={saving}
          className="cv-focus px-5 py-2.5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium disabled:opacity-60 transition-colors"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </motion.button>
      </form>
      </RevealSection>
    </AdminLayout>
  );
}
