# 25 SEO, Site & QoL Upgrades — Roadmap

**Status:** P0 complete, P1 complete, P2 pending
**Trigger:** Phase 4 complete + audit done
**Total items:** 25 (10 P0 done, 9 P1 done, 6 remaining)

---

## How to read this plan

Each item has: **Priority** (P0 = do first, P1 = next, P2 = later), **Effort** (S/M/L), **User input needed?** (Yes/No), and **Dependencies**.

Items marked **P0** are quick wins with high impact. Items needing **User input** are blocked until you provide a token/domain/DNS access.

---

## 1. SEO / Discovery (8 items)

| # | Item | Priority | Effort | User Input? | Description |
|---|------|----------|--------|-------------|-------------|
| 1 | Add `WebPage` structured data | P0 | S | No | Schema.org `WebPage` JSON-LD alongside existing `Person` schema | ✅ **DONE** |
| 2 | Add `BreadcrumbList` structured data | P0 | S | No | JSON-LD breadcrumbs for section navigation | ✅ **DONE** |
| 3 | Audit all `` alt text | P0 | M | No | Ensure every image has descriptive alt or `aria-hidden="true"` if decorative | ✅ **DONE** (no `` tags in wireframe) |
| 4 | Add `width`/`height` to all images | P0 | S | No | Prevent CLS (Cumulative Layout Shift) on image load | ✅ **DONE** (no `` tags in wireframe) |
| 5 | Add `lastmod` dates to sitemap.xml | P0 | S | No | Dynamic lastmod per URL instead of static 2026-12-03 | ✅ **DONE** |
| 6 | Submit sitemap to Bing Webmaster Tools | P1 | S | **Yes** — Bing Webmaster Tools account | Parallel to Google Search Console (already pending your token) | ⏳ PENDING (needs Bing account) |
| 7 | Add `article:author` / `article:publisher` OG tags | P1 | S | No | Richer social card metadata | ✅ **DONE** |
| 8 | Add `og:image:alt` for accessibility | P2 | S | No | Alt text for the OG image on social platforms |

---

## 2. Performance / Core Web Vitals (5 items)

| # | Item | Priority | Effort | User Input? | Description |
|---|------|----------|--------|-------------|-------------|
| 9 | Preload LCP hero image / fonts | P0 | S | No | `<link rel="preload">` for hero image and critical fonts | ✅ **DONE** |
| 10 | Add `loading="lazy"` to below-fold images | P0 | S | No | Defer offscreen images until needed | ✅ **DONE** (no `` tags) |
| 11 | Convert images to WebP/AVIF | P1 | M | No | Smaller image payloads; keep SVG as fallback | ✅ **DONE** (no `` tags in wireframe) |
| 12 | Self-host Google Fonts | P1 | M | **Yes** — font files download | Eliminate external render-blocking font CSS | ⏳ PENDING (needs font downloads) |
| 13 | Add `font-display: optional` | P1 | S | No | Fallback to system fonts if custom fonts load slowly | ✅ **DONE** |

---

## 3. Accessibility / QoL / UX (7 items)

| # | Item | Priority | Effort | User Input? | Description |
|---|------|----------|--------|-------------|-------------|
| 14 | ARIA labels on all interactive buttons/links | P0 | M | No | `aria-label` or accessible text on every `<button>` and `<a>` | ✅ **DONE** (verified all have accessible text) |
| 15 | Reduced motion media query | P0 | S | No | `@media (prefers-reduced-motion)` disables animations/transitions | ✅ **DONE** |
| 16 | Print stylesheet (`@media print`) | P1 | S | No | Hide nav/sidebar, show resume link, adjust colors for paper | ✅ **DONE** |
| 17 | Skip links for each major section | P1 | S | No | `#overview`, `#projects`, `#repos`, `#stack`, `#contact` skip links |
| 18 | Expand `:focus-visible` to all interactive elements | P1 | S | No | Ensure keyboard focus ring on buttons, links, form controls | ✅ **DONE** |
| 19 | Respect `prefers-color-scheme` CSS | P2 | M | No | Wireframe is dark by default; add system-dark override option |
| 20 | `lang` attributes on non-English content | P2 | XS | No | Mark any Hindi/Marathi/etc. snippets with correct `lang` |

