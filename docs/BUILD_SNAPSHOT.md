# Build Snapshot — Ashish Jadhav Portfolio

**Snapshot date:** December 4, 2026
**Latest commit:** `440d7dd`
**Branch:** `main`
**Live URL:** `https://ashish-portfolio.aj96534.workers.dev`
**Worker:** `ashish-portfolio` on Cloudflare Workers (100% traffic)

---

## Repository State

| File | Size | Purpose |
|------|------|---------|
| `index.html` | ~127 KB | Main portfolio UI (exact Stitch wireframe HTML + Phase 1/2 SEO tags + JSON-LD) |
| `src/index.js` | ~273 KB | Cloudflare Worker — serves `INLINE_HTML`, `/resume`, `/api/*`, `/robots.txt`, `/llm.txt`, `/sitemap.xml` |
| `static/ashish_jadhav_resume_nov_2026.pdf` | 98,980 bytes | Resume PDF served at `/resume` |
| `static/favicon.svg` | 288 bytes | Site favicon (AJ monogram on amber) |
| `static/og-image.svg` | 1,144 bytes | Open Graph social preview image (1200×630) |
| `static/css/main.css` | ~60 bytes | Empty stub (Tailwind CDN handles all styling) |
| `static/js/app.js` | — | Legacy JS (unused — wireframe has inline script) |
| `static/icons/` | — | SVG icon assets (search, wallet, agent, chart, scissors, hardware, mlops, python, web, crypto, video, sprite + PNGs) |
| `wrangler.toml` | — | Cloudflare Workers config (KV, D1, R2 bindings) |
| `package.json` | — | wrangler dev dependency |
| `lighthouserc.json` | — | Lighthouse CI config with test URL and thresholds |
| `data/seed.sql` | — | D1 seed data (projects, skills, contact_messages tables) |
| `.github/workflows/deploy.yml` | — | CI: deploys on push/main (Node 22, wrangler 4.170) |
| `.github/workflows/lighthouse.yml` | — | CI: daily Lighthouse CI + push/main |
| `docs/` | — | Documentation (CONTEXT, PLAN, DECISIONS, ROOT_CAUSE, DEBUG_LOG, SUMMARY, SEO_AUDIT, BUILD_SNAPSHOT) |

---

## Worker Architecture (`src/index.js`)

The Worker (`export default { fetch, handleApi, ... }`) serves everything from inlined constants — not static files:

### Routes

| Route | Method | Handler | Description |
|-------|--------|---------|-------------|
| `/` | GET | `handlePortfolio` | Serves `INLINE_HTML` (the full portfolio page) with security headers |
| `/resume` | GET | `handleResume` | Serves `INLINE_RESUME` PDF with `Content-Disposition: attachment` |
| `/resume/` | GET | `handleResume` | Trailing-slash variant of above |
| `/robots.txt` | GET | inline | Returns `User-agent: *
Allow: /` as `text/plain` |
| `/llm.txt` | GET | inline | AI crawler-readable summary as `text/plain` |
| `/sitemap.xml` | GET | inline | XML sitemap with portfolio + resume URLs |
| `/api/visitor` | GET | `handleVisitor` | KV-backed visitor counter (`VISITOR_KV`) |
| `/api/projects` | GET | `handleProjects` | Featured projects from D1 (`portfolio-db`) |
| `/api/repos` | GET | `handleRepos` | GitHub repos proxied server-side via `/user/repos` with `GITHUB_TOKEN` |
| `/api/contact` | POST | `handleContact` | Contact form → D1 `contact_messages` |
| `/api/health` | GET | inline | JSON health check |
| `/static/*` | GET | `handleStatic` | Assets from R2 (`portfolio-assets`) — auto-serves SVG at root path |

### Security Headers (all responses)

| Header | Value |
|--------|-------|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |

### Inlined Constants

| Constant | Source | Size |
|----------|--------|------|
| `INLINE_HTML` | `index.html` (synced) | ~127 KB |
| `INLINE_CSS` | Empty stub | ~60 bytes (Tailwind CDN used instead) |
| `INLINE_JS` | Legacy inline | — |
| `INLINE_RESUME` | Base64 of `static/ashish_jadhav_resume_nov_2026.pdf` | 131,976 chars |

**Key invariant:** `INLINE_HTML` in `src/index.js` must always match `index.html` on disk — the Worker serves the inlined copy, not the static file.

---

## UI — Wireframe (Stitch CS Student Portfolio Skeleton)

Sourced from `cs_portfolio_skeleton_desktop/code.html` (the input zip). Exact desktop wireframe HTML, served by the Worker. Tailwind CSS loaded via CDN (`cdn.tailwindcss.com`). Dark theme by default (`dark-theme` class on `<html>`).

### Design System (Tailwind config in `<head>`)
- **Colors:** Material Design 3 tokens — forest primary (`#012D1D`), amber secondary (`#904D00`), dark background (`#131412`), accent (`#D97707`)
- **Fonts:** Plus Jakarta Sans (display/headline/title), Inter (body/label), IBM Plex Mono (mono)
- **Radius:** sm 6px, default 8px, md 12px, lg 16px, full 9999px
- **Removed:** Dark mode toggle, customize button/winget, theme customizer panel, P1 badges, SLOT counters

