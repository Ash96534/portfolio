# SEO Audit Checklist — Ashish Jadhav Portfolio

**Site:** `https://ashish-portfolio.aj96534.workers.dev`
**Audit date:** December 4, 2026
**Status:** All Phase 1 & Phase 2 items complete

---

## 1. Core SEO (On-Page) — HIGH PRIORITY

| # | Item | Status | Details |
|---|------|--------|---------|
| 1.1 | Title tag | ✅ Fixed | `"Ashish Jadhav — Portfolio \| Developer Tools & AI Infrastructure"` |
| 1.2 | Meta description | ✅ Present | ~160 chars, descriptive |
| 1.3 | Meta charset | ✅ Present | `UTF-8` |
| 1.4 | Viewport meta | ✅ Present | `width=device-width, initial-scale=1.0` |
| 1.5 | H1 tag | ✅ Present | One H1: `Ashish Jadhav` |
| 1.6 | Heading hierarchy | ✅ Fixed | h1 → h2 → h3 (no skipping) |
| 1.7 | Canonical URL | ✅ Present | `<link rel="canonical" href="https://ashish-portfolio.aj96534.workers.dev/">` |
| 1.8 | Open Graph tags | ✅ Present | `og:type`, `og:url`, `og:title`, `og:description`, `og:image`, `og:image:width/height/type` |
| 1.9 | Twitter Card tags | ✅ Present | `twitter:card`, `twitter:site`, `twitter:creator`, `twitter:title`, `twitter:description` |
| 1.10 | Language attribute | ✅ Present | `lang="en"` on `<html>` |

---

## 2. Technical SEO

| # | Item | Status | Details |
|---|------|--------|---------|
| 2.1 | robots.txt | ✅ Present | Worker route: `User-agent: *
Allow: /` |
| 2.2 | Sitemap.xml | ✅ Present | Worker route: XML with portfolio + resume URLs |
| 2.3 | llm.txt | ✅ Present | Worker route: AI crawler summary |
| 2.4 | 404 page | ⚠️ Missing | No custom 404 route — returns portfolio HTML |
| 2.5 | HTTPS | ✅ Present | Cloudflare Workers serves over HTTPS |
| 2.6 | Clean URLs | ✅ Present | No file extensions in routes |

---

## 3. Open Graph / Social Sharing

| # | Item | Status | Details |
|---|------|--------|---------|
| 3.1 | `og:title` | ✅ Present | `Ashish Jadhav — Portfolio` |
| 3.2 | `og:description` | ✅ Present | Descriptive, ~160 chars |
| 3.3 | `og:image` | ✅ Present | 1200×630 SVG at `/og-image.svg` |
| 3.4 | `og:url` | ✅ Present | Canonical URL |
| 3.5 | `og:type` | ✅ Present | `website` |
| 3.6 | `twitter:card` | ✅ Present | `summary_large_image` |
| 3.7 | `twitter:creator` | ✅ Present | `@Ash96534` |
| 3.8 | `twitter:site` | ✅ Present | `@Ash96534` |

---

## 4. Structured Data (JSON-LD)

| # | Item | Status | Details |
|---|------|--------|---------|
| 4.1 | Person schema | ✅ Present | `https://schema.org/Person` with name, url, image, jobTitle, email, sameAs |
| 4.2 | Organization schema | ❌ Missing | Not needed for personal portfolio |
| 4.3 | BreadcrumbList | ❌ Missing | Single-page site, not needed |
| 4.4 | WebPage schema | ❌ Missing | Could be added in Phase 3 |

---

## 5. Images & Media

| # | Item | Status | Details |
|---|------|--------|---------|
| 5.1 | OG image | ✅ Present | 1200×630 SVG |
| 5.2 | Favicon | ✅ Present | SVG at `/favicon.svg` |
| 5.3 | Apple touch icon | ❌ Missing | For iOS bookmarks — Phase 3 |
| 5.4 | Web app manifest | ❌ Missing | `manifest.json` — Phase 3 |
| 5.5 | Image alt text | ⚠️ Check | Wireframe images may lack alt attributes |
| 5.6 | Image dimensions | ⚠️ Check | Width/height attributes prevent CLS |

