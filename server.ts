import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { createAccessToken, hashPassword, verifyAccessToken, verifyPassword } from './server/auth.ts';
import { analyzeListingWithGemini, smartSearchWithGemini } from './server/gemini.ts';
import { loadDatabase, saveDatabase } from './server/store.ts';
import type { StoredProduct, StoredUser } from './server/store.ts';
import type { OrderStatus, Product, ProductCondition } from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_CONDITIONS = new Set<ProductCondition>(['New', 'Like New', 'Good', 'Fair']);
const ALLOWED_ORDER_STATUSES = new Set<OrderStatus>(['demo_confirmed', 'preparing', 'shipped', 'delivered']);
const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
}

function toProductView(product: StoredProduct): Product {
  const db = loadDatabase();
  const seller = db.users.find((u) => u.id === product.sellerId);
  const category = db.categories.find((c) => c.id === product.categoryId);
  return {
    id: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    condition: product.condition,
    status: product.status,
    sellerId: product.sellerId,
    sellerName: seller?.name || 'Community Seller',
    categoryId: product.categoryId,
    categoryName: category?.name || 'Other',
    imageUrl: product.imageUrl,
    co2SavedKg: product.co2SavedKg ?? 5.0,
    createdAt: product.createdAt,
  };
}

function verifyImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function saveBase64Image(base64Data: string, mimeType: string): string {
  const ext = ALLOWED_MIME[mimeType];
  if (!ext) {
    throw new Error('Only JPG, PNG, and WEBP images are allowed.');
  }
  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0) {
    throw new Error('The uploaded image is empty.');
  }
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('Image size must be 5 MB or less.');
  }
  if (!verifyImageMagicBytes(buffer, mimeType)) {
    throw new Error('Invalid or corrupted image file.');
  }
  const filename = `${crypto.randomUUID().replaceAll('-', '')}${ext}`;
  const resolved = path.resolve(UPLOAD_DIR, filename);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid file path.');
  }
  fs.writeFileSync(resolved, buffer);
  return `/uploads/${filename}`;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const userId = verifyAccessToken(token);
  if (!userId) {
    res.status(401).json({ detail: 'Invalid or expired session. Please log in again.' });
    return;
  }
  const db = loadDatabase();
  const user = db.users.find((u) => u.id === userId && u.isActive);
  if (!user) {
    res.status(401).json({ detail: 'Account not found or inactive.' });
    return;
  }
  req.currentUser = user;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '8mb' }));
  app.use('/uploads', express.static(UPLOAD_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'healthy', service: 'ReUse AI API' });
  });

  // AUTH
  app.post('/api/auth/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ detail: 'Name must be between 2 and 100 characters.' });
      return;
    }
    if (!email.includes('@') || email.length < 5 || email.length > 255) {
      res.status(400).json({ detail: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ detail: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const db = loadDatabase();
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ detail: 'Email is already registered.' });
      return;
    }

    const newUser: StoredUser = {
      id: db.nextIds.user++,
      name,
      email,
      passwordHash: hashPassword(password),
      role: 'member',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDatabase(db);

    const token = createAccessToken(newUser.id);
    res.status(201).json({
      accessToken: token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        createdAt: newUser.createdAt,
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const db = loadDatabase();
    const user = db.users.find((u) => u.email === email);
    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ detail: 'Invalid email or password.' });
      return;
    }

    const token = createAccessToken(user.id);
    res.json({
      accessToken: token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const u = req.currentUser!;
    res.json({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    });
  });

  // CATEGORIES & MARKETPLACE
  app.get('/api/categories', (_req, res) => {
    const db = loadDatabase();
    res.json([...db.categories].sort((a, b) => a.name.localeCompare(b.name)));
  });

  app.get('/api/products', (_req, res) => {
    const db = loadDatabase();
    const available = db.products
      .filter((p) => p.status === 'available')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toProductView);
    res.json(available);
  });

  app.get('/api/my-products', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const mine = db.products
      .filter((p) => p.sellerId === req.currentUser!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toProductView);
    res.json(mine);
  });

  app.post('/api/products', requireAuth, (req: AuthedRequest, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const price = Number(req.body?.price);
    const condition = req.body?.condition as ProductCondition;
    const categoryId = Number(req.body?.categoryId);
    const co2SavedKg = Math.max(0.5, Number(req.body?.co2SavedKg) || 6.5);

    if (title.length < 3 || title.length > 150) {
      res.status(400).json({ detail: 'Title must be between 3 and 150 characters.' });
      return;
    }
    if (description.length < 10 || description.length > 2000) {
      res.status(400).json({ detail: 'Description must be between 10 and 2000 characters.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({ detail: 'Price must be greater than zero.' });
      return;
    }
    if (!ALLOWED_CONDITIONS.has(condition)) {
      res.status(400).json({ detail: 'Invalid condition selected.' });
      return;
    }

    const db = loadDatabase();
    const category = db.categories.find((c) => c.id === categoryId);
    if (!category) {
      res.status(404).json({ detail: 'Category not found.' });
      return;
    }

    let imageUrl: string | null = null;
    if (req.body?.imageBase64 && req.body?.imageMimeType) {
      try {
        imageUrl = saveBase64Image(String(req.body.imageBase64), String(req.body.imageMimeType));
      } catch (err) {
        res.status(400).json({ detail: err instanceof Error ? err.message : 'Invalid image upload.' });
        return;
      }
    }

    const newProduct: StoredProduct = {
      id: db.nextIds.product++,
      title,
      description,
      price: Math.round(price * 100) / 100,
      condition,
      status: 'available',
      sellerId: req.currentUser!.id,
      categoryId: category.id,
      imageUrl,
      co2SavedKg: Number(co2SavedKg.toFixed(1)),
      createdAt: new Date().toISOString(),
    };
    db.products.push(newProduct);
    saveDatabase(db);

    res.status(201).json(toProductView(newProduct));
  });

  app.put('/api/products/:id', requireAuth, (req: AuthedRequest, res) => {
    const productId = Number(req.params.id);
    const db = loadDatabase();
    const product = db.products.find((p) => p.id === productId && p.sellerId === req.currentUser!.id);
    if (!product) {
      res.status(404).json({ detail: 'Product not found or you are not the seller.' });
      return;
    }
    if (product.status !== 'available') {
      res.status(400).json({ detail: 'Sold products cannot be edited.' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const price = Number(req.body?.price);
    const condition = req.body?.condition as ProductCondition;
    const categoryId = Number(req.body?.categoryId);

    if (title.length < 3 || title.length > 150) {
      res.status(400).json({ detail: 'Title must be between 3 and 150 characters.' });
      return;
    }
    if (description.length < 10 || description.length > 2000) {
      res.status(400).json({ detail: 'Description must be between 10 and 2000 characters.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({ detail: 'Price must be greater than zero.' });
      return;
    }
    if (!ALLOWED_CONDITIONS.has(condition)) {
      res.status(400).json({ detail: 'Invalid condition selected.' });
      return;
    }
    if (!db.categories.some((c) => c.id === categoryId)) {
      res.status(404).json({ detail: 'Category not found.' });
      return;
    }

    if (req.body?.imageBase64 && req.body?.imageMimeType) {
      try {
        product.imageUrl = saveBase64Image(String(req.body.imageBase64), String(req.body.imageMimeType));
      } catch (err) {
        res.status(400).json({ detail: err instanceof Error ? err.message : 'Invalid image upload.' });
        return;
      }
    }

    product.title = title;
    product.description = description;
    product.price = Math.round(price * 100) / 100;
    product.condition = condition;
    product.categoryId = categoryId;
    saveDatabase(db);

    res.json(toProductView(product));
  });

  app.delete('/api/products/:id', requireAuth, (req: AuthedRequest, res) => {
    const productId = Number(req.params.id);
    const db = loadDatabase();
    const index = db.products.findIndex((p) => p.id === productId && p.sellerId === req.currentUser!.id);
    if (index === -1) {
      res.status(404).json({ detail: 'Product not found or you are not the seller.' });
      return;
    }
    if (db.products[index].status !== 'available') {
      res.status(400).json({ detail: 'Sold listings cannot be deleted because they belong to order history.' });
      return;
    }
    db.products.splice(index, 1);
    db.cartItems = db.cartItems.filter((ci) => ci.productId !== productId);
    saveDatabase(db);
    res.json({ message: 'Listing deleted.' });
  });

  // CART
  app.get('/api/cart', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const userCart = db.cartItems.filter((ci) => ci.userId === req.currentUser!.id);
    const items = [];
    let total = 0;
    let totalCo2SavedKg = 0;

    for (const ci of userCart) {
      const product = db.products.find((p) => p.id === ci.productId);
      if (!product || product.status !== 'available') continue;
      const seller = db.users.find((u) => u.id === product.sellerId);
      const category = db.categories.find((c) => c.id === product.categoryId);
      const lineTotal = Math.round(product.price * ci.quantity * 100) / 100;
      total += lineTotal;
      totalCo2SavedKg += (product.co2SavedKg || 5) * ci.quantity;
      items.push({
        cartItemId: ci.id,
        productId: product.id,
        title: product.title,
        price: product.price,
        quantity: ci.quantity,
        lineTotal,
        sellerId: product.sellerId,
        sellerName: seller?.name || 'Community Seller',
        categoryName: category?.name || 'Other',
        condition: product.condition,
        imageUrl: product.imageUrl,
        co2SavedKg: product.co2SavedKg || 5,
      });
    }

    res.json({
      items,
      itemCount: items.length,
      total: Math.round(total * 100) / 100,
      totalCo2SavedKg: Number(totalCo2SavedKg.toFixed(1)),
    });
  });

  app.post('/api/cart/:productId', requireAuth, (req: AuthedRequest, res) => {
    const productId = Number(req.params.productId);
    const db = loadDatabase();
    const product = db.products.find((p) => p.id === productId && p.status === 'available');
    if (!product) {
      res.status(404).json({ detail: 'Product is no longer available.' });
      return;
    }
    if (product.sellerId === req.currentUser!.id) {
      res.status(400).json({ detail: 'You cannot add your own listing to your cart.' });
      return;
    }
    const existing = db.cartItems.find((ci) => ci.userId === req.currentUser!.id && ci.productId === productId);
    if (existing) {
      res.json({ message: 'Item is already in your cart.' });
      return;
    }
    db.cartItems.push({
      id: db.nextIds.cartItem++,
      userId: req.currentUser!.id,
      productId,
      quantity: 1,
    });
    saveDatabase(db);
    res.status(201).json({ message: 'Added to cart.' });
  });

  app.delete('/api/cart/:productId', requireAuth, (req: AuthedRequest, res) => {
    const productId = Number(req.params.productId);
    const db = loadDatabase();
    const before = db.cartItems.length;
    db.cartItems = db.cartItems.filter(
      (ci) => !(ci.userId === req.currentUser!.id && ci.productId === productId)
    );
    if (db.cartItems.length === before) {
      res.status(404).json({ detail: 'Cart item not found.' });
      return;
    }
    saveDatabase(db);
    res.json({ message: 'Removed from cart.' });
  });

  // MULTI-SELLER CHECKOUT
  app.post('/api/checkout', requireAuth, (req: AuthedRequest, res) => {
    const shippingName = typeof req.body?.shippingName === 'string' ? req.body.shippingName.trim() : req.currentUser!.name;
    const shippingAddress = typeof req.body?.shippingAddress === 'string' ? req.body.shippingAddress.trim() : '';
    const shippingCity = typeof req.body?.shippingCity === 'string' ? req.body.shippingCity.trim() : '';
    const paymentMethod = typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod.trim() : 'demo_cod';

    if (shippingName.length < 2 || shippingAddress.length < 5 || shippingCity.length < 2) {
      res.status(400).json({ detail: 'Please provide your delivery name, street address, and city.' });
      return;
    }

    const db = loadDatabase();
    const userCart = db.cartItems.filter((ci) => ci.userId === req.currentUser!.id);
    if (userCart.length === 0) {
      res.status(400).json({ detail: 'Your cart is empty.' });
      return;
    }

    const matchedProducts: Array<{ cartId: number; product: StoredProduct; quantity: number }> = [];
    for (const ci of userCart) {
      const product = db.products.find((p) => p.id === ci.productId);
      if (!product || product.status !== 'available') {
        res.status(409).json({ detail: 'One or more items in your cart are no longer available.' });
        return;
      }
      if (product.sellerId === req.currentUser!.id) {
        res.status(400).json({ detail: 'Your cart contains your own product.' });
        return;
      }
      matchedProducts.push({ cartId: ci.id, product, quantity: ci.quantity });
    }

    const totalAmount = matchedProducts.reduce(
      (acc, entry) => Math.round((acc + entry.product.price * entry.quantity) * 100) / 100,
      0
    );

    const newOrder = {
      id: db.nextIds.order++,
      buyerId: req.currentUser!.id,
      shippingName,
      shippingAddress,
      shippingCity,
      totalAmount,
      status: 'demo_confirmed' as OrderStatus,
      createdAt: new Date().toISOString(),
    };
    db.orders.push(newOrder);

    for (const entry of matchedProducts) {
      db.orderItems.push({
        id: db.nextIds.orderItem++,
        orderId: newOrder.id,
        productId: entry.product.id,
        sellerId: entry.product.sellerId,
        titleSnapshot: entry.product.title,
        imageUrlSnapshot: entry.product.imageUrl,
        quantity: entry.quantity,
        unitPrice: entry.product.price,
      });
      entry.product.status = 'sold';
    }

    const cartIdsToRemove = new Set(matchedProducts.map((e) => e.cartId));
    db.cartItems = db.cartItems.filter((ci) => !cartIdsToRemove.has(ci.id));

    const payment = {
      id: db.nextIds.payment++,
      orderId: newOrder.id,
      amount: totalAmount,
      paymentMethod: paymentMethod || 'demo_cod',
      status: 'simulated_success',
      createdAt: new Date().toISOString(),
    };
    db.payments.push(payment);
    saveDatabase(db);

    res.status(201).json({
      message: 'Order placed successfully. Demo checkout completed with no real charge.',
      orderId: newOrder.id,
      totalAmount,
      orderStatus: newOrder.status,
      paymentStatus: payment.status,
    });
  });

  // BUYER ORDERS & SELLER SALES
  app.get('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const myOrders = db.orders
      .filter((o) => o.buyerId === req.currentUser!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const views = myOrders.map((o) => {
      const items = db.orderItems
        .filter((oi) => oi.orderId === o.id)
        .map((oi) => {
          const seller = db.users.find((u) => u.id === oi.sellerId);
          return {
            productId: oi.productId,
            title: oi.titleSnapshot,
            quantity: oi.quantity,
            unitPrice: oi.unitPrice,
            sellerId: oi.sellerId,
            sellerName: seller?.name || 'Community Seller',
            imageUrl: oi.imageUrlSnapshot,
          };
        });
      const payment = db.payments.find((p) => p.orderId === o.id);
      return {
        orderId: o.id,
        buyerId: o.buyerId,
        buyerName: req.currentUser!.name,
        shippingName: o.shippingName,
        shippingAddress: o.shippingAddress,
        shippingCity: o.shippingCity,
        totalAmount: o.totalAmount,
        status: o.status,
        paymentStatus: payment?.status || 'not_recorded',
        paymentMethod: payment?.paymentMethod || 'demo',
        createdAt: o.createdAt,
        items,
      };
    });

    res.json(views);
  });

  app.get('/api/my-sales', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDatabase();
    const sellerOrderIds = new Set(
      db.orderItems.filter((oi) => oi.sellerId === req.currentUser!.id).map((oi) => oi.orderId)
    );
    const salesOrders = db.orders
      .filter((o) => sellerOrderIds.has(o.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const views = salesOrders.map((o) => {
      const buyer = db.users.find((u) => u.id === o.buyerId);
      const items = db.orderItems
        .filter((oi) => oi.orderId === o.id && oi.sellerId === req.currentUser!.id)
        .map((oi) => ({
          productId: oi.productId,
          title: oi.titleSnapshot,
          quantity: oi.quantity,
          unitPrice: oi.unitPrice,
          sellerId: oi.sellerId,
          sellerName: req.currentUser!.name,
          imageUrl: oi.imageUrlSnapshot,
        }));
      const payment = db.payments.find((p) => p.orderId === o.id);
      return {
        orderId: o.id,
        buyerId: o.buyerId,
        buyerName: buyer?.name || o.shippingName,
        shippingName: o.shippingName,
        shippingAddress: o.shippingAddress,
        shippingCity: o.shippingCity,
        totalAmount: items.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0),
        status: o.status,
        paymentStatus: payment?.status || 'not_recorded',
        paymentMethod: payment?.paymentMethod || 'demo',
        createdAt: o.createdAt,
        items,
      };
    });

    res.json(views);
  });

  app.patch('/api/orders/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const orderId = Number(req.params.id);
    const nextStatus = req.body?.status as OrderStatus;
    if (!ALLOWED_ORDER_STATUSES.has(nextStatus)) {
      res.status(400).json({ detail: 'Invalid order status.' });
      return;
    }
    const db = loadDatabase();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ detail: 'Order not found.' });
      return;
    }
    const isSellerInOrder = db.orderItems.some(
      (oi) => oi.orderId === orderId && oi.sellerId === req.currentUser!.id
    );
    if (!isSellerInOrder) {
      res.status(403).json({ detail: 'Only the seller of items in this order can update fulfillment.' });
      return;
    }
    order.status = nextStatus;
    saveDatabase(db);
    res.json({ orderId: order.id, status: order.status });
  });

  // GEMINI AI ROUTES
  app.post('/api/ai/analyze-listing', requireAuth, async (req: AuthedRequest, res) => {
    const notes = typeof req.body?.notes === 'string' ? req.body.notes : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
    const imageMimeType = typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : undefined;

    if (!notes.trim() && !imageBase64) {
      res.status(400).json({ detail: 'Provide a product photo or short notes for AI analysis.' });
      return;
    }

    const db = loadDatabase();
    const categories = db.categories.map((c) => c.name);

    try {
      const cleanBase64 = imageBase64 && imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const suggestion = await analyzeListingWithGemini({
        notes,
        imageBase64: cleanBase64,
        mimeType: imageMimeType,
        categories,
      });
      res.json(suggestion);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze listing with Gemini.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ detail: message });
    }
  });

  app.post('/api/ai/smart-search', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (query.length < 2 || query.length > 200) {
      res.status(400).json({ detail: 'Please enter a search query (2 to 200 characters).' });
      return;
    }

    const db = loadDatabase();
    const available = db.products.filter((p) => p.status === 'available').map(toProductView);

    try {
      const matches = await smartSearchWithGemini(query, available);
      res.json({ matches });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to run AI smart search.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ detail: message });
    }
  });

  // VITE DEV / STATIC DIST
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReUse AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ReUse AI server:', err);
  process.exit(1);
});
