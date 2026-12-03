# Build Snapshot — Ashish Jadhav Portfolio

**Snapshot date:** December 3, 2026  
**Latest commit:** `aa8cf9d`  
**Branch:** `main`  
**Live URL:** `https://ashish-portfolio.aj96534.workers.dev`  
**Worker:** `ashish-portfolio` on Cloudflare Workers

---

## Repository State

| File | Size | Purpose |
|------|------|---------|
| `index.html` | ~141 KB | Main portfolio UI (exact Stitch wireframe HTML + meta description) |
| `src/index.js` | ~285 KB | Cloudflare Worker — serves `INLINE_HTML`, `/resume`, `/api/*`, `/robots.txt` |
| `static/ashish_jadhav_resume_nov_2026.pdf` | 98,980 bytes | Resume PDF served at `/resume` |
| `static/css/main.css` | ~60 bytes | Empty (Tailwind CDN handles all styling) |
| `static/js/app.js` | — | Legacy JS (unused — wireframe has inline script) |
| `static/icons/` | — | SVG icon assets (search, wallet, agent, chart, scissors, hardware, mlops, python, web, crypto, video, sprite + PNGs) |
| `wrangler.toml` | — | Cloudflare Workers config (KV, D1, R2 bindings) |
| `package.json` | — | wrangler dev dependency |
| `.github/workflows/deploy.yml` | — | CI: deploys on push/main (Node 22, wrangler 4.170) |
| `.github/workflows/lighthouse.yml` | — | CI: daily Lighthouse CI + push/main |
| `lighthouserc.json` | — | Lighthouse CI config (perf 0.9, a11y 0.95, bp 0.9, seo 0.9) |
| `data/seed.sql` | — | D1 seed data (projects, skills, contact_messages tables) |
| `docs/` | — | Lighthouse fix docs (CONTEXT, PLAN, DECISIONS, ROOT_CAUSE, DEBUG_LOG, SUMMARY) + BUILD_SNAPSHOT |

---

## Worker Architecture (`src/index.js`)

The Worker (`export default { fetch, handleApi, ... }`) serves everything from inlined constants — not static files:

### Routes
| Route | Method | Handler | Description |
|-------|--------|---------|-------------|
| `/` | GET | `handlePortfolio` | Serves `INLINE_HTML` (the full portfolio page) |
| `/resume` | GET | `handleResume` | Serves `INLINE_RESUME` PDF with `Content-Disposition: attachment` |
| `/resume/` | GET | `handleResume` | Trailing-slash variant of above |
| `/robots.txt` | GET | inline | Returns `User-agent: *\nAllow: /` as `text/plain` |
| `/api/visitor` | GET | `handleVisitor` | KV-backed visitor counter (`VISITOR_KV`) |
| `/api/projects` | GET | `handleProjects` | Featured projects from D1 (`portfolio-db`) |
| `/api/contact` | POST | `handleContact` | Contact form → D1 `contact_messages` |
| `/api/health` | GET | inline | JSON health check |
| `/static/*` | GET | `handleStatic` | Assets from R2 (`portfolio-assets`) |

### Inlined Constants
| Constant | Source | Size |
|----------|--------|------|
| `INLINE_HTML` | `index.html` (synced) | ~141 KB |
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
- **Theme customizer:** Light/dark mode, accent (forest/amber/cobalt), corner style (academic/pixel), CRT scanlines (on/off) — persisted to `localStorage` as `ash96534_theme`

### Sections (7)
| ID | Title | Content |
|----|-------|---------|
| `overview` | Overview & Quick Metrics | Bio, 4-column stats (Projects 04, GitHub Repos dynamic, Certifications 04, Grad 2027), category/stack filter bar |
| `projects` | Featured Projects | **2 cards** — Aider Shell / OpenRouter CLI Pro (CLI/dev tools), Lapicomp (data app). Filter chips: All/Systems/Web/ML |
| `repos` | GitHub Repositories | 20-slot retro arcade selector + scrollable README/stats window. Live GitHub sync via `syncGitHubUser()`/`syncGitHubRepos()` |
| `stack` | Tech Stack & Terminal | Skills matrix (Languages/APIs & Frameworks/AI-ML & Vision/Data & DevOps) + interactive bash terminal view |
| `certifications` | Certifications | 4 cards — Scrimba AI Engineering, Vanderbilt Agentic AI, Microsoft Azure Cloud, UVA Project Planning |
| `education` | Education & Experience | DYPIU CSE (2023–2027), Bennett Univ. Research Intern (2026), Emerson EEEC SDE Intern (2025), Gram Panchayat Coordinator (2024) + Position of Responsibility section |
| `contact` | Socials & Contact | Copy email, LinkedIn, GitHub buttons + mail/tel/LinkedIn contact links |

