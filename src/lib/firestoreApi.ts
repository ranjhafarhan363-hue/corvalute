import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  addDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_WHATSAPP_DIGITS,
  DEFAULT_WHATSAPP_DISPLAY,
  PRODUCT_CATEGORIES,
} from './categories';
import type {
  AiAnalysisJob,
  AuditLogRecord,
  CartItem,
  CategoryRecord,
  ContactInquiryRecord,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductInput,
  ProductRecord,
  StoreSettings,
  UserProfile,
} from './types';
import { slugify } from './format';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'CoreVault',
  tagline: 'Power Your Build. Save More.',
  whatsappDisplay: DEFAULT_WHATSAPP_DISPLAY,
  whatsappDigits: DEFAULT_WHATSAPP_DIGITS,
  email: 'support@corevault.pk',
  city: 'Lahore, Pakistan',
  address: 'Hall Road / Hafeez Centre Dispatch Desk, Lahore',
  shippingFlatPkr: 350,
  freeShippingThresholdPkr: 25000,
  heroBannerText: 'Nationwide Cash on Delivery across Pakistan · Checked before dispatch',
  bannerEnabled: true,
  returnPolicy:
    'Second-hand components eligible for return may be claimed within the stated warranty window if dead on arrival or materially mismatched against listed specifications. Physical damage, burnt PCBs, bent CPU pins caused during installation, or removed warranty seals void coverage.',
  bankTransferEnabled: true,
  bankName: '',
  bankAccountTitle: '',
  bankAccountNumber: '',
  bankIban: '',
  bankInstructions:
    'Transfer the exact order total after placing your order, then submit your bank transaction reference (TID) on your Order History page or share the receipt on WhatsApp for manual admin verification.',
};

