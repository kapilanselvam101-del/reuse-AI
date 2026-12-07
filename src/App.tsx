import { useCallback, useEffect, useState } from 'react';
import { AuthView } from './components/AuthView';
import { CartDrawer } from './components/CartDrawer';
import { MarketplaceView } from './components/MarketplaceView';
import { MyListingsView } from './components/MyListingsView';
import { Navbar } from './components/Navbar';
import type { AppPage } from './components/Navbar';
import { OrdersView } from './components/OrdersView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { SellItemView } from './components/SellItemView';
import { apiRequest } from './lib/api';
import type { CartSummary, Category, OrderView, Product, UserProfile } from './types';

const EMPTY_CART: CartSummary = { items: [], itemCount: 0, total: 0, totalCo2SavedKg: 0 };

export default function App() {
  const [page, setPage] = useState<AppPage>('home');
  const [accessToken, setAccessToken] = useState<string>('');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authNotice, setAuthNotice] = useState<string>('');

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);
  const [toast, setToast] = useState<string>('');

  const [myListings, setMyListings] = useState<Product[]>([]);
  const [loadingMyListings, setLoadingMyListings] = useState<boolean>(false);

  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [purchases, setPurchases] = useState<OrderView[]>([]);
  const [sales, setSales] = useState<OrderView[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);

  const loadMarketplace = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [cats, prods] = await Promise.all([
        apiRequest<Category[]>('/api/categories'),
        apiRequest<Product[]>('/api/products'),
      ]);
      setCategories(cats);
      setProducts(prods);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to load marketplace.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadCart = useCallback(async (token: string) => {
    if (!token) {
      setCart(EMPTY_CART);
      return;
    }
    try {
      const data = await apiRequest<CartSummary>('/api/cart', { token });
      setCart(data);
    } catch {
      setCart(EMPTY_CART);
    }
  }, []);

  const loadMyListings = useCallback(async (token: string) => {
    if (!token) return;
    setLoadingMyListings(true);
    try {
      const data = await apiRequest<Product[]>('/api/my-products', { token });
      setMyListings(data);
    } finally {
      setLoadingMyListings(false);
    }
  }, []);

  const loadOrdersAndSales = useCallback(async (token: string) => {
    if (!token) return;
    setLoadingOrders(true);
    try {
      const [ordersData, salesData] = await Promise.all([
        apiRequest<OrderView[]>('/api/orders', { token }),
        apiRequest<OrderView[]>('/api/my-sales', { token }),
      ]);
      setPurchases(ordersData);
      setSales(salesData);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    loadMarketplace();
  }, [loadMarketplace]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  function handleNavigate(next: AppPage) {
    if ((next === 'sell' || next === 'my-listings' || next === 'orders') && !user) {
      setAuthNotice('Please sign in to access your seller tools and orders.');
      setPage('auth');
      return;
    }
    setAuthNotice('');
    setPage(next);
    if (next === 'my-listings' && accessToken) {
      void loadMyListings(accessToken);
    } else if (next === 'orders' && accessToken) {
      void loadOrdersAndSales(accessToken);
    }
  }

  async function handleAuthenticated(token: string, profile: UserProfile) {
    setAccessToken(token);
    setUser(profile);
    setAuthNotice('');
    setPage('home');
    await Promise.all([loadCart(token), loadMyListings(token), loadOrdersAndSales(token)]);
  }

  function handleLogout() {
    setAccessToken('');
    setUser(null);
    setCart(EMPTY_CART);
    setMyListings([]);
    setPurchases([]);
    setSales([]);
    setPage('home');
  }

  async function handleAddToCart(productId: number) {
    if (!user || !accessToken) {
      setSelectedProduct(null);
      setAuthNotice('Please sign in before adding items to your bag.');
      setPage('auth');
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>(`/api/cart/${productId}`, {
        method: 'POST',
        token: accessToken,
      });
      await loadCart(accessToken);
      setSelectedProduct(null);
      setToast(res.message || 'Added to cart.');
      setCartOpen(true);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Unable to add item to cart.');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fbfbf9] text-[#14241d]">
      <Navbar
        page={page}
        user={user}
        cartCount={cart.itemCount}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
        onLogout={handleLogout}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 text-xs font-medium text-white bg-[#14241d] rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}

      <main className="flex-1">
        {page === 'home' && (
          <MarketplaceView
            categories={categories}
            products={products}
            loading={loadingCatalog}
            currentUserId={user?.id ?? null}
            onSelectProduct={(p) => setSelectedProduct(p)}
            onAddToCart={handleAddToCart}
            onGoSell={() => handleNavigate('sell')}
          />
        )}

        {page === 'auth' && (
          <AuthView
            initialNotice={authNotice}
            onAuthenticated={handleAuthenticated}
            onCancel={() => setPage('home')}
          />
        )}

        {page === 'sell' && user && (
          <SellItemView
            token={accessToken}
            categories={categories}
            onPublished={async () => {
              await Promise.all([loadMarketplace(), loadMyListings(accessToken)]);
              setToast('Your listing is now live on ReUse AI.');
              setPage('my-listings');
            }}
            onCancel={() => setPage('home')}
          />
        )}

        {page === 'my-listings' && user && (
          <MyListingsView
            token={accessToken}
            listings={myListings}
            categories={categories}
            loading={loadingMyListings}
            onRefresh={async () => {
              await Promise.all([loadMarketplace(), loadMyListings(accessToken)]);
            }}
            onGoSell={() => handleNavigate('sell')}
          />
        )}

        {page === 'orders' && user && (
          <OrdersView
            token={accessToken}
            purchases={purchases}
            sales={sales}
            loading={loadingOrders}
            onRefresh={() => loadOrdersAndSales(accessToken)}
          />
        )}
      </main>

      <ProductDetailModal
        product={selectedProduct}
        currentUserId={user?.id ?? null}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        token={accessToken}
        user={user}
        cart={cart}
        onClose={() => setCartOpen(false)}
        onCartUpdated={() => loadCart(accessToken)}
        onCheckoutSuccess={async () => {
          await Promise.all([
            loadCart(accessToken),
            loadMarketplace(),
            loadOrdersAndSales(accessToken),
            loadMyListings(accessToken),
          ]);
        }}
        onRequireAuth={() => {
          setAuthNotice('Sign in to access your shopping bag and checkout.');
          setPage('auth');
        }}
      />

      <footer className="border-t border-[#e4e8e5] bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5c6f65]">
          <p className="font-semibold text-[#14241d]">
            ReUse <span className="text-[#176b4b]">AI</span> · Circular Resale Marketplace
          </p>
          <p>Give things another chance. Demo checkout only — no real payment processed.</p>
        </div>
      </footer>
    </div>
  );
}
