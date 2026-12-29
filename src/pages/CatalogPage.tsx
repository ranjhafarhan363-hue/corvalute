import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, SlidersHorizontal, ArrowRight, X } from 'lucide-react';
import {
  CATEGORY_BY_SLUG,
  CONDITION_OPTIONS,
  PRODUCT_CATEGORIES,
} from '../lib/categories';
import { fetchPublishedProducts } from '../lib/firestoreApi';
import type { ProductRecord } from '../lib/types';
import { ProductCard } from '../components/ProductCard';
import {
  CV_EASE,
  CV_SPRING,
  HardwareSkeleton,
  PageHeaderReveal,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives';

export function CategoriesPage() {
  useEffect(() => {
    document.title = 'Hardware Categories – CoreVault Pakistan';
  }, []);

  const desktopCats = PRODUCT_CATEGORIES.filter((c) => c.group === 'desktop');
  const laptopCats = PRODUCT_CATEGORIES.filter((c) => c.group === 'laptop');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <PageHeaderReveal className="space-y-2 max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-bold text-white font-display">
          Product Categories
        </h1>
        <p className="text-sm text-[#C5CBD5]">
          Browse all 24 second-hand desktop and internal laptop hardware categories maintained by CoreVault.
        </p>
      </PageHeaderReveal>

      <section className="space-y-6">
        <RevealSection>
          <h2 className="text-xl font-semibold text-white border-b border-[#1E2533] pb-3">
            Desktop Components
          </h2>
        </RevealSection>
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" stagger={0.03}>
          {desktopCats.map((cat) => (
            <StaggerItem key={cat.slug}>
              <Link
                to={`/category/${cat.slug}`}
                className="group h-full p-5 rounded-lg border border-[#232A38] bg-[#11151D] cv-card-glow transition-transform duration-200 hover:-translate-y-0.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-white group-hover:text-[#2878FF] transition-colors">
                    {cat.name}
                  </h3>
                  <ArrowRight className="w-4 h-4 text-[#8A93A5] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <p className="text-xs text-[#8A93A5] leading-relaxed">{cat.description}</p>
              </Link>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      <section className="space-y-6">
        <RevealSection>
          <h2 className="text-xl font-semibold text-white border-b border-[#1E2533] pb-3">
            Laptop Components
          </h2>
        </RevealSection>
        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" stagger={0.03}>
          {laptopCats.map((cat) => (
            <StaggerItem key={cat.slug}>
              <Link
                to={`/category/${cat.slug}`}
                className="group h-full p-5 rounded-lg border border-[#232A38] bg-[#11151D] cv-card-glow transition-transform duration-200 hover:-translate-y-0.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-white group-hover:text-[#2878FF] transition-colors">
                    {cat.name}
                  </h3>
                  <ArrowRight className="w-4 h-4 text-[#8A93A5] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <p className="text-xs text-[#8A93A5] leading-relaxed">{cat.description}</p>
              </Link>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>
    </div>
  );
}

export function CatalogPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = slug ? CATEGORY_BY_SLUG[slug] : null;

  const [allProducts, setAllProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [queryText, setQueryText] = useState(searchParams.get('q') || '');
  const [groupFilter, setGroupFilter] = useState<'all' | 'desktop' | 'laptop'>('all');
  const [categoryFilter, setCategoryFilter] = useState(slug || 'all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [stockOnly, setStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [specKeyword, setSpecKeyword] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'price_asc' | 'price_desc' | 'popular'>('latest');

  useEffect(() => {
    setCategoryFilter(slug || 'all');
    if (slug && CATEGORY_BY_SLUG[slug]) {
      setGroupFilter(CATEGORY_BY_SLUG[slug].group);
      document.title = `${CATEGORY_BY_SLUG[slug].name} – Used Hardware | CoreVault`;
    } else {
      document.title = 'All Used PC & Laptop Hardware – CoreVault Pakistan';
    }
  }, [slug]);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) setQueryText(qParam);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    fetchPublishedProducts(150)
      .then((list) => {
        if (active) setAllProducts(list);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const specQ = specKeyword.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : null;
    const maxP = maxPrice ? Number(maxPrice) : null;

    const list = allProducts.filter((p) => {
      if (groupFilter !== 'all' && p.group !== groupFilter) return false;
      if (categoryFilter !== 'all' && p.categorySlug !== categoryFilter) return false;
      if (conditionFilter !== 'all' && p.condition !== conditionFilter) return false;
      if (stockOnly && p.stockQuantity <= 0) return false;
      if (minP !== null && Number.isFinite(minP) && p.pricePkr < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && p.pricePkr > maxP) return false;

      if (q) {
        const hay = [
          p.title,
          p.brand,
          p.model,
          p.modelNumber || '',
          p.sku,
          p.compatibility || '',
          p.description,
          ...Object.values(p.specs || {}),
          ...(p.keywords || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (specQ) {
        const specHay = [
          p.compatibility || '',
          ...Object.entries(p.specs || {}).map(([k, v]) => `${k} ${v}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!specHay.includes(specQ)) return false;
      }

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'price_asc') return a.pricePkr - b.pricePkr;
      if (sortBy === 'price_desc') return b.pricePkr - a.pricePkr;
      if (sortBy === 'popular') return (b.salesCount || 0) - (a.salesCount || 0);
      const tA = a.createdAt?.toMillis?.() || 0;
      const tB = b.createdAt?.toMillis?.() || 0;
      return tB - tA;
    });
  }, [
    allProducts,
    groupFilter,
    categoryFilter,
    conditionFilter,
    stockOnly,
    minPrice,
    maxPrice,
    queryText,
    specKeyword,
    sortBy,
  ]);

  const resetFilters = () => {
    setQueryText('');
    setGroupFilter('all');
    setCategoryFilter(slug || 'all');
    setConditionFilter('all');
    setStockOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSpecKeyword('');
    setSortBy('latest');
    if (searchParams.has('q')) setSearchParams({});
  };

  const categoryChoices =
    groupFilter === 'all'
      ? PRODUCT_CATEGORIES
      : PRODUCT_CATEGORIES.filter((c) => c.group === groupFilter);

  const filterPanel = (
    <div className="space-y-6 text-sm">
      <div className="space-y-2">
        <span className="text-xs font-medium text-[#C5CBD5]">Hardware Type</span>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#11151D] border border-[#232A38]">
          {(['all', 'desktop', 'laptop'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGroupFilter(g);
                if (g !== 'all' && categoryFilter !== 'all' && CATEGORY_BY_SLUG[categoryFilter]?.group !== g) {
                  setCategoryFilter('all');
                }
              }}
              className={`relative py-1.5 text-xs font-medium rounded transition-colors capitalize ${
                groupFilter === g
                  ? 'text-white'
                  : 'text-[#8A93A5] hover:text-white'
              }`}
            >
              {groupFilter === g && (
                <motion.span
                  layoutId="cv-group-pill"
                  transition={CV_SPRING}
                  className="absolute inset-0 rounded bg-[#2878FF]"
                />
              )}
              <span className="relative z-10">{g}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="cat-select" className="block text-xs font-medium text-[#C5CBD5]">
          Category
        </label>
        <select
          id="cat-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-white text-sm"
        >
          <option value="all">All Categories</option>
          {categoryChoices.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <label htmlFor="cond-select" className="block text-xs font-medium text-[#C5CBD5]">
          Condition
        </label>
        <select
          id="cond-select"
          value={conditionFilter}
          onChange={(e) => setConditionFilter(e.target.value)}
          className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-white text-sm"
        >
          <option value="all">Any Condition</option>
          {CONDITION_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-medium text-[#C5CBD5]">Price Range (PKR)</span>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min Rs."
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="cv-focus h-10 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-white text-xs placeholder-[#6F788C] tabular-nums"
          />
          <input
            type="number"
            min="0"
            placeholder="Max Rs."
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="cv-focus h-10 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-white text-xs placeholder-[#6F788C] tabular-nums"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="spec-filter" className="block text-xs font-medium text-[#C5CBD5]">
          Spec / Compatibility
        </label>
        <input
          id="spec-filter"
          type="text"
          placeholder="AM4, LGA1700, DDR4, 8GB..."
          value={specKeyword}
          onChange={(e) => setSpecKeyword(e.target.value)}
          className="cv-focus w-full h-10 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-white text-xs placeholder-[#6F788C]"
        />
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[#C5CBD5]">
        <input
          type="checkbox"
          checked={stockOnly}
          onChange={(e) => setStockOnly(e.target.checked)}
          className="w-4 h-4 rounded border-[#232A38] bg-[#11151D] accent-[#2878FF]"
        />
        In stock only
      </label>

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={resetFilters}
        className="w-full py-2 px-3 rounded-md border border-[#232A38] text-xs font-medium text-[#C5CBD5] hover:text-white hover:border-[#2878FF]/50 transition-colors"
      >
        Reset Filters
      </motion.button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <PageHeaderReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1E2533] pb-6">
        <div className="space-y-1.5">
          <div className="text-xs text-[#8A93A5] flex items-center gap-1.5">
            <Link to="/" className="hover:text-white transition-colors">Home</Link>
            <span>/</span>
            <Link to="/products" className="hover:text-white transition-colors">Catalog</Link>
            {activeCategory && (
              <>
                <span>/</span>
                <span className="text-[#C5CBD5]">{activeCategory.name}</span>
              </>
            )}
          </div>
          <h1 className="text-3xl font-bold text-white font-display">
            {activeCategory ? activeCategory.name : 'All Used Hardware'}
          </h1>
          <p className="text-sm text-[#8A93A5]">
            {activeCategory
              ? activeCategory.description
              : 'Search and filter tested second-hand PC & laptop parts in Pakistan.'}
          </p>
        </div>

        <div className="text-xs text-[#8A93A5] tabular-nums shrink-0">
          {filtered.length} product{filtered.length === 1 ? '' : 's'}
        </div>
      </PageHeaderReveal>

      {/* Search & Sort Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8A93A5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search model, brand, SKU..."
            className="cv-focus w-full h-10 pl-10 pr-4 rounded-md border border-[#232A38] bg-[#11151D] text-sm text-white placeholder-[#7C869B]"
          />
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setShowMobileFilters((v) => !v)}
            className="lg:hidden cv-focus inline-flex items-center gap-2 h-10 px-3.5 rounded-md border border-[#232A38] bg-[#11151D] text-xs font-medium text-[#C5CBD5] hover:border-[#2878FF]/60 hover:text-white transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </motion.button>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="cv-focus h-10 px-3 rounded-md border border-[#232A38] bg-[#11151D] text-xs text-white"
          >
            <option value="latest">Latest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="popular">Most Ordered</option>
          </select>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 p-5 rounded-lg border border-[#232A38] bg-[#0E1219]">
            {filterPanel}
          </div>
        </aside>

        <AnimatePresence>
          {showMobileFilters && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: CV_EASE }}
              className="lg:hidden fixed inset-0 z-50 bg-black/75 flex justify-end"
              onClick={() => setShowMobileFilters(false)}
            >
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.26, ease: CV_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs bg-[#0E1219] border-l border-[#232A38] h-full p-6 overflow-y-auto space-y-6 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Filters</h2>
                  <button
                    type="button"
                    onClick={() => setShowMobileFilters(false)}
                    className="p-1 text-[#C5CBD5] hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {filterPanel}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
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
          ) : filtered.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, ease: CV_EASE }}
              className="rounded-lg border border-[#232A38] bg-[#11151D] p-10 text-center space-y-3"
            >
              <h2 className="text-lg font-semibold text-white">No matching hardware found</h2>
              <p className="text-sm text-[#8A93A5] max-w-md mx-auto">
                {allProducts.length === 0
                  ? 'No products are currently published in the store database.'
                  : 'Try adjusting your search keywords, category, or price filters.'}
              </p>
              {allProducts.length > 0 && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={resetFilters}
                  className="cv-focus mt-2 px-4 py-2 rounded-md bg-[#2878FF] text-white text-xs font-medium hover:bg-[#1C66E6]"
                >
                  Clear All Filters
                </motion.button>
              )}
            </motion.div>
          ) : (
            <StaggerGrid
              key={`${groupFilter}-${categoryFilter}-${conditionFilter}-${sortBy}-${stockOnly}`}
              inView={false}
              stagger={0.03}
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6"
            >
              {filtered.map((p) => (
                <StaggerItem key={p.id}>
                  <ProductCard product={p} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </div>
      </div>
    </div>
  );
}
