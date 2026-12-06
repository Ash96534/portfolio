# UI Fix — Sync Deployed Site with Reference Wireframes

**Date:** 2026-12-06  
**Reference files:** `D:\projs\portfolio\extracted\stitch_cs_student_portfolio_wireframe\`
  - `cs_portfolio_skeleton_desktop\code.html`
  - `cs_portfolio_skeleton_mobile\code.html`

---

## What Changed

The deployed site's `INLINE_HTML` (in `src/index.js`) is based on an earlier version of the Stitch wireframes but has drifted. The user made changes to the reference wireframes since the last deploy. This document lists every change needed to bring the deployed UI back in sync.

---

## Change 1: `<html>` and `<body>` attributes

**Current (deployed):**
```html
<html lang="en" class="scroll-smooth dark-theme">
...
<body class="bg-light-surface text-light-on-surface font-body antialiased min-h-screen" data-stitch-vh="min-h-[1024px]===min-h-screen">
```

**Target (desktop wireframe):**
```html
<html lang="en" class="scroll-smooth dark-theme">
...
<body class="bg-light-surface text-light-on-surface font-body antialiased min-h-[1024px]" data-stitch-vh="min-h-[1024px]===min-h-screen">
```

**Target (mobile wireframe):**
```html
<body class="bg-light-surface text-light-on-surface font-body antialiased min-h-[884px]" data-stitch-vh="min-h-[884px]===min-h-screen">
```

**Decision:** Use `min-h-[1024px]` for desktop (matches desktop wireframe). For mobile, use responsive approach: `min-h-screen` with `lg:min-h-[1024px]`. Keep `data-stitch-vh` attribute.

---

## Change 2: Layout — Desktop + Mobile merged

**Current:** Desktop-only layout with sidebar + main. No dedicated mobile layout.

**Target:** Responsive layout using Tailwind `lg:` prefixes:

| Element | Desktop (`lg:`) | Mobile (default) |
|---------|----------------|------------------|
| Root grid | `grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-gutter-xl items-start` | `grid grid-cols-1 gap-gutter-xl` |
| Sidebar | `lg:sticky lg:top-8 ...` (always visible) | `hidden lg:block` (hidden on mobile) |
| Top bar | Not present (desktop uses sidebar) | `sticky top-0 z-20 ...` (sticky header) |
| Mobile nav drawer | Not present | `hidden` by default, toggled by menu button |
| Main content | `flex flex-col gap-section min-w-0` | `flex flex-col gap-gutter-xl` |
| Padding | `px-gutter-lg py-gutter-xl` | `px-gutter-md py-gutter-lg` |

**Desktop structure:**
```
<aside> (sticky sidebar)
  Profile: avatar + name + handle + bio
  Actions: Download Resume + GitHub buttons
  (dark mode toggle + customize button — REMOVED per user changes)
  Section index nav (01-07)
<main>
  Overview section
  Projects section
  Repos section (retro selector + grid)
  Stack section
  Certifications section
  Education section
  Contact section
```

**Mobile structure:**
```
<header> (sticky top bar)
  Avatar + name + handle
  Theme toggle + customizer + GitHub + menu buttons
<nav id="mobile-nav-drawer"> (collapsible, hidden by default)
  Section links (01-05)
<main>
  Overview (hero card + stats + filters)
  Projects section
  Repos section (retro selector + grid)
