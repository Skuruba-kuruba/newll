const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});
const path = require('path');

// Serve static files
app.use(express.static(__dirname));

// Open index.html when root URL is accessed
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ─── In-memory store ───────────────────────────────────────────────────────
let siteStatus = { online: true, toggledAt: new Date().toISOString() };

const PRODUCTS = [
  { id: 1, name: 'Wireless Earbuds',  price: 2499, category: 'Electronics',  emoji: '🎧', stock: 50 },
  { id: 2, name: 'Running Shoes',     price: 1899, category: 'Footwear',      emoji: '👟', stock: 30 },
  { id: 3, name: 'Yoga Mat',          price: 799,  category: 'Fitness',       emoji: '🧘', stock: 100 },
  { id: 4, name: 'Coffee Mug',        price: 349,  category: 'Kitchen',       emoji: '☕', stock: 200 },
  { id: 5, name: 'Notebook Set',      price: 249,  category: 'Stationery',    emoji: '📓', stock: 150 },
  { id: 6, name: 'Smart Watch',       price: 5499, category: 'Electronics',   emoji: '⌚', stock: 25 },
];

let orders = [];
let orderCounter = 1;

// ─── Helpers ───────────────────────────────────────────────────────────────
function now() { return new Date(); }
function minutesAgo(m) { return new Date(Date.now() - m * 60 * 1000); }
function generateOrderId() { return 'ORD-' + String(orderCounter++).padStart(4, '0'); }

function ordersInWindow(minutesBack) {
  const cutoff = minutesAgo(minutesBack);
  return orders.filter(o => new Date(o.createdAt) >= cutoff);
}

function slotBreakdown(totalMinutes, slotMinutes) {
  const numSlots = totalMinutes / slotMinutes;
  return Array.from({ length: numSlots }, (_, i) => {
    const slotStart = minutesAgo(slotMinutes * (i + 1));
    const slotEnd   = minutesAgo(slotMinutes * i);
    const count = orders.filter(o => {
      const t = new Date(o.createdAt);
      return t >= slotStart && t < slotEnd;
    }).length;
    return {
      slot: i + 1,
      label: `T-${slotMinutes * (i + 1)}min to T-${slotMinutes * i}min`,
      from: slotStart.toISOString(),
      to:   slotEnd.toISOString(),
      count,
    };
  });
}

// ─── Middleware: site status guard ─────────────────────────────────────────
function requireSiteOnline(req, res, next) {
  if (!siteStatus.online) {
    return res.status(503).json({
      error: 'SERVICE_UNAVAILABLE',
      message: 'Site is currently offline for maintenance.',
      toggledAt: siteStatus.toggledAt,
    });
  }
  next();
}

// ─── Routes ────────────────────────────────────────────────────────────────

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: now().toISOString() });
});

// ── Site status ─────────────────────────────────────────────────────────────
// GET  /api/site/status
app.get('/api/site/status', (req, res) => {
  res.json({
    online: siteStatus.online,
    toggledAt: siteStatus.toggledAt,
    totalOrders: orders.length,
  });
});

// POST /api/site/toggle   body: { online: true|false }
app.post('/api/site/toggle', (req, res) => {
  const { online } = req.body;
  if (typeof online !== 'boolean') {
    return res.status(400).json({ error: 'INVALID_BODY', message: '`online` must be a boolean.' });
  }
  siteStatus = { online, toggledAt: now().toISOString() };
  res.json({ message: `Site is now ${online ? 'online' : 'offline'}.`, ...siteStatus });
});

// ── Products ────────────────────────────────────────────────────────────────
// GET /api/products
app.get('/api/products', requireSiteOnline, (req, res) => {
  const { category } = req.query;
  let list = PRODUCTS;
  if (category) list = list.filter(p => p.category.toLowerCase() === category.toLowerCase());
  res.json({ count: list.length, products: list });
});

// GET /api/products/:id
app.get('/api/products/:id', requireSiteOnline, (req, res) => {
  const product = PRODUCTS.find(p => p.id === parseInt(req.params.id));
  if (!product) return res.status(404).json({ error: 'NOT_FOUND', message: 'Product not found.' });
  res.json(product);
});

