import { useState } from 'react';
import { apiRequest, formatInr } from '../lib/api';
import type { OrderStatus, OrderView } from '../types';

interface OrdersViewProps {
  token: string;
  purchases: OrderView[];
  sales: OrderView[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  demo_confirmed: 'Confirmed (Demo)',
  preparing: 'Preparing Shipment',
  shipped: 'Shipped',
  delivered: 'Delivered',
};

export function OrdersView({ token, purchases, sales, loading, onRefresh }: OrdersViewProps) {
  const [tab, setTab] = useState<'purchases' | 'sales'>('purchases');
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  async function updateFulfillment(orderId: number, status: OrderStatus) {
    setUpdatingOrderId(orderId);
    setNotice('');
    try {
      await apiRequest(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      await onRefresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  }

  const activeList = tab === 'purchases' ? purchases : sales;

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#e4e8e5]">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[#176b4b] font-semibold">
            Transactions &amp; Fulfillment
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#14241d]">Orders &amp; Sales</h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#f0f3f0] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('purchases')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'purchases' ? 'bg-white text-[#14241d] shadow-sm' : 'text-[#54655d]'
            }`}
          >
            My Purchases ({purchases.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('sales')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'sales' ? 'bg-white text-[#14241d] shadow-sm' : 'text-[#54655d]'
            }`}
          >
            Incoming Sales ({sales.length})
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className="mt-4 text-xs text-[#8a3a1b] bg-[#fdf4ef] border border-[#f2d6c6] rounded-lg px-4 py-2.5">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-[#54655d]">Loading orders...</p>
      ) : activeList.length === 0 ? (
        <div className="mt-8 bg-white border border-[#e4e8e5] rounded-xl p-12 text-center">
          <h2 className="text-lg font-semibold text-[#14241d]">
            {tab === 'purchases' ? 'No purchases yet' : 'No incoming sales yet'}
          </h2>
          <p className="mt-2 text-sm text-[#54655d]">
            {tab === 'purchases'
              ? 'Items you buy through demo checkout will appear here with order tracking.'
              : 'When buyers purchase your listings, you can manage shipping status here.'}
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {activeList.map((order) => (
            <article key={order.orderId} className="bg-white border border-[#e4e8e5] rounded-xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#eef1ee]">
                <div>
                  <div className="text-xs text-[#5c6f65] font-medium">
                    <span className="font-mono-tabular font-semibold text-[#14241d]">
                      Order #{order.orderId}
                    </span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{new Date(order.createdAt).toLocaleDateString('en-IN')}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="text-[#176b4b] font-semibold">
                      {STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#54655d]">
                    Deliver to: {order.shippingName}, {order.shippingAddress}, {order.shippingCity}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-mono-tabular text-lg font-semibold text-[#14241d]">
                    {formatInr(order.totalAmount)}
                  </p>
                  <p className="text-[11px] text-[#5c6f65]">Demo payment · {order.paymentStatus}</p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {order.items.map((item, idx) => (
                  <div
                    key={`${order.orderId}-${item.productId}-${idx}`}
                    className="flex items-center justify-between gap-4 text-sm"
                  >
                    <div>
                      <span className="font-medium text-[#14241d]">{item.title}</span>
                      <span className="text-xs text-[#5c6f65] ml-2">
                        × {item.quantity} · Seller: {item.sellerName}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-sm text-[#14241d]">
                      {formatInr(item.unitPrice)}
                    </span>
                  </div>
                ))}
              </div>

              {tab === 'sales' && (
                <div className="mt-4 pt-4 border-t border-[#eef1ee] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#54655d]">Update fulfillment status</span>
                  <select
                    aria-label={`Update status for order ${order.orderId}`}
                    disabled={updatingOrderId === order.orderId}
                    value={order.status}
                    onChange={(e) => updateFulfillment(order.orderId, e.target.value as OrderStatus)}
                    className="px-3 py-1.5 text-xs font-medium bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
                  >
                    <option value="demo_confirmed">Confirmed (Demo)</option>
                    <option value="preparing">Preparing Shipment</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                  </select>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
