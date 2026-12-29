import type { Timestamp } from 'firebase/firestore';
import type { CategoryGroup, ProductCondition, TestingStatus } from './categories';

export type ProductStatus = 'draft' | 'published' | 'archived';
export type FeaturedGroup = 'none' | 'gpu' | 'cpu';

export interface ProductRecord {
  id: string;
  slug: string;
  sku: string;
  title: string;
  categorySlug: string;
  group: CategoryGroup;
  brand: string;
  model: string;
  modelNumber?: string;
  condition: ProductCondition;
  testingStatus: TestingStatus;
  pricePkr: number;
  stockQuantity: number;
  warranty: string;
  returnEligible: boolean;
  compatibility?: string;
  description: string;
  specs: Record<string, string>;
  images: string[];
  featured: boolean;
  featuredGroup: FeaturedGroup;
  status: ProductStatus;
  aiAnalysisId?: string;
  seoTitle?: string;
  seoDescription?: string;
  keywords?: string[];
  salesCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProductInput {
  slug: string;
  sku: string;
  title: string;
  categorySlug: string;
  group: CategoryGroup;
  brand: string;
  model: string;
  modelNumber?: string;
  condition: ProductCondition;
  testingStatus: TestingStatus;
  pricePkr: number;
  stockQuantity: number;
  warranty: string;
  returnEligible: boolean;
  compatibility?: string;
  description: string;
  specs: Record<string, string>;
  images: string[];
  featured: boolean;
  featuredGroup: FeaturedGroup;
  status: ProductStatus;
  aiAnalysisId?: string;
  seoTitle?: string;
  seoDescription?: string;
  keywords?: string[];
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  city?: string;
  address?: string;
  role: 'customer' | 'admin';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'bank_transfer';
export type PaymentStatus =
  | 'pending'
  | 'awaiting_verification'
  | 'paid'
  | 'rejected'
  | 'refunded';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  city: string;
  shippingAddress: string;
  postalCode?: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  paymentSubmittedAt?: Timestamp | null;
  paymentVerifiedBy?: string;
  paymentVerifiedAt?: Timestamp | null;
  status: OrderStatus;
  subtotalPkr: number;
  shippingPkr: number;
  totalPkr: number;
  itemCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  productId: string;
  title: string;
  sku: string;
  slug?: string;
  imageUrl?: string;
  unitPricePkr: number;
  quantity: number;
  lineTotalPkr: number;
}

export interface CartItem {
  productId: string;
  slug: string;
  sku: string;
  title: string;
  model: string;
  unitPricePkr: number;
  quantity: number;
  maxStock: number;
  imageUrl: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  whatsappDisplay: string;
  whatsappDigits: string;
  email: string;
  city: string;
  address: string;
  shippingFlatPkr: number;
  freeShippingThresholdPkr: number;
  heroBannerText: string;
  bannerEnabled: boolean;
  returnPolicy: string;
  bankTransferEnabled?: boolean;
  bankName?: string;
  bankAccountTitle?: string;
  bankAccountNumber?: string;
  bankIban?: string;
  bankInstructions?: string;
  updatedAt?: Timestamp | null;
}

export interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  group: CategoryGroup;
  description: string;
  sortOrder: number;
  updatedAt?: Timestamp | null;
}

export type AiJobStatus =
  | 'uploading'
  | 'analyzing'
  | 'identifying'
  | 'researching'
  | 'generating'
  | 'ready_for_review'
  | 'approved'
  | 'rejected'
  | 'failed';

export interface ProductIdentification {
  categorySlug: string;
  group: CategoryGroup;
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
  needsManualConfirmation?: boolean;
  confidenceScore: number;
  confidenceReason: string;
}

export interface MarketComparison {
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

export interface MarketResearch {
  researchedAt: string;
  marketSummary: string;
  insufficientData: boolean;
  dataConfidence: 'high' | 'medium' | 'low' | 'insufficient';
  independentUsedCount?: number;
  suspiciousCount?: number;
  sources: Array<{ url: string; title: string }>;
  comparisons: MarketComparison[];
  pricing: {
    minMarketPkr: number | null;
    medianMarketPkr?: number | null;
    avgMarketPkr: number | null;
    recommendedSellingPkr: number | null;
    quickSalePkr: number | null;
    minAcceptablePkr: number | null;
    evidenceSummary: string;
    adjustments: string[];
  };
  warnings: string[];
}

export interface GeneratedDraft {
  title: string;
  slug: string;
  sku: string;
  categorySlug: string;
  group: CategoryGroup;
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

export interface AiAnalysisJob {
  id: string;
  status: AiJobStatus;
  uploadedImages: string[];
  adminNotes?: string;
  confirmedCondition?: ProductCondition;
  confirmedTestingStatus?: TestingStatus;
  confirmedWarranty?: string;
  confirmedPricePkr?: number | null;
  stockQuantity?: number;
  identification?: ProductIdentification | null;
  marketResearch?: MarketResearch | null;
  draftListing?: GeneratedDraft | null;
  errorMessage?: string;
  approvedProductId?: string;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  actorUid: string;
  actorEmail: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: Timestamp | null;
}

export interface ContactInquiryRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'new' | 'replied' | 'closed';
  createdAt?: Timestamp | null;
}
