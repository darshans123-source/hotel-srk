// POST /api/admin/menu (Bearer token) {items:[...], photos:{itemId:"data:image/jpeg;base64,..."}}
// Saves ONLY menu data to GitHub: photos -> assets/menu/*.jpg, menu -> menu.json.
// The live site reads menu.json from GitHub, so changes show live immediately.
const { requireAdmin, readBody, ghPut, validateMenu, repo, branch } = require('../_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!requireAdmin(req, res)) return;
  let body;
  try { body = await readBody(req); } catch { return res.status(400).json({ ok: false, error: 'Bad request' }); }

  let menu;
  try { menu = validateMenu(body); }
  catch (e) { return res.status(400).json({ ok: false, error: e.message }); }

  try {
    // 1) Upload any new/changed photos first
    const photos = (body.photos && typeof body.photos === 'object') ? body.photos : {};
    for (const item of menu.items) {
      const dataUrl = photos[item.id];
      if (!dataUrl) continue;
      const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
      if (!m) return res.status(400).json({ ok: false, error: 'Photo for "' + item.name + '" is not a valid image.' });
      const bytes = Buffer.from(m[2], 'base64');
      if (bytes.length > 900 * 1024) {
        return res.status(400).json({ ok: false, error: 'Photo for "' + item.name + '" is too big. Please choose a smaller photo.' });
      }
      const ext = m[1] === 'png' ? 'png' : (m[1] === 'webp' ? 'webp' : 'jpg');
      const filePath = 'assets/menu/' + item.id + '-' + Date.now() + '.' + ext;
      await ghPut(filePath, m[2], 'Admin: photo for ' + item.name);
      item.image = 'https://raw.githubusercontent.com/' + repo() + '/' + branch() + '/' + filePath;
    }
    // 2) Save menu.json
    const content = Buffer.from(JSON.stringify(menu, null, 2), 'utf8').toString('base64');
    await ghPut('menu.json', content, 'Admin: update menu (' + menu.items.length + ' items)');
    return res.status(200).json({ ok: true, items: menu.items.length, updatedAt: menu.updatedAt, menu });
  } catch (e) {
    const status = e.code === 'NO_TOKEN' ? 503 : 502;
    return res.status(status).json({ ok: false, error: e.message });
  }
};
