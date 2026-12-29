import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Box, Image as ImageIcon, MessageCircle, Search, ShieldCheck } from 'lucide-react';
import { fetchPublishedProducts } from '../lib/firestoreApi';
import type { ProductRecord } from '../lib/types';
import { useApp } from '../contexts/AppContext';
import { buildWhatsAppUrl } from '../lib/format';
import { ProductCard } from '../components/ProductCard';
import { HardwareImage } from '../components/HardwareImage';
import { TiltCard } from '../components/TiltCard';
import {
  CV_EASE,
  CV_SPRING,
  HardwareSkeleton,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives';

const HeroHardware3D = lazy(() => import('../components/HeroHardware3D'));

const HERO_IMG = '/src/assets/images/hero_corevault_hardware_1798477651776.jpg';

const PRIMARY_CATEGORIES = [
  {
    slug: 'desktop-gpus',
    title: 'Graphics Cards',
    subtitle: 'NVIDIA & AMD used GPUs',
    image: '/src/assets/images/cat_gpu_studio_1798477652035.jpg',
  },
  {
    slug: 'desktop-cpus',
    title: 'Processors',
    subtitle: 'Intel Core & AMD Ryzen',
    image: '/src/assets/images/cat_cpu_studio_1798477651891.jpg',
  },
  {
    slug: 'desktop-motherboards',
    title: 'Motherboards',
    subtitle: 'ATX, mATX & ITX boards',
    image: '/src/assets/images/cat_motherboard_studio_1798477652468.jpg',
  },
  {
    slug: 'laptop-ram',
    title: 'Laptop Internals',
    subtitle: 'SO-DIMM, SSDs, cooling & panels',
    image: '/src/assets/images/cat_laptop_parts_studio_1798477652542.jpg',
  },
];

export function HomePage() {
  const { settings, isAdmin } = useApp();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroView, setHeroView] = useState<'3d' | 'photo'>('3d');

  useEffect(() => {
    document.title = 'CoreVault – Used PC & Laptop Hardware Store Pakistan';
    let active = true;
    fetchPublishedProducts(40)
      .then((list) => {
        if (!active) return;
        const sorted = [...list].sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() || 0;
          const tB = b.createdAt?.toMillis?.() || 0;
          return tB - tA;
        });
        setProducts(sorted);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };

  const featuredGpus = products.filter(
    (p) => p.categorySlug === 'desktop-gpus' || p.featuredGroup === 'gpu'
  );
  const featuredCpus = products.filter(
    (p) => p.categorySlug === 'desktop-cpus' || p.featuredGroup === 'cpu'
  );
  const latestProducts = products.slice(0, 6);

  const waHref = buildWhatsAppUrl(
    settings.whatsappDigits,
    'Assalam-o-Alaikum CoreVault, I am looking for tested second-hand PC or laptop parts.'
  );

  const show3D = heroView === '3d' && !reduced;

  return (
    <div className="bg-transparent">
      {/* Hero Section */}
      <section className="border-b border-[#1E2533] cv-energy-line relative overflow-x-clip">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center gap-6">
            <div className="space-y-4">
              <motion.p
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, ease: CV_EASE }}
                className="text-xs font-medium text-[#2878FF] tracking-wide"
              >
                Second-hand desktop &amp; laptop hardware · Pakistan
              </motion.p>
              <motion.h1
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.52, delay: 0.06, ease: CV_EASE }}
                className="text-4xl sm:text-5xl font-bold text-white leading-[1.08] font-display max-w-xl"
              >
                Power Your Build. Save More.
              </motion.h1>
              <motion.p
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.13, ease: CV_EASE }}
                className="text-base text-[#C5CBD5] leading-relaxed max-w-lg"
              >
                Tested pre-owned CPUs, GPUs, motherboards, memory, storage, and internal laptop replacement components priced transparently in PKR.
              </motion.p>
            </div>

            <motion.form
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.2, ease: CV_EASE }}
              onSubmit={handleSearch}
              className="flex flex-col sm:flex-row gap-2.5 max-w-lg"
            >
              <label htmlFor="hero-search" className="sr-only">
                Search used PC and laptop parts
              </label>
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8A93A5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="hero-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search RTX 3060, Ryzen 5, DDR4, ThinkPad..."
                  className="cv-focus w-full h-11 pl-10 pr-4 rounded-md border border-[#232A38] bg-[#11151D] text-sm text-white placeholder-[#7C869B] focus:border-[#2878FF] transition-colors"
                />
              </div>
              <motion.button
                type="submit"
                whileHover={reduced ? undefined : { y: -1 }}
                whileTap={{ scale: 0.96 }}
                className="cv-focus h-11 px-5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 shadow-[0_0_24px_-6px_rgba(40,120,255,0.8)]"
              >
                Search Parts
              </motion.button>
            </motion.form>

            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.26, ease: CV_EASE }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <Link
                to="/products"
                className="cv-focus group inline-flex items-center gap-2 py-2.5 px-5 rounded-md border border-[#2A3344] text-sm font-medium text-white hover:border-[#2878FF] hover:bg-[#2878FF]/[0.06] transition-colors whitespace-nowrap"
              >
                Browse All Hardware
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <motion.a
                whileTap={{ scale: 0.97 }}
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cv-focus group inline-flex items-center gap-2 py-2.5 px-5 rounded-md text-sm font-medium text-[#C5CBD5] hover:text-white transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#25D366] transition-transform duration-200 group-hover:scale-110" />
                WhatsApp {settings.whatsappDisplay}
              </motion.a>
            </motion.div>
          </div>

          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.62, delay: 0.1, ease: CV_EASE }}
            className="lg:col-span-6"
          >
            <div className="relative w-full h-full min-h-[300px] sm:min-h-[360px] lg:min-h-[410px] rounded-xl overflow-hidden border border-[#232A38] bg-[#0D1119] shadow-[0_28px_70px_-24px_rgba(40,120,255,0.34)]">
              {/* Subtle animated radial stage aura behind WebGL (no CSS blur over canvas) */}
              <div
                aria-hidden="true"
                className="cv-stage-aura absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse 74% 66% at 50% 44%, rgba(40, 120, 255, 0.2), rgba(13, 17, 25, 0.92) 68%, #0B0D12 100%)',
                }}
              />

              <AnimatePresence mode="wait" initial={false}>
                {show3D ? (
                  <motion.div
                    key="hero-3d"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, ease: CV_EASE }}
                    className="relative w-full h-full min-h-[300px] sm:min-h-[360px] lg:min-h-[410px]"
                  >
                    <Suspense
                      fallback={
                        <HardwareImage
                          src={HERO_IMG}
                          alt="CoreVault tested second-hand desktop GPU, cooler, and motherboard on dark aluminum bench"
                          className="w-full h-full"
                          imgClassName="object-cover lg:h-full"
                        />
                      }
                    >
                      <HeroHardware3D
                        fallbackImage={HERO_IMG}
                        fallbackAlt="CoreVault tested second-hand desktop GPU, cooler, and motherboard on dark aluminum bench"
                      />
                    </Suspense>
                  </motion.div>
                ) : (
                  <motion.div
                    key="hero-photo"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, ease: CV_EASE }}
                    className="relative w-full h-full min-h-[300px] sm:min-h-[360px] lg:min-h-[410px]"
                  >
                    <HardwareImage
                      src={HERO_IMG}
                      alt="CoreVault tested second-hand desktop GPU, cooler, and motherboard on dark aluminum bench"
                      className="w-full h-full"
                      imgClassName="object-cover lg:h-full"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Solid tint overlays only (no backdrop-filter over active WebGL canvas) */}
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B0D12]/90 via-[#0B0D12]/40 to-transparent pointer-events-none" />

              {!reduced && (
                <div className="absolute top-3 right-3 z-10 inline-flex rounded-md border border-[#232A38] bg-[#0B0D12]/90 p-0.5 text-[11px]">
                  {([
                    { id: '3d', label: '3D', Icon: Box },
                    { id: 'photo', label: 'Photo', Icon: ImageIcon },
                  ] as const).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setHeroView(id)}
                      className={`cv-focus relative inline-flex items-center gap-1 px-2.5 py-1 rounded-sm font-medium transition-colors ${
                        heroView === id
                          ? 'text-white'
                          : 'text-[#C5CBD5] hover:text-white'
                      }`}
                    >
                      {heroView === id && (
                        <motion.span
                          layoutId="hero-view-pill"
                          transition={CV_SPRING}
                          className="absolute inset-0 rounded-sm bg-[#2878FF]"
                        />
                      )}
                      <Icon className="w-3 h-3 relative z-10" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-4 text-xs text-[#C5CBD5] pointer-events-none">
                <span className="truncate">
                  {show3D
                    ? 'Interactive 3D showcase · Decorative brand visual'
                    : 'Direct single-vendor stock · No third-party sellers'}
                </span>
                <span className="font-mono tabular-nums text-white shrink-0">PKR</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Primary Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <RevealSection className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-white font-display">
              Shop by Component
            </h2>
            <p className="text-sm text-[#8A93A5] mt-1">
              24 specialized desktop and internal laptop categories.
            </p>
          </div>
          <Link
            to="/categories"
            className="group inline-flex items-center gap-1 text-sm font-medium text-[#2878FF] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            All 24 Categories
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </RevealSection>

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" stagger={0.06}>
          {PRIMARY_CATEGORIES.map((cat) => (
            <StaggerItem key={cat.slug}>
              <TiltCard maxTilt={5} className="rounded-lg">
                <Link
                  to={`/category/${cat.slug}`}
                  className="group flex flex-col h-full rounded-lg border border-[#232A38] bg-[#11151D] overflow-hidden cv-card-glow"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <HardwareImage
                      src={cat.image}
                      alt={cat.title}
                      className="w-full h-full"
                      imgClassName="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.06]"
                    />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-white group-hover:text-[#2878FF] transition-colors">
                        {cat.title}
                      </h3>
                      <p className="text-xs text-[#8A93A5] mt-0.5">{cat.subtitle}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#8A93A5] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </Link>
              </TiltCard>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* Live Inventory */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#1E2533]">
        <RevealSection className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-white font-display">
              Latest Used Hardware
            </h2>
            <p className="text-sm text-[#8A93A5] mt-1">
              Genuine published stock verified and priced by CoreVault.
            </p>
          </div>
          {products.length > 0 && (
            <Link
              to="/products"
              className="group inline-flex items-center gap-1 text-sm font-medium text-[#2878FF] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              View All ({products.length})
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          )}
        </RevealSection>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-lg border border-[#1E2533] bg-[#11151D] overflow-hidden p-4 space-y-4"
              >
                <HardwareSkeleton className="aspect-[4/3] w-full" />
                <HardwareSkeleton className="h-3 w-1/3" />
                <HardwareSkeleton className="h-4 w-4/5" />
                <div className="pt-2 flex justify-between gap-3">
                  <HardwareSkeleton className="h-5 w-1/3" />
                  <HardwareSkeleton className="h-8 w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : latestProducts.length === 0 ? (
          <RevealSection className="rounded-xl border border-[#232A38] bg-[#11151D] p-8 sm:p-12 flex flex-col items-start gap-4">
            <h3 className="text-xl font-semibold text-white">No published inventory yet</h3>
            <p className="text-sm text-[#C5CBD5] max-w-xl leading-relaxed">
              CoreVault only displays real, owner-approved second-hand hardware records. Ask us on WhatsApp for incoming GPUs, CPUs, or laptop parts—or sign in as the store owner to list stock using the AI photo-to-listing pipeline.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cv-focus inline-flex items-center gap-2 py-2.5 px-5 rounded-md bg-[#2878FF] hover:bg-[#1C66E6] text-white text-sm font-medium transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Inquire on WhatsApp
              </a>
              {isAdmin && (
                <Link
                  to="/admin/ai"
                  className="cv-focus inline-flex items-center gap-2 py-2.5 px-5 rounded-md border border-[#2A3344] text-sm font-medium text-white hover:border-[#2878FF] transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-[#2878FF]" />
                  Open AI Listing Workspace
                </Link>
              )}
            </div>
          </RevealSection>
        ) : (
          <div className="space-y-14">
            <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {latestProducts.map((p) => (
                <StaggerItem key={p.id}>
                  <ProductCard product={p} />
                </StaggerItem>
              ))}
            </StaggerGrid>

            {(featuredGpus.length > 0 || featuredCpus.length > 0) && (
              <div className="space-y-10 pt-4 border-t border-[#1E2533]">
                {featuredGpus.length > 0 && (
                  <RevealSection>
                    <div className="flex items-end justify-between mb-6">
                      <h3 className="text-xl font-semibold text-white">Featured GPUs</h3>
                      <Link
                        to="/category/desktop-gpus"
                        className="text-xs font-medium text-[#2878FF] hover:text-white transition-colors"
                      >
                        Browse GPUs
                      </Link>
                    </div>
                    <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {featuredGpus.slice(0, 3).map((p) => (
                        <StaggerItem key={p.id}>
                          <ProductCard product={p} />
                        </StaggerItem>
                      ))}
                    </StaggerGrid>
                  </RevealSection>
                )}

                {featuredCpus.length > 0 && (
                  <RevealSection>
                    <div className="flex items-end justify-between mb-6">
                      <h3 className="text-xl font-semibold text-white">Featured Processors</h3>
                      <Link
                        to="/category/desktop-cpus"
                        className="text-xs font-medium text-[#2878FF] hover:text-white transition-colors"
                      >
                        Browse CPUs
                      </Link>
                    </div>
                    <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {featuredCpus.slice(0, 3).map((p) => (
                        <StaggerItem key={p.id}>
                          <ProductCard product={p} />
                        </StaggerItem>
                      ))}
                    </StaggerGrid>
                  </RevealSection>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* CoreVault Guarantee */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#1E2533]">
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-8" stagger={0.08}>
          <StaggerItem className="space-y-2 rounded-lg border border-[#1E2533] bg-[#11151D]/70 p-6 cv-card-glow hover:-translate-y-0.5">
            <h3 className="text-base font-semibold text-white">Used Hardware Only</h3>
            <p className="text-sm text-[#8A93A5] leading-relaxed">
              Single-vendor inventory inspected directly by CoreVault. Zero third-party sellers, zero unverified drop-shipped listings.
            </p>
          </StaggerItem>
          <StaggerItem className="space-y-2 rounded-lg border border-[#1E2533] bg-[#11151D]/70 p-6 cv-card-glow hover:-translate-y-0.5">
            <h3 className="text-base font-semibold text-white">Explicit Testing &amp; Condition</h3>
            <p className="text-sm text-[#8A93A5] leading-relaxed">
              Every listing states exact physical grade, testing status, and warranty eligibility manually verified before publication.
            </p>
          </StaggerItem>
          <StaggerItem className="space-y-2 rounded-lg border border-[#1E2533] bg-[#11151D]/70 p-6 cv-card-glow hover:-translate-y-0.5">
            <h3 className="text-base font-semibold text-white">Cash on Delivery &amp; WhatsApp</h3>
            <p className="text-sm text-[#8A93A5] leading-relaxed">
              Order directly online or message {settings.whatsappDisplay} for compatibility checks, benchmark screenshots, and dispatch details.
            </p>
          </StaggerItem>
        </StaggerGrid>
      </section>
    </div>
  );
}
