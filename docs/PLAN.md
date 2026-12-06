# Plan — Portfolio SEO & Quality

**Status:** Phases 1-4 complete.

---

## Phase 1 — On-page SEO ✅ COMPLETE (commit `e2a13d8`)

All 11 items done: title tag, meta description, canonical URL, Open Graph tags, Twitter Card tags, favicon, lighthouserc.json, heading order, color contrast, robots.txt, INLINE_HTML sync.

---

## Phase 2 — Technical SEO & Security ✅ COMPLETE (commit `440d7dd`)

All 11 items done: OG image, /robots.txt, /llm.txt, /sitemap.xml, Person JSON-LD, 4 security headers (now 5 with CSP), GitHub API proxy, private-repo-aware fetch, GITHUB_TOKEN as Worker secret, GITHUB_TOKEN in .env files, GH_TOKEN as GitHub repo secret.

---

## Phase 3 — Analytics, Monitoring & Polish ✅ COMPLETE (commit `8525401`)

| Task | File(s) | Status | Needs User Input |
|------|---------|--------|-----------------|
| Skip-to-content link | `index.html`, `src/index.js` | Done | No |
| Content-Security-Policy | `src/index.js` | Done | No |
| Web app manifest | `static/manifest.json`, `index.html` | Done | No |
| Uptime monitoring | `.github/workflows/uptime-monitor.yml` | Done | No |
| Google Search Console | `index.html` (placeholder) | Placeholder | ✅ Yes — verification token |
| Privacy-friendly analytics | `index.html` (placeholder) | Placeholder | ✅ Yes — analytics domain |
| Error tracking (Sentry) | `index.html` (placeholder) | Placeholder | ✅ Yes — Sentry DSN |
| Reseed D1 database | `data/seed.sql` | SQL ready | ✅ Yes — D1 access to run |

**Items needing your input:**
1. **GSC token** — Get from https://search.google.com/search-console/verification, add to `<meta name="google-site-verification" content="...">`
2. **Analytics domain** — Replace `YOUR_ANALYTICS_DOMAIN` in the Plausible/Umami script tag
3. **Sentry DSN** — Get from https://sentry.io/, replace `YOUR_SENTRY_DSN` in the Sentry script tag
4. **D1 reseed** — Run: `wrangler d1 execute portfolio-db --file=./data/seed.sql`

---

## Phase 4 — Mobile, Performance & Testing ✅ COMPLETE (commit `166fe3c`)

| Task | File(s) | Status |
|------|---------|--------|
| Body min-height | `index.html` | Done |
| Container padding (mobile-responsive) | `index.html` | Done |
| Sidebar padding (mobile-responsive) | `index.html` | Done |
| Main grid gap (mobile-responsive) | `index.html` | Done |
| Touch targets (44x44px min) | `index.html` CSS | Done |
| Focus-visible outline | `index.html` CSS | Done |
| Font preloading (non-blocking) | `index.html` | Done |
| Worker route tests | `test/worker.test.js` | Done |
| npm test script | `package.json` | Done |

**Tests:** `npm test` — 39 tests, 0 failed
**Test coverage:** Security headers, all 7 route handlers, all route paths, HTML content, resume base64, KV/D1/R2 bindings, GitHub proxy

---

## Phase 4b — P0 SEO & Performance Upgrades ✅ COMPLETE (commit `04dc58c`)

| Task | File(s) | Status |
|------|---------|--------|
| WebPage structured data | `index.html`, `src/index.js` | Done |
| BreadcrumbList structured data | `index.html`, `src/index.js` | Done |
| Image alt text audit | `index.html` | Done (no `` tags) |
| Image width/height attributes | `index.html` | Done (no `` tags) |
| Dynamic sitemap lastmod | `src/index.js` | Done |
| Font/image preload | `index.html` | Done |
| `loading="lazy"` on images | `index.html` | Done (no `` tags) |
| ARIA labels on interactive elements | `index.html` | Done |
| Reduced motion media query | `index.html` | Done |
| SRI hash on Tailwind CDN | `index.html` | Done |

---

## Phase 4c — P1 Upgrades ✅ COMPLETE (commit `9cd493a`)

| Task | File(s) | Status |
|------|---------|--------|
| article:author/publisher OG tags | `index.html`, `src/index.js` | Done |
| font-display=optional | `index.html` | Done |
| Print stylesheet | `index.html` | Done |
| Section skip links | `index.html` | Done |
| Expanded :focus-visible | `index.html` | Done |
| CSP violation reporting (report-uri) | `src/index.js` | Done |
| Rate limiting (contact + visitor) | `src/index.js` | Done |
| vCard download (/vcard) | `src/index.js` | Done |

**Remaining P1 (need user input):**
- Item 6: Bing Webmaster Tools — need Bing account
- Item 12: Self-host Google Fonts — need font downloads

---

## Phase 4d — P2 Blog & Accessibility ✅ COMPLETE (commit `2027ab1`)

| Task | File(s) | Status |
|------|---------|--------|
| `og:image:alt` for accessibility | `index.html` | Done |
| `prefers-color-scheme` CSS (`color-scheme`) | `index.html` | Done |
| `lang` attributes on `<html>` | `index.html` | Done (already present) |
| Blog index route (`/blog`) | `src/index.js` | Done |
| Blog post route (`/blog/:slug`) | `src/index.js` | Done |
| Blog post data (3 posts) | `src/index.js` | Done |
| Blog nav link in sidebar | `index.html` | Done |

---

## Success Criteria (All Phases)

- `lighthouse-ci` job passes on GitHub Actions on every push.
- `deploy-portfolio` still passes (no regressions).
- `npm test` passes (39 tests, 0 failed).
- Local Lighthouse run shows all audits at or above thresholds.
- All SEO tags render correctly when viewing page source.
- Security headers present on all responses.
- `/api/repos` returns all repos including private ones.
- Uptime monitoring pings `/api/health` every 15 minutes.
- Mobile: min-h-screen, responsive padding, 44px touch targets.
