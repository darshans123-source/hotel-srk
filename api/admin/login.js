// POST /api/admin/login {username,password} — owner admin login
const { timingSafeEqual, makeToken, readBody } = require('../_lib');

// simple in-memory rate limit (per warm instance)
const attempts = new Map();

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  const ip = (req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const rec = attempts.get(ip) || { count: 0, until: 0 };
  if (rec.until > now) {
    return res.status(429).json({ ok: false, error: 'Too many wrong tries. Wait 5 minutes.' });
  }
  let body;
  try { body = await readBody(req); } catch { return res.status(400).json({ ok: false, error: 'Bad request' }); }
  const expectedUser = process.env.ADMIN_USERNAME || 'srkhotel';
  const expected = process.env.ADMIN_PASSWORD || '';
  if (!expected) {
    return res.status(500).json({ ok: false, error: 'Admin password is not set in Vercel yet (ADMIN_PASSWORD).' });
  }
  const userOk = timingSafeEqual(String(body.username || '').trim().toLowerCase(), expectedUser.toLowerCase());
  const passOk = timingSafeEqual(body.password || '', expected);
  if (!userOk || !passOk) {
    rec.count += 1;
    if (rec.count >= 8) { rec.until = now + 5 * 60 * 1000; rec.count = 0; }
    attempts.set(ip, rec);
    return res.status(401).json({ ok: false, error: 'Wrong username or password.' });
  }
  attempts.delete(ip);
  return res.status(200).json({ ok: true, token: makeToken() });
};