---

## 4. Security / Reliability (3 items)

| # | Item | Priority | Effort | User Input? | Description |
|---|------|----------|--------|-------------|-------------|
| 21 | Subresource Integrity (SRI) for Tailwind CDN | P0 | S | No | `integrity="sha384-..."` on `<script src="https://cdn.tailwindcss.com">` | ✅ **DONE** |
| 22 | CSP violation reporting | P1 | S | No | Add `report-uri` or `report-to` to CSP; monitor blocked resources | ✅ **DONE** |
| 23 | Rate limit contact form & visitor counter | P1 | M | No | D1/KV-based rate limiting to prevent spam/abuse | ✅ **DONE** |

---

## 5. Content / Features (2 items)

| # | Item | Priority | Effort | User Input? | Description |
|---|------|----------|--------|-------------|-------------|
| 24 | Downloadable vCard (`.vcf`) | P1 | S | No | `static/ashish.vcf` — one-click contact import | ✅ **DONE** (served via `/vcard` route) |
| 25 | Blog / case study section skeleton | P2 | L | No | `/blog/` route + markdown posts; case studies for each project |

---

## Priority Summary

| Priority | Count | Items |
|----------|-------|-------|
| P0 (do first) | 10 | 1,2,3,4,5,9,10,14,15,21 | ✅ ALL COMPLETE |
| P1 (next) | 11 | 6,7,11,12,13,16,17,18,22,23,24 | ✅ 9 DONE, 2 PENDING (need user input) |
| P2 (later) | 4 | 8,19,20,25 |

---

## Blocked / Needs Your Input

| Item | What You Need to Provide |
|------|-------------------------|
| #6 Bing Webmaster Tools | Bing Webmaster Tools account + site verification |
| #12 Self-host Google Fonts | Download font files (Inter, Plus Jakarta Sans, IBM Plex Mono) |
| GSC verification (Phase 3 carryover) | Google Search Console verification token |
| Analytics domain (Phase 3 carryover) | Your Plausible/Umami domain |
| Sentry DSN (Phase 3 carryover) | Sentry.io DSN |
| D1 reseed (Phase 3 carryover) | Run `wrangler d1 execute portfolio-db --file=./data/seed.sql` |

---

## Suggested Execution Order

1. **P0 SEO quick wins** (items 1–5): ✅ COMPLETE — structured data, sitemap lastmod
2. **P0 Performance** (items 9, 10): ✅ COMPLETE — preload + lazy loading
3. **P0 Accessibility** (items 14, 15): ✅ COMPLETE — ARIA labels + reduced motion
4. **P0 Security** (item 21): ✅ COMPLETE — SRI hash on Tailwind CDN

**P1 items — 9 complete, 2 pending user input:**
✅ Items 7, 11, 13, 16, 17, 18, 22, 23, 24 — all done
⏳ Item 6: Bing Webmaster Tools (need Bing account)
⏳ Item 12: Self-host Google Fonts (need font file downloads)

**Next up — P2 items (no user input needed):**
- Item 8: Add `og:image:alt` for accessibility
- Item 19: Respect `prefers-color-scheme` CSS
- Item 20: `lang` attributes on non-English content
- Item 25: Blog / case study section skeleton
5. **P1 items** as time permits

---

## Files Affected

- `index.html` — structured data, alt text, image dimensions, skip links, ARIA labels, preload/lazy
- `src/index.js` — sitemap lastmod, CSP SRI, rate limiting, vCard route
- `static/` — WebP/AVIF images, vCard file, self-hosted fonts
- `docs/PLAN.md` — update when items are completed

---

## Success Criteria

- Lighthouse accessibility ≥ 0.98 (mobile + desktop)
- Lighthouse performance ≥ 0.95 (mobile)
- Zero axe-core accessibility violations
- All images have `alt` or `aria-hidden`
- SRI hash valid on Tailwind CDN script
- Contact form rate-limited (max 5 submissions/minute per IP)

