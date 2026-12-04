# Plan — Portfolio SEO & Quality

**Status:** Phase 1 & Phase 2 complete. Phase 3 planned.

---

## Phase 1 — On-page SEO ✅ COMPLETE (commit `e2a13d8`)

| Task | File(s) | Status |
|------|---------|--------|
| Add `<meta name="description">` | `index.html`, `src/index.js` | Done |
| Change skill `<h4>` → `<h3>` | `index.html`, `src/index.js` | Done |
| Fix `.project-link` color contrast | `static/css/main.css`, `src/index.js` | Done |
| Add `/robots.txt` route | `src/index.js` | Done |
| Sync `INLINE_HTML`/`INLINE_CSS` | `src/index.js` | Done |
| Fix title tag (remove "Skeleton") | `index.html`, `src/index.js` | Done |
| Add canonical URL | `index.html`, `src/index.js` | Done |
| Add Open Graph tags | `index.html`, `src/index.js` | Done |
| Add Twitter Card tags | `index.html`, `src/index.js` | Done |
| Add favicon | `static/favicon.svg`, `index.html` | Done |
| Create `lighthouserc.json` with test URL | repo root | Done |

**Verify:** `lighthouse-ci` passes on all four categories.

---

## Phase 2 — Technical SEO & Security ✅ COMPLETE (commit `440d7dd`)

| Task | File(s) | Status |
|------|---------|--------|
| Create OG image (1200×630 SVG) | `static/og-image.svg` | Done |
| Add `/robots.txt` Worker route | `src/index.js` | Done |
| Add `/llm.txt` Worker route | `src/index.js` | Done |
| Add `/sitemap.xml` Worker route | `src/index.js` | Done |
| Add Person JSON-LD Schema.org | `index.html`, `src/index.js` | Done |
| Add security headers (4 headers) | `src/index.js` | Done |
| Make GitHub API private-aware (`/user/repos` + token) | `src/index.js` | Done |
| Add `GITHUB_TOKEN` as Worker secret | `wrangler secret put` | Done |
| Add `GITHUB_TOKEN` to `.env` files + system env | `.env`, hermes `.env`, system | Done |
| Add `GH_TOKEN` as GitHub repo secret | GitHub Actions | Done |

**Verify:** All routes return 200 with correct headers; OG image serves correctly; `/api/repos` returns 52 repos including private `portfolio`.

---

## Phase 3 — Analytics, Monitoring & Polish (PLANNED)

| Task | File(s) | Status |
|------|---------|--------|
| Add skip-to-content link | `index.html`, `src/index.js` | Planned |
| Add Google Search Console verification | `index.html`, DNS/TXT record | Planned |
| Add privacy-friendly analytics (Plausible/Umami) | `index.html`, `src/index.js` | Planned |
| Add web app manifest (`manifest.json`) | `static/manifest.json`, `index.html` | Planned |
| Add uptime monitoring (cron + alert) | `.github/workflows/`, external service | Planned |
| Add Content-Security-Policy header | `src/index.js` | Planned |
| Add error tracking (Sentry or similar) | `src/index.js`, `index.html` | Planned |
| Reseed D1 database to match 2-project schema | `data/seed.sql`, D1 | Planned |

**Success criteria:**
- `lighthouse-ci` continues to pass on all categories.
- Search Console verifies site ownership.
- Analytics collects visitor data without cookies.
- Uptime monitoring alerts on Worker downtime.

---

## Success Criteria (All Phases)

- `lighthouse-ci` job passes on GitHub Actions on every push.
- `deploy-portfolio` still passes (no regressions).
- Local Lighthouse run shows all audits at or above thresholds.
- All SEO tags render correctly when viewing page source.
- Security headers present on all responses.
- `/api/repos` returns all repos including private ones.
