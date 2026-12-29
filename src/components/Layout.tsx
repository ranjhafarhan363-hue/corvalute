import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Menu, MessageCircle, ShoppingBag, User, X, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { buildWhatsAppUrl } from '../lib/format';
import { CartDrawer } from './CartDrawer';
import { PWAInstallButton } from './PWAInstallButton';
import { SocialLinks } from './SocialLinks';
import { CV_EASE, CV_SPRING, RevealSection } from './motion/MotionPrimitives';

const PRIMARY_NAV = [
  { to: '/products', label: 'Catalog' },
  { to: '/categories', label: 'Categories' },
  { to: '/track', label: 'Track Order' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { cartCount, isCartOpen, setIsCartOpen, user, isAdmin, settings } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const reduced = useReducedMotion();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const isAdminRoute = location.pathname.startsWith('/admin');
  const waHref = buildWhatsAppUrl(
    settings.whatsappDigits,
    'Assalam-o-Alaikum CoreVault, I have a question about used PC/laptop hardware.'
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0D12]/90 text-white relative">
      <AnimatePresence initial={false}>
        {!isAdminRoute && settings.bannerEnabled && settings.heroBannerText && !bannerDismissed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: CV_EASE }}
            className="overflow-hidden bg-[#11151D] border-b border-[#1E2533] text-xs text-[#C5CBD5]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
              <span className="truncate">{settings.heroBannerText}</span>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Dismiss announcement"
                className="text-[#8A93A5] hover:text-white p-1 shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Strict 3-Zone Top Bar */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b transition-all duration-200 ${
          scrolled
            ? 'bg-[#0B0D12]/96 border-[#232A38] shadow-[0_8px_28px_-14px_rgba(0,0,0,0.85)]'
            : 'bg-[#0B0D12]/88 border-[#1E2533]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand logo */}
          <Link
            to="/"
            aria-label="CoreVault Home"
            className="cv-focus relative block h-11 aspect-[1.9/1] overflow-hidden shrink-0 rounded-sm transition-transform duration-200 hover:scale-[1.03]"
          >
            <img
              src="/assets/aistudio/CoreVault_Monogram_Logo_967e3960.png"
              alt="CoreVault"
              className="absolute left-1/2 top-1/2 w-[106%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
            />
          </Link>

          {/* Zone 2: Concise single-line nav links with shared active underline */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'cv-nav-link text-[#C5CBD5] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    {isActive && (
                      <motion.span
                        layoutId="cv-nav-underline"
                        transition={CV_SPRING}
                        className="absolute left-0 right-0 -bottom-[1.15rem] h-[2px] rounded-full bg-[#2878FF] shadow-[0_0_10px_rgba(40,120,255,0.65)]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Primary action */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isAdmin && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#C5CBD5] hover:text-white hover:border-[#2878FF]/60 px-2.5 py-1.5 rounded-md border border-[#232A38] whitespace-nowrap shrink-0 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#2878FF]" />
                Admin
              </Link>
            )}
            <Link
              to={user ? '/dashboard' : '/login'}
              aria-label={user ? 'Customer Dashboard' : 'Sign In'}
              className="cv-focus inline-flex items-center justify-center p-2 rounded-md text-[#C5CBD5] hover:text-white hover:bg-[#141923] transition-colors"
            >
              <User className="w-4 h-4" />
            </Link>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setIsCartOpen(true)}
              className="cv-focus inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 shadow-[0_0_18px_-6px_rgba(40,120,255,0.7)]"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Cart</span>
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.75, opacity: 0.6 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={CV_SPRING}
                  className="font-mono tabular-nums"
                >
                  ({cartCount})
                </motion.span>
              )}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden cv-focus p-2 rounded-md text-[#C5CBD5] hover:text-white hover:bg-[#141923] transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </motion.button>
          </div>
        </div>

        {/* Animated Mobile Drawer */}
        <AnimatePresence initial={false}>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: CV_EASE }}
              className="md:hidden overflow-hidden border-t border-[#1E2533] bg-[#0E1219]"
            >
              <div className="px-4 py-4 space-y-1">
                {[
                  ...PRIMARY_NAV,
                  { to: user ? '/dashboard' : '/login', label: user ? 'My Account' : 'Sign In' },
                  ...(isAdmin ? [{ to: '/admin', label: 'Admin Dashboard' }] : []),
                ].map((item, idx) => (
                  <motion.div
                    key={item.to}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03, duration: 0.2, ease: CV_EASE }}
                  >
                    <Link
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className="block py-2.5 px-3 rounded-md text-sm font-medium text-[#C5CBD5] hover:text-white hover:bg-[#161C28] transition-colors"
                    >
                      {item.label}
                    </Link>
                  </motion.div>
                ))}
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex items-center justify-center gap-2 py-2.5 px-3 rounded-md border border-[#232A38] text-sm font-medium text-white hover:border-[#25D366]/60 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp {settings.whatsappDisplay}
                </a>
                <div className="pt-3 mt-3 border-t border-[#1E2533] flex flex-col items-center gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#8A93A5]">
                    Follow CoreVault
                  </span>
                  <SocialLinks size="sm" align="center" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">{children}</main>

      {!isAdminRoute && (
        <footer className="border-t border-[#1E2533] bg-[#0B0D12] mt-16">
          <RevealSection className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="space-y-3">
              <Link
                to="/"
                aria-label="CoreVault Home"
                className="cv-focus relative block h-16 aspect-[1.9/1] overflow-hidden shrink-0 rounded-sm transition-transform duration-200 hover:scale-[1.03]"
              >
                <img
                  src="/assets/aistudio/CoreVault_Monogram_Logo_967e3960.png"
                  alt="CoreVault"
                  className="absolute left-1/2 top-1/2 w-[106%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
                />
              </Link>
              <p className="text-sm text-[#8A93A5] leading-relaxed max-w-xs">
                {settings.tagline} Tested second-hand desktop and laptop hardware components across Pakistan.
              </p>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cv-focus inline-flex items-center gap-2 mt-2 px-4 py-2 rounded-md border border-[#232A38] text-xs font-medium text-white hover:border-[#25D366]/60 hover:bg-[#25D366]/10 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {settings.whatsappDisplay}
              </a>
              <div className="pt-2 space-y-2">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-[#8A93A5]">
                  Follow Us
                </span>
                <SocialLinks size="sm" />
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Shop</h3>
              <ul className="space-y-2 text-sm text-[#8A93A5]">
                <li><Link to="/products" className="hover:text-white transition-colors">All Hardware</Link></li>
                <li><Link to="/category/desktop-gpus" className="hover:text-white transition-colors">Graphics Cards (GPUs)</Link></li>
                <li><Link to="/category/desktop-cpus" className="hover:text-white transition-colors">Processors (CPUs)</Link></li>
                <li><Link to="/category/desktop-motherboards" className="hover:text-white transition-colors">Motherboards</Link></li>
                <li><Link to="/categories" className="hover:text-white transition-colors">All Categories</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Customer Service</h3>
              <ul className="space-y-2 text-sm text-[#8A93A5]">
                <li><Link to="/track" className="hover:text-white transition-colors">Order Tracking</Link></li>
                <li><Link to="/orders" className="hover:text-white transition-colors">Order History</Link></li>
                <li><Link to="/about" className="hover:text-white transition-colors">About CoreVault</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Policies</h3>
              <ul className="space-y-2 text-sm text-[#8A93A5]">
                <li><Link to="/policies/returns" className="hover:text-white transition-colors">Return &amp; Warranty Policy</Link></li>
                <li><Link to="/policies/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
                <li><Link to="/policies/terms" className="hover:text-white transition-colors">Terms &amp; Conditions</Link></li>
              </ul>
            </div>
          </RevealSection>

          <div className="border-t border-[#181E2B]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8A93A5]">
              <span>© {new Date().getFullYear()} CoreVault Pakistan. All rights reserved.</span>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <span>Second-hand hardware only · PKR currency · {settings.city}</span>
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Subtle floating WhatsApp quick-chat button (hidden in admin & when cart drawer is open) */}
      <AnimatePresence>
        {!isAdminRoute && !isCartOpen && (
          <motion.a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Chat with CoreVault on WhatsApp (${settings.whatsappDisplay})`}
            title={`WhatsApp ${settings.whatsappDisplay}`}
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.75, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 12 }}
            whileHover={reduced ? undefined : { scale: 1.07, y: -2 }}
            whileTap={reduced ? undefined : { scale: 0.94 }}
            transition={CV_SPRING}
            className="cv-focus fixed bottom-5 right-5 z-40 inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#25D366] text-[#0B0D12] shadow-[0_10px_28px_-6px_rgba(37,211,102,0.65)] hover:shadow-[0_14px_34px_-6px_rgba(37,211,102,0.85)] transition-shadow"
          >
            <MessageCircle className="w-6 h-6" />
          </motion.a>
        )}
      </AnimatePresence>

      <CartDrawer />
    </div>
  );
}
