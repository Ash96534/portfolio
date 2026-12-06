# Phase 4 — Mobile, Performance & Testing (PLANNED)

**Status:** Not started
**Trigger:** Phase 3 complete (all deployable items done; 4 user-input items pending)

## Motivation

The portfolio is SEO-complete and secure, but three gaps remain:
1. **Mobile** — only the desktop wireframe is implemented; mobile users get a desktop layout scaled down.
2. **Performance** — Tailwind CDN loads in `<head>` (render-blocking), no font preloading, no lazy loading.
3. **Testing** — no automated tests for the Worker routes or frontend JS.

## Proposed Tasks

| # | Task | Effort | Can execute independently? |
|---|------|--------|---------------------------|
| 1 | Mobile wireframe integration (responsive breakpoints, touch targets) | High | Yes |
| 2 | Font preloading + Tailwind CDN `async`/defer | Medium | Yes |
| 3 | Lazy load images + width/height attributes | Medium | Yes |
| 4 | Worker route tests (Node + `undici` or `node:http`) | Medium | Yes |
| 5 | Frontend JS smoke test (IIFE execution, `repoGrid` null check) | Medium | Partially (can't run in browser) |
| 6 | Accessibility deep dive (ARIA, focus order, screen reader labels) | Medium | Yes (code review) |
| 7 | Staging environment / preview deployments | Low | Yes (wrangler branches) |
| 8 | Content/blog section | High | Yes |

## Blocked / Needs User Input

- D1 reseed (needs `wrangler d1 execute` — user must run)
- GSC verification token (user must provide)
- Analytics domain (user must provide)
- Sentry DSN (user must provide)

## Success Criteria

- Mobile Lighthouse accessibility score ≥ 0.95
- Performance score ≥ 0.90 with mobile preset
- All Worker routes have passing unit tests
- No `aria-hidden` or missing-label issues on interactive elements
