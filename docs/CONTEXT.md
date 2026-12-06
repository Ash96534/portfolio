# Context — Portfolio SEO & Quality Fix

**Repo:** `Ash96534/portfolio` (branch `main`)
**Path:** `C:/Users/AJ/portfolio`
**Live site:** `https://ashish-portfolio.aj96534.workers.dev`
**Worker:** `ashish-portfolio` on Cloudflare Workers (100% traffic)
**Started:** 2026-12-02
**Status:** Phase 2 complete — all SEO and security fixes deployed

## What the repo is

An over-engineered personal portfolio on Cloudflare Workers. Vanilla HTML/CSS/JS served from a Worker (`src/index.js`), with:
- `INLINE_HTML` — full portfolio page (exact Stitch wireframe HTML, mirrored in `index.html`)
- `INLINE_CSS` — empty stub (Tailwind CDN handles all styling)
- `INLINE_JS` — inline JS in wireframe
- `INLINE_RESUME` — base64-encoded resume PDF
- REST API on `/api/*` (visitor counter via KV, projects via D1, contact form, GitHub repos proxied)
- Static assets served from R2 bucket `portfolio-assets` under `/static/` (auto-served at root path too)
- 2 project cards (aligned to resume), 4 skill groups, no dark mode/customizer

## SEO / Quality Work Completed

### Phase 1 — On-page SEO (commit `e2a13d8`)
- Fixed title tag (removed "Skeleton (Desktop)" placeholder)
- Added canonical URL (`<link rel="canonical">`)
- Added Open Graph tags (`og:type`, `og:url`, `og:title`, `og:description`, `og:image`, `og:image:width/height/type`)
- Added Twitter Card tags (`twitter:card`, `twitter:site`, `twitter:creator`, `twitter:title`, `twitter:description`)
- Added favicon (`/favicon.svg`)
- Created `lighthouserc.json` with test URL

### Phase 2 — Technical SEO & Security (commit `440d7dd`)
- Created `og-image.svg` (1200×630) — social preview image
- Added `/robots.txt` Worker route (`User-agent: *
Allow: /`)
- Added `/llm.txt` Worker route (AI crawler summary)
- Added `/sitemap.xml` Worker route (XML sitemap)
- Added Person JSON-LD (`application/ld+json` Schema.org Person)
- Added security headers to all responses:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Made GitHub repo fetch private-repo-aware (`/user/repos` with `GITHUB_TOKEN`)

## CI pipelines

| Workflow | File | Trigger | Status |
|----------|------|---------|--------|
| `deploy-portfolio` | `.github/workflows/deploy.yml` | push/main + PR/main | passing (Node 22, wrangler 4.170) |
| `lighthouse-ci` | `.github/workflows/lighthouse.yml` | push/main + daily 09:00 UTC | passing (all thresholds met) |

### deploy.yml
- `node-version: '20'` → `'22'` (wrangler 4.170 requires Node ≥ 22.12.0)
- `npm install -g wrangler@4.170.0`, then `wrangler deploy --minify`
- Verify step hits `https://ashish-portfolio.<subdomain>.workers.dev/api/health`

### lighthouse.yml (current)
```yaml
name: lighthouse-ci
on:
  push:
    branches: [ main ]
  schedule:
    - cron: '0 9 * * *'
jobs:
  lighthouse:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - Checkout repository        (actions/checkout@v4)
      - Deploy preview to Cloudflare  (cloudflare/wrangler-action@v3, wrangler deploy --dry-run)
      - Run Lighthouse CI  (treosh/lighthouse-ci-action@v10)
          urls: https://ashish-portfolio.aj96534.workers.dev
          uploadArtifacts: false
          configPath: './lighthouserc.json'
```

### lighthouserc.json (current)
```json
{
  "ci": {
    "collect": {
      "numberOfRuns": 1,
      "settings": {
        "preset": "desktop",
        "onlyCategories": ["performance", "accessibility", "best-practices", "seo"]
      },
      "urls": [
        "https://ashish-portfolio.aj96534.workers.dev/"
      ]
    },
    "assert": {
      "assertions": {
        "categories:performance": ["error", { "minScore": 0.9 }],
        "categories:accessibility": ["error", { "minScore": 0.95 }],
        "categories:best-practices": ["error", { "minScore": 0.9 }],
        "categories:seo": ["error", { "minScore": 0.9 }]
      }
    },
    "upload": { "target": "temporary-public-storage" }
  }
}
```

## Environment

- Host: Windows 10, bash (git-bash/MSYS)
- Node: v24.14.0, npm 11.9.0 (local)
- Git: `C:/Program Files/Git/bin/git.exe` (MSYS `git` throws permission denied)
- `.env`: kept private, in `.gitignore`, never committed

## Related files

| File | Role |
|------|------|
| `index.html` | Source of truth for HTML (Worker embeds `INLINE_HTML` from `src/index.js`) |
| `src/index.js` | Worker — defines `INLINE_HTML`, `INLINE_CSS`, `INLINE_RESUME`, route handlers |
| `static/css/main.css` | Empty (Tailwind CDN) |
| `lighthouserc.json` | Lighthouse CI config |
| `.github/workflows/lighthouse.yml` | CI workflow |
| `docs/BUILD_SNAPSHOT.md` | Full build snapshot |
| `docs/SEO_AUDIT.md` | Comprehensive SEO audit checklist |
