const express = require('express');
const fsSync = require('fs');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const app = express.Router();
const siteRoot = __dirname;
const envFile = path.join(siteRoot, '.env');
const dataDir = path.resolve(process.env.DATA_DIR || path.join(siteRoot, 'data'));
const orderFile = path.join(dataDir, 'orders.jsonl');
let dbPool;

function loadEnvFile() {
  if (!fsSync.existsSync(envFile)) return;

  const rows = fsSync.readFileSync(envFile, 'utf8').split(/\r?\n/);
  rows.forEach((row) => {
    const line = row.trim();
    if (!line || line.startsWith('#')) return;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) return;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && !process.env[key]) {
      process.env[key] = value;
    }
  });
}

loadEnvFile();

const port = Number(process.env.PORT || 3000);

app.use(express.json({
  limit: '128kb',
  verify(req, res, buffer) {
    req.rawBody = buffer;
  }
}));
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

function clean(value, max = 1000) {
  return String(value || '').trim().slice(0, max);
}

function parseMoney(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount * 100) / 100) : 0;
}

function generateId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
}

function toMysqlDate(value) {
  return new Date(value).toISOString().slice(0, 19).replace('T', ' ');
}

// Checkout totals must come from the server catalog, never from editable form fields.
const SHOP_CATALOG_PRICES = new Map([
  ['Best Seller Set', 72],
  ['Gold Box Set', 34],
  ['Hard Case Set', 225],
  ['Black Box Set', 102],
  ['Large-logo Carbon Box Set', 225],
  ['Professional Large-logo Paddle', 84],
  ['Professional Foam Paddle', 84],
  ['Advanced Carbon Paddle', 31],
  ['Advanced Carbon Paddle - Black White', 31],
  ['Advanced Carbon Paddle - Black Green', 31],
  ['Advanced Carbon Paddle - Black Gradient', 31],
  ['Advanced Carbon Paddle - Red Gradient', 31],
  ['Advanced Carbon Paddle - Brown Black', 31],
  ['Advanced Carbon Paddle - Red Black', 31],
  ['Beginner Fiberglass Paddle', 15],
  ['Beginner Fiberglass Paddle - Black', 15],
  ['Beginner Fiberglass Paddle - Blue', 15],
  ['Beginner Fiberglass Paddle - Green', 15],
  ['Beginner Fiberglass Paddle - Orange', 15],
  ['Beginner Fiberglass Paddle - Red', 15],
  ['Basic Ball Bag', 6],
  ['Single Paddle Cover', 6],
  ['Black Pickleball Sling Bag', 16.9],
  ['Cream Pickleball Sling Bag', 16.9],
  ['Logo Injection Ball', 1],
  ['Logo Rotomolded Ball', 2],
  ['Green Steel Frame Net', 1020],
  ['Black Mobile Net', 134]
]);

const PAYPAL_HOSTED_PRODUCTS = new Set([
  'Best Seller Set',
  'Gold Box Set',
  'Hard Case Set',
  'Black Box Set',
  'Large-logo Carbon Box Set'
  , 'Beginner Fiberglass Paddle - Black'
  , 'Beginner Fiberglass Paddle - Blue'
  , 'Beginner Fiberglass Paddle - Green'
  , 'Beginner Fiberglass Paddle - Orange'
  , 'Beginner Fiberglass Paddle - Red'
  , 'Advanced Carbon Paddle - Black White'
  , 'Advanced Carbon Paddle - Black Green'
  , 'Advanced Carbon Paddle - Black Gradient'
  , 'Advanced Carbon Paddle - Red Gradient'
  , 'Advanced Carbon Paddle - Brown Black'
  , 'Advanced Carbon Paddle - Red Black'
  , 'Professional Large-logo Paddle'
  , 'Professional Foam Paddle'
  , 'Basic Ball Bag'
  , 'Single Paddle Cover'
  , 'Black Pickleball Sling Bag'
  , 'Cream Pickleball Sling Bag'
  , 'Logo Injection Ball'
  , 'Logo Rotomolded Ball'
  , 'Green Steel Frame Net'
  , 'Black Mobile Net'
]);