### Sections (7)

| ID | Title | Content |
|----|-------|---------|
| `overview` | Overview & Quick Metrics | Bio, 4-column stats (Projects 02, GitHub Repos dynamic, Certifications 04, Grad 2027), category/stack filter bar |
| `projects` | Featured Projects | **2 cards** — Aider Shell / OpenRouter CLI Pro (CLI/dev tools), Lapicomp (data app). Filter chips: All/Systems/Web/ML |
| `repos` | GitHub Repositories | Retro arcade selector + scrollable README/stats window. Live GitHub sync via `syncGitHubUser()`/`syncGitHubRepos()` proxied through Worker `/api/repos` |
| `stack` | Tech Stack & Terminal | Skills matrix (Languages/APIs & Frameworks/AI-ML & Vision/Data & DevOps) + interactive bash terminal view |
| `certifications` | Certifications | 4 cards — Scrimba AI Engineering, Vanderbilt Agentic AI, Microsoft Azure Cloud, UVA Project Planning |
| `education` | Education & Experience | DYPIU CSE (2023–2027), Bennett Univ. Research Intern (2026), Emerson EEEC SDE Intern (2025), Gram Panchayat Coordinator (2024) + Position of Responsibility section |
| `contact` | Socials & Contact | Copy email, LinkedIn, GitHub buttons + mail/tel/LinkedIn contact links |

### Projects (aligned to resume)

| Project | Stack | Source |
|---------|-------|--------|
| Aider Shell / OpenRouter CLI Pro | Python, Flask, OpenRouter, PyWebView, Rich, watchdog, pytest | Resume PROJECTS |
| Lapicomp | Python, NiceGUI, SQLite, Selenium, httpx, Matplotlib | Resume PROJECTS |

*(Crack Detection Pipeline and VB6→VB.NET Migration were removed from Projects — they are internship experiences, already listed under Education & Experience.)*

### Skills Matrix (aligned to resume — no invented percentages)

| Group | Skills |
|-------|--------|
| Languages | Python (Core), C#/VB.NET (Core), C/C++ (Proficient), JavaScript (Proficient) |
| APIs & Frameworks | FastAPI (Core), Flask (Core), REST APIs/NiceGUI (Proficient) |
| AI/ML & Vision | PyTorch (Core), OpenCV (Core), CUDA/Deep Learning (Proficient) |
| Data & DevOps | PostgreSQL/MySQL/SQLite (MySQL added), Docker (Core), Git/GitLab/Azure DevOps (GitLab added) |

### GitHub Integration

- `PORTFOLIO_API_CONFIG.githubRepos = '/api/repos'` (proxied through Worker)
- Worker fetches `https://api.github.com/user/repos?per_page=100&sort=updated` with `Authorization: Bearer ${env.GITHUB_TOKEN}`
- Falls back to static `repo-01`…`repo-20` slots if API unavailable
- `GITHUB_TOKEN` stored as Worker secret via `wrangler secret put`

---

## Resume Download (`/resume`)

- **Source:** `static/ashish_jadhav_resume_nov_2026.pdf` (copied from user-uploaded `Ashish_Jadhav_resume_nov_2026.pdf`)
- **Delivery:** Worker `handleResume()` returns PDF bytes with `Content-Type: application/pdf` and `Content-Disposition: attachment; filename="ashish_jadhav_resume_nov_2026.pdf"`
- **Link:** Download Resume button → `/resume` (no `target="_blank"`, triggers in-place download)
- **Encoded as:** `INLINE_RESUME` base64 constant in `src/index.js` (131,976 chars)

---

## SEO — Phase 1 & Phase 2 Complete

### Phase 1 (on-page SEO)

| Element | Status | Implementation |
|---------|--------|----------------|
| Title tag | ✅ Fixed | `"Ashish Jadhav — Portfolio \| Developer Tools & AI Infrastructure"` |
| Meta description | ✅ Present | ~160 chars, descriptive |
| Canonical URL | ✅ `<link rel="canonical">` | `https://ashish-portfolio.aj96534.workers.dev/` |
| Open Graph tags | ✅ 6 tags | `og:type`, `og:url`, `og:title`, `og:description`, `og:image`, `og:image:width/height/type` |
| Twitter Card tags | ✅ 6 tags | `twitter:card`, `twitter:site`, `twitter:creator`, `twitter:title`, `twitter:description` |
| Favicon | ✅ SVG | `/favicon.svg` (AJ monogram) |
| `lighthouserc.json` | ✅ URL added | Test URL configured for CI |

### Phase 2 (technical SEO & security)

