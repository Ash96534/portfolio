// Worker audit & unit tests — Node.js built-in modules only
// Run: node test/audit.test.js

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

function assertMatches(haystack, regex, message) {
  assert(regex.test(haystack), message);
}

console.log("🔍 Worker Code Audit & Unit Tests\n");

const workerSrc = fs.readFileSync(WORKER_PATH, "utf-8");
const htmlSrc = fs.readFileSync(HTML_PATH, "utf-8");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 1: Syntax & structure
// ═════════════════════════════════════════════════════════════════════════════════
console.log("1. Syntax & Structure");
try {
  require("child_process").execSync("node --check " + WORKER_PATH, { stdio: "pipe" });
  assert(true, "src/index.js passes node --check");
} catch (e) {
  assert(false, "src/index.js passes node --check");
}
assertMatches(workerSrc, /export default \{/, "Exports default object");
assertMatches(workerSrc, /async fetch\(request, env, ctx\)/, "Has fetch handler");
assertMatches(workerSrc, /async scheduled\(controller, env, ctx\)/, "Has scheduled handler");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 2: Security headers on ALL response paths
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n2. Security Headers Coverage");
assert(workerSrc.includes("const SECURITY_HEADERS = {"), "SECURITY_HEADERS constant defined");
assertContains(workerSrc, "'X-Content-Type-Options': 'nosniff'", "X-Content-Type-Options");
assertContains(workerSrc, "'X-Frame-Options': 'DENY'", "X-Frame-Options");
assertContains(workerSrc, "'Referrer-Policy': 'strict-origin-when-cross-origin'", "Referrer-Policy");
assertContains(workerSrc, "'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'", "Permissions-Policy");
assertContains(workerSrc, "'Content-Security-Policy'", "Content-Security-Policy");

// Every API response path must spread SECURITY_HEADERS
const apiResponsePaths = [
  "/api/visitor",
  "/api/projects",
  "/api/contact",
  "/api/repos",
  "/api/health",
];
for (const apiPath of apiResponsePaths) {
  assertContains(workerSrc, apiPath, `Route registered: ${apiPath}`);
}

// Count occurrences of ...SECURITY_HEADERS — should be on all response paths
const securitySpreadCount = (workerSrc.match(/\.\.\.SECURITY_HEADERS/g) || []).length;
console.log(`  ...SECURITY_HEADERS occurrences: ${securitySpreadCount}`);
assert(securitySpreadCount >= 12, "Security headers spread on 12+ response paths (all APIs + static + pages)");

// No bare 'Content-Type' without nearby SECURITY_HEADERS on API paths
// Check that handleApi responses all use SECURITY_HEADERS
const apiSection = workerSrc.substring(
  workerSrc.indexOf("async handleApi"),
  workerSrc.indexOf("async handleVisitor")
);
assertMatches(apiSection, /\.\.\.SECURITY_HEADERS/, "handleApi responses use SECURITY_HEADERS");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 3: Route handlers & paths
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n3. Route Handlers & Paths");
assertContains(workerSrc, "async handlePortfolio(request, env, ctx)", "handlePortfolio");
assertContains(workerSrc, "async handleResume()", "handleResume");
assertContains(workerSrc, "async handleVisitor(request, env)", "handleVisitor");
assertContains(workerSrc, "async handleProjects(env)", "handleProjects");
assertContains(workerSrc, "async handleRepos(env)", "handleRepos");
assertContains(workerSrc, "async handleContact(request, env, ctx)", "handleContact");
assertContains(workerSrc, "async handleStatic(request, env, ctx, path)", "handleStatic");
assertContains(workerSrc, "/api/health", "/api/health route");
assertContains(workerSrc, "path === '/resume' || path === '/resume/'", "/resume + /resume/");
assertContains(workerSrc, "path === '/robots.txt'", "/robots.txt");
assertContains(workerSrc, "path === '/llm.txt'", "/llm.txt");
assertContains(workerSrc, "path === '/sitemap.xml'", "/sitemap.xml");
assertContains(workerSrc, "path.startsWith('/api/')", "/api/* prefix");
assertContains(workerSrc, "path.startsWith('/static/')", "/static/* prefix");
assertContains(workerSrc, "return this.handlePortfolio", "Default falls to handlePortfolio");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 4: Input validation & error handling
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n4. Input Validation & Error Handling");
assertContains(workerSrc, "Missing required fields", "Contact form validates required fields");
assertContains(workerSrc, "status: 400", "Contact returns 400 on missing fields");
assertContains(workerSrc, "status: 500", "Contact returns 500 on server error");
assertContains(workerSrc, "Resume unavailable", "HandleResume has error fallback");
assertMatches(workerSrc, /try \{[\s\S]*?atob\(INLINE_RESUME\)/, "Resume base64 decode in try/catch");
assertContains(workerSrc, "console.error\('[handleStatic]", "handleStatic logs errors instead of swallowing");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 5: GitHub proxy
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n5. GitHub Proxy");
assertContains(workerSrc, "/user/repos", "Uses /user/repos (includes private repos)");
assertContains(workerSrc, "env.GITHUB_TOKEN", "GITHUB_TOKEN from env binding");
assertContains(workerSrc, "Bearer \${env.GITHUB_TOKEN}", "Bearer auth header");
assertContains(workerSrc, "'User-Agent': 'Ashish-Portfolio-Worker'", "User-Agent header set");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 6: HTML content checks
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n6. HTML Content (INLINE_HTML mirror)");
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
assertNotContains(htmlSrc, "console.log", "No leftover debug console.log in HTML");
assertMatches(htmlSrc, /min-height: 44px/, "Touch target CSS present");
assertMatches(htmlSrc, /:focus-visible/, "Focus-visible CSS present");
assertMatches(htmlSrc, /media="print" onload/, "Font preloading (non-blocking)");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 7: Resume
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n7. Resume");
assert(workerSrc.includes("const INLINE_RESUME = "), "INLINE_RESUME constant defined");
const resumeMatch = workerSrc.match(/INLINE_RESUME = `([^`]+)`/);
if (resumeMatch) {
  const b64 = resumeMatch[1];
  assert(/^[A-Za-z0-9+/=]+$/.test(b64), "INLINE_RESUME is valid base64 chars");
  assert(b64.length > 100000, "INLINE_RESUME is substantial (>100k chars)");
  // Verify it decodes to a valid PDF header (%PDF)
  try {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const header = String.fromCharCode(...bytes.slice(0, 5));
    assert(header === "%PDF-", "Resume decodes to valid PDF header");
  } catch (e) {
    assert(false, "Resume decodes to valid PDF header");
  }
}

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 8: Bindings
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n8. Bindings");
assertContains(workerSrc, "env.VISITOR_KV", "VISITOR_KV binding referenced");
assertContains(workerSrc, "env.DB", "D1 database binding referenced");
assertContains(workerSrc, "env.ASSETS", "R2 assets binding referenced");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 9: No empty catch blocks or debug code
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n9. Code Quality");
assertNotContains(workerSrc, "} catch (e) {}\n", "No empty catch blocks");
assertNotContains(workerSrc, "// DEBUG", "No leftover debug markers");
// console.log is only allowed in healthCheck (intentional cron logging)
const healthCheckSection = workerSrc.substring(
  workerSrc.indexOf("async healthCheck"),
  workerSrc.indexOf("const INLINE_CSS")
);
const nonHealthLogMatches = workerSrc.match(/console\.log/g) || [];
const healthLogMatches = healthCheckSection.match(/console\.log/g) || [];
assert(nonHealthLogMatches.length === healthLogMatches.length, "No console.log outside healthCheck");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 10: P1 Upgrades
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n10. P1 Upgrades");
assertContains(workerSrc, "report-uri /api/csp-report", "CSP report-uri configured");
assertContains(workerSrc, "async handleCspReport(request)", "handleCspReport method");
assertContains(workerSrc, "path === '/api/csp-report'", "/api/csp-report route");
assertContains(workerSrc, "async checkRateLimit(env, key, maxRequests, windowSeconds)", "checkRateLimit helper");
assertContains(workerSrc, "rate_limit:contact:", "Contact rate limit key");
assertContains(workerSrc, "rate_limit:visitor:", "Visitor rate limit key");
assertContains(workerSrc, "path === '/vcard'", "/vcard route");
assertContains(workerSrc, "async handleVCard()", "handleVCard method");
assertContains(workerSrc, 'BEGIN:VCARD', "VCard content template");
assertContains(htmlSrc, 'property="article:author"', "article:author OG tag");
assertContains(htmlSrc, 'property="article:publisher"', "article:publisher OG tag");
assertMatches(htmlSrc, /display=optional/, "font-display=optional");
assertMatches(htmlSrc, /@media print/, "Print stylesheet CSS");
assertContains(htmlSrc, 'skip-links', "Skip links navigation");
assertMatches(htmlSrc, /\.skip-links a/, "Skip links CSS styling");

// ═════════════════════════════════════════════════════════════════════════════════
// SECTION 11: P2 — Blog / Case Study Skeleton
// ═════════════════════════════════════════════════════════════════════════════════
console.log("\n11. P2 — Blog");
assertContains(workerSrc, "path === '/blog'", "/blog route");
assertContains(workerSrc, "path.startsWith('/blog/')", "/blog/:slug route");
assertContains(workerSrc, "async handleBlogIndex()", "handleBlogIndex method");
assertContains(workerSrc, "async handleBlogPost(slug)", "handleBlogPost method");
assertContains(workerSrc, "INLINE_BLOG_POSTS", "INLINE_BLOG_POSTS constant defined");
assertContains(htmlSrc, 'href="/blog"', "Blog nav link in sidebar");
assertMatches(htmlSrc, /og:image:alt/, "OG image alt text");

// ═════════════════════════════════════════════════════════════════════════════════
// Summary
// ═════════════════════════════════════════════════════════════════════════════════
console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`Audit Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
else console.log("All audit checks passed ✅");