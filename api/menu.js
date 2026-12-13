// GET /api/menu — live menu from GitHub (database), local menu.json fallback
const { repo, branch } = require('./_lib');
const fs = require('fs');
const path = require('path');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  // 1) Live from GitHub repo menu.json
  try {
    const url = 'https://raw.githubusercontent.com/' + repo() + '/' + branch() +
      '/menu.json?t=' + Date.now();
    const r = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
    if (r.ok) {
      const data = await r.json();
      if (data && Array.isArray(data.items) && data.items.length) {
        return res.status(200).json({ ok: true, source: 'github', ...data });
      }
    }
  } catch { /* fall through */ }
  // 2) Bundled fallback
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), 'menu.json'), 'utf8');
    const data = JSON.parse(raw);
    return res.status(200).json({ ok: true, source: 'local', ...data });
  } catch {
    return res.status(200).json({ ok: true, source: 'empty', items: [] });
  }
};