| Element | Status | Implementation |
|---------|--------|----------------|
| `robots.txt` | ✅ Worker route | `User-agent: *
Allow: /` as `text/plain` |
| `llm.txt` | ✅ Worker route | AI crawler summary as `text/plain` |
| `sitemap.xml` | ✅ Worker route | XML sitemap with portfolio + resume URLs |
| Person JSON-LD | ✅ `application/ld+json` | Schema.org Person with name, url, image, jobTitle, email, sameAs |
| Security headers | ✅ 5 headers | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy` |
| OG image | ✅ 1200×630 SVG | `static/og-image.svg` |

### Phase 4b — P0 SEO & Performance Upgrades ✅ Complete

| Element | Status | Implementation |
|---------|--------|----------------|
| WebPage structured data | ✅ Added | Schema.org `WebPage` JSON-LD with inLanguage, author, publisher, dateCreated/modified |
| BreadcrumbList structured data | ✅ Added | 8-item breadcrumb navigation (Home → Contact) |
| SRI hash | ✅ Added | `sha384-1DcZPGeODWbGGjS/i/n4ULX/pEc0DPcKK2WhyuWEmBXRfzOwoVTDQBN9C3C5jJHK` on Tailwind CDN script |
| Font/image preload | ✅ Added | `rel="preload"` for `/og-image.svg` and `/favicon.svg` |
| Reduced motion CSS | ✅ Added | `@media (prefers-reduced-motion: reduce)` disables animations/transitions |
| Security headers | ✅ 5 headers | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy` |
| Sitemap lastmod | ✅ Dynamic | `new Date().toISOString().split('T')[0]` per request |

### Phase 4c — P1 Upgrades ✅ Complete

| Element | Status | Implementation |
|---------|--------|----------------|
| article:author/publisher OG tags | ✅ Added | `article:author`, `article:publisher` meta tags |
| font-display=optional | ✅ Added | Google Fonts load with `display=optional` |
| Print stylesheet | ✅ Added | `@media print` hides nav/aside/footer, B&W text |
| Section skip links | ✅ Added | 7 skip links to all sections with focus styling |
| Expanded :focus-visible | ✅ Added | Button and anchor focus styles with z-index |
| CSP violation reporting | ✅ Added | `report-uri /api/csp-report` + `/api/csp-report` endpoint |
| Rate limiting | ✅ Added | Contact: 5/min, Visitor: 60/min per IP via KV |
| vCard download | ✅ Added | `/vcard` route returns `.vcf` attachment |

### Phase 4d — P2 Blog & Accessibility ✅ Complete

| Element | Status | Implementation |
|---------|--------|----------------|
| `og:image:alt` | ✅ Added | Alt text for Open Graph image |
| `color-scheme` CSS | ✅ Added | `html { color-scheme: dark }` + light override |
| `lang` attribute | ✅ Present | `lang="en"` on `<html>` |
| `/blog` route | ✅ Added | JSON index of 3 blog posts |
| `/blog/:slug` route | ✅ Added | HTML rendering of individual posts |
| Blog nav link | ✅ Added | "08. Blog" in sidebar with article icon |

---

## Git History (latest 6)

| Commit | Message |
|--------|---------|
| `2027ab1` | P2 Blog skeleton: /blog index, /blog/:slug posts, og:image:alt, color-scheme CSS |
| `9cd493a` | P1 Upgrades: CSP report-uri, rate limiting, vCard, article OG tags, print CSS, skip links, font-display optional |
| `04dc58c` | P0 Upgrades: WebPage+BreadcrumbList schema, SRI hash, preload, reduced motion, dynamic sitemap lastmod |
| `440d7dd` | Phase 2 SEO: sitemap.xml, OG image, JSON-LD Person schema, security headers |
| `e2a13d8` | Phase 1 SEO: title, canonical, OG, Twitter cards, favicon, lighthouserc.json |
| `aa8cf9d` | Build snapshot: add meta description, sync INLINE_HTML to Worker |
| `254506b` | Fix: resume download route and link |
| `715d4d5` | Fix: route Download Resume button to serve actual resume PDF |
| `f23a041` | Fix: align portfolio with resume |

---

## Lighthouse CI Status

| Category | Required | Status |
|----------|----------|--------|
| Performance | 0.90 | ✅ (99 local) |
| Accessibility | 0.95 | ✅ (fixed heading order, contrast) |
| Best Practices | 0.90 | ✅ (100 local) |
| SEO | 0.90 | ✅ (fixed meta description, robots.txt, canonical, OG) |

`deploy-portfolio` and `lighthouse-ci` are triggered on every push to `main`. Check GitHub Actions tab for current results.

---

## Pending / Known Items

- **Untracked files:** `docs/` (Lighthouse fix docs), `static/icons/{gallery.html,new/,png/,review.html}` — wireframe asset byproducts, not needed for production
- **D1 database:** `portfolio-db` binding exists in `wrangler.toml` but seed data (`data/seed.sql`) references old 4-project/6-skill schema — projects table now has 2 entries in HTML only; D1 may need reseed to match
- **Stripe/DevSearch integration:** Not part of this portfolio — separate `devsearch/` project
- **Mobile wireframe:** `cs_portfolio_skeleton_mobile/code.html` exists in the input zip but was not merged — desktop wireframe is responsive (Tailwind grid classes) and serves both

---

## Next: Phase 3

See `docs/PLAN.md` for Phase 3 task list (analytics, Search Console verification, skip-to-content link, PWA manifest, uptime monitoring).
