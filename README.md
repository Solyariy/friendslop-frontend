# Friend Slop — frontend (Chaos Edition)

Mobile-first React app built from the design prototype in `design/friendslop-chaos-edition.html`
and wired to the Django backend described in [`api.md`](api.md).

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
```

The backend must run on `http://localhost:8000` (override with `BACKEND_URL` in `.env.local`, see `.env.example`).
It has no CORS setup, so the Vite dev / preview server proxies `/api`, `/media`, `/admin/` and `/static` to it and the
app stays same-origin. For a production deployment serve `dist/` from the same origin as the API (or behind the same
reverse proxy).

| Script | What it does |
|--------|--------------|
| `npm run dev` | dev server with the backend proxy |
| `npm run build` | type-check + production build to `dist/` |
| `npm run preview` | serve `dist/` with the same proxy |
| `npm test` | unit tests (vitest) |
| `npm run lint` / `npm run typecheck` | ESLint / tsc |
| `npm run extract-design` | re-extract theme data, sprites and theme CSS from the design file |

## Structure

```
src/
  api/          client.ts (fetch wrapper, JWT single-flight refresh, error parsing), endpoints.ts, types.ts
  auth/         AuthProvider (tokens in localStorage, /auth/me, login / logout)
  theme/        themeData.json + themes.ts (extracted from the design), ThemeProvider (per-section theme, toasts)
  components/   Shell (header, marquee, bottom nav, account sheet), ui kit, Reviews / Links cards, ErrorPage
  pages/        auth, recipes (+ ingredients, Instagram imports), games, workout (exercises, plans), roulette, admin
  styles/       index.css (Tailwind) + themes.css (extracted)
public/sprites/ pig sprites from the design
```

## Notes

- **Chaos themes**: each section has its own theme (recipes = pixel, games = vapor, workout = tavern, roulette = geo,
  admin = synergy); the login page gets a random one; 404 / 403 pages use the error theme. Shuffle or reset them in the
  account sheet (tap the pill top-right). Toasts speak in the current theme's voice.
- **Placeholders**: recipe favourites and nutrition (kcal / protein / fat and their sorts) are in the design but not in
  the API yet. They render greyed out with a "Coming soon" hint.
- **Admin usernames** come from the keys of `ratings` / `statuses` (no endpoint lists admins) and are cached locally.
- **Swagger**: the admin hub links to `/api/docs/`, which needs a Django admin session: log in at `/admin/` first.
- If a browser visited `/admin` while an older dev config proxied it to Django, it may have cached Django's 301
  redirect; clear the cache for localhost:5173 if `/admin` opens the Django login.
# friendslop-frontend
