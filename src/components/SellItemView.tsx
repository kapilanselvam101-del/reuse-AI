import { ImagePlus, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { apiRequest, fileToBase64 } from '../lib/api';
import type { AiListingSuggestion, Category, Product, ProductCondition } from '../types';

interface SellItemViewProps {
  token: string;
  categories: Category[];
  onPublished: () => Promise<void>;
  onCancel: () => void;
}

export function SellItemView({ token, categories, onPublished, onCancel }: SellItemViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [condition, setCondition] = useState<ProductCondition>('Good');
  const [categoryId, setCategoryId] = useState<string>(categories[0] ? String(categories[0].id) : '1');
  const [co2SavedKg, setCo2SavedKg] = useState('8.0');
  const [aiNotes, setAiNotes] = useState('');
  const [aiRationale, setAiRationale] = useState('');

  const [imageBase64, setImageBase64] = useState<string>('');
  const [imageMimeType, setImageMimeType] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<string>('');

  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setNotice('Please select a JPG, PNG, or WEBP image.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice('Image must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setNotice('');
    try {
      const encoded = await fileToBase64(file);
      setImageBase64(encoded.base64);
      setImageMimeType(encoded.mimeType);
      setImagePreview(encoded.base64);
    } catch {
      setNotice('Unable to read the selected image.');
    }
  }

  function clearImage() {
    setImageBase64('');
    setImageMimeType('');
    setImagePreview('');
  }

  async function handleAiAnalyze() {
    if (!imageBase64 && !aiNotes.trim() && !title.trim()) {
      setNotice('Upload a product photo or enter brief item notes for AI analysis.');
      return;
    }
    setNotice('');
    setAnalyzing(true);
    try {
      const suggestion = await apiRequest<AiListingSuggestion>('/api/ai/analyze-listing', {
        method: 'POST',
        token,
        body: {
          notes: aiNotes.trim() || title.trim(),
          imageBase64: imageBase64 || undefined,
          imageMimeType: imageMimeType || undefined,
        },
      });
      setTitle(suggestion.title);
      setDescription(suggestion.description);
      setPrice(String(suggestion.suggestedPriceInr));
      setCondition(suggestion.suggestedCondition);
      setCo2SavedKg(String(suggestion.estimatedCo2SavedKg));
      setAiRationale(suggestion.priceRationale);

      const matchedCat = categories.find(
        (c) => c.name.toLowerCase() === suggestion.suggestedCategory.toLowerCase()
      );
      if (matchedCat) {
        setCategoryId(String(matchedCat.id));
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to analyze item with AI.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    setSubmitting(true);
    try {
      await apiRequest<Product>('/api/products', {
        method: 'POST',
        token,
        body: {
          title,
          description,
          price: Number(price),
          condition,
          categoryId: Number(categoryId),
          co2SavedKg: Number(co2SavedKg) || 6.5,
          imageBase64: imageBase64 || undefined,
          imageMimeType: imageMimeType || undefined,
        },
      });
      await onPublished();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to publish listing.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="max-w-3xl mx-auto bg-white border border-[#e4e8e5] rounded-xl p-8">
        <p className="text-xs uppercase tracking-[0.12em] text-[#176b4b] font-semibold">
          Seller Studio
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#14241d]">Publish a Pre-Loved Item</h1>
        <p className="mt-1.5 text-sm text-[#54655d]">
          Upload a photo or add brief notes, then let Gemini suggest the title, category, fair INR
          resale price, and carbon savings.
        </p>

        {/* AI Assistant Bar */}
        <div className="mt-6 p-5 bg-[#f4f7f4] border border-[#dce4de] rounded-xl space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div>
              <label htmlFor="sell-image" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
                Product Photo (JPG, PNG, WEBP up to 5 MB)
              </label>
              <label
                htmlFor="sell-image"
                className="flex items-center justify-center gap-2 px-4 py-3 bg-white border border-dashed border-[#b9c7be] rounded-lg text-xs font-medium text-[#2d3e35] hover:border-[#176b4b] cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-[#176b4b]" aria-hidden="true" />
                <span>{imagePreview ? 'Replace Photo' : 'Choose Product Photo'}</span>
              </label>
              <input
                id="sell-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>

            <div>
              <label htmlFor="ai-notes" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
                Quick Notes for AI (brand, age, flaws)
              </label>
              <input
                id="ai-notes"
                type="text"
                value={aiNotes}
                onChange={(e) => setAiNotes(e.target.value)}
                placeholder="e.g. Sony WH-1000XM4, 1 year old, box included"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
              />
            </div>
          </div>

          {imagePreview && (
            <div className="flex items-center gap-4">
              <img
                src={imagePreview}
                alt="Selected product preview"
                className="w-28 h-24 object-cover rounded-lg border border-[#d6ddd8]"
              />
              <button
                type="button"
                onClick={clearImage}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8a3a1b] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remove photo</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#54655d]">
              {aiRationale || 'AI fills in your listing details below — review or edit anytime.'}
            </p>
            <button
              type="button"
              disabled={analyzing}
              onClick={handleAiAnalyze}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{analyzing ? 'Analyzing Item...' : 'Auto-Fill with AI'}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handlePublish} className="mt-6 space-y-4">
          <div>
            <label htmlFor="sell-title" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
              Product Title
            </label>
            <input
              id="sell-title"
              type="text"
              required
              minLength={3}
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Solid Teak Study Desk"
              className="w-full px-3.5 py-2.5 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
            />
          </div>

          <div>
            <label htmlFor="sell-desc" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
              Description
            </label>
            <textarea
              id="sell-desc"
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe dimensions, age, condition, and what is included..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="sell-price" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
                Price (INR)
              </label>
              <input
                id="sell-price"
                type="number"
                required
                min={1}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="2500"
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
              />
            </div>

            <div>
              <label htmlFor="sell-condition" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
                Condition
              </label>
              <select
                id="sell-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ProductCondition)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
              >
                <option value="New">New</option>
                <option value="Like New">Like New</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
              </select>
            </div>

            <div>
              <label htmlFor="sell-category" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
                Category
              </label>
              <select
                id="sell-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sell-co2" className="block text-xs font-semibold text-[#2d3e35] mb-1.5">
                Est. CO₂e Saved (kg)
              </label>
              <input
                id="sell-co2"
                type="number"
                min="0.5"
                step="0.1"
                value={co2SavedKg}
                onChange={(e) => setCo2SavedKg(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#fbfbf9] border border-[#d6ddd8] rounded-lg focus:outline-none focus:border-[#176b4b]"
              />
            </div>
          </div>

          {notice && (
            <p role="status" className="text-xs text-[#8a3a1b] bg-[#fdf4ef] border border-[#f2d6c6] rounded-lg px-3.5 py-2.5">
              {notice}
            </p>
          )}

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-sm font-medium text-[#4f6259] hover:text-[#14241d] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#176b4b] rounded-lg hover:bg-[#12553b] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