### Projects (aligned to resume)
| Project | Stack | Source |
|---------|-------|--------|
| Aider Shell / OpenRouter CLI Pro | Python, Flask, OpenRouter, **PyWebView**, Rich, watchdog, **pytest** | Resume PROJECTS |
| Lapicomp | Python, NiceGUI, SQLite, Selenium, httpx, **Matplotlib** | Resume PROJECTS |

*(Crack Detection Pipeline and VB6→VB.NET Migration were removed from Projects — they are internship experiences, already listed under Education & Experience.)*

### Skills Matrix (aligned to resume — no invented percentages)
| Group | Skills |
|-------|--------|
| Languages | Python (Core), C#/VB.NET (Core), C/C++ (Proficient), JavaScript (Proficient) |
| APIs & Frameworks | FastAPI (Core), Flask (Core), REST APIs/NiceGUI (Proficient) |
| AI/ML & Vision | PyTorch (Core), OpenCV (Core), CUDA/Deep Learning (Proficient) |
| Data & DevOps | PostgreSQL/MySQL/SQLite (**MySQL added**), Docker (Core), Git/GitLab/Azure DevOps (**GitLab added**) |

*(Percentages like "92%", "84%" were removed — not in the resume. Progress bar widths cleared.)*

### GitHub Integration
- `PORTFOLIO_API_CONFIG.githubUsername = 'Ash96534'`
- Fetches `https://api.github.com/users/Ash96534` (bio, public_repos, avatar)
- Fetches `https://api.github.com/users/Ash96534/repos?per_page=100&sort=updated` (repo roster)
- Falls back to static `repo-01`…`repo-20` slots if API unavailable

---

## Resume Download (`/resume`)

- **Source:** `static/ashish_jadhav_resume_nov_2026.pdf` (copied from user-uploaded `Ashish_Jadhav_resume_nov_2026.pdf`)
- **Delivery:** Worker `handleResume()` returns PDF bytes with `Content-Type: application/pdf` and `Content-Disposition: attachment; filename="ashish_jadhav_resume_nov_2026.pdf"`
- **Link:** Download Resume button → `/resume` (no `target="_blank"`, triggers in-place download)
- **Encoded as:** `INLINE_RESUME` base64 constant in `src/index.js` (131,976 chars)

---

## Git History (latest 6)

| Commit | Message |
|--------|---------|
| `aa8cf9d` | Build snapshot: add meta description, sync INLINE_HTML to Worker |
| `254506b` | Fix: resume download route and link |
| `715d4d5` | Fix: route Download Resume button to serve actual resume PDF |
| `f23a041` | Fix: align portfolio with resume |
| `5d25493` | Refactor: serve exact Stitch wireframe HTML from Worker |
| `154517c` | Refactor: serve Tailwind-based wireframe UI from Worker, drop custom CSS |

---

## Lighthouse CI Status

| Category | Required | Status |
|----------|----------|--------|
| Performance | 0.90 | — |
| Accessibility | 0.95 | — |
| Best Practices | 0.90 | — |
| SEO | 0.90 | — |

Meta description was added (`aa8cf9d`) to fix the SEO audit. `deploy-portfolio` and `lighthouse-ci` are triggered on every push to `main`. Check GitHub Actions tab for current results.

---

## Pending / Known Items

- **Untracked files:** `docs/` (Lighthouse fix docs), `static/icons/{gallery.html,new/,png/,review.html}` — wireframe asset byproducts, not needed for production
- **D1 database:** `portfolio-db` binding exists in `wrangler.toml` but seed data (`data/seed.sql`) references old 4-project/6-skill schema — projects table now has 2 entries in HTML only; D1 may need reseed to match
- **Stripe/DevSearch integration:** Not part of this portfolio — separate `devsearch/` project
- **Mobile wireframe:** `cs_portfolio_skeleton_mobile/code.html` exists in the input zip but was not merged — desktop wireframe is responsive (Tailwind grid classes) and serves both
