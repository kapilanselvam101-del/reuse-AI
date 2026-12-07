import { CheckCircle2, Leaf, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { apiRequest, formatInr } from '../lib/api';
import type { CartSummary, UserProfile } from '../types';
import { ProductFallbackArt } from './ProductFallbackArt';

interface CartDrawerProps {
  open: boolean;
  token: string;
  user: UserProfile | null;
  cart: CartSummary;
  onClose: () => void;
  onCartUpdated: () => Promise<void>;
  onCheckoutSuccess: () => Promise<void>;
  onRequireAuth: () => void;
}

export function CartDrawer({
  open,
  token,
  user,
  cart,
  onClose,
  onCartUpdated,
  onCheckoutSuccess,
  onRequireAuth,
}: CartDrawerProps) {
  const [shippingName, setShippingName] = useState(user?.name || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'demo_cod' | 'demo_upi'>('demo_cod');
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: number;
    totalAmount: number;
  } | null>(null);

  if (!open) return null;

  async function handleRemove(productId: number) {
    setRemovingId(productId);
    setError('');
    try {
      await apiRequest(`/api/cart/${productId}`, {
        method: 'DELETE',
        token,
      });
      await onCartUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove item.');
    } finally {
      setRemovingId(null);
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ orderId: number; totalAmount: number }>('/api/checkout', {
        method: 'POST',
        token,
        body: {
          shippingName: shippingName || user?.name || '',
          shippingAddress,
          shippingCity,
          paymentMethod,
        },
      });
      setConfirmedOrder({ orderId: res.orderId, totalAmount: res.totalAmount });
      setShippingAddress('');
      setShippingCity('');
      await onCheckoutSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete checkout.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#e4e8e5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#e4e8e5] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#14241d]">Shopping Bag</h2>
            <p className="text-xs text-[#5c6f65] font-mono-tabular">
              {cart.itemCount} item(s)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close cart"
            className="p-1.5 text-[#54655d] hover:text-[#14241d] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {!user ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-[#4f6259]">Sign in to save items and complete demo checkout.</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequireAuth();
                }}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] cursor-pointer"
              >
                Sign In / Register
              </button>
            </div>
          ) : confirmedOrder ? (
            <div className="p-6 bg-[#f2f7f4] border border-[#cde0d4] rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-[#176b4b]">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <h3 className="text-base font-semibold">
                  Order #{confirmedOrder.orderId} Confirmed
                </h3>
              </div>
              <p className="text-sm text-[#2d3e35]">
                Demo checkout completed for{' '}
                <span className="font-mono-tabular font-semibold">
                  {formatInr(confirmedOrder.totalAmount)}
                </span>
                . No real payment was charged.
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="w-full py-2.5 text-xs font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          ) : cart.items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[#14241d]">Your bag is empty</p>
              <p className="mt-1 text-xs text-[#54655d]">
                Add pre-loved items from the catalog to get started.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {cart.items.map((item) => (
                  <div
                    key={item.cartItemId}
                    className="flex gap-3.5 pb-4 border-b border-[#eef1ee] items-start"
                  >
                    <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#f3f5f3] shrink-0">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ProductFallbackArt categoryName={item.categoryName} title={item.title} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#14241d] truncate">{item.title}</p>
                      <p className="text-xs text-[#5c6f65] mt-0.5">
                        {item.condition} · Seller: {item.sellerName}
                      </p>
                      <p className="font-mono-tabular text-sm font-semibold text-[#14241d] mt-1">
                        {formatInr(item.lineTotal)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={removingId === item.productId}
                      onClick={() => handleRemove(item.productId)}
                      aria-label={`Remove ${item.title}`}
                      className="p-1.5 text-[#5c6f65] hover:text-[#8a3a1b] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Delivery & Demo Checkout Form */}
              <form id="checkout-form" onSubmit={handleCheckout} className="space-y-3 pt-2">
                <p className="text-xs uppercase tracking-[0.08em] text-[#176b4b] font-semibold">
                  Delivery Details (Demo Checkout)
                </p>

                <input
                  type="text"
                  required
                  minLength={2}
                  value={shippingName || user.name}
                  onChange={(e) => setShippingName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full px-3 py-2 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
                />
                <input
                  type="text"
                  required
                  minLength={5}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Street address & apartment"
                  className="w-full px-3 py-2 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    placeholder="City"
                    className="w-full px-3 py-2 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
                  />
                  <select
                    aria-label="Demo payment method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as 'demo_cod' | 'demo_upi')}
                    className="w-full px-3 py-2 text-xs font-medium bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg"
                  >
                    <option value="demo_cod">Cash on Delivery (Demo)</option>
                    <option value="demo_upi">Simulated UPI</option>
                  </select>
                </div>
              </form>
            </>
          )}

          {error && (
            <p role="status" className="text-xs text-[#8a3a1b] bg-[#fdf4ef] border border-[#f2d6c6] rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        {user && cart.items.length > 0 && !confirmedOrder && (
          <div className="px-6 py-5 border-t border-[#e4e8e5] bg-[#fbfbf9] space-y-3">
            <div className="flex items-center justify-between text-xs text-[#176b4b]">
              <span className="inline-flex items-center gap-1">
                <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                Estimated carbon saved
              </span>
              <span className="font-mono-tabular font-semibold">{cart.totalCo2SavedKg} kg CO₂e</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#4f6259]">Subtotal</span>
              <span className="font-mono-tabular text-lg font-bold text-[#14241d]">
                {formatInr(cart.total)}
              </span>
            </div>
            <p className="text-[11px] text-[#5c6f65]">
              Demo mode only — no real payment is processed.
            </p>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full py-3 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Placing Demo Order...' : 'Place Demo Order'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
