import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  Package,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { CV_EASE, CV_SPRING, HardwareSkeleton } from '../../components/motion/MotionPrimitives';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/ai', label: 'AI Workspace', icon: Sparkles },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/customers', label: 'Customers & Inbox', icon: Users },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/audit', label: 'Audit Log', icon: ClipboardList },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { authReady, user, isAdmin, signInWithGoogle } = useApp();

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <HardwareSkeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: CV_EASE }}
          className="rounded-xl border border-[#232A38] bg-[#11151D] p-8 space-y-5 text-center shadow-[0_24px_60px_-24px_rgba(40,120,255,0.22)]"
        >
          <div className="relative h-16 aspect-[1.9/1] overflow-hidden mx-auto">
            <img
              src="/assets/aistudio/CoreVault_Monogram_Logo_967e3960.png"
              alt="CoreVault"
              className="absolute left-1/2 top-1/2 w-[106%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
            />
          </div>
          <h1 className="text-xl font-semibold text-white">Admin Sign-In Required</h1>
          <p className="text-sm text-[#8A93A5]">
            Sign in with the authorized CoreVault administrator Google account to manage inventory, orders, and AI listings.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => signInWithGoogle()}
            className="cv-focus w-full py-2.5 px-4 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium transition-colors"
          >
            Sign In with Google
          </motion.button>
        </motion.div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: CV_EASE }}
          className="rounded-xl border border-red-500/40 bg-[#1A1114] p-8 space-y-4 text-center"
        >
          <div className="relative h-12 aspect-[1.9/1] overflow-hidden mx-auto">
            <img
              src="/assets/aistudio/CoreVault_Monogram_Logo_967e3960.png"
              alt="CoreVault"
              className="absolute left-1/2 top-1/2 w-[106%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
            />
          </div>
          <ShieldAlert className="w-6 h-6 text-red-400 mx-auto" />
          <h1 className="text-xl font-semibold text-white">Access Restricted</h1>
          <p className="text-sm text-red-100/80">
            Your account ({user.email}) does not have administrator permissions for CoreVault.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#11151D] border border-[#2A3344] text-sm text-white hover:border-[#2878FF] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Store
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Sidebar */}
      <aside className="lg:col-span-2 lg:sticky lg:top-24 space-y-4">
        <div className="hidden lg:flex items-center justify-between pb-3 border-b border-[#1E2533]">
          <Link
            to="/admin"
            aria-label="CoreVault Admin"
            className="relative block h-10 aspect-[1.9/1] overflow-hidden shrink-0 rounded-sm transition-transform duration-200 hover:scale-[1.03]"
          >
            <img
              src="/assets/aistudio/CoreVault_Monogram_Logo_967e3960.png"
              alt="CoreVault"
              className="absolute left-1/2 top-1/2 w-[106%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
            />
          </Link>
          <span className="text-[11px] font-medium text-[#8A93A5]">Admin</span>
        </div>
        <nav
          className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0"
          aria-label="Admin navigation"
        >
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative inline-flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-[#C5CBD5] hover:bg-[#141923] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="cv-admin-nav"
                        transition={CV_SPRING}
                        className="absolute inset-0 rounded-md bg-[#2878FF] shadow-[0_0_18px_-6px_rgba(40,120,255,0.75)]"
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0 relative z-10" />
                    <span className="relative z-10">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="hidden lg:block pt-4 border-t border-[#1E2533]">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-3 py-2 text-xs text-[#8A93A5] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Storefront
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:col-span-10 space-y-6 min-w-0">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: CV_EASE }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1E2533] pb-5"
        >
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-white font-display">{title}</h1>
            {subtitle && <p className="text-sm text-[#8A93A5]">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </motion.div>
        {children}
      </div>
    </div>
  );
}
