'use strict';
const express = require('express');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = __dirname;
const envFile = path.join(root, '.env');
if (fsSync.existsSync(envFile)) {
  for (const raw of fsSync.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = raw.trim().match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
}
const dataRoot = path.resolve(process.env.DATA_DIR || path.join(root, 'data'));
const config = JSON.parse(fsSync.readFileSync(path.join(root, 'site-config.json'), 'utf8'));
const port = Number(process.env.PORT) || config.port;
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.use(require('./legacy-shop'));

const clean = (value, max = 600) => String(value ?? '').trim().slice(0, max);
const isEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
let serial = Promise.resolve();
function transaction(action) {
  const job = serial.then(action);
  serial = job.catch(() => {});
  return job;
}
async function readLines(filename) {
  try { return (await fs.readFile(path.join(dataRoot, filename), 'utf8')).split(/\r?\n/).filter(Boolean).map(JSON.parse); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}
async function append(filename, value) {
  await fs.mkdir(dataRoot, { recursive: true, mode: 0o750 });
  const file = await fs.open(path.join(dataRoot, filename), 'a', 0o640);
  try { await file.writeFile(JSON.stringify(value) + '\n'); await file.sync(); }
  finally { await file.close(); }
}
function roster() {
  if (process.env.SALES_TEAM_JSON) {
    const people = JSON.parse(process.env.SALES_TEAM_JSON);
    if (!Array.isArray(people) || !people.length || people.some(p => !p.name || !isEmail(String(p.email || '')))) throw new Error('Invalid sales team configuration');
    return people.map(person => ({ name: clean(person.name, 80), email: clean(person.email, 180) }));
  }
  return [{ name: 'Sales', email: process.env.INQUIRY_TO || config.email }];
}
const windows = new Map();
function allow(ip) {
  const now = Date.now();
  if (windows.size > 5000) for (const [key, times] of windows) if (times.every(t => now - t > 900000)) windows.delete(key);
  const times = (windows.get(ip) || []).filter(t => now - t < 900000);
  if (times.length >= 5) return false;
  windows.set(ip, [...times, now]); return true;
}
function admin(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const expected = process.env.ADMIN_TOKEN || '';
  if (expected.length < 32 || /replace-with|change-this|use-a-long/.test(expected)) return res.status(503).json({ ok: false, message: 'Admin access is not configured.' });
  const provided = String(req.get('authorization') || '').replace(/^Bearer /, '');
  const a = Buffer.from(expected), b = Buffer.from(provided);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ ok: false, message: 'Invalid admin key.' });
  next();
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: config.id, release: '20261214-retail1' }));
app.post('/api/inquiries', async (req, res) => {
  const origin = req.get('origin');
  if (origin && origin !== 'null') {
    let hostname;
    try { hostname = new URL(origin).hostname; } catch { return res.status(403).json({ ok: false, message: 'Invalid request origin.' }); }
    if (![config.domain, 'www.' + config.domain, 'localhost', '127.0.0.1'].includes(hostname)) return res.status(403).json({ ok: false, message: 'Invalid request origin.' });
  }
  if (!allow(req.ip)) return res.status(429).json({ ok: false, message: 'Too many requests. Please contact us on WhatsApp.' });
  if (clean(req.body.website, 200)) return res.status(201).json({ ok: true, inquiryId: 'received' });
  const inquiry = {
    id: `${config.prefix}-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
    language: req.body.language === 'vi' ? 'vi' : 'en',
    name: clean(req.body.name, 120), email: clean(req.body.email, 180),
    whatsapp: clean(req.body.whatsapp || req.body.phone, 80),
    company: clean(req.body.company, 180), country: clean(req.body.country, 120),
    product: clean(req.body.product, 180), process: clean(req.body.process, 100),
    inquiryType: clean(req.body.inquiryType, 80) || 'quote',
    quantity: clean(req.body.quantity, 80),
    requirements: clean(req.body.requirements || req.body.message || req.body.customNeeds, 3000),
    consent: req.body.consent === 'yes', source: clean(req.get('referer'), 400), status: 'new'
  };
  if (!inquiry.name || !isEmail(inquiry.email) || !inquiry.country || !inquiry.quantity || !inquiry.requirements || !inquiry.consent) return res.status(400).json({ ok: false, message: 'Please complete all required fields and enter a valid email.' });
  try {
    await transaction(async () => {
      const team = roster();
      const previous = await readLines('inquiries.jsonl');
      inquiry.assignedTo = team[previous.length % team.length];
      await append('inquiries.jsonl', inquiry);
    });
    res.status(201).json({ ok: true, id: inquiry.id, inquiryId: inquiry.id, message: 'Your inquiry has been saved.' });
    void deliverPending();
  } catch (error) {
    console.error('Inquiry storage failed:', error.message);
    res.status(500).json({ ok: false, message: 'Unable to save inquiry. Please contact us on WhatsApp.' });
  }
});
app.get('/api/inquiries', admin, async (_req, res) => {
  try {
    const [records, changes, deliveries] = await Promise.all([readLines('inquiries.jsonl'), readLines('inquiry-updates.jsonl'), readLines('notification-events.jsonl')]);
    const latest = new Map(); for (const update of changes) latest.set(update.id, update);
    const notifications = new Map(); for (const event of deliveries) notifications.set(event.id, event);
    const inquiries = records.map(record => ({ ...record, requirements: record.requirements || record.message || '', whatsapp: record.whatsapp || record.phone || '',
      status: latest.get(record.id)?.status || record.status || 'new',
      note: latest.get(record.id)?.note || '',
      notification: notifications.get(record.id)?.status || (process.env.EMAIL_ENABLED === 'true' ? 'pending' : 'not_configured') })).reverse();
    res.json({ ok: true, inquiries, total: inquiries.length });
  } catch (error) { console.error('Inquiry read failed:', error.message); res.status(500).json({ ok: false, message: 'Unable to read inquiry records.' }); }
});
app.patch('/api/inquiries/:id', admin, async (req, res) => {
  const statuses = ['new','contacted','quoted','won','closed'];
  if (!statuses.includes(req.body.status)) return res.status(400).json({ ok: false, message: 'Invalid inquiry status.' });
  try {
    const result = await transaction(async () => {
      const records = await readLines('inquiries.jsonl');
      if (!records.some(record => record.id === req.params.id)) return false;
      await append('inquiry-updates.jsonl', { id: req.params.id, status: req.body.status, note: clean(req.body.note, 2000), updatedAt: new Date().toISOString() });
      return true;
    });
    res.status(result ? 200 : 404).json({ ok: result });
  } catch { res.status(500).json({ ok: false, message: 'Unable to update inquiry.' }); }
});

let deliveryBusy = false;
async function deliverPending() {
  if (deliveryBusy || process.env.EMAIL_ENABLED !== 'true') return;
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return;
  deliveryBusy = true;
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({ host: SMTP_HOST, port: Number(process.env.SMTP_PORT || 465), secure: String(process.env.SMTP_PORT || 465) === '465',
      auth: { user: SMTP_USER, pass: SMTP_PASS }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    const [records, history] = await Promise.all([readLines('inquiries.jsonl'), readLines('notification-events.jsonl')]);
    const events = new Map(); for (const event of history) { const previous = events.get(event.id) || []; events.set(event.id, [...previous, event]); }
    for (const record of records) {
      const attempts = events.get(record.id) || [];
      if (attempts.some(event => event.status === 'sent') || attempts.length >= 5) continue;
      // 不向无法识别日期的历史记录自动补发；每次只处理最近新增的业务询盘。
      if (!record.assignedTo || !record.createdAt || Date.now() - Date.parse(record.createdAt) > 7 * 86400000) continue;
      try {
        await transporter.sendMail({ from: process.env.SMTP_FROM || SMTP_USER, to: record.assignedTo.email,
          cc: process.env.INQUIRY_CC || undefined, replyTo: record.email,
          subject: `[${config.brand}] ${clean(record.product || record.inquiryType, 120)} - ${clean(record.name, 80)}`,
          text: ['Inquiry: '+record.id, 'Buyer: '+record.name, 'Email: '+record.email, 'WhatsApp: '+record.whatsapp, 'Company: '+record.company,
            'Market: '+record.country, 'Product: '+record.product, 'Process: '+record.process, 'Quantity: '+record.quantity, '', record.requirements].join('\n') });
        await transaction(() => append('notification-events.jsonl', { id: record.id, status: 'sent', at: new Date().toISOString() }));
      } catch (error) {
        console.error('Inquiry notification failed:', error.code || 'SMTP error');
        await transaction(() => append('notification-events.jsonl', { id: record.id, status: 'failed', at: new Date().toISOString() }));
      }
    }
    transporter.close();
  } catch (error) { console.error('Notification worker failed:', error.code || error.message); }
  finally { deliveryBusy = false; }
}

// 只提供明确的页面及公开素材；项目内部文件不会被静态服务直接发布。
const publicFiles = new Set(config.publicFiles);
app.use((req, res, next) => {
  let publicPath;
  try { publicPath = decodeURIComponent(req.path).replace(/\\/g, '/'); } catch { return res.status(404).send('Not found'); }
  const parts = publicPath.split('/');
  if (parts.some(part => part.startsWith('.') || part.includes('\0'))) return res.status(404).send('Not found');
  publicPath = '/' + parts.filter(Boolean).join('/');
  if (config.id === 'acepick' && /^\/(?:zh_cn|en|69|31|237)(?:\/|$)/.test(publicPath)) return res.redirect(301, '/');
  if (config.id === 'acepick' && publicPath === '/shop.html') return res.redirect(301, '/#products');
  const isAsset = /^\/assets\/.+\.(?:avif|gif|ico|jpe?g|png|svg|webp|mp4|webm|woff2?|ttf|otf|css|js|json)$/i.test(publicPath);
  if (!publicFiles.has(publicPath) && !publicFiles.has(publicPath + '.html') && !isAsset) return res.status(404).sendFile(path.join(root, '404.html'));
  res.set('Cache-Control', publicPath.startsWith('/assets/') ? 'public, max-age=3600' : 'no-store');
  if (publicPath === '/admin.html' || publicPath === '/admin') res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});
app.use(express.static(root, { extensions: ['html'], index: 'index.html', redirect: true }));
app.use((_req, res) => res.status(404).sendFile(path.join(root, '404.html')));
app.use((error, _req, res, _next) => { const status = error.status === 400 || error.status === 413 ? error.status : 500; res.status(status).json({ ok: false, message: status === 413 ? 'Request is too large.' : 'Request could not be processed.' }); });
const server = app.listen(port, '127.0.0.1', () => console.log(`${config.brand} listening on http://127.0.0.1:${port}`));
const timer = setInterval(() => { void deliverPending(); }, Math.max(1000, Number(process.env.NOTIFICATION_POLL_MS) || 60000)); timer.unref();
void deliverPending();
process.on('SIGTERM', () => { clearInterval(timer); server.close(); });