```

---

## Change 3: Profile section — removed elements

**Removed (per user changes in wireframes):**
- Availability chip (`[Availability]` with schedule icon)
- Dark mode toggle button
- Customize button (tune icon)
- Theme customizer panel
- P1 badges on repo slots
- SLOT counters

**Kept:**
- Profile avatar (letter "A" in accent circle)
- Name: "Ashish Jadhav"
- Handle: "@Ash96534 · B.S. Computer Science"
- Bio slot
- Download Resume button
- GitHub button

---

## Change 4: Project cards

**Desktop wireframe:** 4 project cards in a 2-column grid (`grid grid-cols-1 md:grid-cols-2`), each with:
- Category badge (PROJECT 01 · CLI / DEV TOOLS, etc.)
- Title
- Description
- Stack tags (Python, Flask, OpenRouter, etc.)
- Year (2026, 2025)
- Link ("Inspect in Repo Roster →" or "Bennett Univ. Research →" / "Emerson EEEC Internship →")

**Projects:**
1. Aider Shell / OpenRouter CLI Pro (CLI, Python/Docker, 2026)
2. Lapicomp (Web, Python/PostgreSQL, 2026)
3. 2D/3D Crack Detection Pipeline (ML, Python, 2026)
4. Autocon VB6 → VB.NET Migration (Systems, C++/Docker, 2025)

---

## Change 5: GitHub Repos section

**Desktop wireframe:** "Retro Arcade Selector Frame" with:
- P1 SELECT label
- ASH96534 // REPO ROSTER title
- Sync GitHub button
- SLOT 01 / — counter
- Scrollable 4-col compact grid (20 repo slots: repo-01 through repo-20)
- Each slot has icon + truncated name
- Scrollable README & stats window on the right

**Mobile wireframe:** Same but compact:
- P1 SELECT label
- Sync button
- SLOT 01 / — counter
- 4-col compact scrollable grid (max-h-52)
- README & stats window

**Note:** The repo slots are placeholders (repo-01 through repo-20). The actual repo data is fetched via `/api/repos` and populated by JavaScript.

---

## Change 6: Additional sections (desktop wireframe has these)

The desktop wireframe includes sections that may be missing or incomplete in the deployed version:
- **Stack** (04. Tech Stack)
- **Certifications** (05. Certifications)
- **Education & Experience** (06. Education & Experience)
- **Contact** (07. Contact)

---

## Change 7: Tailwind CDN and font loading

**Current:**
```html
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries" integrity="sha384-..." crossorigin="anonymous"></script>
<link href="https://fonts.googleapis.com/css2?...&display=optional" rel="stylesheet" media="print" onload="this.onload=null;this.media='all'">
<noscript>...</noscript>
```

**Target (wireframes):**
```html
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&amp;family=Inter:wght@400;500;600&amp;family=Plus+Jakarta+Sans:wght@600;700&amp;display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
```

**Decision:** Remove `integrity` and `crossorigin` from Tailwind CDN script (wireframes don't have them, they can cause CORS issues). Change `display=optional` with `media="print" onload` hack to `display=swap` (simpler, matches wireframes). Keep the custom `tailwind.config` script.

---

## Change 8: Custom CSS overrides

Keep the existing `<style>` block with:
- Material Symbols icon styles
- Dark theme color overrides (`html.dark-theme ...`)
- Accent color variants (amber, cobalt)
- Radius and CRT options
- Skip-to-content styles
- Touch target minimums (44x44px)
- Focus-visible styles
- Skip links
- Reduced motion
- Print styles

---

## Change 9: Remove debug elements

**Remove from deployed HTML:**
- `<div id="sync-status">` (debug status display)
- `<script>` block with `window.onerror` and `window.onunhandledrejection` (debug error tracking)

These were debugging aids and are not in the reference wireframes.

---

## Change 10: Keep SEO and accessibility additions

**Keep from current deployed version (NOT in wireframes but should stay):**
- Skip to content link (`<a href="#main-content" class="skip-to-content">`)
- Skip links nav (`<nav class="skip-links">`)
- `<meta name="description">`
- Canonical URL
- Open Graph tags
- Twitter Card tags
- JSON-LD structured data (Person, WebPage, BreadcrumbList)
- Favicon link
- Manifest link
- Security headers and CSP

---

## Files to Modify

| File | Change |
|------|--------|
| `wrangler.toml` | Remove `[assets]` section (done — see fixed file) |
| `src/index.js` | Replace `INLINE_HTML` constant with merged desktop+mobile wireframe HTML + SEO/security head |
| `static/css/main.css` | No change (empty stub, Tailwind CDN) |
| `DEPLOYMENT_PLAN.md` | Created |
| `decisions.md` | Created |

---

## User Confirmation Required

Before proceeding with the code changes, please confirm:

1. **Tailwind CDN:** Remove `integrity` and `crossorigin` attributes? (Wireframes don't have them; they can cause CORS/loading issues in some environments.)

2. **Font loading:** Switch from `display=optional` + `media="print" onload` hack to `display=swap`? (Simpler, matches wireframes, but may cause brief FOUT.)

3. **Debug elements:** Remove `sync-status` div and error-tracking script? (Not in wireframes, were debugging aids.)

4. **Mobile layout:** Include the full mobile wireframe (sticky top bar + collapsible drawer)? (Makes the site responsive but adds HTML complexity.)

5. **Hardcoded URLs:** All URLs reference `ashish-portfolio.aj96534.workers.dev`. Confirm your Workers subdomain is `aj96534`.

6. **Deploy:** Should I proceed with committing and pushing these changes?
