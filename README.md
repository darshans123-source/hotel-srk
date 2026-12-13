# HOTEL SRK — Raichur

Royal black & gold restaurant website. **Design Under Process — Demo Only.**

- `index.html` — public website (video entrance, menu, gallery, map, contact)
- `admin.html` — owner admin at `/admin` (password only). Owner can change **only menu items, photos and prices** — not the design/UI.
- `menu.json` — the menu database (115 items). The live site reads it from GitHub via `/api/menu`, so admin saves show live immediately.
- `api/menu.js` — serves live menu from GitHub `menu.json` (local fallback).
- `api/admin/login.js` — username + password login (`ADMIN_USERNAME` / `ADMIN_PASSWORD` env).
- `api/admin/menu.js` — saves menu + photos to GitHub (`GITHUB_TOKEN`, `GITHUB_REPO` env). Photos go to `assets/menu/`.

## Vercel environment variables
| Name | Value |
|---|---|
| `ADMIN_USERNAME` | Owner admin username |
| `ADMIN_PASSWORD` | Owner admin password (given by Darshan) |
| `ADMIN_SECRET` | Random secret for login tokens |
| `GITHUB_REPO` | `darshans123-source/hotel-srk` |
| `GITHUB_TOKEN` | Fine-grained PAT, Contents read/write on this repo only. Paste in Vercel env only — never in chat or code. |

## Owner guide
1. Open `https://<site>/admin`
2. Enter password → Login
3. Edit / Add Item → name, category, veg/non-veg, price, half price, photo
4. Tap **Save & Make Live** — website updates immediately.
