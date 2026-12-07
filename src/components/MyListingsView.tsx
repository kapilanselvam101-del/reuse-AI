import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { apiRequest, fileToBase64, formatInr } from '../lib/api';
import type { Category, Product, ProductCondition } from '../types';
import { ProductFallbackArt } from './ProductFallbackArt';

interface MyListingsViewProps {
  token: string;
  listings: Product[];
  categories: Category[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onGoSell: () => void;
}

export function MyListingsView({
  token,
  listings,
  categories,
  loading,
  onRefresh,
  onGoSell,
}: MyListingsViewProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCondition, setEditCondition] = useState<ProductCondition>('Good');
  const [editCategoryId, setEditCategoryId] = useState('1');
  const [editImageBase64, setEditImageBase64] = useState('');
  const [editImageMimeType, setEditImageMimeType] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  function startEdit(product: Product) {
    setEditingId(product.id);
    setConfirmDeleteId(null);
    setEditTitle(product.title);
    setEditDesc(product.description);
    setEditPrice(String(product.price));
    setEditCondition(product.condition);
    setEditCategoryId(String(product.categoryId));
    setEditImageBase64('');
    setEditImageMimeType('');
    setNotice('');
  }

  async function handleEditImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setNotice('Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice('Image must be 5 MB or smaller.');
      return;
    }
    const encoded = await fileToBase64(file);
    setEditImageBase64(encoded.base64);
    setEditImageMimeType(encoded.mimeType);
  }

  async function handleSaveEdit(e: React.FormEvent, productId: number) {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await apiRequest(`/api/products/${productId}`, {
        method: 'PUT',
        token,
        body: {
          title: editTitle,
          description: editDesc,
          price: Number(editPrice),
          condition: editCondition,
          categoryId: Number(editCategoryId),
          imageBase64: editImageBase64 || undefined,
          imageMimeType: editImageMimeType || undefined,
        },
      });
      setEditingId(null);
      setNotice('Listing updated.');
      await onRefresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update listing.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(productId: number) {
    setSaving(true);
    setNotice('');
    try {
      await apiRequest(`/api/products/${productId}`, {
        method: 'DELETE',
        token,
      });
      setConfirmDeleteId(null);
      setNotice('Listing removed from marketplace.');
      await onRefresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to delete listing.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#e4e8e5]">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[#176b4b] font-semibold">
            Seller Inventory
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#14241d]">My Listings</h1>
        </div>
        <button
          type="button"
          onClick={onGoSell}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Publish New Item</span>
        </button>
      </div>

      {notice && (
        <p role="status" className="mt-5 text-xs text-[#2d3e35] bg-[#eef5f0] border border-[#d3e5d9] rounded-lg px-4 py-2.5">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-[#54655d]">Loading your listings...</p>
      ) : listings.length === 0 ? (
        <div className="mt-8 bg-white border border-[#e4e8e5] rounded-xl p-12 text-center">
          <h2 className="text-lg font-semibold text-[#14241d]">No listings published yet</h2>
          <p className="mt-2 text-sm text-[#54655d]">
            List an item with AI assistance and track its status here.
          </p>
          <button
            type="button"
            onClick={onGoSell}
            className="mt-5 px-4 py-2.5 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] cursor-pointer"
          >
            Create Your First Listing
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {listings.map((product) => {
            const isAvailable = product.status === 'available';
            return (
              <article
                key={product.id}
                className="bg-white border border-[#e4e8e5] rounded-xl p-5 md:p-6"
              >
                <div className="flex flex-col md:flex-row gap-5 items-start">
                  <div className="w-full md:w-44 aspect-[4/3] rounded-lg overflow-hidden bg-[#f3f5f3] shrink-0">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ProductFallbackArt categoryName={product.categoryName} title={product.title} />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-xs uppercase tracking-[0.08em] text-[#5c6f65] font-medium">
                      <span>{product.categoryName}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{product.condition}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className={isAvailable ? 'text-[#176b4b]' : 'text-[#8a3a1b]'}>
                        {isAvailable ? 'Available' : 'Sold'}
                      </span>
                    </div>

                    <h2 className="mt-1.5 text-lg font-semibold text-[#14241d]">{product.title}</h2>
                    <p className="mt-1 text-sm text-[#4f6259] leading-relaxed">{product.description}</p>
                    <p className="mt-2 font-mono-tabular text-base font-semibold text-[#14241d]">
                      {formatInr(product.price)}
                    </p>
                  </div>

                  {isAvailable && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => (editingId === product.id ? setEditingId(null) : startEdit(product))}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14241d] border border-[#d6ddd8] rounded-lg hover:border-[#176b4b] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{editingId === product.id ? 'Cancel' : 'Edit'}</span>
                      </button>

                      {confirmDeleteId === product.id ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDelete(product.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#8a3a1b] rounded-lg hover:bg-[#702d13] cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(product.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#8a3a1b] border border-[#ebd2c6] rounded-lg hover:bg-[#fdf4ef] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {editingId === product.id && (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, product.id)}
                    className="mt-6 pt-5 border-t border-[#e4e8e5] space-y-4"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#2d3e35] mb-1">
                          Title
                        </label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#2d3e35] mb-1">
                          Replace Image (optional)
                        </label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleEditImage}
                          className="w-full text-xs text-[#4f6259] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#d6ddd8] file:bg-white file:text-xs file:font-medium"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#2d3e35] mb-1">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        required
                        minLength={10}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#2d3e35] mb-1">
                          Price (INR)
                        </label>
                        <input
                          type="number"
                          required
                          min={1}
                          step="0.01"
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#2d3e35] mb-1">
                          Condition
                        </label>
                        <select
                          value={editCondition}
                          onChange={(e) => setEditCondition(e.target.value as ProductCondition)}
                          className="w-full px-3 py-2 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg"
                        >
                          <option value="New">New</option>
                          <option value="Like New">Like New</option>
                          <option value="Good">Good</option>
                          <option value="Fair">Fair</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#2d3e35] mb-1">
                          Category
                        </label>
                        <select
                          value={editCategoryId}
                          onChange={(e) => setEditCategoryId(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-60 cursor-pointer"
                      >
                        {saving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
