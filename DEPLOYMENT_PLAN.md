# Deployment Plan — Cloudflare Workers Portfolio Fix

**Date:** 2026-12-06  
**Repo:** `Ash96534/portfolio`  
**Worker:** `ashish-portfolio`  
**Target URL:** `https://ashish-portfolio.aj96534.workers.dev`

---

## Pre-Deployment Checklist (verify before deploying)

| # | Item | Status | Notes |
|---|------|--------|-------|
| 1 | Workers subdomain is `aj96534` | ⬜ | Confirm in Cloudflare dashboard > Workers > Domains > subdomain |
| 2 | `VISITOR_KV` KV namespace binding configured | ⬜ | ID: `7accbaaca4d14106b6a5db2f146f61f8` |
| 3 | `DB` D1 database binding configured | ⬜ | ID: `0408de0c-740c-4680-a02b-cdfa23c6eae6`, tables per `data/seed.sql` |
| 4 | `ASSETS` R2 bucket binding configured | ⬜ | Bucket: `portfolio-assets`, contains favicon.svg, og-image.svg, icons, resume PDF |
| 5 | `GITHUB_TOKEN` Worker secret configured | ⬜ | Needs `repo` scope for `/api/repos` proxy |
| 6 | GitHub repo secrets set (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) | ⬜ | For CI/CD deploy workflow |
| 7 | `CLOUDFLARE_WORKERS_SUBDOMAIN` secret set | ⬜ | Value: `aj96534` (for deploy verification step) |

---

## Step 1: Apply Code Changes

### 1a. Replace `wrangler.toml`
Replace the existing `wrangler.toml` with the fixed version (see `D:\projs\portfolio\wrangler.toml`).

**Key change:** Removed `[assets] directory = "static"` to resolve the conflict between Cloudflare's static asset server and the Worker's `handleStatic()` route handler.

### 1b. Sync `src/index.js` `INLINE_HTML` with reference wireframes
Replace the `INLINE_HTML` constant in `src/index.js` with the merged desktop+mobile HTML based on the Stitch wireframes in:
- `D:\projs\portfolio\extracted\stitch_cs_student_portfolio_wireframe\cs_portfolio_skeleton_desktop\code.html`
- `D:\projs\portfolio\extracted\stitch_cs_student_portfolio_wireframe\cs_portfolio_skeleton_mobile\code.html`

**Preserve from current version:**
- All SEO meta tags (description, canonical, og:*, twitter:*)
- JSON-LD structured data (Person, WebPage, BreadcrumbList)
- Security headers and CSP in `handlePortfolio()`
- Skip-to-content and skip-links (accessibility)
- `data-stitch-vh` attribute on `<body>`
- All API routes (`/api/*`, `/robots.txt`, `/llm.txt`, `/sitemap.xml`, `/resume`, `/vcard`, `/blog/*`)

**Adopt from wireframes:**
- Desktop layout: sticky left sidebar + main content column (`lg:grid-cols-[300px_1fr]`)
- Mobile layout: sticky top bar + collapsible drawer + single column
- Material Design 3 color tokens (`bg-light-surface`, `text-light-on-surface`, etc.)
- Material Symbols icons
- Fonts: Plus Jakarta Sans, Inter, IBM Plex Mono
- All sections: overview, projects, repos, stack, certifications, education, contact

### 1c. Verify `static/css/main.css`
Keep as empty stub (Tailwind CDN handles all styling). No changes needed.

---

## Step 2: Commit and Push

```bash
cd /path/to/portfolio
git add wrangler.toml src/index.js
git commit -m "fix: resolve Cloudflare deployment conflict + sync UI with reference wireframes"
git push origin main
```

---

## Step 3: Trigger Deployment

The `.github/workflows/deploy.yml` will automatically trigger on push to `main`:

1. Checkout repository
2. Setup Node.js v22
3. Install Wrangler v4.170.0
4. Run `wrangler deploy --minify`
5. Verify deployment hits `https://ashish-portfolio.aj96534.workers.dev/api/health`

---

## Step 4: Post-Deployment Verification

| URL | Expected | How to verify |
|-----|----------|---------------|
| `https://ashish-portfolio.aj96534.workers.dev/` | Portfolio HTML loads with correct UI | Open in browser, check against wireframes |
| `https://ashish-portfolio.aj96534.workers.dev/api/health` | `{"status":"ok"}` | `curl -sf` |
| `https://ashish-portfolio.aj96534.workers.dev/robots.txt` | `User-agent: *\nAllow: /` | `curl` |
| `https://ashish-portfolio.aj96534.workers.dev/sitemap.xml` | Valid XML | `curl` |
| `https://ashish-portfolio.aj96534.workers.dev/resume` | PDF download | `curl -I` |

---

## Rollback Plan

If deployment fails:
1. `git revert <commit>` on main
2. Push to trigger redeploy
3. Or use Cloudflare dashboard > Workers > ashish-portfolio > Versions > rollback to previous version

---

## Troubleshooting

| Error | Likely Cause | Fix |
|-------|-------------|-----|
| `wrangler deploy` fails with binding error | Missing KV/D1/R2 bindings in dashboard | Configure bindings in Cloudflare dashboard |
| Deploy succeeds but site shows error | Missing `GITHUB_TOKEN` secret | Add `GITHUB_TOKEN` as Worker secret |
| UI looks wrong (unstyled) | Tailwind CDN blocked or config error | Check browser console, verify CDN script loads |
| `/api/health` returns non-200 | Worker binding error | Check Worker logs in Cloudflare dashboard |
