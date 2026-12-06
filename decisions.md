# Decisions — Portfolio Cloudflare Deployment & UI Fix

**Date:** 2026-12-06  
**Repo:** `Ash96534/portfolio`  
**Live site:** `https://ashish-portfolio.aj96534.workers.dev`  
**Worker:** `ashish-portfolio` on Cloudflare Workers  
**Trigger:** Fix Cloudflare deployment issue + align deployed UI with reference wireframes (Stitch files in `D:\projs\portfolio\extracted\`)

---

## Problem Summary

1. **Cloudflare deployment issue:** `wrangler deploy` may fail or the Worker may not serve content correctly due to configuration conflicts in `wrangler.toml` and missing runtime bindings.
2. **UI not matching reference:** The deployed site's HTML/CSS does not match the Stitch wireframe reference files (desktop + mobile) extracted from `stitch_cs_student_portfolio_wireframe.zip`.

---

## D1: Remove `[assets] directory = "static"` from wrangler.toml

**Decision:** Remove the `[assets]` section from `wrangler.toml`.

**Rationale:** The `[assets]` directive tells Cloudflare to serve files from the local `static/` directory as static assets at deploy time. This conflicts with the Worker's `handleStatic()` method in `src/index.js`, which intercepts `/static/` paths and fetches from the R2 bucket `ASSETS` at runtime. When `[assets]` is active, Cloudflare's static asset server takes priority over the Worker for matching paths, so:
- `/static/css/main.css` is served by the static asset server — but it's just an 88-byte comment (Tailwind CDN handles styling)
- The Worker's `handleStatic()` (R2-backed) is never reached for `/static/` paths
- The R2 `ASSETS` binding becomes useless for those paths

Since `INLINE_CSS` and `INLINE_JS` are already embedded in `INLINE_HTML`, and static files (favicon, og-image, icons, PDF) can be served via R2 or inlined, the `[assets]` section is unnecessary and causes routing conflicts.

**Alternatives considered:**
- Keep `[assets]` and remove `handleStatic()` from the Worker → Rejected, because R2 is already configured and `handleStatic()` provides runtime asset serving from R2 which is more flexible.
- Keep `[assets]` and fix `static/css/main.css` with actual CSS → Rejected, because the design system uses Tailwind CDN with custom config, and `main.css` being empty is intentional.
- Remove `[assets]` and serve everything via Worker → Adopted. Simplest, removes the conflict, keeps R2 as the asset backend.

---

## D2: Fix `workers_dev` subdomain mismatch

**Decision:** Keep `workers_dev = true` but document that the account's Workers subdomain must be `aj96534` so the Worker deploys to `ashish-portfolio.aj96534.workers.dev`. All hardcoded URLs in `INLINE_HTML` (canonical, og:url, og:image, etc.) already reference `ashish-portfolio.aj96534.workers.dev`, so they are consistent IF the subdomain is `aj96534`.

**Rationale:** The CONTEXT.md confirms the live site is at `https://ashish-portfolio.aj96534.workers.dev`. The Worker's `wrangler.toml` has `workers_dev = true` which deploys to `<name>.<subdomain>.workers.dev`. If the account subdomain is `aj96534`, the URL matches. If not, all hardcoded URLs will be wrong.

**Alternatives considered:**
- Change `workers_dev = true` to `workers_dev = false` and use a custom domain → Rejected, requires custom domain setup and DNS configuration.
- Make all URLs relative → Would break canonical URLs, Open Graph tags, and sitemap.xml which need absolute URLs.
- Keep as-is and document the subdomain requirement → Adopted. Minimal change, user just needs to verify their Workers subdomain is `aj96534`.

---

## D3: Sync `src/index.js` `INLINE_HTML` with Stitch reference wireframes

**Decision:** Replace `INLINE_HTML` in `src/index.js` with the exact HTML from the Stitch desktop wireframe (`cs_portfolio_skeleton_desktop\code.html`), and add the mobile wireframe layout for responsive behavior. Keep all SEO meta tags, JSON-LD, security headers, and CSP from the current version.

**Rationale:** The user confirmed they made changes to the reference wireframes in `D:\projs\portfolio`. The deployed site should match those wireframes exactly. The desktop wireframe has:
- Sticky left sidebar with profile, actions, and section index
- Main content column with overview, projects, repos, stack, certifications, education, contact
- Tailwind CDN with custom design-system config
- Dark theme by default
- Material Symbols icons
- Material Design 3 color tokens

The mobile wireframe has:
- Sticky top bar with avatar, name, theme toggle, GitHub link, menu button
- Collapsible section drawer
- Single-column main content
- Same sections, mobile-optimized layouts

**Alternatives considered:**
- Keep current HTML and just patch CSS classes → Rejected, too many structural differences between current and reference.
- Use the wireframe HTML as-is without SEO/security additions → Rejected, SEO and security headers are already working and should be preserved.
- Merge wireframe HTML with current SEO/security head → Adopted. Best of both worlds.

---

## D4: Keep Tailwind CDN for styling (no custom CSS file)

**Decision:** Continue loading Tailwind CSS via CDN in the HTML `<head>`. Keep `static/css/main.css` as an empty stub. Do not add a separate CSS file.

**Rationale:** The wireframes use Tailwind CDN with a custom `tailwind.config` that defines the entire design system (colors, spacing, typography, breakpoints). Adding a separate CSS file would duplicate the design system and increase maintenance burden. `static/css/main.css` is already empty (just a comment) and the Worker serves `INLINE_CSS` (also empty) for `/static/css/main.css`.

**Alternatives considered:**
- Build Tailwind CSS locally and serve as a static file → Rejected, adds a build step and deployment complexity.
- Use a CSS framework other than Tailwind → Rejected, would require rewriting all classes in the wireframes.

---

## D5: Preserve all existing Worker API routes and bindings

**Decision:** Keep all existing API routes (`/api/visitor`, `/api/projects`, `/api/contact`, `/api/repos`, `/api/health`, `/api/csp-report`) and all non-HTML routes (`/robots.txt`, `/llm.txt`, `/sitemap.xml`, `/resume`, `/vcard`, `/blog/*`). Keep all bindings (`VISITOR_KV`, `DB`, `ASSETS`, `GITHUB_TOKEN`).

**Rationale:** These are already working and were fixed in previous phases (see `docs/ROOT_CAUSE.md` and `docs/DEBUG_LOG.md`). The deployment issue is about configuration, not about removing functionality.

**Required runtime bindings (must be configured in Cloudflare dashboard):**
- `VISITOR_KV` — KV namespace for visitor counter
- `DB` — D1 database for projects and contact messages
- `ASSETS` — R2 bucket for static assets
- `GITHUB_TOKEN` — GitHub personal access token for `/api/repos` proxy

**Alternatives considered:**
- Remove D1/KV/R2 dependencies to simplify deployment → Rejected, would lose visitor counter, projects, contact form, and GitHub repo sync.
- Use environment variables instead of bindings → Rejected, Cloudflare Workers bindings are the correct pattern for KV/D1/R2.

---

## D6: Add mobile layout support

**Decision:** Include the mobile wireframe layout using Tailwind responsive modifiers (`lg:` prefixes). The desktop layout (sidebar + main) shows on `lg:` screens; the mobile layout (top bar + drawer + single column) shows on smaller screens.

**Rationale:** The reference wireframes include both desktop and mobile versions. The current deployed HTML appears to be desktop-only or has incomplete mobile support. Adding mobile layout ensures the site works on all devices.

**Implementation:** Use `hidden lg:block` for desktop-only elements and `block lg:hidden` for mobile-only elements, consistent with the wireframes.

---

## Deployment Status

**Pushed to GitHub:** `main` branch at commit `837a9d8`  
**CI/CD:** GitHub Actions `deploy-portfolio` workflow triggered automatically on push  
**Worker:** `ashish-portfolio` on Cloudflare Workers  
**Target URL:** `https://ashish-portfolio.aj96534.workers.dev`

## Runtime Configuration Required (verify in Cloudflare dashboard)

| # | Item | Status | Notes |
|---|------|--------|-------|
| 1 | Workers subdomain is `aj96534` | ⬜ | Confirm in Cloudflare dashboard > Workers > Domains > subdomain. All hardcoded URLs reference `ashish-portfolio.aj96534.workers.dev` |
| 2 | `VISITOR_KV` KV namespace binding | ⬜ | ID: `7accbaaca4d14106b6a5db2f146f61f8` |
| 3 | `DB` D1 database binding | ⬜ | ID: `0408de0c-740c-4680-a02b-cdfa23c6eae6`, tables per `data/seed.sql` |
| 4 | `ASSETS` R2 bucket binding | ⬜ | Bucket: `portfolio-assets` |
| 5 | `GITHUB_TOKEN` Worker secret | ⬜ | Needs `repo` scope for `/api/repos` proxy |
| 6 | GitHub repo secrets | ⬜ | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WORKERS_SUBDOMAIN` |

## D13: Serve resume via inline base64 (D13)

**Decision:** Inline the resume PDF as base64 in `INLINE_RESUME` constant instead of serving from R2 or local filesystem.

**Rationale:** Cloudflare Workers cannot read the local filesystem at runtime. The resume PDF (`docs/Ashish_Jadhav_resume_nov_2026.pdf`) was converted to base64 and inlined as `INLINE_RESUME`. The `handleResume()` method decodes it with `atob()` and serves it as `application/pdf`. This avoids needing to upload to R2 or configure additional routes.

**Alternatives considered:**
- Serve from R2 `ASSETS` bucket → Requires manual upload to R2 bucket, additional complexity.
- Serve from `/docs/*` route → Workers can't read local `docs/` directory at runtime.

---

## D14: Remove skill percentages and progress bars (D14)

**Decision:** Remove all `data-skill-level`, `data-skill-repos`, `data-m-skill-level`, `data-m-skill-repos` attributes, level text spans (e.g. "Core · 92%"), and progress bar visuals (w-[92%] bars) from skill matrix buttons.

**Rationale:** User confirmed percentages and progress bars "look weird and hold no ground." Skill buttons now show only the skill name (e.g. "Python") without level percentages or progress bars.

**Alternatives considered:**
- Keep percentages but hide visually with CSS → Rejected, user wants them removed entirely.
- Replace with text-only descriptors (e.g. "Core") → Rejected, user wants them gone completely.

---

## D15: Frontend JS to fetch repos from /api/repos Worker proxy (D15)

**Decision:** Added frontend JavaScript in `INLINE_HTML` that fetches GitHub repos from `/api/repos` (Worker proxy) instead of directly from `api.github.com`.

**Rationale:** The `INLINE_HTML` had no frontend JavaScript to populate repo slots — all 20 repo slots remained as static placeholders (repo-01 through repo-20) and the repo count stayed at "—". The Worker already has a `/api/repos` route that proxies server-side to `https://api.github.com/user/repos` with `GITHUB_TOKEN` authentication, but the frontend was never calling it.

The frontend JS now:
- Defines `PORTFOLIO_API_CONFIG.endpoints.githubRepos = '/api/repos'`
- Calls `syncGitHubRepos()` on load which fetches from the Worker proxy
- Renders live repo data into the 20 repo grid slots via `renderDynamicRepoGrid()`
- Updates the repo count (`stat-github-repos`, `repoSubtitleCount`, `rosterLabel`, `slotsBadge`, `slotRangeLabel`)
- Handles repo slot selection, README fetching, and bio/stat updates

**Alternatives considered:**
- Direct fetch to `api.github.com/users/Ash96534/repos` → Rejected, previously found to be blocked by CORS/regional restrictions (see D10 in previous decisions).
- Keep static placeholders → Rejected, user confirmed repos aren't loading.

---

## D16: Dynamic repo slots — no 20-repo limit (D16)

**Decision:** Removed all 20 hardcoded repo slot buttons from `repo-grid-scroll` HTML. The container is now empty, and `renderDynamicRepoGrid()` creates slots dynamically based on the actual number of repos returned by the `/api/repos` API.

**Rationale:** User has more than 20 repos. The previous design was hardcoded to exactly 20 slots, which would truncate repos beyond #20. By making slots dynamic, any number of repos can be displayed. The `renderDynamicRepoGrid()` function already clears the grid and creates buttons for each repo in the API response — it just needed the HTML to not pre-populate with 20 static buttons.

**Implementation:**
- `repo-grid-scroll` div is empty in HTML
- `renderDynamicRepoGrid(repos)` iterates over all repos from the API, creating one button per repo
- Slot counter (`slotCounter`), roster label (`rosterLabel`), slots badge (`slotsBadge`), and slot range label (`slotRangeLabel`) all update based on `repos.length`
- Supports any number of repos (1, 20, 100, etc.)

**Alternatives considered:**
- Keep 20 static slots with pagination → Rejected, adds complexity; dynamic slots are simpler and more flexible.
- Cap at 20 repos → Rejected, user explicitly wants all repos displayed.

---

## Related Documentation

| File | Purpose |
|------|---------|
| `docs/CONTEXT.md` | Repo state, workflows, configs, environment |
| `docs/ROOT_CAUSE.md` | Lighthouse audit root causes and fixes |
| `docs/DEBUG_LOG.md` | Timestamped debug history |
| `docs/DECISIONS.md` | Previous design decisions (D1-D12) |
| `docs/PLAN.md` | Implementation task list |
| `docs/BUILD_SNAPSHOT.md` | Full build snapshot |
| `docs/SEO_AUDIT.md` | SEO audit checklist |
| `wrangler.toml` | Cloudflare Workers configuration |
| `src/index.js` | Worker source (HTML, CSS, JS, routes) |
| `static/css/main.css` | Empty CSS stub (Tailwind CDN) |
| `.github/workflows/deploy.yml` | CI/CD deployment workflow |
