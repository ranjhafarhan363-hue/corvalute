import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AppProvider } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import {
  AmbientBackdrop,
  PageTransition,
  ScrollProgressBar,
} from './components/motion/MotionPrimitives';
import { HomePage } from './pages/HomePage';
import { CatalogPage, CategoriesPage } from './pages/CatalogPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CustomerDashboardPage, LoginPage, OrdersPage } from './pages/AccountPages';
import { AboutPage, ContactPage, PolicyPage } from './pages/InfoPages';
import { AdminAiWorkspace } from './pages/admin/AdminAiWorkspace';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import {
  AdminAuditPage,
  AdminCategoriesPage,
  AdminCustomersPage,
  AdminOrdersPage,
  AdminOverviewPage,
  AdminSettingsPage,
} from './pages/admin/AdminOperationsPages';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <PageTransition key={location.pathname}>
        <Routes location={location}>
          {/* Customer Storefront */}
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<CatalogPage />} />
          <Route path="/search" element={<CatalogPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/category/:slug" element={<CatalogPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CheckoutPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />

          {/* Customer Account & Orders */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<LoginPage />} />
          <Route path="/dashboard" element={<CustomerDashboardPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/track" element={<OrdersPage trackMode />} />

          {/* Info & Policies */}
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/policies/privacy" element={<PolicyPage type="privacy" />} />
          <Route path="/policies/terms" element={<PolicyPage type="terms" />} />
          <Route path="/policies/returns" element={<PolicyPage type="returns" />} />

          {/* Admin Dashboard & AI Listing Workspace */}
          <Route path="/admin" element={<AdminOverviewPage />} />
          <Route path="/admin/ai" element={<AdminAiWorkspace />} />
          <Route path="/admin/products" element={<AdminProductsPage />} />
          <Route path="/admin/orders" element={<AdminOrdersPage />} />
          <Route path="/admin/customers" element={<AdminCustomersPage />} />
          <Route path="/admin/categories" element={<AdminCategoriesPage />} />
          <Route path="/admin/audit" element={<AdminAuditPage />} />
          <Route path="/admin/settings" element={<AdminSettingsPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PageTransition>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <BrowserRouter>
          <AppProvider>
            <ScrollProgressBar />
            <AmbientBackdrop />
            <ScrollToTop />
            <Layout>
              <AnimatedRoutes />
            </Layout>
          </AppProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </MotionConfig>
  );
}
