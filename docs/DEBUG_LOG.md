# Debug Log — Portfolio SEO & Quality Fix

**Format:** Timestamped entries. Each entry = what was done, what was observed, what was decided next.

---

## 2026-12-01 — CI failure first observed

- `lighthouse-ci` workflow failing on every run.
- Original error: "Create Artifact Container failed: The artifact name lighthouse-results is not valid."
- Fix applied: `uploadArtifacts: false` in `.github/workflows/lighthouse.yml` (commits 4c63a8f, 2ee3e55, ce4060d).
- After artifact fix, the real issue surfaced: Lighthouse **assertions** failing on accessibility and seo categories.

## 2026-12-02 — Root cause investigation

- Cloned repo state reviewed: `deploy.yml` (Node 22 ✅), `lighthouse.yml` (uploadArtifacts: false ✅), `lighthouserc.json` (thresholds: a11y 0.95, seo 0.90).
- Local Lighthouse run (v12.8.2, desktop, against live URL):
  - performance: 99 ✅
  - accessibility: 92 ❌ (threshold 0.95)
  - best-practices: 100 ✅
  - seo: 82 ❌ (threshold 0.90)
- Failing audits identified: `color-contrast` (0), `heading-order` (0), `meta-description` (0), `robots-txt` (0).
- Saved local report: `C:/Users/AJ/AppData/Local/hermes/cache/scratch/lh_job.log` and `lh_local.json`.

## 2026-12-02 — Documentation created

- `docs/CONTEXT.md` — repo state, workflows, configs, failure history, environment.
- `docs/ROOT_CAUSE.md` — audit-by-audit root causes, threshold vs actual, what must change.
- `docs/DECISIONS.md` — 8 decisions with rationale and alternatives.
- `docs/PLAN.md` — 7 ordered tasks with code, files, verification.
- `docs/DEBUG_LOG.md` — this file.

## 2026-12-02 — Implementation (Lighthouse fixes)

### 10:45 — Task 1: Add `<meta name="description">` to index.html ✅
### 10:45 — Task 2: Change skill `<h4>` → `<h3>` in index.html ✅
### 10:45 — Task 3: Fix `.project-link` color contrast in static/css/main.css ✅
### 10:45 — Task 4: Add `/robots.txt` route in src/index.js ✅
### 10:45 — Task 5: Sync `INLINE_HTML`/`INLINE_CSS` in src/index.js ✅
### 10:45 — Task 6: Commit and push ✅ (f5b964a, e33796b)

## 2026-12-02 — Wireframe replacement

- Replaced reconstructed HTML with exact Stitch desktop wireframe (`code.html` from input zip).
- Committed `5d25493`, synced `INLINE_HTML`.

## 2026-12-02 — Tailwind CDN only

- Emptied `INLINE_CSS` and `main.css` (Tailwind CDN handles all styling).
- Committed `154517c`.

## 2026-12-02 — Resume alignment

- Reduced projects to 2 cards, removed internship duplicates, added MySQL/GitLab, removed percentages, added Position of Responsibility header.
- Committed `f23a041`.

## 2026-12-02 — Resume download

- Copied PDF to `static/`, added `INLINE_RESUME` base64, `handleResume()`, `/resume` route, removed `target="_blank"`.
- Committed `715d4d5` then `254506b`. User confirmed: "Yup works now".

## 2026-12-03 — Bio fill + cleanup

- Filled bio slot, removed availability chip, dark mode toggle, customize button, theme customizer panel, P1 badges, SLOT counters.
- Committed `a22935e`.

## 2026-12-03 — IIFE fix

- Discovered IIFE `(function () {` never closed — `syncGitHubUser()`/`syncGitHubRepos()` never executed; 20 placeholder repo slots stayed forever.
- Added `})();` before main `</script>` to close IIFE.
- Committed `7484bbd`, deployed `ec454f01` then corrected to `2a384b6a`.

## 2026-12-03 — GitHub API proxy + template literal bug

- Found broken regex `/\n/g` in HTML embedded in Worker template literal — became invalid regex after template processing, threw SyntaxError, prevented entire IIFE from running.
- Fixed: replaced `/\n/g` and `split('\n')` with `String.fromCharCode(10)` approach.
- Changed frontend GitHub API URL from `api.github.com` to `/api/repos` (Worker proxy).
- Committed `35006f4d`, deployed version.

## 2026-12-03 — RepoGrid missing ID + debug

- `repoGrid` element ID missing from HTML (0 occurrences for `id="repoGrid"`).
- Added debug div + console logging, found IIFE not executing on live site due to broken regex.
- Cleaned up all debug code; deployed clean version `2a384b6a`.

## 2026-12-04 — Phase 1 SEO (commit `e2a13d8`)

- Fixed title tag (removed "Skeleton (Desktop)")
- Added canonical URL, Open Graph tags, Twitter Card tags
- Added favicon (`/favicon.svg`)
- Created `lighthouserc.json` with test URL
- All 11 HTML checks verified live

## 2026-12-04 — Phase 2 technical SEO (commit `440d7dd`)

- Created `og-image.svg` (1200×630) — social preview image
- Added `/robots.txt`, `/llm.txt`, `/sitemap.xml` Worker routes
- Added Person JSON-LD Schema.org Person structured data
- Added security headers to all responses:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Made GitHub repo fetch private-repo-aware (`/user/repos` with `GITHUB_TOKEN` as Worker secret)
- All checks verified live via urllib

## 2026-12-04 — GitHub repo made private

- `Ash96534/portfolio` changed to private via `gh repo edit --visibility private`
- `GITHUB_TOKEN` added to:
  - `C:/Users/AJ/portfolio/.env`
  - `C:/Users/AJ/AppData/Local/hermes/.env`
  - System environment variables (`GITHUB_TOKEN`, `GH_TOKEN`)
  - GitHub repo secret (`GH_TOKEN` for CI/CD)
