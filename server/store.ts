import fs from 'fs';
import path from 'path';
import type { OrderStatus, ProductCondition, ProductStatus } from '../src/types.ts';

export interface StoredUser {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export interface StoredCategory {
  id: number;
  name: string;
}

export interface StoredProduct {
  id: number;
  title: string;
  description: string;
  price: number;
  condition: ProductCondition;
  status: ProductStatus;
  sellerId: number;
  categoryId: number;
  imageUrl: string | null;
  co2SavedKg: number;
  createdAt: string;
}

export interface StoredCartItem {
  id: number;
  userId: number;
  productId: number;
  quantity: number;
}

export interface StoredOrder {
  id: number;
  buyerId: number;
  shippingName: string;
  shippingAddress: string;
  shippingCity: string;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
}

export interface StoredOrderItem {
  id: number;
  orderId: number;
  productId: number;
  sellerId: number;
  titleSnapshot: string;
  imageUrlSnapshot: string | null;
  quantity: number;
  unitPrice: number;
}

export interface StoredPayment {
  id: number;
  orderId: number;
  amount: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

export interface MarketplaceDatabase {
  nextIds: {
    user: number;
    category: number;
    product: number;
    cartItem: number;
    order: number;
    orderItem: number;
    payment: number;
  };
  users: StoredUser[];
  categories: StoredCategory[];
  products: StoredProduct[];
  cartItems: StoredCartItem[];
  orders: StoredOrder[];
  orderItems: StoredOrderItem[];
  payments: StoredPayment[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'marketplace.json');

function createInitialDatabase(): MarketplaceDatabase {
  const now = new Date().toISOString();
  return {
    nextIds: {
      user: 2,
      category: 7,
      product: 7,
      cartItem: 1,
      order: 1,
      orderItem: 1,
      payment: 1,
    },
    users: [
      {
        id: 1,
        name: 'Maya Krishnan',
        email: 'maya.archive@reuseai.local',
        passwordHash: '',
        role: 'seller',
        isActive: false,
        createdAt: now,
      },
    ],
    categories: [
      { id: 1, name: 'Electronics' },
      { id: 2, name: 'Books' },
      { id: 3, name: 'Furniture' },
      { id: 4, name: 'Fashion' },
      { id: 5, name: 'Sports' },
      { id: 6, name: 'Home & Living' },
    ],
    products: [
      {
        id: 1,
        title: 'Studio Wireless Over-Ear Headphones',
        description:
          'Brushed aluminum and matte charcoal wireless headphones with clean leatherette ear cushions, USB-C charging cable, and crisp neutral sound profile.',
        price: 6850,
        condition: 'Like New',
        status: 'available',
        sellerId: 1,
        categoryId: 1,
        imageUrl: '/src/assets/images/product_vintage_headphones_1796628933230.jpg',
        co2SavedKg: 14.5,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
      },
      {
        id: 2,
        title: 'Scandinavian Solid Oak & Woven Cane Chair',
        description:
          'Handcrafted solid oak armchair with intact natural cane webbing. Gently used in a sunlit study for 14 months with zero structural wobble.',
        price: 11400,
        condition: 'Good',
        status: 'available',
        sellerId: 1,
        categoryId: 3,
        imageUrl: '/src/assets/images/product_oak_desk_chair_1796628933570.jpg',
        co2SavedKg: 42.0,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
      },
      {
        id: 3,
        title: 'Classic 35mm Film SLR Camera + 50mm Lens',
        description:
          'Mechanical 35mm film body in tested working order with crisp shutter speeds, clean viewfinder, original 50mm prime lens, and full-grain leather strap.',
        price: 18900,
        condition: 'Good',
        status: 'available',
        sellerId: 1,
        categoryId: 1,
        imageUrl: '/src/assets/images/product_film_camera_1796628934542.jpg',
        co2SavedKg: 21.0,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3).toISOString(),
      },
      {
        id: 4,
        title: 'Architecture Hardcover Quartet & Sage Pitcher',
        description:
          'Four cloth-bound design and architecture monographs paired with a matte sage stoneware table pitcher. Crisp unmarked pages throughout.',
        price: 2950,
        condition: 'Like New',
        status: 'available',
        sellerId: 1,
        categoryId: 2,
        imageUrl: '/src/assets/images/product_ceramic_books_set_1796628935523.jpg',
        co2SavedKg: 8.2,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
      },
      {
        id: 5,
        title: 'Merino Wool Overshirt — Olive Charcoal',
        description:
          'Mid-weight structured merino overshirt in size M. Worn twice, freshly dry-cleaned, horn buttons intact, ideal for transitional weather.',
        price: 3400,
        condition: 'Like New',
        status: 'available',
        sellerId: 1,
        categoryId: 4,
        imageUrl: null,
        co2SavedKg: 11.8,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
      },
      {
        id: 6,
        title: 'Cork & Natural Rubber Alignment Yoga Mat',
        description:
          'High-density 5mm cork-top yoga mat with cotton carry strap. Sanitized and lightly used indoors only; great grip without synthetic odor.',
        price: 1850,
        condition: 'Good',
        status: 'available',
        sellerId: 1,
        categoryId: 5,
        imageUrl: null,
        co2SavedKg: 6.4,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
      },
    ],
    cartItems: [],
    orders: [],
    orderItems: [],
    payments: [],
  };
}

let cachedDb: MarketplaceDatabase | null = null;

export function loadDatabase(): MarketplaceDatabase {
  if (cachedDb) return cachedDb;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    saveDatabase(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as MarketplaceDatabase;
    cachedDb = parsed;
    return parsed;
  } catch {
    const fallback = createInitialDatabase();
    saveDatabase(fallback);
    return fallback;
  }
}

export function saveDatabase(db: MarketplaceDatabase): void {
  cachedDb = db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}