// ── Orders ──────────────────────────────────────────────────────────────────
// POST /api/orders
app.post('/api/orders', requireSiteOnline, (req, res) => {
  const { items } = req.body; // [{ productId, quantity }]
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'INVALID_BODY', message: '`items` array is required.' });
  }

  let total = 0;
  const lineItems = [];

  for (const item of items) {
    const product = PRODUCTS.find(p => p.id === item.productId);
    if (!product) {
      return res.status(400).json({ error: 'PRODUCT_NOT_FOUND', message: `Product ${item.productId} not found.` });
    }
    const qty = parseInt(item.quantity) || 1;
    total += product.price * qty;
    lineItems.push({ productId: product.id, name: product.name, quantity: qty, unitPrice: product.price, subtotal: product.price * qty });
  }

  const order = {
    id: generateOrderId(),
    items: lineItems,
    totalAmount: total,
    status: 'completed',
    createdAt: now().toISOString(),
  };

  orders.push(order);
  res.status(201).json(order);
});

// GET /api/orders
app.get('/api/orders', (req, res) => {
  const { status, limit = 50, offset = 0 } = req.query;
  let list = [...orders].reverse();
  if (status) list = list.filter(o => o.status === status);
  const paginated = list.slice(parseInt(offset), parseInt(offset) + parseInt(limit));
  res.json({ total: list.length, limit: parseInt(limit), offset: parseInt(offset), orders: paginated });
});

// GET /api/orders/:id
app.get('/api/orders/:id', (req, res) => {
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'NOT_FOUND', message: 'Order not found.' });
  res.json(order);
});

// DELETE /api/orders  (reset for testing)
app.delete('/api/orders', (req, res) => {
  const count = orders.length;
  orders = [];
  orderCounter = 1;
  res.json({ message: `Deleted ${count} orders. Counter reset.` });
});

// ── Monitor ─────────────────────────────────────────────────────────────────
// GET /api/monitor/summary
app.get('/api/monitor/summary', (req, res) => {
  const w1h  = ordersInWindow(60);
  const w6h  = ordersInWindow(360);
  const w12h = ordersInWindow(720);
  res.json({
    timestamp: now().toISOString(),
    windows: {
      '1hr':  { count: w1h.length,  fromMinutesAgo: 60,  orders: w1h.map(o => o.id) },
      '6hr':  { count: w6h.length,  fromMinutesAgo: 360, orders: w6h.map(o => o.id) },
      '12hr': { count: w12h.length, fromMinutesAgo: 720, orders: w12h.map(o => o.id) },
    },
  });
});

// GET /api/monitor/1hr   — 10-min slots
app.get('/api/monitor/1hr', (req, res) => {
  res.json({
    window: '1hr',
    totalMinutes: 60,
    slotMinutes: 10,
    totalCount: ordersInWindow(60).length,
    slots: slotBreakdown(60, 10),
  });
});

// GET /api/monitor/6hr   — 30-min slots
app.get('/api/monitor/6hr', (req, res) => {
  res.json({
    window: '6hr',
    totalMinutes: 360,
    slotMinutes: 30,
    totalCount: ordersInWindow(360).length,
    slots: slotBreakdown(360, 30),
  });
});

// GET /api/monitor/12hr  — 60-min slots
app.get('/api/monitor/12hr', (req, res) => {
  res.json({
    window: '12hr',
    totalMinutes: 720,
    slotMinutes: 60,
    totalCount: ordersInWindow(720).length,
    slots: slotBreakdown(720, 60),
  });
});

// ─── Start ─────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅  ShopLab API running at http://localhost:${PORT}`);
  console.log(`   Health:  GET  http://localhost:${PORT}/health`);
  console.log(`   Status:  GET  http://localhost:${PORT}/api/site/status`);
  console.log(`   Toggle:  POST http://localhost:${PORT}/api/site/toggle`);
  console.log(`   Monitor: GET  http://localhost:${PORT}/api/monitor/summary\n`);
});
