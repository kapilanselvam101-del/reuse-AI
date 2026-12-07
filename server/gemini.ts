import { GoogleGenAI, Type } from '@google/genai';
import type { AiListingSuggestion, AiSearchMatch, Product } from '../src/types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function analyzeListingWithGemini(input: {
  notes: string;
  imageBase64?: string;
  mimeType?: string;
  categories: string[];
}): Promise<AiListingSuggestion> {
  const ai = getGeminiClient();

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (input.imageBase64 && input.mimeType) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType,
        data: input.imageBase64,
      },
    });
  }

  parts.push({
    text: `Analyze this pre-owned item for resale on ReUse AI (an Indian circular marketplace priced in INR).
Available categories: ${input.categories.join(', ')}.
Allowed condition values: "New", "Like New", "Good", "Fair".
Seller notes: ${input.notes.trim() || 'No extra notes provided — infer clearly from the photo.'}

Return a realistic, concise marketplace listing title, honest 2-3 sentence buyer-friendly description, best category from the list, realistic condition, fair second-hand resale price in INR, a 1-sentence pricing rationale, and an estimated kg CO2e saved by buying pre-owned instead of manufacturing a new item.`,
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are a circular economy resale specialist. Provide honest, practical INR resale valuations and clear product descriptions.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Clear product title (5-90 chars).' },
          description: { type: Type.STRING, description: 'Helpful pre-owned item description (40-350 chars).' },
          suggestedCategory: { type: Type.STRING, description: 'Exact category name from the provided list.' },
          suggestedCondition: { type: Type.STRING, description: 'One of: New, Like New, Good, Fair.' },
          suggestedPriceInr: { type: Type.NUMBER, description: 'Realistic second-hand price in INR.' },
          priceRationale: { type: Type.STRING, description: 'Brief 1-sentence explanation for the suggested price.' },
          estimatedCo2SavedKg: { type: Type.NUMBER, description: 'Estimated kg CO2e saved by reusing this product.' },
        },
        required: [
          'title',
          'description',
          'suggestedCategory',
          'suggestedCondition',
          'suggestedPriceInr',
          'priceRationale',
          'estimatedCo2SavedKg',
        ],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as Partial<AiListingSuggestion>;
  const validConditions = ['New', 'Like New', 'Good', 'Fair'] as const;
  const condition = validConditions.includes(parsed.suggestedCondition as (typeof validConditions)[number])
    ? (parsed.suggestedCondition as AiListingSuggestion['suggestedCondition'])
    : 'Good';
  const category = input.categories.includes(parsed.suggestedCategory ?? '')
    ? (parsed.suggestedCategory as string)
    : input.categories[0];

  return {
    title: String(parsed.title || 'Pre-Loved Marketplace Item').slice(0, 150),
    description: String(parsed.description || 'Gently used item ready for a second home.').slice(0, 2000),
    suggestedCategory: category,
    suggestedCondition: condition,
    suggestedPriceInr: Math.max(50, Math.round(Number(parsed.suggestedPriceInr) || 1000)),
    priceRationale: String(parsed.priceRationale || 'Valued based on item type and pre-owned condition.'),
    estimatedCo2SavedKg: Math.max(0.5, Number((Number(parsed.estimatedCo2SavedKg) || 5).toFixed(1))),
  };
}

export async function smartSearchWithGemini(
  query: string,
  availableProducts: Product[]
): Promise<AiSearchMatch[]> {
  const ai = getGeminiClient();

  if (availableProducts.length === 0) return [];

  const catalogDigest = availableProducts.map((p) => ({
    id: p.id,
    title: p.title,
    category: p.categoryName,
    condition: p.condition,
    priceInr: p.price,
    description: p.description,
  }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Buyer query: "${query}"\n\nAvailable catalog:\n${JSON.stringify(catalogDigest)}\n\nSelect all matching product IDs ranked by relevance, and give a concise 1-sentence reason why each matches the buyer's need or budget.`,
    config: {
      systemInstruction:
        'You match buyer search requests (including budgets, room/use-case intent, and gifts) strictly to the provided catalog IDs.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            productId: { type: Type.INTEGER, description: 'Exact ID from the catalog.' },
            reason: { type: Type.STRING, description: 'Short 1-sentence match explanation.' },
          },
          required: ['productId', 'reason'],
        },
      },
    },
  });

  const raw = (response.text ?? '[]').trim();
  const parsed = JSON.parse(raw) as AiSearchMatch[];
  const validIds = new Set(availableProducts.map((p) => p.id));
  return parsed.filter((m) => validIds.has(m.productId));
}
