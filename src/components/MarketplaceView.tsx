import { ArrowRight, Search, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiRequest, formatInr } from '../lib/api';
import type { AiSearchMatch, Category, Product } from '../types';
import { ProductFallbackArt } from './ProductFallbackArt';

const HERO_IMAGE_URL = '/src/assets/images/hero_reuse_editorial_1796628933538.jpg';

interface MarketplaceViewProps {
  categories: Category[];
  products: Product[];
  loading: boolean;
  currentUserId: number | null;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (productId: number) => Promise<void>;
  onGoSell: () => void;
}

export function MarketplaceView({
  categories,
  products,
  loading,
  currentUserId,
  onSelectProduct,
  onAddToCart,
  onGoSell,
}: MarketplaceViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCondition, setSelectedCondition] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [searchText, setSearchText] = useState('');
  const [aiMatches, setAiMatches] = useState<AiSearchMatch[] | null>(null);
  const [aiSearching, setAiSearching] = useState(false);
  const [aiError, setAiError] = useState('');
  const [heroError, setHeroError] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});
  const [addingId, setAddingId] = useState<number | null>(null);

  const totalCo2Catalog = useMemo(
    () => products.reduce((sum, p) => sum + (p.co2SavedKg || 0), 0),
    [products]
  );

  const aiMatchMap = useMemo(() => {
    if (!aiMatches) return null;
    const map = new Map<number, string>();
    for (const m of aiMatches) {
      map.set(m.productId, m.reason);
    }
    return map;
  }, [aiMatches]);

  const visibleProducts = useMemo(() => {
    let list = [...products];

    if (aiMatchMap) {
      list = list.filter((p) => aiMatchMap.has(p.id));
    } else if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }

    if (selectedCategory !== 'all') {
      list = list.filter((p) => String(p.categoryId) === selectedCategory);
    }

    if (selectedCondition !== 'all') {
      list = list.filter((p) => p.condition === selectedCondition);
    }

    if (sortBy === 'price_asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (aiMatches) {
      const rank = new Map(aiMatches.map((m, idx) => [m.productId, idx]));
      list.sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
    } else {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    return list;
  }, [products, aiMatchMap, aiMatches, searchText, selectedCategory, selectedCondition, sortBy]);

  async function handleAiSmartSearch(e: React.FormEvent) {
    e.preventDefault();
    const query = searchText.trim();
    if (query.length < 2) {
      setAiMatches(null);
      setAiError('');
      return;
    }
    setAiSearching(true);
    setAiError('');
    try {
      const res = await apiRequest<{ matches: AiSearchMatch[] }>('/api/ai/smart-search', {
        method: 'POST',
        body: { query },
      });
      setAiMatches(res.matches);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to run AI smart search.');
    } finally {
      setAiSearching(false);
    }
  }

  function clearSearch() {
    setSearchText('');
    setAiMatches(null);
    setAiError('');
  }

  async function handleQuickAdd(productId: number) {
    setAddingId(productId);
    try {
      await onAddToCart(productId);
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div>
      {/* 1. Storefront Hero */}
      <section className="max-w-[1200px] mx-auto px-6 pt-10 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-[#e4e8e5] rounded-xl p-8 md:p-10">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#176b4b] font-semibold">
                Curated Circular Marketplace
              </p>
              <h1 className="mt-4 text-[clamp(2.15rem,3.6vw,3.25rem)] font-bold leading-[1.12] tracking-tight text-[#14241d]">
                Give useful things a deliberate second life.
              </h1>
              <p className="mt-4 text-[15px] leading-relaxed text-[#4f6259] max-w-lg">
                Browse quality pre-loved electronics, solid wood furniture, and design books, or list
                your own items in seconds with Gemini-powered pricing and descriptions.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] transition-colors whitespace-nowrap"
              >
                <span>Explore Catalog</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onGoSell}
                className="inline-flex items-center px-5 py-3 text-sm font-semibold text-[#14241d] border border-[#cfd8d2] rounded-lg hover:border-[#176b4b] transition-colors whitespace-nowrap cursor-pointer"
              >
                Sell with AI Assist
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#e4e8e5] bg-[#f1f4f1] min-h-[280px]">
            {!heroError ? (
              <img
                src={HERO_IMAGE_URL}
                alt="Curated pre-loved camera, hardcover design books, wireless headphones, and ceramic vase on an oak table"
                referrerPolicy="no-referrer"
                onError={() => setHeroError(true)}
                className="w-full h-full object-cover lg:h-full"
              />
            ) : (
              <ProductFallbackArt categoryName="Curated Reuse" title="Pre-Loved Design & Objects" />
            )}
          </div>
        </div>

        {/* 4-column summary strip directly below hero */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 border border-[#e4e8e5] bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#e4e8e5]">
          <div className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-[#5c6f65]">Active Listings</p>
            <p className="mt-1 font-mono-tabular text-xl font-semibold text-[#14241d]">
              {products.length}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-[#5c6f65]">Categories</p>
            <p className="mt-1 font-mono-tabular text-xl font-semibold text-[#14241d]">
              {categories.length}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-[#5c6f65]">Catalog CO₂e Savings</p>
            <p className="mt-1 font-mono-tabular text-xl font-semibold text-[#176b4b]">
              {totalCo2Catalog.toFixed(1)} kg
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs uppercase tracking-[0.08em] text-[#5c6f65]">Listing Tool</p>
            <p className="mt-1 text-sm font-semibold text-[#14241d]">Gemini Valuation &amp; Search</p>
          </div>
        </div>
      </section>

      {/* 2. Marketplace Catalog */}
      <section id="catalog" className="max-w-[1200px] mx-auto px-6 py-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#e4e8e5]">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#176b4b] font-semibold">
              Marketplace
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#14241d]">Explore Pre-Loved Goods</h2>
          </div>

          <form onSubmit={handleAiSmartSearch} className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search
                className="w-4 h-4 text-[#5c6f65] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  if (!e.target.value.trim()) setAiMatches(null);
                }}
                placeholder="Search items or ask AI (e.g. chair under 12000)"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5c6f65] hover:text-[#14241d] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={aiSearching || searchText.trim().length < 2}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{aiSearching ? 'Matching...' : 'AI Match'}</span>
            </button>
          </form>
        </div>

        {aiError && (
          <p role="status" className="mt-4 text-xs text-[#8a3a1b] bg-[#fdf4ef] border border-[#f2d6c6] rounded-lg px-3.5 py-2.5">
            {aiError}
          </p>
        )}

        {aiMatches && (
          <div className="mt-4 flex items-center justify-between gap-4 text-xs text-[#2d3e35] bg-[#eef5f0] border border-[#d3e5d9] rounded-lg px-4 py-2.5">
            <span>
              Showing {visibleProducts.length} AI-matched listing(s) for &ldquo;{searchText}&rdquo;
            </span>
            <button
              type="button"
              onClick={clearSearch}
              className="font-semibold text-[#176b4b] hover:underline cursor-pointer"
            >
              Reset search
            </button>
          </div>
        )}

        {/* Filter & Sort Controls */}
        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#f0f3f0] rounded-lg">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-white text-[#14241d] shadow-sm'
                  : 'text-[#54655d] hover:text-[#14241d]'
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(String(cat.id))}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === String(cat.id)
                    ? 'bg-white text-[#14241d] shadow-sm'
                    : 'text-[#54655d] hover:text-[#14241d]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by condition"
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#d6ddd8] rounded-lg text-[#2d3e35] focus:outline-none focus:border-[#176b4b]"
            >
              <option value="all">All Conditions</option>
              <option value="New">New</option>
              <option value="Like New">Like New</option>
              <option value="Good">Good</option>
              <option value="Fair">Fair</option>
            </select>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#d6ddd8] rounded-lg text-[#2d3e35] focus:outline-none focus:border-[#176b4b]"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-[#e4e8e5] rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-[#edf1ee]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-28 bg-[#edf1ee] rounded" />
                  <div className="h-5 w-48 bg-[#edf1ee] rounded" />
                  <div className="h-4 w-24 bg-[#edf1ee] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="mt-10 bg-white border border-[#e4e8e5] rounded-xl p-12 text-center">
            <h3 className="text-lg font-semibold text-[#14241d]">No matching listings found</h3>
            <p className="mt-2 text-sm text-[#54655d] max-w-md mx-auto">
              Try clearing your category or search filters, or publish a pre-loved item of your own.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedCondition('all');
                  clearSearch();
                }}
                className="px-4 py-2 text-sm font-medium text-[#14241d] border border-[#cfd8d2] rounded-lg hover:border-[#176b4b] cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={onGoSell}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] cursor-pointer"
              >
                Sell an Item
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleProducts.map((product) => {
              const isOwn = currentUserId === product.sellerId;
              const matchReason = aiMatchMap?.get(product.id);
              const showFallback = !product.imageUrl || brokenImages[product.id];

              return (
                <article
                  key={product.id}
                  className="group bg-white border border-[#e4e8e5] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="aspect-[4/3] w-full bg-[#f3f5f3] overflow-hidden text-left cursor-pointer"
                  >
                    {!showFallback ? (
                      <img
                        src={product.imageUrl!}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [product.id]: true }))}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <ProductFallbackArt categoryName={product.categoryName} title={product.title} />
                    )}
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-[12px] uppercase tracking-[0.08em] text-[#5c6f65] font-medium">
                        <span>{product.categoryName}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{product.condition}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="mt-1.5 text-left block w-full cursor-pointer"
                      >
                        <h3 className="text-base font-semibold text-[#14241d] leading-snug group-hover:text-[#176b4b] transition-colors line-clamp-2">
                          {product.title}
                        </h3>
                      </button>

                      {matchReason && (
                        <p className="mt-2 text-xs text-[#176b4b] leading-relaxed">{matchReason}</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#eef1ee] flex items-center justify-between gap-3">
                      <div>
                        <p className="font-mono-tabular text-[15px] font-semibold text-[#14241d]">
                          {formatInr(product.price)}
                        </p>
                        <p className="text-[11px] text-[#5c6f65]">
                          Saves ~{product.co2SavedKg} kg CO₂e
                        </p>
                      </div>

                      {isOwn ? (
                        <span className="text-xs font-medium text-[#5c6f65]">Your listing</span>
                      ) : (
                        <button
                          type="button"
                          disabled={addingId === product.id}
                          onClick={() => handleQuickAdd(product.id)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {addingId === product.id ? 'Adding...' : 'Add to Cart'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
