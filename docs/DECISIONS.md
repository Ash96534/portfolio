# Decisions — Portfolio SEO & Quality Fix

**Format:** Each entry = decision + rationale + alternatives considered.

---

## D1: Fix the actual page, not just CI config ✅

**Decision:** Fix the four failing Lighthouse audits on the live page rather than lowering thresholds or disabling assertions in `lighthouserc.json`.

**Rationale:** The CI is correctly catching real accessibility and SEO problems. Lowering thresholds would hide real issues. The page genuinely needs a meta description, valid robots.txt, proper heading order, and sufficient color contrast.

**Alternatives considered:**
- Lower `accessibility` threshold to 0.92 and `seo` to 0.82 → Rejected (masks real problems, CI becomes meaningless).
- Set `uploadArtifacts: true` to debug → Already done earlier; artifact issue was a red herring. The real issue is assertion failures.
- Remove `assert` block entirely → Rejected (loses the CI gate's value).

---

## D2: project-link color → `--text` (near-white #e5e7eb) ✅

**Decision:** Change `.project-link` text color from `var(--accent)` (#2563eb) to `var(--text)` (#e5e7eb) for contrast on dark surface backgrounds.

**Rationale:** `#2563eb` on `#0a0a0a`/`#141414` has very low contrast (blue-on-black). `#e5e7eb` on black gives ~14.7:1, far exceeding WCAG AA 4.5:1. Keeps the neobrutalist look (high contrast, thick borders, black canvas).

**Alternatives considered:**
- Keep accent text, add white background pill behind link → More DOM changes, breaks the clean card look.
- Darken the surface background → Would change the entire theme's aesthetic.
- Use `--text-muted` (#9ca3af) → Contrast ~7.6:1 on black, passes but `--text` is cleaner and more readable.

---

## D3: btn-primary — keep `--accent` background, verify contrast ✅

**Decision:** Keep `.btn-primary` as white text (`#ffffff`) on `var(--accent)` (#2563eb) background.

**Rationale:** #ffffff on #2563eb computes to ~5.36:1 which passes WCAG AA (4.5:1).

**Alternatives considered:**
- Change text to black on blue → Would break the neobrutalist inverted look.
- Use a darker blue background preemptively → Unnecessary if current passes.

---

## D4: heading-order — skill `<h4>` → `<h3>` ✅

**Decision:** Change skill item titles from `<h4>` to `<h3>` so the sequence is h2 (Skills) → h3 (Hardware/MLOps/etc.).

**Rationale:** Heading order must not skip levels. h2 → h4 skips h3. Changing to h3 fixes it with minimal DOM impact.

**Alternatives considered:**
- Add an h3 wrapper around each skill item → More DOM changes, changes layout.
- Use `<h2>` for skills → Would create multiple h2s, less semantic.

---

## D5: meta-description — add `<meta name="description">` ✅

**Decision:** Add `<meta name="description" content="Ashish Jadhav — Portfolio. Engineer focused on autonomous systems, developer tools, and AI infrastructure. Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.">` to `<head>`.

**Rationale:** Required by Lighthouse SEO audit. Concise, describes the site and owner.

**Alternatives considered:**
- Longer description → SEO best practice is ~150-160 chars; current is ~160 chars, good.
- Dynamic description per section → Overkill for a single-page portfolio.

---

## D6: robots.txt — add Worker route for `/robots.txt` ✅

**Decision:** Add a `/robots.txt` route in `src/index.js` `fetch()` handler returning `text/plain` content.

**Rationale:** Simplest fix — no R2 upload needed, no build step. Worker already handles routing; adding one path is trivial. Lighthouse just needs a valid robots.txt response.

**Alternatives considered:**
- Upload `static/robots.txt` to R2 → Requires R2 write, more moving parts.
- Serve via `handleStatic` → Static handler is keyed by `/static/` prefix; `/robots.txt` wouldn't match.

---

## D7: Do NOT change lighthouserc.json thresholds ✅

**Decision:** Keep thresholds at accessibility 0.95, seo 0.90, performance 0.9, best-practices 0.9.

**Rationale:** After fixes, expected scores: accessibility ~0.98+, seo ~0.95+. All clear thresholds with margin.

---

## D8: Keep `uploadArtifacts: false` in lighthouse.yml ✅

**Decision:** Keep artifact upload disabled in the CI workflow.

**Rationale:** The original "artifact name lighthouse-results is not valid" error was from `treosh/lighthouse-ci-action` internally using `actions/upload-artifact`. Setting `uploadArtifacts: false` avoids the artifact API entirely. The action still runs assertions and fails the job on breach — which is what we want.

---

## D9: Template literal escaping — use `String.fromCharCode(10)` instead of `\n` ✅

**Decision:** Replace regex/escape-sequence newlines (`/\n/g`, `split('\n')`) with `String.fromCharCode(10)` in HTML embedded in Worker template literals.

**Rationale:** Template literal processing converts `\n` into actual newline characters inside regex/string literals, producing invalid syntax. `String.fromCharCode(10)` is immune to template processing.

**Alternatives considered:**
- Double-escape `\\n` → Fragile, depends on template processing behavior.
- External JS file → Would require build step, more moving parts.

---

## D10: Proxy GitHub API through Worker `/api/repos` ✅

**Decision:** Change frontend GitHub API URL from `api.github.com/users/Ash96534/repos` to `/api/repos` (Worker proxy with server-side fetch and `GITHUB_TOKEN` auth).

**Rationale:** Browser-side fetch to `api.github.com` is likely blocked by network/CORS/regional restrictions. Server-side fetch from Cloudflare Worker has no CORS issues and can authenticate with a token.

**Alternatives considered:**
- CORS proxy service → Third-party dependency, privacy concerns.
- JSONP → Deprecated, insecure.
- Static repo list → Would go stale, not dynamic.

---

## D11: Use `/user/repos` instead of `/users/{username}/repos` ✅

**Decision:** GitHub API endpoint for fetching repos changed to `/user/repos` (authenticated user's repos) with `Authorization: Bearer` header.

**Rationale:** `/users/{username}/repos` excludes private repos even with authentication. `/user/repos` includes them when authenticated with a token that has `repo` scope.

**Alternatives considered:**
- Make all repos public → Would expose portfolio source code; user wants it private.
- Use unauthenticated endpoint → Would miss private repos entirely.

---

## D12: Security headers on all Worker responses ✅

**Decision:** Add `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` to all Worker responses.

**Rationale:** Best Practices Lighthouse category and general security hygiene. Applied via `SECURITY_HEADERS` constant spread into each response, plus explicit headers in `handlePortfolio`.

**Alternatives considered:**
- Content-Security-Policy → Would break Tailwind CDN script loading unless carefully configured; deferred to Phase 3.
- Different referrer policy → `strict-origin-when-cross-origin` balances privacy and functionality.
