import { useState } from 'react';
import { apiRequest } from '../lib/api';
import type { UserProfile } from '../types';

interface AuthViewProps {
  initialNotice?: string;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onCancel: () => void;
}

export function AuthView({ initialNotice, onAuthenticated, onCancel }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialNotice || '');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await apiRequest<{ accessToken: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: { name, email, password },
        });
        onAuthenticated(res.accessToken, res.user);
      } else {
        const res = await apiRequest<{ accessToken: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
        });
        onAuthenticated(res.accessToken, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-14 flex justify-center">
      <div className="w-full max-w-md bg-white border border-[#e4e8e5] rounded-xl p-8">
        <p className="text-xs uppercase tracking-[0.12em] text-[#176b4b] font-semibold">
          {mode === 'login' ? 'Member Sign In' : 'Create Account'}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#14241d]">
          {mode === 'login' ? 'Sign in to ReUse AI' : 'Join the circular marketplace'}
        </h1>
        <p className="mt-2 text-sm text-[#54655d] leading-relaxed">
          {mode === 'login'
            ? 'Access your listings, shopping bag, and order history.'
            : 'List pre-loved items with Gemini AI assistance and buy sustainably.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Mehta"
                className="w-full px-3.5 py-2.5 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full px-3.5 py-2.5 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
            />
          </div>

          {error && (
            <p role="status" className="text-xs text-[#8a3a1b] bg-[#fdf4ef] border border-[#f2d6c6] rounded-lg px-3 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#e4e8e5] flex items-center justify-between text-xs text-[#54655d]">
          <button
            type="button"
            onClick={() => {
              setError('');
              setMode(mode === 'login' ? 'register' : 'login');
            }}
            className="font-semibold text-[#176b4b] hover:underline cursor-pointer"
          >
            {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign in'}
          </button>
          <button type="button" onClick={onCancel} className="hover:text-[#14241d] cursor-pointer">
            Back to store
          </button>
        </div>
      </div>
    </section>
  );
}
