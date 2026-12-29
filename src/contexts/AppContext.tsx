import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import {
  DEFAULT_STORE_SETTINGS,
  ensureUserProfile,
  fetchStoreSettings,
} from '../lib/firestoreApi';
import { DEFAULT_ADMIN_EMAIL } from '../lib/categories';
import type { CartItem, ProductRecord, StoreSettings, UserProfile } from '../lib/types';

const CART_STORAGE_KEY = 'corevault_cart_v1';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  getIdToken: () => Promise<string | null>;

  settings: StoreSettings;
  refreshSettings: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotalPkr: number;
  cartShippingPkr: number;
  cartTotalPkr: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: ProductRecord, qty?: number) => boolean;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  toast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0 &&
        typeof item.unitPricePkr === 'number'
    );
  } catch {
    return [];
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshSettings = useCallback(async () => {
    const data = await fetchStoreSettings();
    setSettings(data);
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const checkAdminRole = useCallback(async (u: User): Promise<boolean> => {
    if (!u.emailVerified) return false;
    if (u.email?.toLowerCase() === DEFAULT_ADMIN_EMAIL.toLowerCase()) return true;
    try {
      const snap = await getDoc(doc(db, 'admins', u.uid));
      return snap.exists();
    } catch {
      return false;
    }
  }, []);

  const loadProfileForUser = useCallback(
    async (u: User) => {
      try {
        const [p, adminFlag] = await Promise.all([
          ensureUserProfile({
            uid: u.uid,
            email: u.email || '',
            displayName: u.displayName,
          }),
          checkAdminRole(u),
        ]);
        setProfile(p);
        setIsAdmin(adminFlag);
      } catch (err) {
        console.error('Failed loading user profile:', err);
        setIsAdmin(
          Boolean(
            u.emailVerified && u.email?.toLowerCase() === DEFAULT_ADMIN_EMAIL.toLowerCase()
          )
        );
      }
    },
    [checkAdminRole]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await loadProfileForUser(u);
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadProfileForUser]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const res = await signInWithPopup(auth, googleProvider);
      toast(`Signed in as ${res.user.displayName || res.user.email}`, 'success');
      return res.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      toast(msg.includes('popup-closed') ? 'Sign-in cancelled.' : 'Unable to sign in.', 'error');
      return null;
    }
  }, [toast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    toast('Signed out.', 'info');
  }, [toast]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadProfileForUser(auth.currentUser);
    }
  }, [loadProfileForUser]);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const addToCart = useCallback(
    (product: ProductRecord, qty = 1): boolean => {
      if (product.status !== 'published' || product.stockQuantity <= 0) {
        toast('This component is currently out of stock.', 'error');
        return false;
      }
      const existing = cart.find((c) => c.productId === product.id);
      const nextQty = (existing?.quantity || 0) + qty;
      if (nextQty > product.stockQuantity) {
        toast(`Only ${product.stockQuantity} unit(s) available in stock.`, 'error');
        return false;
      }
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.productId === product.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            quantity: nextQty,
            maxStock: product.stockQuantity,
            unitPricePkr: product.pricePkr,
          };
          return copy;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            sku: product.sku,
            title: product.title,
            model: product.model,
            unitPricePkr: product.pricePkr,
            quantity: qty,
            maxStock: product.stockQuantity,
            imageUrl: product.images?.[0] || '',
          },
        ];
      });
      toast(`Added "${product.title}" to cart.`, 'success');
      setIsCartOpen(true);
      return true;
    },
    [cart, toast]
  );

  const updateCartQty = useCallback((productId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((item) => item.productId !== productId);
      return prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(item.maxStock, qty) }
          : item
      );
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotalPkr = cart.reduce((sum, item) => sum + item.unitPricePkr * item.quantity, 0);
  const cartShippingPkr =
    cart.length === 0
      ? 0
      : settings.freeShippingThresholdPkr > 0 && cartSubtotalPkr >= settings.freeShippingThresholdPkr
      ? 0
      : settings.shippingFlatPkr;
  const cartTotalPkr = cartSubtotalPkr + cartShippingPkr;

  return (
    <AppContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
        getIdToken,
        settings,
        refreshSettings,
        cart,
        cartCount,
        cartSubtotalPkr,
        cartShippingPkr,
        cartTotalPkr,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toast,
      }}
    >
      {children}
      <div
        className="fixed bottom-20 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        role="status"
        aria-live="polite"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon =
              t.tone === 'success'
                ? CheckCircle2
                : t.tone === 'error'
                ? AlertCircle
                : Info;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 18, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 36, scale: 0.95 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className={`pointer-events-auto relative overflow-hidden rounded-lg border px-4 py-3 text-sm shadow-2xl flex items-start gap-2.5 ${
                  t.tone === 'success'
                    ? 'bg-[#11151D] border-[#2878FF]/60 text-white'
                    : t.tone === 'error'
                    ? 'bg-[#1A1114] border-red-500/60 text-red-100'
                    : 'bg-[#11151D] border-[#232A38] text-[#C5CBD5]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    t.tone === 'success'
                      ? 'text-[#2878FF]'
                      : t.tone === 'error'
                      ? 'text-red-400'
                      : 'text-[#8A93A5]'
                  }`}
                />
                <span className="leading-snug">{t.text}</span>
                <span
                  aria-hidden="true"
                  className={`cv-toast-progress absolute bottom-0 left-0 right-0 h-[2px] ${
                    t.tone === 'success'
                      ? 'bg-[#2878FF]'
                      : t.tone === 'error'
                      ? 'bg-red-500'
                      : 'bg-[#C5CBD5]/50'
                  }`}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