function validateShopCheckout(body) {
  const itemName = clean(body.itemName, 180);
  const quantity = Math.max(1, Math.min(5000, Math.round(Number(body.quantity || 1))));
  const unitPrice = SHOP_CATALOG_PRICES.get(itemName) || 0;
  const country = clean(body.country, 120);
  const email = clean(body.email, 160);
  const name = clean(body.name, 120);
  const phone = clean(body.phone, 120);
  const address = clean(body.address, 320);
  const notes = clean(body.notes, 1200);

  if (!itemName) throw new Error('Product is required.');
  if (!unitPrice) throw new Error('This product is not available for checkout.');
  if (PAYPAL_HOSTED_PRODUCTS.has(itemName) && quantity !== 1) {
    throw new Error('The PayPal hosted button currently supports one item per payment.');
  }
  if (name.length < 2) throw new Error('Please enter your full name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('A valid email is required.');
  if (!/^[0-9+() .-]{7,24}$/.test(phone)) throw new Error('A valid phone number is required.');
  if (country.length < 2) throw new Error('Country is required.');
  if (address.length < 8) throw new Error('Please enter a complete shipping address.');

  const subtotal = parseMoney(unitPrice * quantity);
  const usesHostedPayPalButton = PAYPAL_HOSTED_PRODUCTS.has(itemName);
  return {
    id: generateId('shop_order'),
    createdAt: new Date().toISOString(),
    status: usesHostedPayPalButton ? 'pending_payment' : 'pending',
    siteType: 'shop',
    orderFlow: 'shop_checkout',
    currency: 'USD',
    itemName,
    quantity: String(quantity),
    unitPrice,
    items: [{ name: itemName, quantity, unitPrice, lineTotal: subtotal }],
    subtotal,
    shipping: 0,
    tax: 0,
    total: subtotal,
    targetMarket: country,
    company: '',
    buyerType: 'consumer',
    expectedTimeline: '',
    packagingNeeds: '',
    customer: { name, email, phone, country, address },
    settlement: {
      type: 'manual_order_confirmation',
      payee: 'Guangdong Juxinying Composite Materials Technology Co Ltd',
      note: 'Payment is confirmed manually after order review. Delivery and tax are confirmed with the customer before payment.'
    },
    payment: {
      method: usesHostedPayPalButton ? 'PayPal' : 'manual',
      provider: usesHostedPayPalButton ? 'PayPal Hosted Button' : 'Manual confirmation',
      status: 'awaiting_confirmation',
      mode: usesHostedPayPalButton ? 'hosted' : 'offline'
    },
    notes
  };
}

function buildShopCheckoutRedirect(order) {
  const isHostedPayPal = order.payment?.provider === 'PayPal Hosted Button';
  return {
    type: isHostedPayPal ? 'paypal-hosted-button' : 'manual-confirmation',
    url: `/shop/payment.html?order=${encodeURIComponent(order.id)}`,
    message: isHostedPayPal
      ? 'Your order is recorded. Continue to PayPal to complete payment.'
      : 'Your order is recorded. Our team will confirm availability, shipping, and payment instructions by email.'
  };
}

function publicOrder(order) {
  if (!order) return null;
  // Orders created before the PayPal Hosted Button rollout may still carry the
  // old manual marker. Best Seller Set has one unambiguous payment route, so
  // expose that route consistently when the order is reopened.
  const isHostedPayPal = PAYPAL_HOSTED_PRODUCTS.has(order.itemName);
  return {
    id: order.id,
    status: order.status,
    currency: order.currency,
    itemName: order.itemName,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    subtotal: order.subtotal,
    shipping: order.shipping,
    tax: order.tax,
    total: order.total,
    payment: order.payment ? {
      method: isHostedPayPal ? 'PayPal' : order.payment.method,
      provider: isHostedPayPal ? 'PayPal Hosted Button' : order.payment.provider,
      status: order.payment.status,
      mode: isHostedPayPal ? 'hosted' : order.payment.mode
    } : null,
    customerEmail: order.customer?.email || ''
  };
}

async function readOrderById(id) {
  const safeId = clean(id, 100);
  const pool = await getDbPool();
  if (pool) {
    const [rows] = await pool.execute('SELECT raw_json FROM orders WHERE id = ? LIMIT 1', [safeId]);
    return rows[0] ? JSON.parse(rows[0].raw_json) : null;
  }
  try {
    const raw = await fs.readFile(orderFile, 'utf8');
    const rows = raw.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
    return rows.reverse().find((row) => row.id === safeId) || null;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function updateOrderInDatabase(order) {
  const pool = await getDbPool();
  if (!pool) return false;
  await pool.execute(
    `UPDATE orders SET status = ?, payment_method = ?, payment_provider = ?, payment_status = ?, raw_json = ? WHERE id = ?`,
    [order.status, order.payment?.method || null, order.payment?.provider || null, order.payment?.status || null, JSON.stringify(order), order.id]
  );
  return true;
}

async function sendPaymentConfirmationEmail(order) {
  const { EMAIL_ENABLED, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (String(EMAIL_ENABLED).toLowerCase() !== 'true' || !SMTP_HOST || !SMTP_USER || !SMTP_PASS || !order.customer?.email) return false;

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 465),
    secure: String(SMTP_PORT || '465') === '465',
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
  await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to: order.customer.email,
    subject: `Payment confirmed - ACE PICK order ${order.id}`,
    text: [
      `Hi ${order.customer.name || 'there'},`,
      '',
      'Your payment has been confirmed and your ACE PICK order has been received.',
      '',
      `Order: ${order.id}`,
      `Product: ${order.itemName}`,
      `Quantity: ${order.quantity}`,
      `Product total: US$${Number(order.total || 0).toFixed(2)}`,
      '',
      'Delivery details will follow the approved retail delivery rate and destination requirements.',
      '',
      'ACE PICK Shop'
    ].join('\n')
  });
  return true;
}

async function appendJsonLine(file, value) {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.appendFile(file, `${JSON.stringify(value)}\n`, 'utf8');
}

async function getDbPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!dbPool) {
    const mysql = require('mysql2/promise');
    dbPool = mysql.createPool(process.env.DATABASE_URL);
  }
  return dbPool;
}

