import { Leaf, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { formatInr } from '../lib/api';
import type { Product } from '../types';
import { ProductFallbackArt } from './ProductFallbackArt';

interface ProductDetailModalProps {
  product: Product | null;
  currentUserId: number | null;
  onClose: () => void;
  onAddToCart: (productId: number) => Promise<void>;
}

export function ProductDetailModal({
  product,
  currentUserId,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [imgError, setImgError] = useState(false);
  const [adding, setAdding] = useState(false);

  if (!product) return null;

  const isOwnListing = currentUserId === product.sellerId;

  async function handleAdd() {
    if (!product) return;
    setAdding(true);
    try {
      await onAddToCart(product.id);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white border border-[#e4e8e5] rounded-xl overflow-hidden shadow-xl grid grid-cols-1 md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Product Gallery */}
        <div className="bg-[#f3f5f3] aspect-[4/3] md:aspect-auto md:min-h-[420px] relative">
          {product.imageUrl && !imgError ? (
            <img
              src={product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <ProductFallbackArt categoryName={product.categoryName} title={product.title} />
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="p-7 md:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div className="text-xs uppercase tracking-[0.1em] text-[#54655d] font-medium">
                <span>{product.categoryName}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{product.condition}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="p-1.5 text-[#54655d] hover:text-[#14241d] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 id="pdp-title" className="mt-3 text-2xl font-bold text-[#14241d] leading-snug">
              {product.title}
            </h2>

            <div className="mt-3 flex items-baseline gap-4">
              <span className="font-mono-tabular text-2xl font-semibold text-[#14241d]">
                {formatInr(product.price)}
              </span>
              <span className="text-xs text-[#176b4b] font-medium inline-flex items-center gap-1">
                <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                Saves ~{product.co2SavedKg} kg CO₂e
              </span>
            </div>

            <div className="mt-5 pt-5 border-t border-[#e4e8e5]">
              <p className="text-[15px] leading-relaxed text-[#3d4f46]">{product.description}</p>
            </div>

            <div className="mt-5 text-xs text-[#54655d] space-y-1">
              <p>
                Seller: <span className="font-medium text-[#14241d]">{product.sellerName}</span>
              </p>
              <p>
                Availability: <span className="font-medium text-[#176b4b]">Available for immediate demo checkout</span>
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#e4e8e5] flex flex-col gap-2.5">
            {isOwnListing ? (
              <p className="text-sm text-[#54655d]">
                This is your own listing. Manage or edit it in My Listings.
              </p>
            ) : (
              <button
                type="button"
                disabled={adding}
                onClick={handleAdd}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>{adding ? 'Adding to Cart...' : 'Add to Cart'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
