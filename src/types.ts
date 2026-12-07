export type ProductCondition = 'New' | 'Like New' | 'Good' | 'Fair';
export type ProductStatus = 'available' | 'sold';
export type OrderStatus = 'demo_confirmed' | 'preparing' | 'shipped' | 'delivered';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
}

export interface Product {
  id: number;
  title: string;
  description: string;
  price: number;
  condition: ProductCondition;
  status: ProductStatus;
  sellerId: number;
  sellerName: string;
  categoryId: number;
  categoryName: string;
  imageUrl: string | null;
  co2SavedKg: number;
  createdAt: string;
}

export interface CartItemView {
  cartItemId: number;
  productId: number;
  title: string;
  price: number;
  quantity: number;
  lineTotal: number;
  sellerId: number;
  sellerName: string;
  categoryName: string;
  condition: ProductCondition;
  imageUrl: string | null;
  co2SavedKg: number;
}

export interface CartSummary {
  items: CartItemView[];
  itemCount: number;
  total: number;
  totalCo2SavedKg: number;
}

export interface OrderItemView {
  productId: number;
  title: string;
  quantity: number;
  unitPrice: number;
  sellerId: number;
  sellerName: string;
  imageUrl: string | null;
}

export interface OrderView {
  orderId: number;
  buyerId: number;
  buyerName: string;
  shippingName: string;
  shippingAddress: string;
  shippingCity: string;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  createdAt: string;
  items: OrderItemView[];
}

export interface AiListingSuggestion {
  title: string;
  description: string;
  suggestedCategory: string;
  suggestedCondition: ProductCondition;
  suggestedPriceInr: number;
  priceRationale: string;
  estimatedCo2SavedKg: number;
}

export interface AiSearchMatch {
  productId: number;
  reason: string;
}
