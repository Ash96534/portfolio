// Worker route tests — Node.js built-in modules only (no external deps)
// Run: node test/worker.test.js

const fs = require("fs");
const path = require("path");

const WORKER_PATH = path.join(__dirname, "..", "src", "index.js");
const HTML_PATH = path.join(__dirname, "..", "index.html");

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
    console.log(`  ✅ ${message}`);
  } else {
    failed++;
    console.log(`  ❌ ${message}`);
  }
}

function assertContains(haystack, needle, message) {
  assert(haystack.includes(needle), message);
}

function assertNotContains(haystack, needle, message) {
  assert(!haystack.includes(needle), message);
}

console.log("🧪 Worker Route Tests\n");

const workerSrc = fs.readFileSync(WORKER_PATH, "utf-8");
const htmlSrc = fs.readFileSync(HTML_PATH, "utf-8");

// ── 1. Syntax check ──────────────────────────────────────────────
console.log("1. Syntax");
try {
  require("child_process").execSync("node --check " + WORKER_PATH, { stdio: "pipe" });
  assert(true, "src/index.js passes node --check");
} catch (e) {
  assert(false, "src/index.js passes node --check");
}

// ── 2. Security headers constant ─────────────────────────────────
console.log("\n2. Security Headers");
assert(workerSrc.includes("const SECURITY_HEADERS = {"), "SECURITY_HEADERS constant defined");
assertContains(workerSrc, "'X-Content-Type-Options': 'nosniff'", "X-Content-Type-Options header");
assertContains(workerSrc, "'X-Frame-Options': 'DENY'", "X-Frame-Options header");
assertContains(workerSrc, "'Referrer-Policy': 'strict-origin-when-cross-origin'", "Referrer-Policy header");
assertContains(workerSrc, "'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'", "Permissions-Policy header");
assertContains(workerSrc, "'Content-Security-Policy'", "Content-Security-Policy header");

// ── 3. Route handlers ────────────────────────────────────────────
console.log("\n3. Routes");
assertContains(workerSrc, "async handlePortfolio(request, env, ctx)", "handlePortfolio handler");
assertContains(workerSrc, "async handleResume()", "handleResume handler");
assertContains(workerSrc, "async handleVisitor(request, env)", "handleVisitor handler");
assertContains(workerSrc, "async handleProjects(env)", "handleProjects handler");
assertContains(workerSrc, "async handleRepos(env)", "handleRepos handler");
assertContains(workerSrc, "async handleContact(request, env, ctx)", "handleContact handler");
assertContains(workerSrc, "/api/health", "handleHealth route (inline)");

// ── 4. Route paths ───────────────────────────────────────────────
console.log("\n4. Route Paths");
assertContains(workerSrc, "path === '/resume' || path === '/resume/'", "/resume + /resume/ route");
assertContains(workerSrc, "path === '/robots.txt'", "/robots.txt route");
assertContains(workerSrc, "path === '/llm.txt'", "/llm.txt route");
assertContains(workerSrc, "path === '/sitemap.xml'", "/sitemap.xml route");
assertContains(workerSrc, "path.startsWith('/api/')", "/api/* route prefix");
assertContains(workerSrc, "path.startsWith('/static/')", "/static/* route prefix");
assertContains(workerSrc, "return this.handlePortfolio", "Default: handlePortfolio for root");

// ── 5. HTML content checks ───────────────────────────────────────
console.log("\n5. HTML Content (INLINE_HTML mirror)");
assertContains(htmlSrc, '<title>Ashish Jadhav', "Title tag present");
assertContains(htmlSrc, 'name="description"', "Meta description present");
assertContains(htmlSrc, 'rel="canonical"', "Canonical URL present");
assertContains(htmlSrc, 'property="og:title"', "OG title present");
assertContains(htmlSrc, 'property="og:image"', "OG image present");
assertContains(htmlSrc, 'name="twitter:card"', "Twitter card present");
assertContains(htmlSrc, 'rel="manifest"', "Manifest link present");
assertContains(htmlSrc, 'id="main-content"', "main-content skip target");
assertContains(htmlSrc, 'skip-to-content', "Skip-to-content link");
assertContains(htmlSrc, 'application/ld+json', "JSON-LD present");
assertNotContains(htmlSrc, "Skeleton (Desktop)", "No 'Skeleton (Desktop)' placeholder");

// ── 6. Resume ────────────────────────────────────────────────────
console.log("\n6. Resume");
assert(workerSrc.includes("const INLINE_RESUME = "), "INLINE_RESUME constant defined");
const resumeMatch = workerSrc.match(/INLINE_RESUME = `([^`]+)`/);
if (resumeMatch) {
  const b64 = resumeMatch[1];
  assert(/^[A-Za-z0-9+/=]+$/.test(b64), "INLINE_RESUME is valid base64");
  assert(b64.length > 100000, "INLINE_RESUME is substantial (>100k chars)");
}

// ── 7. D1 / KV bindings referenced ───────────────────────────────
console.log("\n7. Bindings");
assertContains(workerSrc, "VISITOR_KV", "VISITOR_KV binding referenced");
assertContains(workerSrc, "env.DB", "D1 database binding referenced");
assertContains(workerSrc, "env.ASSETS", "R2 assets binding referenced");

// ── 8. GitHub proxy ──────────────────────────────────────────────
console.log("\n8. GitHub Proxy");
assertContains(workerSrc, "/user/repos", "Uses /user/repos endpoint");
assertContains(workerSrc, "env.GITHUB_TOKEN", "GITHUB_TOKEN from env");
assertContains(workerSrc, "Bearer ${env.GITHUB_TOKEN}", "Bearer auth header");

// ── Summary ──────────────────────────────────────────────────────
console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
else console.log("All tests passed ✅");