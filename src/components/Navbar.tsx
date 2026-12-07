import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../types';

export type AppPage = 'home' | 'sell' | 'my-listings' | 'orders' | 'auth';

interface NavbarProps {
  page: AppPage;
  user: UserProfile | null;
  cartCount: number;
  onNavigate: (page: AppPage) => void;
  onOpenCart: () => void;
  onLogout: () => void;
}

export function Navbar({ page, user, cartCount, onNavigate, onOpenCart, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? 'text-[#176b4b] underline underline-offset-8 decoration-2'
        : 'text-[#4f6259] hover:text-[#14241d]'
    }`;

  function go(next: AppPage) {
    setMobileOpen(false);
    onNavigate(next);
  }

  return (
    <header className="sticky top-0 z-30 bg-[#fbfbf9]/95 backdrop-blur-sm border-b border-[#e4e8e5]">
      <div className="max-w-[1200px] mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => go('home')}
          className="text-xl font-bold tracking-tight text-[#14241d] whitespace-nowrap shrink-0 cursor-pointer"
        >
          ReUse <span className="text-[#176b4b]">AI</span>
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          <button type="button" onClick={() => go('home')} className={navLinkClass(page === 'home')}>
            Marketplace
          </button>
          <button type="button" onClick={() => go('sell')} className={navLinkClass(page === 'sell')}>
            Sell Item
          </button>
          <button
            type="button"
            onClick={() => go('my-listings')}
            className={navLinkClass(page === 'my-listings')}
          >
            My Listings
          </button>
          <button type="button" onClick={() => go('orders')} className={navLinkClass(page === 'orders')}>
            Orders
          </button>
          {user && (
            <button
              type="button"
              onClick={onLogout}
              className="text-sm font-medium text-[#607269] hover:text-[#14241d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          )}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#14241d] border border-[#d6ddd8] rounded-lg hover:border-[#176b4b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-[#176b4b]" aria-hidden="true" />
            <span>Cart</span>
            <span className="font-mono-tabular text-xs text-[#4f6259]">({cartCount})</span>
          </button>

          {!user ? (
            <button
              type="button"
              onClick={() => go('auth')}
              className="hidden sm:inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go('sell')}
              className="hidden sm:inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              + List Item
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 text-[#14241d] border border-[#d6ddd8] rounded-lg cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#e4e8e5] bg-[#fbfbf9] px-6 py-4 flex flex-col gap-3">
          <button type="button" onClick={() => go('home')} className="text-left text-sm font-medium py-1.5">
            Marketplace
          </button>
          <button type="button" onClick={() => go('sell')} className="text-left text-sm font-medium py-1.5">
            Sell Item
          </button>
          <button type="button" onClick={() => go('my-listings')} className="text-left text-sm font-medium py-1.5">
            My Listings
          </button>
          <button type="button" onClick={() => go('orders')} className="text-left text-sm font-medium py-1.5">
            Orders
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLogout();
              }}
              className="text-left text-sm font-medium text-[#4f6259] py-1.5"
            >
              Sign Out ({user.name})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go('auth')}
              className="text-left text-sm font-semibold text-[#176b4b] py-1.5"
            >
              Sign In / Create Account
            </button>
          )}
        </div>
      )}
    </header>
  );
}