// ---- Store Settings ----
export async function fetchStoreSettings(): Promise<StoreSettings> {
  try {
    const snap = await getDoc(doc(db, 'storeSettings', 'main'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    return { ...DEFAULT_STORE_SETTINGS, ...(snap.data() as Partial<StoreSettings>) };
  } catch (error) {
    console.warn('Using default store settings:', error);
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function saveStoreSettings(
  settings: Omit<StoreSettings, 'updatedAt'>,
  actor: { uid: string; email: string }
): Promise<void> {
  try {
    await setDoc(doc(db, 'storeSettings', 'main'), {
      storeName: settings.storeName.trim().slice(0, 80),
      tagline: settings.tagline.trim().slice(0, 140),
      whatsappDisplay: settings.whatsappDisplay.trim().slice(0, 30),
      whatsappDigits: settings.whatsappDigits.replace(/[^0-9]/g, '').slice(0, 16),
      email: settings.email.trim().slice(0, 254),
      city: settings.city.trim().slice(0, 100),
      address: settings.address.trim().slice(0, 300),
      shippingFlatPkr: Math.max(0, Math.min(50000, Number(settings.shippingFlatPkr) || 0)),
      freeShippingThresholdPkr: Math.max(
        0,
        Math.min(10000000, Number(settings.freeShippingThresholdPkr) || 0)
      ),
      heroBannerText: settings.heroBannerText.trim().slice(0, 180),
      bannerEnabled: Boolean(settings.bannerEnabled),
      returnPolicy: settings.returnPolicy.trim().slice(0, 3000),
      bankTransferEnabled: Boolean(settings.bankTransferEnabled),
      bankName: (settings.bankName || '').trim().slice(0, 100),
      bankAccountTitle: (settings.bankAccountTitle || '').trim().slice(0, 120),
      bankAccountNumber: (settings.bankAccountNumber || '').trim().slice(0, 60),
      bankIban: (settings.bankIban || '').trim().slice(0, 60),
      bankInstructions: (settings.bankInstructions || '').trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      action: 'settings_updated',
      actorUid: actor.uid,
      actorEmail: actor.email,
      targetType: 'storeSettings',
      targetId: 'main',
      summary: `Updated store settings (WhatsApp: ${settings.whatsappDisplay}, Shipping: Rs. ${settings.shippingFlatPkr}, Bank Transfer: ${settings.bankTransferEnabled ? 'On' : 'Off'})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeSettings/main');
  }
}

// ---- Users ----
export async function ensureUserProfile(user: {
  uid: string;
  email: string;
  displayName: string | null;
}): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      uid: user.uid,
      email: user.email.toLowerCase().slice(0, 254),
      displayName: (user.displayName || user.email.split('@')[0] || 'Customer').slice(0, 120),
      phone: '',
      city: '',
      address: '',
      role: 'customer' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; phone: string; city: string; address: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 120),
      phone: updates.phone.trim().slice(0, 30),
      city: updates.city.trim().slice(0, 80),
      address: updates.address.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function listAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

// ---- Categories ----
export async function fetchCategories(): Promise<CategoryRecord[]> {
  try {
    const q = query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryRecord, 'id'>) }));
  } catch {
    return [];
  }
}

export async function syncDefaultCategoriesAdmin(): Promise<number> {
  let count = 0;
  for (let i = 0; i < PRODUCT_CATEGORIES.length; i++) {
    const cat = PRODUCT_CATEGORIES[i];
    try {
      await setDoc(doc(db, 'categories', cat.slug), {
        slug: cat.slug,
        name: cat.name.slice(0, 100),
        group: cat.group,
        description: cat.description.slice(0, 400),
        sortOrder: i,
        updatedAt: serverTimestamp(),
      });
      count++;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `categories/${cat.slug}`);
    }
  }
  return count;
}

export async function saveCategoryAdmin(data: {
  slug: string;
  name: string;
  group: 'desktop' | 'laptop';
  description: string;
  sortOrder: number;
}): Promise<void> {
  const cleanSlug = slugify(data.slug || data.name);
  try {
    await setDoc(doc(db, 'categories', cleanSlug), {
      slug: cleanSlug,
      name: data.name.trim().slice(0, 100),
      group: data.group,
      description: data.description.trim().slice(0, 400),
      sortOrder: Math.max(0, Math.min(1000, Number(data.sortOrder) || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${cleanSlug}`);
  }
}

// ---- Products ----
function sanitizeProductPayload(input: ProductInput) {
  const specsClean: Record<string, string> = {};
  const entries = Object.entries(input.specs || {}).slice(0, 30);
  for (const [k, v] of entries) {
    const key = String(k).trim().slice(0, 80);
    const val = String(v).trim().slice(0, 200);
    if (key && val) specsClean[key] = val;
  }

  return {
    slug: slugify(input.slug || input.title) || `item-${Date.now()}`,
    sku: input.sku.trim().toUpperCase().slice(0, 60),
    title: input.title.trim().slice(0, 160),
    categorySlug: input.categorySlug.trim().slice(0, 80),
    group: input.group,
    brand: input.brand.trim().slice(0, 100),
    model: input.model.trim().slice(0, 160),
    modelNumber: (input.modelNumber || '').trim().slice(0, 120),
    condition: input.condition,
    testingStatus: input.testingStatus,
    pricePkr: Math.max(1, Math.min(50000000, Math.round(Number(input.pricePkr) || 0))),
    stockQuantity: Math.max(0, Math.min(10000, Math.round(Number(input.stockQuantity) || 0))),
    warranty: input.warranty.trim().slice(0, 200),
    returnEligible: Boolean(input.returnEligible),
    compatibility: (input.compatibility || '').trim().slice(0, 800),
    description: input.description.trim().slice(0, 4000),
    specs: specsClean,
    images: (input.images || [])
      .filter((u) => typeof u === 'string' && u.trim().length > 0)
      .slice(0, 10),
    featured: Boolean(input.featured),
    featuredGroup: input.featuredGroup,
    status: input.status,
    ...(input.aiAnalysisId ? { aiAnalysisId: input.aiAnalysisId.slice(0, 128) } : {}),
    seoTitle: (input.seoTitle || input.title).trim().slice(0, 120),
    seoDescription: (input.seoDescription || input.description).trim().slice(0, 260),
    keywords: (input.keywords || [])
      .map((k) => String(k).trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 15),
  };
}

export async function fetchPublishedProducts(max = 100): Promise<ProductRecord[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('status', '==', 'published'),
      limit(max)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchPublishedProductBySlug(slug: string): Promise<ProductRecord | null> {
  try {
    const q = query(
      collection(db, 'products'),
      where('status', '==', 'published'),
      where('slug', '==', slug),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...(d.data() as Omit<ProductRecord, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchAllProductsAdmin(max = 150): Promise<ProductRecord[]> {
  try {
    const q = query(collection(db, 'products'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function createProductAdmin(
  input: ProductInput,
  actor: { uid: string; email: string }
): Promise<string> {
  const clean = sanitizeProductPayload(input);
  try {
    const ref = doc(collection(db, 'products'));
    await setDoc(ref, {
      ...clean,
      salesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      action: input.status === 'published' ? 'approved_published' : 'product_created',
      actorUid: actor.uid,
      actorEmail: actor.email,
      targetType: 'product',
      targetId: ref.id,
      summary: `${input.status === 'published' ? 'Published' : 'Created draft'} "${clean.title}" (Rs. ${clean.pricePkr})`,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'products');
  }
}

export async function updateProductAdmin(
  productId: string,
  input: ProductInput,
  actor: { uid: string; email: string },
  auditNote?: string
): Promise<void> {
  const clean = sanitizeProductPayload(input);
  try {
    await updateDoc(doc(db, 'products', productId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      action: 'product_updated',
      actorUid: actor.uid,
      actorEmail: actor.email,
      targetType: 'product',
      targetId: productId,
      summary: auditNote || `Updated "${clean.title}" (${clean.status}, Rs. ${clean.pricePkr})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function deleteProductAdmin(
  productId: string,
  title: string,
  actor: { uid: string; email: string }
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
    await writeAuditLog({
      action: 'product_deleted',
      actorUid: actor.uid,
      actorEmail: actor.email,
      targetType: 'product',
      targetId: productId,
      summary: `Deleted product "${title}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

// ---- Orders (Atomic inventory transaction) ----
export async function placeOrderTransactional(params: {
  customerUid: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  city: string;
  shippingAddress: string;
  postalCode?: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  cartItems: CartItem[];
  shippingFlatPkr: number;
  freeShippingThresholdPkr: number;
}): Promise<{ orderId: string; orderNumber: string; totalPkr: number }> {
  if (params.cartItems.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const orderNumber = `CV-${new Date().getFullYear().toString().slice(-2)}${String(
    Math.floor(100000 + Math.random() * 900000)
  )}`;
  const orderRef = doc(collection(db, 'orders'));
  const cleanedReference =
    params.paymentMethod === 'bank_transfer'
      ? (params.paymentReference || '').trim().slice(0, 100)
      : '';
  const hasValidReference = cleanedReference.length >= 4;

  try {
    let computedTotal = 0;
    await runTransaction(db, async (tx) => {
      const productSnapshots: Array<{
        item: CartItem;
        data: ProductRecord;
        ref: ReturnType<typeof doc>;
      }> = [];

      // Read authoritative store settings inside transaction for verified shipping math
      const settingsSnap = await tx.get(doc(db, 'storeSettings', 'main'));
      const authoritativeFlatShipping = settingsSnap.exists()
        ? Number((settingsSnap.data() as Partial<StoreSettings>).shippingFlatPkr ?? 350)
        : 350;
      const authoritativeFreeThreshold = settingsSnap.exists()
        ? Number((settingsSnap.data() as Partial<StoreSettings>).freeShippingThresholdPkr ?? 25000)
        : 25000;

      // Read phase for all cart items
      for (const item of params.cartItems) {
        const pRef = doc(db, 'products', item.productId);
        const snap = await tx.get(pRef);
        if (!snap.exists()) {
          throw new Error(`"${item.title}" is no longer available.`);
        }
        const prod = { id: snap.id, ...(snap.data() as Omit<ProductRecord, 'id'>) };
        if (prod.status !== 'published') {
          throw new Error(`"${prod.title}" is currently unavailable for purchase.`);
        }
        if (prod.stockQuantity < item.quantity) {
          throw new Error(
            `Only ${prod.stockQuantity} unit(s) left for "${prod.title}". Please adjust quantity.`
          );
        }
        productSnapshots.push({ item, data: prod, ref: pRef });
      }

      // Compute verified totals strictly from database prices & settings
      let subtotal = 0;
      let totalQty = 0;
      for (const { item, data } of productSnapshots) {
        subtotal += data.pricePkr * item.quantity;
        totalQty += item.quantity;
      }
      const shippingPkr =
        authoritativeFreeThreshold > 0 && subtotal >= authoritativeFreeThreshold
          ? 0
          : Math.max(0, authoritativeFlatShipping);
      computedTotal = subtotal + shippingPkr;

      // Write order header (NEVER auto-marks unverified payments as paid)
      tx.set(orderRef, {
        orderNumber,
        customerUid: params.customerUid,
        customerName: params.customerName.trim().slice(0, 120),
        customerEmail: params.customerEmail.toLowerCase().slice(0, 254),
        customerPhone: params.customerPhone.trim().slice(0, 30),
        city: params.city.trim().slice(0, 80),
        shippingAddress: params.shippingAddress.trim().slice(0, 400),
        postalCode: (params.postalCode || '').trim().slice(0, 20),
        notes: (params.notes || '').trim().slice(0, 500),
        paymentMethod: params.paymentMethod,
        paymentStatus: (hasValidReference
          ? 'awaiting_verification'
          : 'pending') as PaymentStatus,
        ...(hasValidReference
          ? {
              paymentReference: cleanedReference,
              paymentSubmittedAt: serverTimestamp(),
            }
          : {}),
        status: 'pending' as OrderStatus,
        subtotalPkr: subtotal,
        shippingPkr,
        totalPkr: computedTotal,
        itemCount: totalQty,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Write line items + atomically decrement product inventory
      for (const { item, data, ref } of productSnapshots) {
        const itemRef = doc(collection(db, 'orders', orderRef.id, 'items'));
        tx.set(itemRef, {
          orderId: orderRef.id,
          productId: data.id,
          title: data.title.slice(0, 160),
          sku: data.sku.slice(0, 60),
          slug: data.slug.slice(0, 120),
          imageUrl: (data.images?.[0] || '').slice(0, 1000),
          unitPricePkr: data.pricePkr,
          quantity: item.quantity,
          lineTotalPkr: data.pricePkr * item.quantity,
        });

        tx.update(ref, {
          stockQuantity: data.stockQuantity - item.quantity,
          salesCount: (data.salesCount || 0) + item.quantity,
          updatedAt: serverTimestamp(),
        });
      }
    });

    return { orderId: orderRef.id, orderNumber, totalPkr: computedTotal };
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'orders');
  }
}

export async function fetchCustomerOrders(customerUid: string): Promise<OrderRecord[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('customerUid', '==', customerUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrdersAdmin(): Promise<OrderRecord[]> {
  try {
    const q = query(collection(db, 'orders'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchOrderItems(orderId: string): Promise<OrderItemRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'orders', orderId, 'items'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItemRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/items`);
  }
}

export async function updateOrderStatusAdmin(
  orderId: string,
  orderNumber: string,
  status: OrderStatus,
  paymentStatus: PaymentStatus,
  actor: { uid: string; email: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      paymentStatus,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      action: 'order_status_changed',
      actorUid: actor.uid,
      actorEmail: actor.email,
      targetType: 'order',
      targetId: orderId,
      summary: `Order ${orderNumber} updated to status "${status}" (payment: "${paymentStatus}")`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function submitBankPaymentReference(
  orderId: string,
  reference: string
): Promise<void> {
  const cleanRef = reference.trim().slice(0, 100);
  if (cleanRef.length < 4) {
    throw new Error('Please enter a valid bank transaction ID / reference (at least 4 characters).');
  }
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentReference: cleanRef,
      paymentStatus: 'awaiting_verification' as PaymentStatus,
      paymentSubmittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function verifyOrderPaymentAdmin(
  orderId: string,
  orderNumber: string,
  decision: 'paid' | 'rejected',
  actor: { uid: string; email: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentStatus: decision,
      paymentVerifiedBy: actor.email.slice(0, 254),
      paymentVerifiedAt: serverTimestamp(),
      ...(decision === 'paid' ? { status: 'confirmed' as OrderStatus } : {}),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      action: decision === 'paid' ? 'payment_verified' : 'payment_rejected',
      actorUid: actor.uid,
      actorEmail: actor.email,
      targetType: 'order',
      targetId: orderId,
      summary: `Bank transfer payment ${decision === 'paid' ? 'verified & order confirmed' : 'rejected'} for ${orderNumber}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function cancelOwnOrder(orderId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ---- AI Analyses ----
export async function createAiAnalysisJob(data: {
  uploadedImages: string[];
  adminNotes?: string;
  createdByUid: string;
}): Promise<string> {
  try {
    const ref = doc(collection(db, 'aiAnalyses'));
    await setDoc(ref, {
      status: 'uploading',
      uploadedImages: data.uploadedImages.slice(0, 10),
      adminNotes: (data.adminNotes || '').slice(0, 1500),
      createdByUid: data.createdByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'aiAnalyses');
  }
}

export async function updateAiAnalysisJob(
  jobId: string,
  patch: Partial<Omit<AiAnalysisJob, 'id' | 'createdAt' | 'createdByUid'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'aiAnalyses', jobId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `aiAnalyses/${jobId}`);
  }
}

export async function fetchAiAnalysisJobsAdmin(): Promise<AiAnalysisJob[]> {
  try {
    const q = query(collection(db, 'aiAnalyses'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiAnalysisJob, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'aiAnalyses');
  }
}

// ---- Audit Logs ----
export async function writeAuditLog(entry: {
  action: string;
  actorUid: string;
  actorEmail: string;
  targetType: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      action: entry.action.slice(0, 60),
      actorUid: entry.actorUid.slice(0, 128),
      actorEmail: entry.actorEmail.slice(0, 254),
      targetType: entry.targetType.slice(0, 60),
      targetId: entry.targetId.slice(0, 128),
      summary: entry.summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Audit log write failed:', error);
  }
}

export async function fetchAuditLogsAdmin(): Promise<AuditLogRecord[]> {
  try {
    const q = query(collection(db, 'auditLogs'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

// ---- Contact Inquiries ----
export async function submitContactInquiry(data: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'contactInquiries'), {
      name: data.name.trim().slice(0, 120),
      email: data.email.trim().toLowerCase().slice(0, 254),
      phone: (data.phone || '').trim().slice(0, 30),
      subject: data.subject.trim().slice(0, 140),
      message: data.message.trim().slice(0, 2000),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'contactInquiries');
  }
}

export async function fetchContactInquiriesAdmin(): Promise<ContactInquiryRecord[]> {
  try {
    const q = query(collection(db, 'contactInquiries'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ContactInquiryRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contactInquiries');
  }
}

export async function updateInquiryStatusAdmin(
  inquiryId: string,
  status: 'new' | 'replied' | 'closed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'contactInquiries', inquiryId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contactInquiries/${inquiryId}`);
  }
}
