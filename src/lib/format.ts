import type { Timestamp } from 'firebase/firestore';
import type { CartItem, ProductRecord } from './types';

export function formatPkr(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Rs. —';
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function formatDate(value: Timestamp | string | Date | null | undefined): string {
  if (!value) return '—';
  try {
    const date =
      typeof value === 'string'
        ? new Date(value)
        : value instanceof Date
        ? value
        : typeof value.toDate === 'function'
        ? value.toDate()
        : null;
    if (!date || Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function formatDateTime(value: Timestamp | string | Date | null | undefined): string {
  if (!value) return '—';
  try {
    const date =
      typeof value === 'string'
        ? new Date(value)
        : value instanceof Date
        ? value
        : typeof value.toDate === 'function'
        ? value.toDate()
        : null;
    if (!date || Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function sanitizeDigits(input: string): string {
  return input.replace(/[^0-9]/g, '');
}

export function safeHttpUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (url.startsWith('/')) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return url;
    return '';
  } catch {
    return '';
  }
}

export function buildWhatsAppUrl(whatsappDigits: string, message?: string): string {
  const digits = sanitizeDigits(whatsappDigits || '923349851756') || '923349851756';
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function buildProductWhatsAppMessage(
  product: Pick<ProductRecord, 'title' | 'model' | 'pricePkr' | 'sku' | 'slug' | 'condition'>,
  origin?: string
): string {
  const baseOrigin = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const url = `${baseOrigin}/product/${product.slug}`;
  return [
    'Assalam-o-Alaikum CoreVault,',
    'I would like to inquire / order this used hardware component:',
    '',
    `Product: ${product.title}`,
    `Model: ${product.model}`,
    `SKU: ${product.sku}`,
    `Condition: ${product.condition}`,
    `Price: ${formatPkr(product.pricePkr)}`,
    `Link: ${url}`,
    '',
    'Please confirm availability and delivery charges.',
  ].join('\n');
}

export function buildCartWhatsAppMessage(params: {
  items: CartItem[];
  subtotalPkr: number;
  shippingPkr: number;
  customerName?: string;
  phone?: string;
  city?: string;
  address?: string;
  notes?: string;
  origin?: string;
}): string {
  const baseOrigin = params.origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const lines = [
    'Assalam-o-Alaikum CoreVault,',
    'I would like to place a hardware order inquiry via WhatsApp:',
    '',
    params.customerName ? `Name: ${params.customerName}` : '',
    params.phone ? `Phone: ${params.phone}` : '',
    params.city ? `City: ${params.city}` : '',
    params.address ? `Address: ${params.address}` : '',
    '',
    'Selected Components:',
    ...params.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.title} (${item.sku}) x${item.quantity} — ${formatPkr(
          item.unitPricePkr * item.quantity
        )}\n   ${baseOrigin}/product/${item.slug}`
    ),
    '',
    `Subtotal: ${formatPkr(params.subtotalPkr)}`,
    `Shipping: ${params.shippingPkr === 0 ? 'Free' : formatPkr(params.shippingPkr)}`,
    `Estimated Total: ${formatPkr(params.subtotalPkr + params.shippingPkr)}`,
    params.notes ? `\nNotes: ${params.notes}` : '',
    '',
    'Note: Please confirm stock availability before processing.',
  ];
  return lines.filter((line) => line !== undefined && line !== null).join('\n').trim();
}