---

## 6. Performance / Lighthouse CI

| # | Item | Status | Details |
|---|------|--------|---------|
| 6.1 | lighthouserc.json | ✅ Present | URL + thresholds configured |
| 6.2 | Performance budget | ⚠️ Unknown | Tailwind CDN is external |
| 6.3 | Font loading | ⚠️ Check | Google Fonts — preload or font-display swap |
| 6.4 | Render-blocking resources | ⚠️ Check | Tailwind CDN script in `<head>` |
| 6.5 | Compression | ✅ Present | Cloudflare Workers auto-compresses |
| 6.6 | Cache headers | ✅ Present | robots.txt, llm.txt, sitemap.xml: 86400s |

---

## 7. Accessibility (WCAG)

| # | Item | Status | Details |
|---|------|--------|---------|
| 7.1 | Skip to content | ❌ Missing | No skip link for keyboard users — Phase 3 |
| 7.2 | Focus indicators | ⚠️ Check | Tailwind focus styles need verification |
| 7.3 | Color contrast | ✅ Fixed | project-link changed to `--text` |
| 7.4 | ARIA labels | ✅ Present | Multiple `aria-label` attributes |
| 7.5 | Landmark regions | ⚠️ Check | `<nav>`, `<main>`, `<footer>` semantic elements |
| 7.6 | Form labels | ⚠️ Check | Contact form may lack proper labels |

---

## 8. Security & Headers

| # | Item | Status | Details |
|---|------|--------|---------|
| 8.1 | Content Security Policy | ❌ Missing | Would break Tailwind CDN unless configured — Phase 3 |
| 8.2 | X-Content-Type-Options | ✅ Present | `nosniff` |
| 8.3 | X-Frame-Options | ✅ Present | `DENY` |
| 8.4 | Referrer-Policy | ✅ Present | `strict-origin-when-cross-origin` |
| 8.5 | Permissions-Policy | ✅ Present | `camera=(), microphone=(), geolocation=()` |

---

## 9. Analytics & Monitoring

| # | Item | Status | Details |
|---|------|--------|---------|
| 9.1 | Visitor counter | ✅ Present | KV-based at `/api/visitor` |
| 9.2 | Google Analytics | ❌ Missing | Or Plausible/Umami — Phase 3 |
| 9.3 | Search Console | ❌ Missing | Not verified — Phase 3 |
| 9.4 | Uptime monitoring | ❌ Missing | No uptime alerts — Phase 3 |
| 9.5 | Error tracking | ❌ Missing | No Sentry — Phase 3 |

---

## 10. PWA / Mobile

| # | Item | Status | Details |
|---|------|--------|---------|
| 10.1 | Web app manifest | ❌ Missing | `manifest.json` — Phase 3 |
| 10.2 | Service worker | ❌ Missing | No offline support — Phase 3 |
| 10.3 | Apple mobile web app | ❌ Missing | No `apple-mobile-web-app-*` meta tags — Phase 3 |

---

## Verification Results (Live Site)

All checks performed against `https://ashish-portfolio.aj96534.workers.dev`:

| Endpoint | Status | Content-Type | Notes |
|----------|--------|--------------|-------|
| `/` | 200 | text/html | All SEO tags present, 4 security headers |
| `/robots.txt` | 200 | text/plain | `User-agent: *
Allow: /` |
| `/llm.txt` | 200 | text/plain | AI crawler summary |
| `/sitemap.xml` | 200 | application/xml | Portfolio + resume URLs |
| `/og-image.svg` | 200 | image/svg+xml | 1200×630 social preview |
| `/favicon.svg` | 200 | image/svg+xml | AJ monogram |
| `/api/repos` | 200 | application/json | 52 repos including private `portfolio` |
| `/api/health` | 200 | application/json | `{"status":"ok"}` |

---

## Recommended Action Order (Phase 3)

**Quick wins:**
1. Add skip-to-content link
2. Verify in Google Search Console
3. Add privacy-friendly analytics

**Medium effort:**
4. Add web app manifest
5. Add Content-Security-Policy header
6. Add uptime monitoring
7. Reseed D1 database
