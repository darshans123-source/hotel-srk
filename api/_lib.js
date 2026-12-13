// HOTEL SRK — shared API helpers (auth, GitHub-as-database, validation)
const crypto = require('crypto');

const CATEGORIES = [
  'Chicken Biryani', 'Veg Biryani', 'Starters', 'Chinese',
  'Curries & Rolls', 'Rice & Noodles', 'Tandoori', 'Beverages',
];

function repo() { return process.env.GITHUB_REPO || 'darshans123-source/hotel-srk'; }
function branch() { return process.env.GITHUB_BRANCH || 'main'; }
function secret() {
  return process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || '';
}

function timingSafeEqual(a, b) {
  const ba = Buffer.from(String(a)); const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) {
    crypto.timingSafeEqual(ba, ba); // keep timing flat
    return false;
  }
  return crypto.timingSafeEqual(ba, bb);
}

function makeToken() {
  const exp = Date.now() + 7 * 24 * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !secret()) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  if (!timingSafeEqual(sig, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.role === 'admin' && data.exp > Date.now();
  } catch { return false; }
}

function requireAdmin(req, res) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!verifyToken(token)) {
    res.status(401).json({ ok: false, error: 'Please login again.' });
    return false;
  }
  return true;
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw);
}

// ---- GitHub Contents API (menu database) ----
async function gh(path, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    const e = new Error('GITHUB_TOKEN is not set in Vercel yet. Add it in Vercel → Settings → Environment Variables, then redeploy.');
    e.code = 'NO_TOKEN';
    throw e;
  }
  const res = await fetch('https://api.github.com/repos/' + repo() + '/contents/' + path, {
    ...options,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'hotel-srk-admin',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* ignore */ }
  if (!res.ok) {
    const e = new Error('GitHub save failed (' + res.status + '): ' + ((data && data.message) || text.slice(0, 200)));
    e.status = res.status;
    throw e;
  }
  return data;
}

async function ghGetSha(path) {
  try {
    const data = await gh(path + '?ref=' + encodeURIComponent(branch()));
    return data.sha || null;
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

async function ghPut(path, base64Content, message) {
  const sha = await ghGetSha(path);
  const body = { message, content: base64Content, branch: branch() };
  if (sha) body.sha = sha;
  return gh(path, { method: 'PUT', body: JSON.stringify(body) });
}

// ---- Menu validation: ONLY menu fields can ever be saved (no UI/html) ----
function cleanText(v, max) {
  return String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, max);
}
function cleanPrice(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return n;
}
function cleanImage(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^assets\/[A-Za-z0-9._\-/]+$/.test(s) && !s.includes('..')) return s;
  if (/^https:\/\/(raw\.githubusercontent\.com|lh3\.googleusercontent\.com)\//.test(s)) return s.slice(0, 600);
  return '';
}

function validateMenu(input) {
  if (!input || !Array.isArray(input.items)) throw new Error('Menu data is invalid.');
  if (input.items.length > 400) throw new Error('Too many items.');
  const seen = new Set();
  const items = input.items.map((it, i) => {
    const name = cleanText(it.name, 80);
    if (!name) throw new Error('Item ' + (i + 1) + ' has no name.');
    const category = CATEGORIES.includes(it.category) ? it.category : 'Starters';
    const price = cleanPrice(it.price);
    const halfPrice = cleanPrice(it.halfPrice);
    if (price === null && halfPrice === null) throw new Error('"' + name + '" needs a price.');
    let id = cleanText(it.id, 60).toLowerCase().replace(/[^a-z0-9\-]/g, '-');
    if (!id) id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    while (seen.has(id)) id = id + '-2';
    seen.add(id);
    return {
      id,
      name,
      category,
      veg: it.veg === true,
      price,
      halfPrice,
      image: cleanImage(it.image),
      desc: cleanText(it.desc, 160),
      available: it.available !== false,
    };
  });
  return { updatedAt: new Date().toISOString(), items };
}

module.exports = {
  CATEGORIES, repo, branch, timingSafeEqual, makeToken, verifyToken,
  requireAdmin, readBody, ghPut, validateMenu,
};