async function saveOrderToDatabase(order) {
  const pool = await getDbPool();
  if (!pool) return false;
  await pool.execute(
    `INSERT INTO orders
      (id, created_at, site_type, order_flow, status, currency, item_name, quantity, target_market, company, buyer_type, expected_timeline, packaging_needs, customer_name, customer_email, customer_phone, customer_country, customer_address, settlement_type, settlement_payee, payment_method, payment_provider, payment_status, notes, raw_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      order.id,
      toMysqlDate(order.createdAt),
      order.siteType || 'shop',
      order.orderFlow || 'shop_checkout',
      order.status,
      order.currency,
      order.itemName,
      order.quantity,
      order.targetMarket,
      order.company,
      order.buyerType,
      order.expectedTimeline,
      order.packagingNeeds,
      order.customer.name,
      order.customer.email,
      order.customer.phone,
      order.customer.country,
      order.customer.address,
      order.settlement.type,
      order.settlement.payee,
      order.payment?.method || null,
      order.payment?.provider || null,
      order.payment?.status || null,
      order.notes,
      JSON.stringify(order)
    ]
  );
  return true;
}

async function saveOrder(order) {
  if (await saveOrderToDatabase(order)) return;
  await appendJsonLine(orderFile, order);
}

async function readOrders() {
  const pool = await getDbPool();
  if (pool) {
    const [rows] = await pool.execute('SELECT raw_json FROM orders ORDER BY created_at DESC LIMIT 500');
    return rows.map((row) => JSON.parse(row.raw_json));
  }
  const raw = await fs.readFile(orderFile, 'utf8');
  return raw.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line)).reverse();
}

app.post('/api/shop/checkout/session', async (req, res) => {
  try {
    const order = validateShopCheckout(req.body);
    await saveOrder(order);
    res.status(201).json({
      ok: true,
      orderId: order.id,
      status: order.status,
      currency: order.currency,
      totals: { subtotal: order.subtotal, shipping: order.shipping, tax: order.tax, total: order.total },
      checkout: buildShopCheckoutRedirect(order)
    });
  } catch (error) {
    const status = /required|full name|valid email|valid phone|shipping address|available for checkout|one item per payment/i.test(error.message || '') ? 400 : 500;
    if (status === 500) console.error('Shop checkout failed:', error);
    res.status(status).json({ ok: false, error: status === 400 ? error.message : 'Checkout could not be created.' });
  }
});

app.get('/api/shop/checkout/session/:id', async (req, res) => {
  try {
    const order = await readOrderById(req.params.id);
    if (!order || order.siteType !== 'shop') {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    res.json({ ok: true, order: publicOrder(order) });
  } catch (error) {
    console.error('Order lookup failed:', error);
    res.status(500).json({ ok: false, error: 'Order could not be loaded.' });
  }
});

app.get('/api/orders', async (req, res) => {
  if (!process.env.ADMIN_TOKEN || req.query.token !== process.env.ADMIN_TOKEN) {
    res.status(401).json({ ok: false, error: 'Unauthorized.' });
    return;
  }

  try {
    const orders = await readOrders();
    res.json({ ok: true, orders });
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.json({ ok: true, orders: [] });
      return;
    }
    res.status(500).json({ ok: false, error: 'Could not read orders.' });
  }
});


const shopRoot = path.join(siteRoot, 'shop');
app.get(['/shop.html', '/payment.html', '/checkout-success.html', '/terms.html', '/shipping-returns.html'], (req, res) => {
  const target = req.path === '/shop.html' ? '/shop/' : '/shop' + req.path;
  res.redirect(302, target + (req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''));
});
app.use('/shop', (req, res, next) => {
  let pathname;
  try { pathname = decodeURIComponent(req.path).replace(/\\/g, '/'); } catch { return res.sendStatus(404); }
  if (pathname.split('/').some(part => part.startsWith('.') || part.includes('\0'))) return res.sendStatus(404);
  if (!/^\/(?:$|(?:index|shop|payment|checkout-success|shipping-returns|terms|privacy|404)\.html$|(?:shop|store)\.js$|styles\.css$|favicon\.ico$|images\/.+\.(?:jpe?g|png|gif|webp|svg|ico)$)/i.test(pathname)) return res.sendStatus(404);
  res.set('Cache-Control', 'no-store');
  next();
}, express.static(shopRoot, { index: 'index.html' }));
module.exports = app;
