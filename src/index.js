#!/usr/bin/env node
/**
 * Cloudflare Worker — Ashish Jadhav Portfolio
 * Over-engineered edge application with:
 *  - HTML page serving
 *  - REST API backed by D1 (SQLite)
 *  - Visitor counter via KV
 *  - Asset serving from R2
 *  - Cron-triggered health checks
 */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          ...SECURITY_HEADERS,
        },
      });
    }

    // API routes
    if (path.startsWith('/api/')) {
      return this.handleApi(request, env, ctx, path);
    }

    // Static assets
    if (path.startsWith('/static/')) {
      return this.handleStatic(request, env, ctx, path);
    }

    // robots.txt
    if (path === '/robots.txt') {
      return new Response('User-agent: *\nAllow: /\n', {
        headers: {
          'Content-Type': 'text/plain',
          'Cache-Control': 'public, max-age=86400',
          ...SECURITY_HEADERS,
        },
      });
    }

    // llm.txt
    if (path === '/llm.txt') {
      return new Response(`Ashish Jadhav — Portfolio
    Engineer focused on autonomous systems, developer tools, and AI infrastructure.
    Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.

    Site: https://ashish-portfolio.aj96534.workers.dev
    GitHub: https://github.com/Ash96534
    Resume: https://ashish-portfolio.aj96534.workers.dev/resume
    Contact: aj96534@example.com

    Projects:
    - DevSearch — Vertical developer search engine with strict operators, no ads
    - Crypto Pay Monitor — Crypto subscription payment tracking
    - AgentOps / AgentIDE / ModelMesh — Open-source AI platform alternatives
    - Lapicomp — Matplotlib-based computational tool
    - Aider Shell — AI-assisted developer tool

    Technical skills: Hardware, distributed systems, MLOps, Python, .NET, JavaScript, Cloudflare Workers.
    `, {
        headers: {
          'Content-Type': 'text/plain',
          'Cache-Control': 'public, max-age=86400',
          ...SECURITY_HEADERS,
        },
      });
    }

    // sitemap.xml
    if (path === '/sitemap.xml') {
      const today = new Date().toISOString().split('T')[0];
      return new Response(`<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url>
    <loc>https://ashish-portfolio.aj96534.workers.dev/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
      </url>
      <url>
        <loc>https://ashish-portfolio.aj96534.workers.dev/resume</loc>
        <lastmod>${today}</lastmod>
        <changefreq>monthly</changefreq>
        <priority>0.8</priority>
      </url>
    </urlset>
    `, {
        headers: {
          'Content-Type': 'application/xml',
          'Cache-Control': 'public, max-age=86400',
          ...SECURITY_HEADERS,
        },
      });
    }

    // Resume download
    if (path === '/resume' || path === '/resume/') {
      return this.handleResume();
    }

    // vCard download
    if (path === '/vcard' || path === '/vcard/') {
      return this.handleVCard();
    }

    // Blog index
    if (path === '/blog' || path === '/blog/') {
      return this.handleBlogIndex();
    }

    // Individual blog post
    if (path.startsWith('/blog/')) {
      const slug = path.replace('/blog/', '').replace(/\/$/, '');
      if (slug) {
        return this.handleBlogPost(slug);
      }
    }

    // Default: serve portfolio HTML
    return this.handlePortfolio(request, env, ctx);
  },

  async handleApi(request, env, ctx, path) {
    const url = new URL(request.url);

    // Visitor counter
    if (path === '/api/visitor' && request.method === 'GET') {
      return this.handleVisitor(request, env);
    }

    // Projects
    if (path === '/api/projects' && request.method === 'GET') {
      return this.handleProjects(env);
    }

    // Contact form
    if (path === '/api/contact' && request.method === 'POST') {
      return this.handleContact(request, env, ctx);
    }

    // GitHub repos (proxied server-side)
    if (path === '/api/repos' && request.method === 'GET') {
      return this.handleRepos(env);
    }

    // CSP violation reporting
    if (path === '/api/csp-report' && request.method === 'POST') {
      return this.handleCspReport(request);
    }

    // Health check
    if (path === '/api/health') {
      return new Response(JSON.stringify({ status: 'ok', timestamp: Date.now() }), {
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  },

  async handleVisitor(request, env) {
    // Rate limit: 60 requests per minute per IP
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rateKey = `rate_limit:visitor:${ip}`;
    const rateLimit = await this.checkRateLimit(env, rateKey, 60, 60);
    if (!rateLimit.allowed) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded. Try again later.' }), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }

    let count = 0;
    try {
      const existing = await env.VISITOR_KV.get('visitor_count');
      count = existing ? parseInt(existing, 10) + 1 : 1;
      await env.VISITOR_KV.put('visitor_count', String(count));
    } catch (e) {
      count = 0;
    }
    return new Response(JSON.stringify({ count }), {
      headers: {
        'Content-Type': 'application/json',
        ...SECURITY_HEADERS,
      },
    });
  },

  async handleResume() {
    try {
      const pdfBytes = Uint8Array.from(atob(INLINE_RESUME), c => c.charCodeAt(0));
      return new Response(pdfBytes, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="ashish_jadhav_resume_nov_2026.pdf"',
          'Cache-Control': 'public, max-age=86400',
          ...SECURITY_HEADERS,
        },
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'Resume unavailable' }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }
  },

  async handleVCard() {
    const vcf = `BEGIN:VCARD
VERSION:3.0
FN:Ashish Jadhav
N:Jadhav;Ashish;;;
ORG:DYPIU Pune
TITLE:Computer Science Engineering Student
EMAIL;TYPE=INTERNET;TYPE=HOME:aj96534@example.com
TEL;TYPE=CELL:+91 7028418827
URL:https://ashish-portfolio.aj96534.workers.dev
ADR;TYPE=HOME:;;Pune, Maharashtra;India;;
NOTE:Engineer focused on autonomous systems, developer tools, and AI infrastructure. Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.
END:VCARD
`;
    return new Response(vcf, {
      headers: {
        'Content-Type': 'text/vcard;charset=utf-8',
        'Content-Disposition': 'attachment; filename="ashish_jadhav.vcf"',
        'Cache-Control': 'public, max-age=86400',
        ...SECURITY_HEADERS,
      },
    });
  },

  async handleBlogIndex() {
    const list = INLINE_BLOG_POSTS.map(({ slug, title, date, excerpt }) => ({
      slug,
      title,
      date,
      excerpt,
      url: `/blog/${slug}`,
    }));
    return new Response(JSON.stringify(list), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
        ...SECURITY_HEADERS,
      },
    });
  },

  async handleBlogPost(slug) {
    const post = INLINE_BLOG_POSTS.find((p) => p.slug === slug);
    if (!post) {
      return new Response(JSON.stringify({ error: 'Post not found' }), {
        status: 404,
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${post.title} — Ashish Jadhav</title><link rel="canonical" href="https://ashish-portfolio.aj96534.workers.dev/blog/${post.slug}"><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:650px;margin:2rem auto;padding:1rem;line-height:1.6;color:#1a1a1a;background:#fff}header{border-bottom:2px solid #D97707;padding-bottom:1rem;margin-bottom:1rem}time{color:#666}a{color:#D97707}pre{background:#f4f4f4;padding:1rem;border-radius:4px;overflow:auto}</style></head><body><header><a href="/">← Back to Portfolio</a><h1>${post.title}</h1><time datetime="${post.date}">${post.date}</time></header><article>${post.content}</article><footer><p><a href="/blog">Back to Blog</a></p></footer></body></html>`;
    return new Response(html, {
      headers: {
        'Content-Type': 'text/html;charset=UTF-8',
        'Cache-Control': 'public, max-age=3600',
        ...SECURITY_HEADERS,
      },
    });
  },

  async handleProjects(env) {
    try {
      const { results } = await env.DB.prepare(
        'SELECT title, description, emoji, tags, url, featured FROM projects WHERE featured = 1 ORDER BY created_at DESC'
      ).all();
      return new Response(JSON.stringify(results), {
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    } catch (e) {
      return new Response(JSON.stringify([]), {
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }
  },

  async handleRepos(env) {
    try {
      const res = await fetch('https://api.github.com/user/repos?per_page=100&sort=updated', {
        headers: {
          'User-Agent': 'Ashish-Portfolio-Worker',
          'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
        },
      });
      if (!res.ok) {
        return new Response(JSON.stringify([]), {
          headers: {
            'Content-Type': 'application/json',
            ...SECURITY_HEADERS,
          },
        });
      }
      const data = await res.json();
      return new Response(JSON.stringify(data), {
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    } catch (e) {
      return new Response(JSON.stringify([]), {
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }
  },

  async handleCspReport(request) {
    try {
      const report = await request.json();
      console.error('[CSP Report]', JSON.stringify(report, null, 2));
    } catch (e) {
      console.error('[CSP Report] Invalid report:', e.message);
    }
    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        'Content-Type': 'application/json',
        ...SECURITY_HEADERS,
      },
    });
  },

  async checkRateLimit(env, key, maxRequests, windowSeconds) {
    try {
      const existing = await env.VISITOR_KV.get(key);
      const now = Date.now();
      const windowStart = now - windowSeconds * 1000;

      let entries = [];
      if (existing) {
        try {
          entries = JSON.parse(existing).filter((t) => t > windowStart);
        } catch (e) {
          entries = [];
        }
      }

      if (entries.length >= maxRequests) {
        return { allowed: false, remaining: 0, reset: entries[0] + windowSeconds * 1000 };
      }

      entries.push(now);
      await env.VISITOR_KV.put(key, JSON.stringify(entries));
      return { allowed: true, remaining: maxRequests - entries.length };
    } catch (e) {
      // Fail open — allow request if KV fails
      return { allowed: true, remaining: maxRequests };
    }
  },

  async handleContact(request, env, ctx) {
    // Rate limit: 5 submissions per minute per IP
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rateKey = `rate_limit:contact:${ip}`;
    const rateLimit = await this.checkRateLimit(env, rateKey, 5, 60);
    if (!rateLimit.allowed) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded. Try again later.' }), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }

    try {
      const data = await request.json();
      if (!data.name || !data.email || !data.subject || !data.message) {
        return new Response(JSON.stringify({ error: 'Missing required fields' }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            ...SECURITY_HEADERS,
          },
        });
      }
      await env.DB.prepare(
        'INSERT INTO contact_messages (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(data.name, data.email, data.subject, data.message, Date.now()).run();

      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          ...SECURITY_HEADERS,
        },
      });
    }
  },

  async handleStatic(request, env, ctx, path) {
    const key = path.replace('/static/', '');
    try {
      const obj = await env.ASSETS.get(key);
      if (obj) {
        return new Response(obj.body, {
          headers: {
            'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
            'Cache-Control': 'public, max-age=86400',
            ...SECURITY_HEADERS,
          },
        });
      }
    } catch (e) {
      console.error('[handleStatic] Asset fetch failed:', e.message);
    }

    if (key === 'css/main.css') {
      return new Response(INLINE_CSS, {
        headers: {
          'Content-Type': 'text/css',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          ...SECURITY_HEADERS,
        },
      });
    }
    if (key === 'js/app.js') {
      return new Response(INLINE_JS, {
        headers: {
          'Content-Type': 'application/javascript',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          ...SECURITY_HEADERS,
        },
      });
    }

    return new Response('Not found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain',
        ...SECURITY_HEADERS,
      },
    });
  },

  async handlePortfolio(request, env, ctx) {
    return new Response(INLINE_HTML, {
      headers: {
        'Content-Type': 'text/html;charset=UTF-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://api.github.com; object-src 'none'; base-uri 'self'; report-uri /api/csp-report",
      },
    });
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(this.healthCheck(env));
  },

  async healthCheck(env) {
    try {
      await env.DB.prepare('SELECT 1').run();
      console.log('[HealthCheck] Database OK');
    } catch (e) {
      console.error('[HealthCheck] Database failed:', e.message);
    }
    try {
      await env.VISITOR_KV.get('health_check');
      console.log('[HealthCheck] KV OK');
    } catch (e) {
      console.error('[HealthCheck] KV failed:', e.message);
    }
  },
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://api.github.com; object-src 'none'; base-uri 'self'; report-uri /api/csp-report",
};

// ── Blog posts ──
const INLINE_BLOG_POSTS = [
  {
    slug: 'devsearch-vertical-search-engine',
    title: 'Building DevSearch: A Vertical Developer Search Engine',
    date: '2026-11-15',
    excerpt: 'Why existing developer search is broken, and how DevSearch fixes it with 15 strict query operators, SQLite FTS5, and an ad-free $5-10/mo model.',
    content: `<h2>Why I Built DevSearch</h2><p>General-purpose search engines are optimized for commerce, not code. When you're looking for a specific library, API reference, or debugging tip, you wade through ads, SEO spam, and outdated Stack Overflow threads.</p><p>DevSearch is my answer: a vertical search engine built specifically for developers. It uses 15 strict query operators (exact match, site:, filetype:, intitle:, etc.), SQLite FTS5 for full-text search, and Meilisearch for semantic ranking. No ads. No tracking. Just results.</p><h2>Technical Choices</h2><ul><li>Python backend with FastAPI</li><li>SQLite FTS5 for full-text search</li><li>Meilisearch for semantic ranking</li><li>$5-10/mo SaaS model to stay sustainable</li></ul><h2>Try It</h2><p>Visit <a href="https://ashish-portfolio.aj96534.workers.dev">ashish-portfolio.aj96534.workers.dev</a> to see the project.</p>`,
  },
  {
    slug: 'crypto-pay-monitor-no-stripe',
    title: 'Crypto Pay Monitor: Subscription Payments Without Stripe or KYC',
    date: '2026-11-08',
    excerpt: 'A wallet-based subscription payment system using USDC/SOL. No Stripe, no KYC, no identity verification — fully programmatic crypto payments.',
    content: `<h2>Problem</h2><p>Stripe requires identity verification, bank accounts, and charges 2.9% + 30¢ per transaction. For developers selling digital products globally, that's a lot of friction.</p><p>Crypto Pay Monitor is a wallet-based subscription payment system. Users connect their wallet (USDC on Solana, or other chains), and payments are handled programmatically. No Stripe. No KYC. No identity verification.</p><h2>How It Works</h2><ul><li>User connects wallet</li><li>Subscription plan is selected</li><li>Payment is made in USDC/SOL</li><li>Access is granted automatically via smart contract or webhook</li></ul><h2>Why</h2><p>Borderless, instant, and censorship-resistant payments for digital products.</p>`,
  },
  {
    slug: 'agentops-agentide-modelmesh-ai-platforms',
    title: 'AgentOps, AgentIDE, ModelMesh: Three Open-Source AI Platform Alternatives',
    date: '2026-10-20',
    excerpt: 'Local-first, Apache 2.0/MIT alternatives to paid AI platforms — observability, development, and model serving.',
    content: `<h2>Three Gaps, Three Tools</h2><p>Paid AI platforms lock you in: AgentOps for observability, AgentIDE for development, ModelMesh for model serving. I built open-source alternatives to all three.</p><ul><li><strong>AgentOps</strong> — LLM agent observability and tracing. Local-first, Apache 2.0.</li><li><strong>AgentIDE</strong> — AI-powered development environment. MIT licensed.</li><li><strong>ModelMesh</strong> — Model serving and inference platform. Apache 2.0.</li></ul><h2>Philosophy</h2><p>Local-first. Privacy by design. No vendor lock-in. You own your data and your infrastructure.</p><h2>Get Started</h2><p>All three are available on GitHub. MIT and Apache 2.0 licensed.</p>`,
  },
];

const INLINE_CSS = `/* Tailwind CSS is loaded via CDN in INLINE_HTML. No custom CSS needed. */`;
const INLINE_JS = `// Portfolio JS — vanilla, no frameworks
class Portfolio {
  constructor() {
    this.visitorCount = null;
    this.init();
  }

  async init() {
    await this.loadVisitorCount();
    await this.loadProjects();
    this.setupContactForm();
    this.setupSmoothScroll();
  }

  async loadVisitorCount() {
    try {
      const res = await fetch('/api/visitor');
      if (res.ok) {
        const data = await res.json();
        const el = document.querySelector('.visitor-count');
        if (el) el.textContent = data.count;
      }
    } catch (e) {
      console.warn('Visitor count unavailable', e);
    }
  }

  async loadProjects() {
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const projects = await res.json();
        this.renderProjects(projects);
      }
    } catch (e) {
      console.warn('Projects unavailable', e);
    }
  }

  renderProjects(projects) {
    const grid = document.querySelector('.projects-grid');
    if (!grid) return;
    grid.innerHTML = projects.map(p => \`
      <div class="project-card">
        <div class="project-image">\${p.emoji || '📦'}</div>
        <div class="project-content">
          <div class="project-tags">
            \${(p.tags || []).map(t => \`<span class="tag">\${t}</span>\`).join('')}
          </div>
          <h3>\${p.title}</h3>
          <p>\${p.description}</p>
          <a href="\${p.url || '#'}" class="project-link">Live →</a>
        </div>
      </div>
    \`).join('');
  }

  setupContactForm() {
    const form = document.getElementById('contactForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const original = btn.textContent;
      btn.textContent = 'Sending...';
      btn.disabled = true;

      const data = {
        name: form.name.value,
        email: form.email.value,
        subject: form.subject.value,
        message: form.message.value,
      };

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (res.ok) {
          form.reset();
          btn.textContent = 'Message Sent!';
          btn.style.background = '#10b981';
          setTimeout(() => {
            btn.textContent = original;
            btn.style.background = '';
            btn.disabled = false;
          }, 3000);
        } else {
          throw new Error('Submission failed');
        }
      } catch (err) {
        btn.textContent = 'Failed. Try again.';
        btn.disabled = false;
      }
    });
  }

  setupSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        e.preventDefault();
        document.querySelector(this.getAttribute('href')).scrollIntoView({ behavior: 'smooth' });
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => new Portfolio());`;
const INLINE_HTML = `<!DOCTYPE html><html lang="en" class="scroll-smooth dark-theme"><head>
  <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="Ashish Jadhav — Portfolio. Engineer focused on autonomous systems, developer tools, and AI infrastructure. Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.">
  <title>Ashish Jadhav — Portfolio | Developer Tools & AI Infrastructure</title>
  <link rel="canonical" href="https://ashish-portfolio.aj96534.workers.dev/">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="manifest" href="/manifest.json">
  <link rel="preload" as="image" href="/og-image.svg" type="image/svg+xml">
  <link rel="preload" as="image" href="/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://ashish-portfolio.aj96534.workers.dev/">
  <meta property="og:title" content="Ashish Jadhav — Portfolio">
  <meta property="og:description" content="Engineer focused on autonomous systems, developer tools, and AI infrastructure. Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.">
  <meta property="og:image" content="https://ashish-portfolio.aj96534.workers.dev/og-image.svg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:type" content="image/svg+xml">
  <meta property="og:image:alt" content="Ashish Jadhav portfolio — dark wireframe design with amber accent, portfolio cards, and GitHub repo roster">
  <meta property="article:author" content="https://github.com/Ash96534">
  <meta property="article:publisher" content="https://github.com/Ash96534">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@Ash96534">
  <meta name="twitter:creator" content="@Ash96534">
  <meta name="twitter:title" content="Ashish Jadhav — Portfolio">
  <meta name="twitter:description" content="Engineer focused on autonomous systems, developer tools, and AI infrastructure.">
  <!-- Google Search Console verification — add your verification token below -->
  <!-- Get the token from: https://search.google.com/search-console/verification -->
  <!-- meta name="google-site-verification" content="YOUR_VERIFICATION_TOKEN_HERE" -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Person",
    "name": "Ashish Jadhav",
    "url": "https://ashish-portfolio.aj96534.workers.dev/",
    "image": "https://ashish-portfolio.aj96534.workers.dev/og-image.svg",
    "jobTitle": "Engineer",
    "description": "Engineer focused on autonomous systems, developer tools, and AI infrastructure. Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.",
    "email": "aj96534@example.com",
    "sameAs": [
      "https://github.com/Ash96534"
    ]
  }
  </script>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Ashish Jadhav — Portfolio",
    "description": "Engineer focused on autonomous systems, developer tools, and AI infrastructure.",
    "url": "https://ashish-portfolio.aj96534.workers.dev/",
    "inLanguage": "en-US",
    "isPartOf": {
      "@type": "WebSite",
      "name": "Ashish Jadhav — Portfolio",
      "url": "https://ashish-portfolio.aj96534.workers.dev/"
    },
    "author": {
      "@type": "Person",
      "name": "Ashish Jadhav",
      "url": "https://ashish-portfolio.aj96534.workers.dev/"
    },
    "publisher": {
      "@type": "Person",
      "name": "Ashish Jadhav",
      "url": "https://ashish-portfolio.aj96534.workers.dev/"
    },
    "primaryImage": "https://ashish-portfolio.aj96534.workers.dev/og-image.svg",
    "dateCreated": "2026-12-01",
    "dateModified": "2026-12-04"
  }
  </script>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://ashish-portfolio.aj96534.workers.dev/"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Overview",
        "item": "https://ashish-portfolio.aj96534.workers.dev/#overview"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "Featured Projects",
        "item": "https://ashish-portfolio.aj96534.workers.dev/#projects"
      },
      {
        "@type": "ListItem",
        "position": 4,
        "name": "GitHub Repositories",
        "item": "https://ashish-portfolio.aj96534.workers.dev/#repos"
      },
      {
        "@type": "ListItem",
        "position": 5,
        "name": "Tech Stack",
        "item": "https://ashish-portfolio.aj96534.workers.dev/#stack"
      },
      {
        "@type": "ListItem",
        "position": 6,
        "name": "Certifications",
        "item": "https://ashish-portfolio.aj96534.workers.dev/#certifications"
      },
      {
        "@type": "ListItem",
        "position": 7,
        "name": "Education & Experience",
        "item": "https://ashish-portfolio.aj96534.workers.dev/#education"
      },
      {
        "@type": "ListItem",
        "position": 8,
        "name": "Contact",
        "item": "https://ashish-portfolio.aj96534.workers.dev/#contact"
      }
    ]
  }
  </script>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries" integrity="sha384-1DcZPGeODWbGGjS/i/n4ULX/pEc0DPcKK2WhyuWEmBXRfzOwoVTDQBN9C3C5jJHK" crossorigin="anonymous"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'accent': '#D97707',
        'light-primary': '#012D1D',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#1B4332',
        'light-on-primary-container': '#C1ECD4',
        'light-secondary': '#904D00',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#FFEDE3',
        'light-on-secondary-container': '#6E3900',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#FBF9F6',
        'light-on-background': '#1B1C1A',
        'light-surface': '#FBF9F6',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F5F3F0',
        'light-surface-container': '#EFEEEB',
        'light-surface-container-high': '#EAE8E5',
        'light-on-surface': '#1B1C1A',
        'light-surface-variant': '#DDE4DE',
        'light-on-surface-variant': '#414844',
        'light-outline': '#717973',
        'light-outline-variant': '#C1C8C2',
        'dark-primary': '#A5D0B9',
        'dark-on-primary': '#0E3727',
        'dark-primary-container': '#1B4332',
        'dark-on-primary-container': '#C1ECD4',
        'dark-secondary': '#FFB77D',
        'dark-on-secondary': '#4D2600',
        'dark-secondary-container': '#6E3900',
        'dark-on-secondary-container': '#FFDCC3',
        'dark-error': '#FFB4AB',
        'dark-on-error': '#690005',
        'dark-error-container': '#93000A',
        'dark-on-error-container': '#FFDAD6',
        'dark-background': '#131412',
        'dark-on-background': '#E4E2DF',
        'dark-surface': '#131412',
        'dark-surface-container-lowest': '#0E0E0D',
        'dark-surface-container-low': '#1B1C1A',
        'dark-surface-container': '#1F201E',
        'dark-surface-container-high': '#2A2A28',
        'dark-on-surface': '#E4E2DF',
        'dark-surface-variant': '#414844',
        'dark-on-surface-variant': '#C1C8C2',
        'dark-outline': '#8B938D',
        'dark-outline-variant': '#414844',
      },
      borderRadius: {
        'sm': '6px',
        'DEFAULT': '8px',
        'md': '12px',
        'lg': '16px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '48px',
        'page-margin': '24px',
      },
      fontFamily: {
        'display': ['"Plus Jakarta Sans"', 'sans-serif'],
        'headline': ['"Plus Jakarta Sans"', 'sans-serif'],
        'title': ['"Plus Jakarta Sans"', 'sans-serif'],
        'body': ['"Inter"', 'sans-serif'],
        'label': ['"Inter"', 'sans-serif'],
        'mono': ['"IBM Plex Mono"', 'monospace'],
      },
      fontSize: {
        'display-lg': ['44px', { lineHeight: '52px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-lg-mobile': ['32px', { lineHeight: '38px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-lg': ['28px', { lineHeight: '34px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'headline-md': ['22px', { lineHeight: '28px', letterSpacing: '-0.1px', fontWeight: '600' }],
        'title-md': ['18px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '500' }],
        'mono-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '500' }],
        'mono-sm': ['12px', { lineHeight: '16px', letterSpacing: '0px', fontWeight: '400' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '220ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&amp;family=Inter:wght@400;500;600&amp;family=Plus+Jakarta+Sans:wght@600;700&amp;display=optional" rel="stylesheet" media="print" onload="this.onload=null;this.media='all'">
  <noscript><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&amp;family=Inter:wght@400;500;600&amp;family=Plus+Jakarta+Sans:wght@600;700&amp;display=optional" rel="stylesheet"></noscript>
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=optional" rel="stylesheet" media="print" onload="this.onload=null;this.media='all'">
  <noscript><link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=optional" rel="stylesheet"></noscript>
  <style>
    .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }

    /* Respect system color scheme preference for UA controls */
    html {
      color-scheme: dark;
    }
    @media (prefers-color-scheme: light) {
      html:not(.dark-theme) {
        color-scheme: light;
      }
    }
    html.dark-theme body, html.dark-theme .bg-light-surface { background-color: #131412 !important; color: #E4E2DF !important; }
    html.dark-theme .bg-light-surface-container-lowest { background-color: #1F201E !important; }
    html.dark-theme .bg-light-surface-container-low { background-color: #191A18 !important; }
    html.dark-theme .bg-light-surface-variant { background-color: #2A2B28 !important; }
    html.dark-theme .text-light-on-surface { color: #E4E2DF !important; }
    html.dark-theme .text-light-on-surface-variant { color: #C1C8C2 !important; }
    html.dark-theme .border-light-outline-variant { border-color: #414844 !important; }
    html.dark-theme .border-light-surface-container { border-color: #2A2B28 !important; }
    html.dark-theme .bg-light-primary { background-color: #A5D0B9 !important; color: #012D1D !important; }
    html.dark-theme .text-light-on-primary { color: #012D1D !important; }
    html.dark-theme .text-light-primary { color: #A5D0B9 !important; }
    html.dark-theme .border-light-primary { border-color: #A5D0B9 !important; }
    html.dark-theme .bg-light-secondary-container { background-color: #3B2816 !important; }
    html.dark-theme .text-light-secondary { color: #FFB77D !important; }
    html.dark-theme .border-light-secondary { border-color: #FFB77D !important; }
    html[data-accent="amber"] .bg-light-primary { background-color: #904D00 !important; color: #FFFFFF !important; }
    html[data-accent="amber"] .text-light-primary { color: #904D00 !important; }
    html[data-accent="amber"] .border-light-primary { border-color: #904D00 !important; }
    html.dark-theme[data-accent="amber"] .bg-light-primary { background-color: #FFB77D !important; color: #3D1E00 !important; }
    html.dark-theme[data-accent="amber"] .text-light-primary { color: #FFB77D !important; }
    html.dark-theme[data-accent="amber"] .border-light-primary { border-color: #FFB77D !important; }
    html[data-accent="cobalt"] .bg-light-primary { background-color: #1E3A5F !important; color: #FFFFFF !important; }
    html[data-accent="cobalt"] .text-light-primary { color: #1E3A5F !important; }
    html[data-accent="cobalt"] .border-light-primary { border-color: #1E3A5F !important; }
    html.dark-theme[data-accent="cobalt"] .bg-light-primary { background-color: #93C5FD !important; color: #0F233D !important; }
    html.dark-theme[data-accent="cobalt"] .text-light-primary { color: #93C5FD !important; }
    html.dark-theme[data-accent="cobalt"] .border-light-primary { border-color: #93C5FD !important; }
    html[data-radius="pixel"] .rounded-lg, html[data-radius="pixel"] .rounded-md, html[data-radius="pixel"] .rounded { border-radius: 2px !important; }
    html[data-crt="on"] .bg-dark-surface { background-image: repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 3px); }

    /* Skip to content */
    .skip-to-content {
      position: absolute;
      top: -10000px;
      left: 0;
      z-index: 10001;
      background: #D97707;
      color: #000000;
      padding: 8px 16px;
      text-decoration: none;
      font-weight: 700;
      border-radius: 4px;
      border: 2px solid #000000;
    }
    .skip-to-content:focus {
      top: 10px;
      left: 10px;
    }

    /* Touch targets — WCAG 2.1 minimum 44x44px */
    button, a[role="button"], input[type="button"], input[type="submit"] {
      min-height: 44px;
      min-width: 44px;
    }
    /* Focus visible for keyboard navigation */
    :focus-visible {
      outline: 2px solid #D97707;
      outline-offset: 2px;
    }
    button:focus-visible,
    a:focus-visible {
      outline: 2px solid #D97707;
      outline-offset: 2px;
      z-index: 10;
    }

    /* Section skip links — hidden by default, show on focus */
    .skip-links {
      position: absolute;
      top: 40px;
      left: 10px;
      list-style: none;
      padding: 0;
      margin: 0;
      z-index: 10000;
    }
    .skip-links a {
      position: absolute;
      top: -10000px;
      left: 0;
      background: #D97707;
      color: #000000;
      padding: 8px 16px;
      text-decoration: none;
      font-weight: 700;
      border-radius: 4px;
      border: 2px solid #000000;
      font-family: var(--font-body);
      font-size: 0.875rem;
    }
    .skip-links a:focus {
      top: 40px;
      left: 10px;
    }

    /* Reduced motion — respect user preference */
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
    }

    /* Print stylesheet */
    @media print {
      .skip-to-content,
      nav,
      aside,
      footer,
      #sync-status {
        display: none !important;
      }
      body {
        background: #ffffff !important;
        color: #000000 !important;
      }
      a {
        color: #000000 !important;
        text-decoration: underline;
      }
      .project-card,
      section {
        break-inside: avoid;
        border: 1px solid #000000 !important;
      }
    }
  </style>
  <!-- Privacy-friendly analytics — add your analytics domain below -->
  <!-- Self-hosted or hosted (Plausible/Umami). Replace YOUR_ANALYTICS_DOMAIN. -->
  <!-- <script defer data-domain="YOUR_ANALYTICS_DOMAIN" src="https://YOUR_ANALYTICS_DOMAIN/js/script.js"></script> -->

  <!-- Error tracking — Sentry — add your DSN below -->
  <!-- Get the DSN from: https://sentry.io/ -->
  <!-- <script src="https://browser.sentry-cdn.com/YOUR_SENTRY_DSN.js" crossorigin="anonymous"></script> -->

</head>
<body class="bg-light-surface text-light-on-surface font-body antialiased min-h-screen" data-stitch-vh="min-h-[1024px]===min-h-screen">
  <div id="sync-status" style="position:fixed;top:10px;left:10px;z-index:10000;background:#1a1a1a;color:#00ff00;padding:8px 12px;font-family:monospace;font-size:11px;border:1px solid #333;border-radius:4px;max-width:300px;overflow:hidden;text-overflow:ellipsis;">Loading...</div>
  <script>
    window.onerror = function(msg, url, line, col, error) {
      var el = document.getElementById('sync-status');
      if (el) el.textContent = 'JS ERROR: ' + String(msg).substring(0, 60) + ' at ' + (url ? url.split('/').pop() : '?') + ':' + line;
      el.style.color = '#ff4444';
      return false;
    };
    window.onunhandledrejection = function(e) {
      var el = document.getElementById('sync-status');
      if (el) el.textContent = 'PROMISE ERROR: ' + String(e.reason && e.reason.message ? e.reason.message : e.reason).substring(0, 60);
      el.style.color = '#ff4444';
    };
  </script>

  <!-- Skip to content -->
  <a href="#main-content" class="skip-to-content">Skip to content</a>

  <!-- Section skip links -->
  <nav class="skip-links" aria-label="Section navigation">
    <a href="#overview">Overview</a>
    <a href="#projects">Featured Projects</a>
    <a href="#repos">GitHub Repositories</a>
    <a href="#stack">Tech Stack</a>
    <a href="#certifications">Certifications</a>
    <a href="#education">Education &amp; Experience</a>
    <a href="#contact">Contact</a>
  </nav>

  <div class="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg sm:py-gutter-xl grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-gutter-lg sm:gap-gutter-xl items-start" id="main-content">

    <!-- Sticky Left Sidebar Index -->
    <aside class="lg:sticky lg:top-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md sm:gap-gutter-lg">
      <!-- Profile Identity Slot -->
      <div class="flex flex-col gap-gutter-md">
        <div class="flex flex-col gap-1">
          <h1 class="font-headline text-headline-md text-light-on-surface text-balance" data-design-text-token="headline-md">Ashish Jadhav</h1>
          <p class="font-mono text-mono-sm text-light-primary" data-design-text-token="mono-sm">@Ash96534 · B.S. Computer Science</p>
        </div>

        <p id="profile-bio" class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
          Aspiring Computer Science student with hands-on experience across AI/ML, computer vision, developer tools, data-driven applications, and real-time systems. Strong problem solving and analytical skills with experience taking projects from concept to implementation.
        </p>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-col gap-gutter-sm">
        <!-- COMPONENT: button-primary -->
        <a href="/resume" rel="noopener noreferrer" data-component-id="button-primary" data-component-type="button" data-component-variant="primary" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">description</span>
          <span class="font-label text-label-lg" data-design-text-token="label-lg">Download Resume</span>
        </a>

        <!-- COMPONENT: button-secondary -->
        <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">code</span>
          <span class="font-label text-label-lg" data-design-text-token="label-lg">GitHub · Ash96534</span>
        </a>
      </div>

      <!-- Section Index Navigation -->
      <nav aria-label="Portfolio sections" class="border-t border-light-surface-container pt-gutter-md flex flex-col gap-1">
        <span class="font-mono text-mono-sm text-light-on-surface-variant px-2 pb-1" data-design-text-token="mono-sm">INDEX</span>
        <a href="#overview" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface bg-light-surface-container-low font-label text-label-lg">
          <span data-design-text-token="label-lg">01. Overview</span>
          <span class="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">arrow_forward</span>
        </a>
        <a href="#projects" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span data-design-text-token="label-lg">02. Featured Projects</span>
          <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03+</span>
        </a>
        <a href="#repos" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span data-design-text-token="label-lg">03. GitHub Repositories</span>
          <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">04</span>
        </a>
        <a href="#stack" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span data-design-text-token="label-lg">04. Tech Stack</span>
          <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">04</span>
        </a>
        <a href="#certifications" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span data-design-text-token="label-lg">05. Certifications</span>
          <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03+</span>
        </a>
        <a href="#education" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span data-design-text-token="label-lg">06. Education &amp; Experience</span>
        </a>
        <a href="#contact" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span data-design-text-token="label-lg">07. Contact</span>
        </a>
        <a href="/blog" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span data-design-text-token="label-lg">08. Blog</span>
          <span class="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">article</span>
        </a>
      </nav>
    </aside>

    <!-- Main Scrolling Content Column -->
    <main class="flex flex-col gap-section min-w-0">

      <!-- 01. Overview & Quick Metrics -->
      <section id="overview" class="flex flex-col gap-gutter-lg">
        <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md">
          <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span class="font-mono text-mono-sm text-light-secondary bg-light-secondary-container px-2.5 py-1 rounded-sm" data-design-text-token="mono-sm">
              CSE UNDERGRAD · DYPIU PUNE
            </span>
            <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">
              Pune, Maharashtra
            </span>
          </div>

          <h2 class="font-display text-display-lg text-light-on-surface text-balance" data-design-text-token="display-lg">
            AI/ML, Computer Vision &amp; Systems Builder
          </h2>

          <p class="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty" data-design-text-token="body-lg">
            Computer Science and Engineering student with hands-on experience across AI/ML, computer vision, developer tools, data-driven applications, and real-time systems—taking projects from concept to production.
          </p>
        </div>

        <!-- 4-Column Quick Stats Bento -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
            <span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Projects</span>
            <span class="font-headline text-headline-lg text-light-on-surface tabular-nums" data-design-text-token="headline-lg">04</span>
          </div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
            <span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">GitHub Repos</span>
            <span id="stat-github-repos" class="font-headline text-headline-lg text-light-on-surface tabular-nums" data-design-text-token="headline-lg">—</span>
          </div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
            <span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Certifications</span>
            <span class="font-headline text-headline-lg text-light-on-surface tabular-nums" data-design-text-token="headline-lg">04</span>
          </div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
            <span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Expected Grad</span>
            <span class="font-headline text-headline-lg text-light-on-surface tabular-nums" data-design-text-token="headline-lg">2027</span>
          </div>
        </div>

        <!-- Profile Filter Bar (Categories + Stacks) -->
        <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-surface-container">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">tune</span>
              <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROFILE FILTER</span>
            </div>
            <div class="flex items-center gap-3">
              <span id="profile-filter-status" class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Showing 4 projects · 20 repos</span>
              <button id="profile-filter-reset" type="button" class="font-mono text-mono-sm text-light-primary hover:underline" data-design-text-token="mono-sm">Reset</button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter profile by category">
            <span class="font-mono text-mono-sm text-light-on-surface-variant mr-1" data-design-text-token="mono-sm">Category:</span>
            <button type="button" data-profile-cat="all" aria-pressed="true" class="profile-cat-btn px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">All</span>
            </button>
            <button type="button" data-profile-cat="systems" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">Systems</span>
            </button>
            <button type="button" data-profile-cat="web" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">Web</span>
            </button>
            <button type="button" data-profile-cat="ml" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">ML / AI</span>
            </button>
            <button type="button" data-profile-cat="cli" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">CLI</span>
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter profile by tech stack">
            <span class="font-mono text-mono-sm text-light-on-surface-variant mr-1" data-design-text-token="mono-sm">Stack:</span>
            <button type="button" data-profile-stack="all" aria-pressed="true" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-secondary-container border border-light-secondary text-light-secondary font-mono text-mono-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="mono-sm">All Stacks</span>
            </button>
            <button type="button" data-profile-stack="python" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="mono-sm">Python</span>
            </button>
            <button type="button" data-profile-stack="typescript" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="mono-sm">TypeScript</span>
            </button>
            <button type="button" data-profile-stack="cpp" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="mono-sm">C++</span>
            </button>
            <button type="button" data-profile-stack="react" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="mono-sm">React</span>
            </button>
            <button type="button" data-profile-stack="postgresql" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="mono-sm">PostgreSQL</span>
            </button>
            <button type="button" data-profile-stack="docker" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="mono-sm">Docker</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 02. Featured Projects -->
      <section id="projects" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Featured Projects</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              Case-study slots for flagship builds, architecture notes, and live demos.
            </p>
          </div>

          <!-- Filter Chips -->
          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter projects">
            <button type="button" data-filter="all" aria-pressed="true" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">All</span>
            </button>
            <button type="button" data-filter="systems" aria-pressed="false" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">Systems</span>
            </button>
            <button type="button" data-filter="web" aria-pressed="false" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">Web</span>
            </button>
            <button type="button" data-filter="ml" aria-pressed="false" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">ML / AI</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
          <!-- Project 1 -->
          <article data-category="cli" data-stack="python,docker" data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 01 · CLI / DEV TOOLS</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Aider Shell / OpenRouter CLI Pro</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2026</span>
              </header>

              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                AI-assisted developer tool integrating coding-agent workflows with multi-model LLM access, project detection, file monitoring, and environment-aware execution.
              </p>
            </div>

            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Python</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Flask</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">OpenRouter</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PyWebView</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Rich</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">watchdog</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">pytest</span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <a href="#repos" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Inspect in Repo Roster →</a>
              </div>
            </footer>
          </article>

          <!-- Project 2 -->
          <article data-category="web" data-stack="python,postgresql" data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 02 · DATA APP</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Lapicomp</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2026</span>
              </header>

              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                Windows laptop comparison and price-tracking app for the Indian market with four-way comparisons, CPU/GPU benchmarking, SQLite persistence, and custom value scoring.
              </p>
            </div>

            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Python</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">NiceGUI</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">SQLite</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Selenium</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">httpx</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Matplotlib</span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <a href="#repos" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Inspect in Repo Roster →</a>
              </div>
            </footer>
          </article>
        </div>
      </section>

      <!-- 03. GitHub Repositories — 20-Slot Retro Selector + Scrollable README & Stats -->
      <section id="repos" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">GitHub Repositories</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              Scroll the <span id="repo-subtitle-count" class="tabular-nums">dynamic</span>-slot <span class="font-mono text-mono-sm text-light-primary">github.com/Ash96534</span> roster to inspect stats &amp; README.
            </p>
          </div>
          <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:underline">
            <span data-design-text-token="label-lg">Open @Ash96534</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
          </a>
        </div>

        <!-- Retro Arcade Selector Frame -->
        <div class="bg-dark-surface border-2 border-light-primary rounded-lg p-5 flex flex-col gap-gutter-md text-dark-on-surface">
          <!-- Arcade Header Bar -->
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dark-outline-variant">
            <div class="flex items-center gap-2.5">
              <span id="repo-roster-label" class="font-mono text-mono-md text-dark-on-surface" data-design-text-token="mono-md">ASH96534 // REPO ROSTER</span>
            </div>
            <div class="flex items-center gap-2.5">
              <button id="repo-sync-btn" type="button" class="px-2 py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-primary transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="mono-sm">Sync GitHub</span>
              </button>
            </div>
          </div>

          <!-- Split: Scrollable 4-col Compact Grid (Dynamic Slots) + Scrollable README & Stats Window -->
          <div class="grid grid-cols-1 lg:grid-cols-[1.05fr_1.1fr] gap-gutter-lg items-start">

            <!-- Left: Scrollable Compact Animated Grid -->
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">ROSTER GRID (SCROLL ↕)</span>
              </div>

              <div id="repo-grid-scroll" class="grid grid-cols-4 gap-2 max-h-[380px] overflow-y-auto pr-1" role="listbox" aria-label="Select from 20 GitHub repositories">
                <!-- Slot 01 -->
                <button type="button" role="option" aria-selected="true" data-repo-idx="0" class="repo-char-btn text-left bg-dark-surface-container-high border-2 border-accent rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">memory</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-primary truncate" data-design-text-token="mono-sm">repo-01</span>
                </button>
                <!-- Slot 02 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="1" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">language</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-02</span>
                </button>
                <!-- Slot 03 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="2" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">hub</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-03</span>
                </button>
                <!-- Slot 04 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="3" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">terminal</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-04</span>
                </button>
                <!-- Slot 05 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="4" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">database</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-05</span>
                </button>
                <!-- Slot 06 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="5" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">code</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-06</span>
                </button>
                <!-- Slot 07 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="6" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">sports_esports</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-07</span>
                </button>
                <!-- Slot 08 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="7" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">security</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-08</span>
                </button>
                <!-- Slot 09 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="8" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">cloud</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-09</span>
                </button>
                <!-- Slot 10 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="9" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">api</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-10</span>
                </button>
                <!-- Slot 11 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="10" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">deployed_code</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-11</span>
                </button>
                <!-- Slot 12 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="11" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">analytics</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-12</span>
                </button>
                <!-- Slot 13 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="12" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">dns</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-13</span>
                </button>
                <!-- Slot 14 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="13" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">bug_report</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-14</span>
                </button>
                <!-- Slot 15 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="14" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">extension</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-15</span>
                </button>
                <!-- Slot 16 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="15" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">smart_toy</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-16</span>
                </button>
                <!-- Slot 17 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="16" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">grid_view</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-17</span>
                </button>
                <!-- Slot 18 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="17" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">bolt</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-18</span>
                </button>
                <!-- Slot 19 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="18" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">layers</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-19</span>
                </button>
                <!-- Slot 20 -->
                <button type="button" role="option" aria-selected="false" data-repo-idx="19" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">build</span>
                                      </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-20</span>
                </button>
              </div>
            </div>

            <!-- Right: Scrollable README & Stats Window -->
            <div class="bg-dark-surface-container border border-dark-outline-variant rounded-md p-4 flex flex-col gap-3">
              <!-- Selected Repo Header -->
              <div class="flex items-center gap-3 pb-3 border-b border-dark-outline-variant">
                <div class="w-14 h-14 rounded-sm bg-dark-surface-container-lowest border-2 border-accent flex items-center justify-center shrink-0">
                  <span id="repo-bio-icon" class="material-symbols-outlined text-[28px] text-dark-on-surface" aria-hidden="true">memory</span>
                </div>
                <div class="flex flex-col gap-0.5 min-w-0">
                  <span id="repo-bio-class" class="font-mono text-mono-sm text-dark-secondary" data-design-text-token="mono-sm">TYPE: SYSTEMS / C++</span>
                  <h3 id="repo-bio-title" class="font-mono text-mono-md text-dark-on-surface truncate" data-design-text-token="mono-md">Ash96534/repo-01</h3>
                  <span id="repo-bio-meta" class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums" data-design-text-token="mono-sm">C++ · ★ [—] · Forks [—] · Updated [2026]</span>
                </div>
              </div>

              <!-- Stats Window -->
              <div class="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm p-3 flex flex-col gap-2">
                <div class="grid grid-cols-3 gap-2">
                  <div class="flex flex-col">
                    <span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">STACK</span>
                    <span id="repo-stat-stack" class="font-mono text-mono-sm text-dark-primary" data-design-text-token="mono-sm">C++20</span>
                  </div>
                  <div class="flex flex-col">
                    <span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">COMMITS</span>
                    <span id="repo-stat-commits" class="font-mono text-mono-sm text-dark-primary tabular-nums" data-design-text-token="mono-sm">[48]</span>
                  </div>
                  <div class="flex flex-col">
                    <span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">LICENSE</span>
                    <span id="repo-stat-license" class="font-mono text-mono-sm text-dark-primary" data-design-text-token="mono-sm">MIT</span>
                  </div>
                </div>
                <!-- Retro Stat Bars -->
                <div class="flex flex-col gap-1.5 pt-1 border-t border-dark-outline-variant">
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-mono-sm text-dark-on-surface-variant w-16 shrink-0" data-design-text-token="mono-sm">COMPLEX</span>
                    <div class="flex-1 h-2 bg-dark-surface-container rounded-sm overflow-hidden">
                      <div id="repo-bar-1" class="h-full bg-dark-primary w-4/5"></div>
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-mono-sm text-dark-on-surface-variant w-16 shrink-0" data-design-text-token="mono-sm">TESTS</span>
                    <div class="flex-1 h-2 bg-dark-surface-container rounded-sm overflow-hidden">
                      <div id="repo-bar-2" class="h-full bg-dark-secondary w-3/4"></div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Scrollable README.md Window -->
              <div class="flex flex-col gap-1">
                <div class="flex items-center justify-between">
                  <span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">README.md // SCROLLABLE BIO</span>
                  <span class="font-mono text-mono-sm text-dark-secondary" data-design-text-token="mono-sm">↕</span>
                </div>
                <div id="repo-readme-scroll" class="h-44 overflow-y-auto bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm p-3.5 font-mono text-mono-sm text-dark-on-surface flex flex-col gap-2">
                  <p class="text-dark-primary" data-design-text-token="mono-sm"># Ash96534/repo-01</p>
                  <p class="text-dark-on-surface-variant" data-design-text-token="mono-sm">[Paste your repository overview here — what problem it solves, why you built it, and core architecture.]</p>
                  <p class="text-dark-secondary" data-design-text-token="mono-sm">## Features</p>
                  <p class="text-dark-on-surface-variant" data-design-text-token="mono-sm">- [Feature 01: Core module &amp; data structures]</p>
                  <p class="text-dark-on-surface-variant" data-design-text-token="mono-sm">- [Feature 02: Automated test &amp; benchmark suite]</p>
                  <p class="text-dark-secondary" data-design-text-token="mono-sm">## Quick Start</p>
                  <p class="text-dark-on-surface-variant" data-design-text-token="mono-sm">$ git clone https://github.com/Ash96534/repo-01.git</p>
                </div>
              </div>

              <div class="flex items-center justify-between pt-1">
                <span id="repo-slot-range-label" class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">CLICK ANY SLOT</span>
                <a id="repo-launch-link" href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-dark-primary text-dark-on-primary font-label text-label-sm">
                  <span data-design-text-token="label-sm">Launch Repo →</span>
                </a>
              </div>
            </div>

          </div>
        </div>
      </section>

      <!-- 04. Tech Stack — Interactive Skills Matrix & Terminal View -->
      <section id="stack" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Tech Stack &amp; Terminal</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              Click any skill in the matrix to inspect it in the terminal, or switch views.
            </p>
          </div>

          <!-- View Toggle -->
          <div class="flex items-center gap-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-md p-1" role="group" aria-label="Stack view mode">
            <button type="button" data-stack-view="split" aria-pressed="true" class="stack-view-btn px-3 py-1 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">Split View</span>
            </button>
            <button type="button" data-stack-view="matrix" aria-pressed="false" class="stack-view-btn px-3 py-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">Matrix Only</span>
            </button>
            <button type="button" data-stack-view="terminal" aria-pressed="false" class="stack-view-btn px-3 py-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change">
              <span data-design-text-token="label-sm">Terminal Only</span>
            </button>
          </div>
        </div>

        <!-- Matrix Category Filter -->
        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter skills matrix by category">
          <button type="button" data-matrix-cat="all" aria-pressed="true" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
            <span data-design-text-token="label-sm">All</span>
          </button>
          <button type="button" data-matrix-cat="languages" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
            <span data-design-text-token="label-sm">Languages</span>
          </button>
          <button type="button" data-matrix-cat="frameworks" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
            <span data-design-text-token="label-sm">Frameworks</span>
          </button>
          <button type="button" data-matrix-cat="data" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
            <span data-design-text-token="label-sm">Data</span>
          </button>
          <button type="button" data-matrix-cat="systems" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change">
            <span data-design-text-token="label-sm">Systems</span>
          </button>
        </div>

        <div id="stack-split-container" class="grid grid-cols-1 lg:grid-cols-[1.15fr_0.95fr] gap-gutter-lg items-start">
          <!-- Interactive Skills Matrix -->
          <div id="stack-matrix-panel" class="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <!-- Languages -->
            <div data-matrix-group="languages" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Languages</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">04</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="python" data-skill-label="Python" data-skill-level="Core" data-skill-repos="12 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Python</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="csharp" data-skill-label="C# / VB.NET" data-skill-level="Core" data-skill-repos="Emerson EEEC" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">C# / VB.NET</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="cpp" data-skill-label="C / C++" data-skill-level="Proficient" data-skill-repos="5 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">C / C++</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="javascript" data-skill-label="JavaScript" data-skill-level="Proficient" data-skill-repos="6 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">JavaScript</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
              </div>
            </div>

            <!-- API & Frameworks -->
            <div data-matrix-group="frameworks" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">APIs &amp; Frameworks</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="fastapi" data-skill-label="FastAPI" data-skill-level="Core" data-skill-repos="4 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">FastAPI</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="flask" data-skill-label="Flask" data-skill-level="Core" data-skill-repos="Aider Shell" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Flask</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="rest" data-skill-label="REST APIs / NiceGUI" data-skill-level="Proficient" data-skill-repos="Lapicomp" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">REST APIs / NiceGUI</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
              </div>
            </div>

            <!-- AI/ML & Computer Vision -->
            <div data-matrix-group="data" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">AI/ML &amp; Vision</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="pytorch" data-skill-label="PyTorch" data-skill-level="Core" data-skill-repos="Bennett Univ." class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PyTorch</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="opencv" data-skill-label="OpenCV" data-skill-level="Core" data-skill-repos="Crack Pipeline" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">OpenCV</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="cuda" data-skill-label="CUDA / Deep Learning" data-skill-level="Proficient" data-skill-repos="Cloud GPU" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">CUDA / Deep Learning</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
              </div>
            </div>

            <!-- Databases & DevOps -->
            <div data-matrix-group="systems" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Data &amp; DevOps</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="sql" data-skill-label="PostgreSQL / MySQL / SQLite" data-skill-level="Core" data-skill-repos="Lapicomp" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PostgreSQL / MySQL / SQLite</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="docker" data-skill-label="Docker" data-skill-level="Core" data-skill-repos="9 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Docker</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
                <button type="button" data-skill="git" data-skill-label="Git / Azure DevOps" data-skill-level="Core" data-skill-repos="24 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Git / GitLab / Azure DevOps</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary "></div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <!-- Terminal View -->
          <div id="stack-terminal-panel" class="bg-dark-surface border-2 border-light-primary rounded-lg p-4 flex flex-col gap-3 text-dark-on-surface">
            <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-dark-outline-variant">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">BASH</span>
                <span class="font-mono text-mono-sm text-dark-on-surface" data-design-text-token="mono-sm">ash96534@portfolio:~</span>
              </div>
              <span class="font-mono text-mono-sm text-dark-primary" data-design-text-token="mono-sm">INTERACTIVE</span>
            </div>

            <!-- Preset Command Chips -->
            <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Run terminal command">
              <button type="button" data-term-cmd="stack --all" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-primary transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="mono-sm">stack --all</span>
              </button>
              <button type="button" data-term-cmd="stack --lang" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-on-surface transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="mono-sm">stack --lang</span>
              </button>
              <button type="button" data-term-cmd="whoami" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-on-surface transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="mono-sm">whoami</span>
              </button>
              <button type="button" data-term-cmd="certs --list" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-on-surface transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="mono-sm">certs --list</span>
              </button>
              <button type="button" data-term-cmd="clear" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-secondary font-mono text-mono-sm text-dark-secondary transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="mono-sm">clear</span>
              </button>
            </div>

            <!-- Scrollable Terminal Output -->
            <div id="terminal-output" class="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm p-3 h-72 overflow-y-auto font-mono text-mono-sm flex flex-col gap-1.5">
              <p class="text-dark-primary" data-design-text-token="mono-sm">$ whoami</p>
              <p class="text-dark-on-surface" data-design-text-token="mono-sm">Ashish Jadhav (@Ash96534) — Pune, Maharashtra</p>
              <p class="text-dark-on-surface-variant" data-design-text-token="mono-sm">Focus: AI/ML, Computer Vision, Dev Tools &amp; Real-Time Systems</p>
              <p class="text-dark-primary pt-1" data-design-text-token="mono-sm">$ stack --summary</p>
              <p class="text-dark-secondary" data-design-text-token="mono-sm">Core: Python (92%), PyTorch (88%), OpenCV (86%), FastAPI (86%)</p>
              <p class="text-dark-on-surface-variant" data-design-text-token="mono-sm">Tip: Click any skill card on the left or a command chip above.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- 05. Certifications -->
      <section id="certifications" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-col gap-1">
          <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Certifications</h2>
          <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
            Verified technical credentials across AI engineering, agentic systems, cloud, and project management.
          </p>
        </div>

        <div class="flex flex-col gap-gutter-sm">
          <!-- Cert 1 -->
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span>
              </div>
              <div class="flex flex-col">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">AI Engineering Specialization</h3>
                <p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Scrimba</p>
              </div>
            </div>
            <span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">AI / LLM</span>
          </div>

          <!-- Cert 2 -->
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span>
              </div>
              <div class="flex flex-col">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">AI Agents and Agentic AI Architecture in Python</h3>
                <p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Vanderbilt University</p>
              </div>
            </div>
            <span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">AGENTIC AI</span>
          </div>

          <!-- Cert 3 -->
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span>
              </div>
              <div class="flex flex-col">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Cloud Computing Essentials with Azure Management</h3>
                <p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Microsoft</p>
              </div>
            </div>
            <span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">AZURE CLOUD</span>
          </div>

          <!-- Cert 4 -->
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">workspace_premium</span>
              </div>
              <div class="flex flex-col">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Fundamentals of Project Planning and Management</h3>
                <p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">University of Virginia</p>
              </div>
            </div>
            <span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">MANAGEMENT</span>
          </div>
        </div>
      </section>

      <!-- 06. Education & Experience -->
      <section id="education" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-col gap-1">
          <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Education &amp; Experience</h2>
          <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
            Degree progress, research and engineering internships, and community leadership.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
            <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">JUL 2023 — 2027</span>
            <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Computer Science and Engineering</h3>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">D Y Patil International University, Pune · CGPA: 7.2</p>
            <p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">
              Focus: AI/ML, Computer Vision, Database Systems, API Development, and Real-Time Systems.
            </p>
          </div>

          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
            <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">MAY 2026 — AUG 2026</span>
            <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Research Intern (AI/ML &amp; Computer Vision)</h3>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Bennett University, Greater Noida</p>
            <p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">
              Built 2D/3D crack detection with ESP32 turntable, COLMAP/Blender photogrammetry, 3,500+ curated images, and mixed-precision segmentation models.
            </p>
          </div>

          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
            <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">MAY 2025 — AUG 2025</span>
            <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Software Development Intern</h3>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Emerson Export Engineering Center (EEEC), Pune</p>
            <p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">
              Reverse-engineered VB6 Autocon and DeltaV/OPC interconnects; rebuilt 40+ WinForms and 20+ faceplates in VB.NET while owning integration testing.
            </p>
          </div>

          <div class="col-span-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
            <span class="font-mono text-mono-sm text-light-secondary tabular-nums uppercase tracking-wider" data-design-text-token="mono-sm">Position of Responsibility</span>
          </div>

          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2">
            <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">JUN 2024 — JUL 2024</span>
            <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Community Development &amp; Survey Coordinator</h3>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Gram Panchayat Jambe · Position of Responsibility</p>
            <p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">
              Coordinated household surveys covering education, health, agriculture, and demographics; analyzed findings and prepared Panchayat reports.
            </p>
          </div>
        </div>
      </section>

      <!-- 07. Socials & Contact Footer -->
      <footer id="contact" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div class="flex flex-wrap items-start justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">Socials &amp; Contact</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              Pune, Maharashtra · Open to internships, research, and open-source collaboration.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <button id="copy-email-btn" type="button" class="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change font-label text-label-lg">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">content_copy</span>
              <span id="copy-email-label" data-design-text-token="label-lg">Copy Email</span>
            </button>
            <a href="https://www.linkedin.com/in/aj96534/" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-lg">
              <span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">work</span>
              <span data-design-text-token="label-lg">LinkedIn</span>
            </a>
            <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-lg">
              <span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">code</span>
              <span data-design-text-token="label-lg">GitHub</span>
            </a>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm pt-3 border-t border-light-surface-container">
          <a href="mailto:ashishjadhav96534@gmail.com" class="flex items-center gap-2.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change min-w-0">
            <span class="material-symbols-outlined text-[18px] text-light-primary shrink-0" aria-hidden="true">mail</span>
            <span class="font-mono text-mono-sm text-light-on-surface truncate" data-design-text-token="mono-sm">ashishjadhav96534@gmail.com</span>
          </a>
          <a href="tel:7028418827" class="flex items-center gap-2.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change min-w-0">
            <span class="material-symbols-outlined text-[18px] text-light-primary shrink-0" aria-hidden="true">call</span>
            <span class="font-mono text-mono-sm text-light-on-surface tabular-nums truncate" data-design-text-token="mono-sm">7028418827</span>
          </a>
          <a href="https://www.linkedin.com/in/aj96534/" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change min-w-0">
            <span class="material-symbols-outlined text-[18px] text-light-primary shrink-0" aria-hidden="true">link</span>
            <span class="font-mono text-mono-sm text-light-on-surface truncate" data-design-text-token="mono-sm">linkedin.com/in/aj96534</span>
          </a>
        </div>
      </footer>

    </main>
  </div>

  <script>
    (function () {
      var PORTFOLIO_API_CONFIG = {
        githubUsername: 'Ash96534',
        // Optional custom API endpoints for future use (set URL string to override static slots)
        endpoints: {
          githubUser: 'https://api.github.com/users/Ash96534',
          githubRepos: '/api/repos',
          projects: '',       // Optional: e.g. '/api/projects'
          certifications: '', // Optional: e.g. '/api/certifications'
          education: '',      // Optional: e.g. '/api/education'
          stack: ''           // Optional: e.g. '/api/stack'
        }
      };

      var filterBtns = document.querySelectorAll('.project-filter-btn');
      var cards = document.querySelectorAll('.project-card');
      var profileCatBtns = document.querySelectorAll('.profile-cat-btn');
      var profileStackBtns = document.querySelectorAll('.profile-stack-btn');
      var profileStatus = document.getElementById('profile-filter-status');
      var profileReset = document.getElementById('profile-filter-reset');

      var activeCat = 'all';
      var activeStack = 'all';
      var liveRepos = null;

      var repoFilterMap = [
        { cat: 'systems', stacks: ['cpp', 'docker'] },
        { cat: 'web', stacks: ['typescript', 'react'] },
        { cat: 'ml', stacks: ['python'] },
        { cat: 'cli', stacks: ['python', 'docker'] },
        { cat: 'systems', stacks: ['postgresql', 'docker'] }
      ];

      function getCharBtns() {
        return document.querySelectorAll('.repo-char-btn');
      }

      function syncProfileUI() {
        profileCatBtns.forEach(function (b) {
          var active = b.getAttribute('data-profile-cat') === activeCat;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-light-primary', active);
          b.classList.toggle('text-light-on-primary', active);
          b.classList.toggle('bg-light-surface-container-low', !active);
          b.classList.toggle('border', !active);
          b.classList.toggle('border-light-outline-variant', !active);
          b.classList.toggle('text-light-on-surface-variant', !active);
        });

        filterBtns.forEach(function (b) {
          var active = b.getAttribute('data-filter') === activeCat;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-light-primary', active);
          b.classList.toggle('text-light-on-primary', active);
          b.classList.toggle('bg-light-surface-container-lowest', !active);
          b.classList.toggle('border', !active);
          b.classList.toggle('border-light-outline-variant', !active);
          b.classList.toggle('text-light-on-surface-variant', !active);
        });

        profileStackBtns.forEach(function (b) {
          var active = b.getAttribute('data-profile-stack') === activeStack;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-light-secondary-container', active);
          b.classList.toggle('border-light-secondary', active);
          b.classList.toggle('text-light-secondary', active);
          b.classList.toggle('bg-light-surface-container-low', !active);
          b.classList.toggle('border-light-outline-variant', !active);
          b.classList.toggle('text-light-on-surface-variant', !active);
        });

        var visibleProjects = 0;
        cards.forEach(function (card) {
          var cat = card.getAttribute('data-category') || 'all';
          var stacks = (card.getAttribute('data-stack') || 'all').split(',');
          var catMatch = activeCat === 'all' || cat === activeCat || cat === 'all';
          var stackMatch = activeStack === 'all' || stacks.indexOf(activeStack) !== -1 || stacks.indexOf('all') !== -1;
          var show = catMatch && stackMatch;
          card.classList.toggle('hidden', !show);
          if (show) visibleProjects++;
        });

        var visibleRepos = 0;
        var firstVisibleRepo = null;
        var selectedStillVisible = false;
        getCharBtns().forEach(function (btn) {
          var idx = parseInt(btn.getAttribute('data-repo-idx') || '0', 10);
          var btnCat = btn.getAttribute('data-repo-cat');
          var btnStacks = btn.getAttribute('data-repo-stack');
          var info = btnCat && btnStacks
            ? { cat: btnCat, stacks: btnStacks.split(',') }
            : repoFilterMap[idx % repoFilterMap.length];
          var catMatch = activeCat === 'all' || info.cat === activeCat;
          var stackMatch = activeStack === 'all' || info.stacks.indexOf(activeStack) !== -1;
          var show = catMatch && stackMatch;
          btn.classList.toggle('hidden', !show);
          if (show) {
            visibleRepos++;
            if (!firstVisibleRepo) firstVisibleRepo = btn;
            if (btn.getAttribute('aria-selected') === 'true') selectedStillVisible = true;
          }
        });

        if (!selectedStillVisible && firstVisibleRepo) {
          firstVisibleRepo.click();
        }

        if (profileStatus) {
          profileStatus.textContent = 'Showing ' + visibleProjects + ' projects · ' + visibleRepos + ' repos';
        }
      }

      profileCatBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeCat = btn.getAttribute('data-profile-cat') || 'all';
          syncProfileUI();
        });
      });

      profileStackBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeStack = btn.getAttribute('data-profile-stack') || 'all';
          syncProfileUI();
        });
      });

      filterBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeCat = btn.getAttribute('data-filter') || 'all';
          syncProfileUI();
        });
      });

      if (profileReset) {
        profileReset.addEventListener('click', function () {
          activeCat = 'all';
          activeStack = 'all';
          syncProfileUI();
        });
      }

      var copyBtn = document.getElementById('copy-email-btn');
      var copyLabel = document.getElementById('copy-email-label');
      if (copyBtn && copyLabel) {
        copyBtn.addEventListener('click', function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText('ashishjadhav96534@gmail.com').catch(function () {});
          }
          copyLabel.textContent = 'Email Copied';
          setTimeout(function () {
            copyLabel.textContent = 'Copy Email';
          }, 1800);
        });
      }

      var repoIcons = [
        'memory','language','hub','terminal','database',
        'code','sports_esports','security','cloud','api',
        'deployed_code','analytics','dns','bug_report','extension',
        'smart_toy','grid_view','bolt','layers','build'
      ];
      var repoTypes = [
        ['TYPE: SYSTEMS / C++', 'C++20', 'MIT', '48', 'w-4/5', 'w-3/4'],
        ['TYPE: FULL-STACK WEB', 'TS / NEXT', 'MIT', '62', 'w-3/4', 'w-4/5'],
        ['TYPE: ML / DATA', 'PYTORCH', 'APACHE-2.0', '35', 'w-5/6', 'w-2/3'],
        ['TYPE: CLI / TOOLING', 'CLI / BASH', 'MIT', '29', 'w-2/3', 'w-5/6'],
        ['TYPE: DATABASES', 'POSTGRES', 'MIT', '41', 'w-3/4', 'w-3/4']
      ];

      var repoGrid = document.getElementById('repo-grid-scroll');
      var statGithubRepos = document.getElementById('stat-github-repos');
      var rosterLabel = document.getElementById('repo-roster-label');
      var syncBtn = document.getElementById('repo-sync-btn');
      var launchLink = document.getElementById('repo-launch-link');
      var bioIcon = document.getElementById('repo-bio-icon');
      var bioCls = document.getElementById('repo-bio-class');
      var bioTitle = document.getElementById('repo-bio-title');
      var bioMeta = document.getElementById('repo-bio-meta');
      var statStack = document.getElementById('repo-stat-stack');
      var statCommits = document.getElementById('repo-stat-commits');
      var statLicense = document.getElementById('repo-stat-license');
      var bar1 = document.getElementById('repo-bar-1');
      var bar2 = document.getElementById('repo-bar-2');
      var readmeBox = document.getElementById('repo-readme-scroll');

      function pad2(n) {
        return (n < 10 ? '0' : '') + n;
      }

      function iconForLang(lang, idx) {
        var l = (lang || '').toLowerCase();
        if (l === 'c++' || l === 'c' || l === 'rust') return 'memory';
        if (l === 'typescript' || l === 'javascript' || l === 'html' || l === 'css') return 'language';
        if (l === 'python' || l === 'jupyter notebook') return 'hub';
        if (l === 'shell' || l === 'go') return 'terminal';
        if (l === 'sql' || l === 'plpgsql') return 'database';
        return repoIcons[idx % repoIcons.length];
      }

      function classifyRepo(repo, idx) {
        var l = (repo.language || '').toLowerCase();
        var cat = repoFilterMap[idx % repoFilterMap.length].cat;
        var stacks = [];
        if (l === 'c++' || l === 'c' || l === 'rust') { cat = 'systems'; stacks.push('cpp'); }
        else if (l === 'typescript' || l === 'javascript' || l === 'html' || l === 'css') { cat = 'web'; stacks.push('typescript', 'react'); }
        else if (l === 'python' || l === 'jupyter notebook') { cat = 'ml'; stacks.push('python'); }
        else if (l === 'shell' || l === 'go') { cat = 'cli'; stacks.push('docker'); }
        else if (l === 'sql') { cat = 'systems'; stacks.push('postgresql'); }
        if (stacks.length === 0) stacks = repoFilterMap[idx % repoFilterMap.length].stacks;
        return { cat: cat, stacks: stacks };
      }

      function renderReadmeLines(lines) {
        if (!readmeBox) return;
        readmeBox.innerHTML = '';
        lines.forEach(function (line) {
          var p = document.createElement('p');
          p.className = line[0];
          p.setAttribute('data-design-text-token', 'mono-sm');
          p.textContent = line[1];
          readmeBox.appendChild(p);
        });
        readmeBox.scrollTop = 0;
      }

      function bindRepoBtn(btn) {
        btn.addEventListener('click', function () {
          var allBtns = getCharBtns();
          var total = allBtns.length;
          var idx = parseInt(btn.getAttribute('data-repo-idx') || '0', 10);
          var num = pad2(idx + 1);

          allBtns.forEach(function (b) {
            var active = b === btn;
            b.setAttribute('aria-selected', active ? 'true' : 'false');
            b.classList.toggle('bg-dark-surface-container-high', active);
            b.classList.toggle('border-accent', active);
            b.classList.toggle('bg-dark-surface-container', !active);
            b.classList.toggle('border-dark-outline-variant', !active);
          });


          if (liveRepos && liveRepos[idx]) {
            var repo = liveRepos[idx];
            var lang = repo.language || 'Code';
            var lic = (repo.license && repo.license.spdx_id) ? repo.license.spdx_id : 'OPEN';
            var updatedYear = repo.updated_at ? repo.updated_at.slice(0, 4) : '2026';
            var icon = iconForLang(repo.language, idx);
            if (bioIcon) bioIcon.textContent = icon;
            if (bioCls) bioCls.textContent = 'LANG: ' + lang.toUpperCase();
            if (bioTitle) bioTitle.textContent = repo.full_name || ('Ash96534/' + repo.name);
            if (bioMeta) bioMeta.textContent = lang + ' · ★ ' + repo.stargazers_count + ' · Forks ' + repo.forks_count + ' · Updated ' + updatedYear;
            if (statStack) statStack.textContent = lang.toUpperCase();
            if (statCommits) statCommits.textContent = repo.size + ' KB';
            if (statLicense) statLicense.textContent = lic;
            if (bar1) bar1.className = 'h-full bg-dark-primary w-4/5';
            if (bar2) bar2.className = 'h-full bg-dark-secondary w-3/4';
            if (launchLink) launchLink.href = repo.html_url || 'https://github.com/Ash96534';

            renderReadmeLines([
              ['text-dark-primary', '# ' + repo.name],
              ['text-dark-on-surface-variant', repo.description || 'Loading README.md from GitHub...'],
              ['text-dark-secondary', '## Quick Start'],
              ['text-dark-on-surface-variant', '$ git clone ' + (repo.clone_url || ('https://github.com/Ash96534/' + repo.name + '.git'))]
            ]);

            fetch('https://api.github.com/repos/Ash96534/' + encodeURIComponent(repo.name) + '/readme')
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (data) {
                if (!data || !data.content) return;
                var decoded = atob(data.content.replace(String.fromCharCode(10), ''));
                var rawLines = decoded.split(String.fromCharCode(10)).slice(0, 14);
                var formatted = rawLines.map(function (ln) {
                  if (ln.indexOf('# ') === 0) return ['text-dark-primary', ln];
                  if (ln.indexOf('##') === 0) return ['text-dark-secondary', ln];
                  return ['text-dark-on-surface-variant', ln || ' '];
                });
                if (formatted.length > 0) renderReadmeLines(formatted);
              })
              .catch(function () {});
          } else {
            var icon = repoIcons[idx % repoIcons.length];
            var meta = repoTypes[idx % repoTypes.length];
            if (bioIcon) bioIcon.textContent = icon;
            if (bioCls) bioCls.textContent = meta[0];
            if (bioTitle) bioTitle.textContent = 'Ash96534/repo-' + num;
            if (bioMeta) bioMeta.textContent = meta[1] + ' · ★ [—] · Forks [—] · Updated [2026]';
            if (statStack) statStack.textContent = meta[1];
            if (statCommits) statCommits.textContent = '[' + meta[3] + ']';
            if (statLicense) statLicense.textContent = meta[2];
            if (bar1) bar1.className = 'h-full bg-dark-primary ' + meta[4];
            if (bar2) bar2.className = 'h-full bg-dark-secondary ' + meta[5];
            if (launchLink) launchLink.href = 'https://github.com/Ash96534';

            renderReadmeLines([
              ['text-dark-primary', '# Ash96534/repo-' + num],
              ['text-dark-on-surface-variant', '[Paste repository ' + num + ' overview here — problem solved, architecture, and key results.]'],
              ['text-dark-secondary', '## Features'],
              ['text-dark-on-surface-variant', '- [Feature 01: Core module & data structures]'],
              ['text-dark-on-surface-variant', '- [Feature 02: Automated test & benchmark suite]'],
              ['text-dark-secondary', '## Quick Start'],
              ['text-dark-on-surface-variant', '$ git clone https://github.com/Ash96534/repo-' + num + '.git']
            ]);
          }
        });
      }

      getCharBtns().forEach(bindRepoBtn);

      var repoSubtitleCount = document.getElementById('repo-subtitle-count');
      var profileAvatarBox = document.getElementById('profile-avatar-box');
      var profileBioEl = document.getElementById('profile-bio');

      function renderDynamicRepoGrid(repos) {
        if (!repoGrid || !repos || !repos.length) return;
        liveRepos = repos;
        repoGrid.innerHTML = '';
        var total = repos.length;
        var totalStr = pad2(total);

        if (statGithubRepos) statGithubRepos.textContent = totalStr;
        if (repoSubtitleCount) repoSubtitleCount.textContent = String(total);
        if (rosterLabel) rosterLabel.textContent = 'ASH96534 // ' + total + '-REPO ROSTER';


        repos.forEach(function (repo, idx) {
          var isFirst = idx === 0;
          var info = classifyRepo(repo, idx);
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.setAttribute('role', 'option');
          btn.setAttribute('aria-selected', isFirst ? 'true' : 'false');
          btn.setAttribute('data-repo-idx', String(idx));
          btn.setAttribute('data-repo-cat', info.cat);
          btn.setAttribute('data-repo-stack', info.stacks.join(','));
          btn.className = 'repo-char-btn text-left ' + (isFirst ? 'bg-dark-surface-container-high border-2 border-accent' : 'bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary') + ' rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95';

          var box = document.createElement('div');
          box.className = 'relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center';
          var ic = document.createElement('span');
          ic.className = 'material-symbols-outlined text-[26px] text-dark-on-surface';
          ic.setAttribute('aria-hidden', 'true');
          ic.textContent = iconForLang(repo.language, idx);
          box.appendChild(ic);

          var lbl = document.createElement('span');
          lbl.className = 'font-mono text-mono-sm ' + (isFirst ? 'text-dark-primary' : 'text-dark-on-surface') + ' truncate';
          lbl.setAttribute('data-design-text-token', 'mono-sm');
          lbl.textContent = repo.name;

          btn.appendChild(box);
          btn.appendChild(lbl);
          bindRepoBtn(btn);
          repoGrid.appendChild(btn);
        });

        var firstBtn = repoGrid.querySelector('.repo-char-btn');
        if (firstBtn) firstBtn.click();
        syncProfileUI();
      }

      function syncGitHubUser() {
        var url = PORTFOLIO_API_CONFIG.endpoints.githubUser;
        if (!url) return;
        fetch(url)
          .then(function (res) { return res.ok ? res.json() : null; })
          .then(function (user) {
            if (!user) return;
            // Name and Location intentionally remain static
            if (typeof user.public_repos === 'number' && user.public_repos > 0) {
              if (statGithubRepos) statGithubRepos.textContent = pad2(user.public_repos);
              if (repoSubtitleCount) repoSubtitleCount.textContent = String(user.public_repos);
            }
            if (user.bio && profileBioEl) {
              profileBioEl.textContent = user.bio;
            }
            if (user.avatar_url && profileAvatarBox) {
              profileAvatarBox.innerHTML = '';
              var img = document.createElement('img');
              img.src = user.avatar_url;
              img.alt = 'Ash96534 avatar';
              img.className = 'w-full h-full object-cover';
              profileAvatarBox.appendChild(img);
            }
          })
          .catch(function () {});
      }

      function fetchOptionalEndpoint(url, onData) {
        if (!url) return;
        fetch(url)
          .then(function (res) { return res.ok ? res.json() : null; })
          .then(function (data) { if (data && onData) onData(data); })
          .catch(function () {});
      }

      function syncGitHubRepos() {
        var labelSpan = syncBtn ? syncBtn.querySelector('span') : null;
        if (labelSpan) labelSpan.textContent = 'Syncing...';
        var statusEl = document.getElementById('sync-status');
        if (statusEl) statusEl.textContent = 'Fetching repos from /api/repos...';
        var url = PORTFOLIO_API_CONFIG.endpoints.githubRepos;
        if (!url) return;
        fetch(url)
          .then(function (res) {
            if (statusEl) statusEl.textContent = 'Fetch response: ' + res.status + ' ok=' + res.ok;
            return res.ok ? res.json() : null;
          })
          .then(function (data) {
            if (statusEl) statusEl.textContent = 'Data: ' + (data ? data.length : 'null') + ' repos';
            if (Array.isArray(data) && data.length > 0) {
              renderDynamicRepoGrid(data);
              if (labelSpan) labelSpan.textContent = 'Synced (' + data.length + ')';
              if (statusEl) statusEl.textContent = 'SUCCESS: ' + data.length + ' repos loaded';
              statusEl.style.color = '#00ff00';
            } else {
              if (labelSpan) labelSpan.textContent = 'Sync GitHub';
              if (statusEl) statusEl.textContent = 'FAILED: No repo data';
              statusEl.style.color = '#ff4444';
            }
          })
          .catch(function (err) {
            if (labelSpan) labelSpan.textContent = 'Sync GitHub';
            if (statusEl) statusEl.textContent = 'FETCH ERROR: ' + String(err).substring(0, 50);
            statusEl.style.color = '#ff4444';
          });
      }

      if (syncBtn) {
        syncBtn.addEventListener('click', function () {
          syncGitHubUser();
          syncGitHubRepos();
        });
      }
      syncGitHubUser();
      syncGitHubRepos();
      // Optional custom API hooks for future use (active when URLs are configured in PORTFOLIO_API_CONFIG.endpoints)
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.projects, function () {});
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.certifications, function () {});
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.education, function () {});
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.stack, function () {});

      // Interactive Skills Matrix & Terminal View
      var stackViewBtns = document.querySelectorAll('.stack-view-btn');
      var splitContainer = document.getElementById('stack-split-container');
      var matrixPanel = document.getElementById('stack-matrix-panel');
      var terminalPanel = document.getElementById('stack-terminal-panel');
      var matrixCatBtns = document.querySelectorAll('.matrix-cat-btn');
      var matrixGroups = document.querySelectorAll('.matrix-group-card');
      var skillBtns = document.querySelectorAll('.skill-matrix-btn');
      var termCmdBtns = document.querySelectorAll('.term-cmd-btn');
      var termOutput = document.getElementById('terminal-output');

      function appendTermLines(lines) {
        if (!termOutput) return;
        lines.forEach(function (line) {
          var p = document.createElement('p');
          p.className = line[0];
          p.setAttribute('data-design-text-token', 'mono-sm');
          p.textContent = line[1];
          termOutput.appendChild(p);
        });
        termOutput.scrollTop = termOutput.scrollHeight;
      }

      stackViewBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var view = btn.getAttribute('data-stack-view') || 'split';
          stackViewBtns.forEach(function (b) {
            var active = b === btn;
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
            b.classList.toggle('bg-light-primary', active);
            b.classList.toggle('text-light-on-primary', active);
            b.classList.toggle('text-light-on-surface-variant', !active);
          });
          if (matrixPanel) matrixPanel.classList.toggle('hidden', view === 'terminal');
          if (terminalPanel) terminalPanel.classList.toggle('hidden', view === 'matrix');
          if (splitContainer) {
            splitContainer.classList.toggle('lg:grid-cols-[1.15fr_0.95fr]', view === 'split');
            splitContainer.classList.toggle('lg:grid-cols-1', view !== 'split');
          }
        });
      });

      matrixCatBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cat = btn.getAttribute('data-matrix-cat') || 'all';
          matrixCatBtns.forEach(function (b) {
            var active = b === btn;
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
            b.classList.toggle('bg-light-primary', active);
            b.classList.toggle('text-light-on-primary', active);
            b.classList.toggle('bg-light-surface-container-lowest', !active);
            b.classList.toggle('border', !active);
            b.classList.toggle('border-light-outline-variant', !active);
            b.classList.toggle('text-light-on-surface-variant', !active);
          });
          matrixGroups.forEach(function (grp) {
            var gCat = grp.getAttribute('data-matrix-group');
            grp.classList.toggle('hidden', !(cat === 'all' || gCat === cat));
          });
        });
      });

      skillBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          skillBtns.forEach(function (b) {
            var active = b === btn;
            b.classList.toggle('border-light-primary', active);
            b.classList.toggle('bg-light-secondary-container', active);
            b.classList.toggle('border-light-outline-variant', !active);
            b.classList.toggle('bg-light-surface-container-low', !active);
          });
          var label = btn.getAttribute('data-skill-label') || 'Skill';
          var level = btn.getAttribute('data-skill-level') || 'Core';
          var repos = btn.getAttribute('data-skill-repos') || '4 repos';
          var slug = btn.getAttribute('data-skill') || 'skill';
          appendTermLines([
            ['text-dark-primary pt-1', '$ stack --inspect ' + slug],
            ['text-dark-on-surface', label + ' [' + level + '] · Used across ' + repos + ' on @Ash96534'],
            ['text-dark-on-surface-variant', 'Status: Ready for production & coursework builds.']
          ]);
        });
      });

      var termResponses = {
        'stack --all': [
          ['text-dark-primary pt-1', '$ stack --all'],
          ['text-dark-on-surface', 'Languages: Python (92%), C# / VB.NET (84%), C/C++ (80%), JavaScript (82%)'],
          ['text-dark-on-surface', 'APIs & Vision: FastAPI, Flask, REST APIs, PyTorch, OpenCV, CUDA'],
          ['text-dark-secondary', 'Data & DevOps: PostgreSQL, MySQL, SQLite, Docker, Git, Azure DevOps']
        ],
        'stack --lang': [
          ['text-dark-primary pt-1', '$ stack --lang'],
          ['text-dark-on-surface', '1. Python     [#########-] 92% · 12 repos'],
          ['text-dark-on-surface', '2. C#/VB.NET  [########--] 84% · Emerson EEEC'],
          ['text-dark-on-surface', '3. JavaScript [########--] 82% · 6 repos'],
          ['text-dark-on-surface', '4. C / C++    [########--] 80% · 5 repos']
        ],
        'whoami': [
          ['text-dark-primary pt-1', '$ whoami'],
          ['text-dark-on-surface', 'Ashish Jadhav (@Ash96534) — Pune, Maharashtra'],
          ['text-dark-on-surface-variant', 'GitHub: github.com/Ash96534 · DYPIU CSE (2027) · Open to SWE / AI-ML roles']
        ],
        'certs --list': [
          ['text-dark-primary pt-1', '$ certs --list'],
          ['text-dark-on-surface', '[01] AI Engineering Specialization — Scrimba'],
          ['text-dark-on-surface', '[02] AI Agents & Agentic AI Architecture in Python — Vanderbilt Univ.'],
          ['text-dark-on-surface', '[03] Cloud Computing Essentials with Azure Management — Microsoft'],
          ['text-dark-secondary', '[04] Fundamentals of Project Planning & Management — Univ. of Virginia']
        ]
      };

      termCmdBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cmd = btn.getAttribute('data-term-cmd') || '';
          if (cmd === 'clear') {
            if (termOutput) {
              termOutput.innerHTML = '';
              appendTermLines([['text-dark-on-surface-variant', 'ash96534@portfolio:~$ Terminal cleared. Select a command or skill.']]);
            }
            return;
          }
          if (termResponses[cmd]) {
            appendTermLines(termResponses[cmd]);
          }
        });
      });

      })();
  </script>

  



</body></html>`;

const INLINE_RESUME = "JVBERi0xLjcKJYCAgIAKCjEgMCBvYmoKPDwvVHlwZS9QYWdlcy9Db3VudCAxL0tpZHNbMTA1IDAgUl0+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL091dGxpbmVzPj4KZW5kb2JqCjMgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RUcmVlUm9vdC9Sb2xlTWFwPDwvRGF0ZXRpbWUvU3Bhbi9UZXJtcy9QYXJ0L1RpdGxlL1AvU3Ryb25nL1NwYW4vRW0vU3Bhbj4+L0tbODUgMCBSXS9QYXJlbnRUcmVlPDwvTnVtc1swIDQgMCBSIDEgNSAwIFIgMiA2IDAgUiAzIDcgMCBSIDQgOCAwIFIgNSA5IDAgUiA2IDEwIDAgUiA3IDExIDAgUiA4IDE0IDAgUiA5IDE3IDAgUiAxMCAxMiAwIFJdPj4vUGFyZW50VHJlZU5leHRLZXkgMTE+PgplbmRvYmoKNCAwIG9iagpbNzEgMCBSXQplbmRvYmoKNSAwIG9iagpbNjQgMCBSXQplbmRvYmoKNiAwIG9iagpbMjYgMCBSXQplbmRvYmoKNyAwIG9iagpbODAgMCBSXQplbmRvYmoKOCAwIG9iagpbMzMgMCBSXQplbmRvYmoKOSAwIG9iagpbNTIgMCBSXQplbmRvYmoKMTAgMCBvYmoKWzIxIDAgUl0KZW5kb2JqCjExIDAgb2JqClsyMiAwIFJdCmVuZG9iagoxMiAwIG9iagpbNzQgMCBSIDc3IDAgUiA1NCAwIFIgNTYgMCBSIDM2IDAgUiA0MCAwIFIgNDEgMCBSIDQ0IDAgUiA0OCAwIFIgNDkgMCBSIDU4IDAgUiA2MSAwIFIgNzAgMCBSIDYzIDAgUiAyNSAwIFIgNzkgMCBSIDMyIDAgUiA1MSAwIFIgMjAgMCBSIDgzIDAgUiA2NSAwIFIgNjYgMCBSIDY3IDAgUiA2OCAwIFIgNjkgMCBSIDI3IDAgUiAyOCAwIFIgMjkgMCBSIDMwIDAgUiAzMSAwIFIgNTUgMCBSIDU5IDAgUiA2MCAwIFIgMzUgMCBSIDM3IDAgUiAzOCAwIFIgMzkgMCBSIDQzIDAgUiA0NSAwIFIgNDYgMCBSIDQ3IDAgUiA3MyAwIFIgNzUgMCBSIDc2IDAgUiA4MiAwIFIgMjMgMCBSIDI0IDAgUiAxNSAwIFIgMTMgMCBSIDE4IDAgUiAxNiAwIFIgMTggMCBSIDgxIDAgUiA1NyAwIFIgNzIgMCBSIDQyIDAgUiAzNCAwIFIgNTMgMCBSIDUwIDAgUiAxOSAwIFIgNzggMCBSIDYyIDAgUl0KZW5kb2JqCjEzIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1NwYW4vUCAxNCAwIFIvS1s0OF0vUGcgMTA1IDAgUj4+CmVuZG9iagoxNCAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9MaW5rL1AgMTUgMCBSL0FsdChodHRwczovL3d3dy5saW5rZWRpbi5jb20vaW4vYWo5NjUzNCkvS1sxMyAwIFI8PC9UeXBlL09CSlIvUGcgMTA1IDAgUi9PYmogODYgMCBSPj5dPj4KZW5kb2JqCjE1IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s0NyAxNCAwIFJdL1BnIDEwNSAwIFI+PgplbmRvYmoKMTYgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvU3Bhbi9QIDE3IDAgUi9LWzUwXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjE3IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0xpbmsvUCAxOCAwIFIvQWx0KGh0dHBzOi8vd3d3LmxpbmtlZGluLmNvbS9pbi9hajk2NTM0KS9LWzE2IDAgUjw8L1R5cGUvT0JKUi9QZyAxMDUgMCBSL09iaiA4NyAwIFI+Pl0+PgplbmRvYmoKMTggMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzQ5IDE3IDAgUiA1MV0vUGcgMTA1IDAgUj4+CmVuZG9iagoxOSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbNTldL1BnIDEwNSAwIFI+PgplbmRvYmoKMjAgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzE5LjE3NDcyMyA3NjcuMzUzNjQgNTcwLjAwMzkgNzY4Ljg1MzZdPj5dL0tbMThdL1BnIDEwNSAwIFI+PgplbmRvYmoKMjEgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzE5LjE3NDcyMyA3NjcuMzgzNiA1NjkuNzgzOTQgNzY4Ljg4MzZdPj5dL0tbPDwvVHlwZS9NQ1IvTUNJRCAwL1BnIDEwNSAwIFIvU3RtIDEyMCAwIFI+Pl0+PgplbmRvYmoKMjIgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzM1LjA5NDEyIDc2NS40MTM2NCA1NTkuNDg0MyA3NjcuNjYzNjRdPj5dL0tbPDwvVHlwZS9NQ1IvTUNJRCAwL1BnIDEwNSAwIFIvU3RtIDEyMSAwIFI+Pl0+PgplbmRvYmoKMjMgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzQ1XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjI0IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s0Nl0vUGcgMTA1IDAgUj4+CmVuZG9iagoyNSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMTkuMTY0NjIzIDcwMS43NzM0NCA1NzEuODY0NDQgNzAyLjUzMzQ1XT4+XS9LWzE0XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjI2IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsxOS4xNjQ2MjMgNzAxLjgzMzQ0IDU3MS42NDQ1IDcwMi41ODM0NF0+Pl0vS1s8PC9UeXBlL01DUi9NQ0lEIDAvUGcgMTA1IDAgUi9TdG0gMTE2IDAgUj4+XT4+CmVuZG9iagoyNyAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbMjVdL1BnIDEwNSAwIFI+PgplbmRvYmoKMjggMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzI2XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjI5IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1syN10vUGcgMTA1IDAgUj4+CmVuZG9iagozMCAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbMjhdL1BnIDEwNSAwIFI+PgplbmRvYmoKMzEgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzI5XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjMyIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsxOS43MzQ5NjYgNjEyLjkzMzYgNTcyLjQyNzg2IDYxMy42OTM2XT4+XS9LWzE2XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjMzIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsxOS43MzQ5NjYgNjAzLjEzMzcgNTcyLjIwNzggNjEzLjc4MzU3XT4+XS9LWzw8L1R5cGUvTUNSL01DSUQgMC9QZyAxMDUgMCBSL1N0bSAxMTggMCBSPj5dPj4KZW5kb2JqCjM0IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s1Nl0vUGcgMTA1IDAgUj4+CmVuZG9iagozNSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbMzNdL1BnIDEwNSAwIFI+PgplbmRvYmoKMzYgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzIzLjczOSA1ODIuOTM2OTUgMjYuNzM5MzY4IDU4NS45MzcyNl0+Pl0vS1s0XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjM3IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1szNF0vUGcgMTA1IDAgUj4+CmVuZG9iagozOCAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbMzVdL1BnIDEwNSAwIFI+PgplbmRvYmoKMzkgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzM2XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjQwIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsyMy43MzkgNTU1LjkyNjQgMjYuNzM5MzY4IDU1OC45MjY3Nl0+Pl0vS1s1XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjQxIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsyMy43MzkzNzYgNTI4LjkxNzM2IDI2LjczODk5NSA1MzEuOTE3XT4+XS9LWzZdL1BnIDEwNSAwIFI+PgplbmRvYmoKNDIgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzU1XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjQzIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1szN10vUGcgMTA1IDAgUj4+CmVuZG9iago0NCAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMjUuNzQxNDk5IDQ3Ny4xNzk0IDI4Ljc0MTg2NyA0ODAuMTc5NzhdPj5dL0tbN10vUGcgMTA1IDAgUj4+CmVuZG9iago0NSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbMzhdL1BnIDEwNSAwIFI+PgplbmRvYmoKNDYgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzM5XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjQ3IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s0MF0vUGcgMTA1IDAgUj4+CmVuZG9iago0OCAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMjUuNzQxNDk5IDQ1MC4xNjg4OCAyOC43NDE4NjcgNDUzLjE2OTI1XT4+XS9LWzhdL1BnIDEwNSAwIFI+PgplbmRvYmoKNDkgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzI1Ljc0MTQ5OSA0MjMuMTU5MTUgMjguNzQxODY3IDQyNi4xNTk1Ml0+Pl0vS1s5XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjUwIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s1OF0vUGcgMTA1IDAgUj4+CmVuZG9iago1MSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMjAuMDM4OTc1IDM4NC4zMzYxMiA1NzIuNzMyNyAzODUuMDk2MV0+Pl0vS1sxN10vUGcgMTA1IDAgUj4+CmVuZG9iago1MiAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMjAuMDM4OTc1IDM3NC42MTYyIDU3Mi41MTI3NiAzODUuMjY2MDhdPj5dL0tbPDwvVHlwZS9NQ1IvTUNJRCAwL1BnIDEwNSAwIFIvU3RtIDExOSAwIFI+Pl0+PgplbmRvYmoKNTMgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzU3XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjU0IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsyMi45MTQgMzU0LjMzMzEzIDI1LjkxNDM3IDM1Ny4zMzM1XT4+XS9LWzJdL1BnIDEwNSAwIFI+PgplbmRvYmoKNTUgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzMwXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjU2IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsyMi45MTQgMzQwLjgyNzkgMjUuOTE0MzcgMzQzLjgyODNdPj5dL0tbM10vUGcgMTA1IDAgUj4+CmVuZG9iago1NyAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbNTNdL1BnIDEwNSAwIFI+PgplbmRvYmoKNTggMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzI2LjUxOTI1IDMwNi41NjQ4OCAyOS41MTk2MTkgMzA5LjU2NTNdPj5dL0tbMTBdL1BnIDEwNSAwIFI+PgplbmRvYmoKNTkgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzMxXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjYwIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1szMl0vUGcgMTA1IDAgUj4+CmVuZG9iago2MSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMjYuNTE5MjUgMjc5LjU1NTE4IDI5LjUxOTYxOSAyODIuNTU1NTRdPj5dL0tbMTFdL1BnIDEwNSAwIFI+PgplbmRvYmoKNjIgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzYxXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjYzIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsxNi44MjM1OTMgMjQxLjQ3NjA3IDU2OS41MTY2IDI0Mi4yMzYwOF0+Pl0vS1sxM10vUGcgMTA1IDAgUj4+CmVuZG9iago2NCAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMTYuODIzNTkzIDIzMS44MTYyMiA1NjkuMjk2NjMgMjQyLjQ2NjA2XT4+XS9LWzw8L1R5cGUvTUNSL01DSUQgMC9QZyAxMDUgMCBSL1N0bSAxMTUgMCBSPj5dPj4KZW5kb2JqCjY1IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1syMF0vUGcgMTA1IDAgUj4+CmVuZG9iago2NiAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbMjFdL1BnIDEwNSAwIFI+PgplbmRvYmoKNjcgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzIyXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjY4IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1syM10vUGcgMTA1IDAgUj4+CmVuZG9iago2OSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbMjRdL1BnIDEwNSAwIFI+PgplbmRvYmoKNzAgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzE1LjUzMDk3MjUgMTU4Ljg5NTgxIDU2OC4yMTQ1IDE1OS42NTU4Ml0+Pl0vS1sxMl0vUGcgMTA1IDAgUj4+CmVuZG9iago3MSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMTUuNTMwOTcyNSAxNDkuMjY1OTMgNTY4LjAwNDQ2IDE1OS45MTU4M10+Pl0vS1s8PC9UeXBlL01DUi9NQ0lEIDAvUGcgMTA1IDAgUi9TdG0gMTE0IDAgUj4+XT4+CmVuZG9iago3MiAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbNTRdL1BnIDEwNSAwIFI+PgplbmRvYmoKNzMgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzQxXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjc0IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0ZpZ3VyZS9QIDg0IDAgUi9BbHQoICkvQVs8PC9PL0xheW91dC9QbGFjZW1lbnQvQmxvY2svQkJveFsyMS41MzYyNTEgMTI4LjY0NzY0IDI0LjUzNjYyIDEzMS42NDgwMV0+Pl0vS1swXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjc1IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s0Ml0vUGcgMTA1IDAgUj4+CmVuZG9iago3NiAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbNDNdL1BnIDEwNSAwIFI+PgplbmRvYmoKNzcgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzIxLjUzNjI1MSAxMDEuNjM3ODggMjQuNTM2NjIgMTA0LjYzODI0NV0+Pl0vS1sxXS9QZyAxMDUgMCBSPj4KZW5kb2JqCjc4IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s2MF0vUGcgMTA1IDAgUj4+CmVuZG9iago3OSAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9GaWd1cmUvUCA4NCAwIFIvQWx0KCApL0FbPDwvTy9MYXlvdXQvUGxhY2VtZW50L0Jsb2NrL0JCb3hbMTkuMTY3OTY5IDYxLjMxNjM0NSA1NzEuODYxMSA2Mi4wNzYzNTVdPj5dL0tbMTVdL1BnIDEwNSAwIFI+PgplbmRvYmoKODAgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvRmlndXJlL1AgODQgMCBSL0FsdCggKS9BWzw8L08vTGF5b3V0L1BsYWNlbWVudC9CbG9jay9CQm94WzE5LjE2Nzk2OSA1MS43MTY0MyA1NzEuNjQxMDUgNjIuMzY2MzMzXT4+XS9LWzw8L1R5cGUvTUNSL01DSUQgMC9QZyAxMDUgMCBSL1N0bSAxMTcgMCBSPj5dPj4KZW5kb2JqCjgxIDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1AvUCA4NCAwIFIvS1s1Ml0vUGcgMTA1IDAgUj4+CmVuZG9iago4MiAwIG9iago8PC9UeXBlL1N0cnVjdEVsZW0vUy9QL1AgODQgMCBSL0tbNDRdL1BnIDEwNSAwIFI+PgplbmRvYmoKODMgMCBvYmoKPDwvVHlwZS9TdHJ1Y3RFbGVtL1MvUC9QIDg0IDAgUi9LWzE5XS9QZyAxMDUgMCBSPj4KZW5kb2JqCjg0IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL1BhcnQvUCA4NSAwIFIvS1sxNSAwIFIgMTggMCBSIDE5IDAgUiAyMCAwIFIgMjEgMCBSIDIyIDAgUiAyMyAwIFIgMjQgMCBSIDI1IDAgUiAyNiAwIFIgMjcgMCBSIDI4IDAgUiAyOSAwIFIgMzAgMCBSIDMxIDAgUiAzMiAwIFIgMzMgMCBSIDM0IDAgUiAzNSAwIFIgMzYgMCBSIDM3IDAgUiAzOCAwIFIgMzkgMCBSIDQwIDAgUiA0MSAwIFIgNDIgMCBSIDQzIDAgUiA0NCAwIFIgNDUgMCBSIDQ2IDAgUiA0NyAwIFIgNDggMCBSIDQ5IDAgUiA1MCAwIFIgNTEgMCBSIDUyIDAgUiA1MyAwIFIgNTQgMCBSIDU1IDAgUiA1NiAwIFIgNTcgMCBSIDU4IDAgUiA1OSAwIFIgNjAgMCBSIDYxIDAgUiA2MiAwIFIgNjMgMCBSIDY0IDAgUiA2NSAwIFIgNjYgMCBSIDY3IDAgUiA2OCAwIFIgNjkgMCBSIDcwIDAgUiA3MSAwIFIgNzIgMCBSIDczIDAgUiA3NCAwIFIgNzUgMCBSIDc2IDAgUiA3NyAwIFIgNzggMCBSIDc5IDAgUiA4MCAwIFIgODEgMCBSIDgyIDAgUiA4MyAwIFJdPj4KZW5kb2JqCjg1IDAgb2JqCjw8L1R5cGUvU3RydWN0RWxlbS9TL0RvY3VtZW50L1AgMyAwIFIvS1s4NCAwIFJdPj4KZW5kb2JqCjg2IDAgb2JqCjw8L1R5cGUvQW5ub3QvU3VidHlwZS9MaW5rL1JlY3RbMzk4LjUyMDU3IDc5Ny4wNjA2NyA0MTkuMTE3MSA4MjguNjQzN10vQm9yZGVyWzAgMCAwXS9RdWFkUG9pbnRzWzM5OC41MjE1OCA3OTcuMDYxNjUgNDE5LjExNjEgNzk3LjA2MTY1IDQxOS4xMTYxIDgyOC42NDI3IDM5OC41MjE1OCA4MjguNjQyN10vQTw8L1R5cGUvQWN0aW9uL1MvVVJJL1VSSShodHRwczovL3d3dy5saW5rZWRpbi5jb20vaW4vYWo5NjUzNCk+Pi9GIDQvU3RydWN0UGFyZW50IDgvQ29udGVudHMoaHR0cHM6Ly93d3cubGlua2VkaW4uY29tL2luL2FqOTY1MzQpPj4KZW5kb2JqCjg3IDAgb2JqCjw8L1R5cGUvQW5ub3QvU3VidHlwZS9MaW5rL1JlY3RbMzg0LjI1OTg2IDc3OC42NTkzIDQyNy40ODMzNyA3OTEuMDYwMjRdL0JvcmRlclswIDAgMF0vUXVhZFBvaW50c1szODQuMjYwODYgNzc4LjY2MDMgNDI3LjQ4MjM2IDc3OC42NjAzIDQyNy40ODIzNiA3OTEuMDU5MjcgMzg0LjI2MDg2IDc5MS4wNTkyN10vQTw8L1R5cGUvQWN0aW9uL1MvVVJJL1VSSShodHRwczovL3d3dy5saW5rZWRpbi5jb20vaW4vYWo5NjUzNCk+Pi9GIDQvU3RydWN0UGFyZW50IDkvQ29udGVudHMoaHR0cHM6Ly93d3cubGlua2VkaW4uY29tL2luL2FqOTY1MzQpPj4KZW5kb2JqCjg4IDAgb2JqClsvSUNDQmFzZWQgMTEzIDAgUl0KZW5kb2JqCjg5IDAgb2JqCjw8L1R5cGUvRXh0R1N0YXRlL2NhIDAvQ0EgMD4+CmVuZG9iago5MCAwIG9iago8PC9Qcm9jU2V0Wy9QREYvVGV4dC9JbWFnZUMvSW1hZ2VCXS9Db2xvclNwYWNlPDwvYzAgODggMCBSPj4+PgplbmRvYmoKOTEgMCBvYmoKPDwvUHJvY1NldFsvUERGL1RleHQvSW1hZ2VDL0ltYWdlQl0vQ29sb3JTcGFjZTw8L2MwIDg4IDAgUj4+Pj4KZW5kb2JqCjkyIDAgb2JqCjw8L1Byb2NTZXRbL1BERi9UZXh0L0ltYWdlQy9JbWFnZUJdL0NvbG9yU3BhY2U8PC9jMCA4OCAwIFI+Pj4+CmVuZG9iago5MyAwIG9iago8PC9Qcm9jU2V0Wy9QREYvVGV4dC9JbWFnZUMvSW1hZ2VCXS9Db2xvclNwYWNlPDwvYzAgODggMCBSPj4+PgplbmRvYmoKOTQgMCBvYmoKPDwvUHJvY1NldFsvUERGL1RleHQvSW1hZ2VDL0ltYWdlQl0vQ29sb3JTcGFjZTw8L2MwIDg4IDAgUj4+Pj4KZW5kb2JqCjk1IDAgb2JqCjw8L1Byb2NTZXRbL1BERi9UZXh0L0ltYWdlQy9JbWFnZUJdL0NvbG9yU3BhY2U8PC9jMCA4OCAwIFI+Pj4+CmVuZG9iago5NiAwIG9iago8PC9Qcm9jU2V0Wy9QREYvVGV4dC9JbWFnZUMvSW1hZ2VCXS9Db2xvclNwYWNlPDwvYzAgODggMCBSPj4+PgplbmRvYmoKOTcgMCBvYmoKPDwvUHJvY1NldFsvUERGL1RleHQvSW1hZ2VDL0ltYWdlQl0vQ29sb3JTcGFjZTw8L2MwIDg4IDAgUj4+Pj4KZW5kb2JqCjk4IDAgb2JqCjw8L1Byb2NTZXRbL1BERi9UZXh0L0ltYWdlQy9JbWFnZUJdL0NvbG9yU3BhY2U8PC9jMCA4OCAwIFI+Pi9FeHRHU3RhdGU8PC9nMCA4OSAwIFI+Pi9YT2JqZWN0PDwveDAgMTE0IDAgUi94MSAxMTUgMCBSL3gyIDExNiAwIFIveDMgMTE3IDAgUi94NCAxMTggMCBSL3g1IDExOSAwIFIveDYgMTIwIDAgUi94NyAxMjEgMCBSPj4vRm9udDw8L2YwIDk5IDAgUi9mMSAxMDIgMCBSPj4+PgplbmRvYmoKOTkgMCBvYmoKPDwvVHlwZS9Gb250L1N1YnR5cGUvVHlwZTAvQmFzZUZvbnQvS0FFRlpJK1RpbWVzTmV3Um9tYW5QU01UL0VuY29kaW5nL0lkZW50aXR5LUgvRGVzY2VuZGFudEZvbnRzWzEwMCAwIFJdL1RvVW5pY29kZSAxMDcgMCBSPj4KZW5kb2JqCjEwMCAwIG9iago8PC9UeXBlL0ZvbnQvU3VidHlwZS9DSURGb250VHlwZTIvQmFzZUZvbnQvS0FFRlpJK1RpbWVzTmV3Um9tYW5QU01UL0NJRFN5c3RlbUluZm88PC9SZWdpc3RyeShBZG9iZSkvT3JkZXJpbmcoSWRlbnRpdHkpL1N1cHBsZW1lbnQgMD4+L0ZvbnREZXNjcmlwdG9yIDEwMSAwIFIvRFcgMC9DSURUb0dJRE1hcC9JZGVudGl0eS9XWzAgMCA3NzcuODMyMDMgMSAxIDY2Ni45OTIyIDIgMiA1MDAgMyAzIDc3Ny44MzIwMyA0IDUgNTAwIDYgNiAyNzcuODMyMDMgNyA3IDQ0My44NDc2NiA4IDggMzMzLjAwNzggOSA5IDI1MCAxMCAxMCA1NTYuMTUyMzQgMTEgMTEgNDQzLjg0NzY2IDEyIDEyIDI3Ny44MzIwMyAxMyAxMyA1MDAgMTQgMTQgNDQzLjg0NzY2IDE1IDE1IDUwMCAxNiAxNiA2MTAuODM5ODQgMTcgMTcgNTAwIDE4IDE4IDIwMC4xOTUzMSAxOSAxOSA3MjIuMTY3OTcgMjAgMjAgNTU2LjE1MjM0IDIxIDIxIDcyMi4xNjc5NyAyMiAyMiAzMzMuMDA3OCAyMyAyMyA1MDAgMjQgMjQgMjUwIDI1IDI1IDUwMCAyNiAyNiA1NTYuMTUyMzQgMjcgMjcgMjc3LjgzMjAzIDI4IDI4IDM4OS4xNjAxNiAyOSAyOSAzMzMuMDA3OCAzMCAzMCAyNzcuODMyMDMgMzEgMzEgODg5LjE2MDE2IDMyIDMyIDcyMi4xNjc5NyAzMyAzNCA1MDAgMzUgMzYgNzIyLjE2Nzk3IDM3IDM3IDUwMCAzOCAzOCA0NDMuODQ3NjYgMzkgMzkgMzMzLjAwNzggNDAgNDAgNTAwIDQxIDQxIDYxMC44Mzk4NCA0MiA0MiAyNzcuODMyMDMgNDMgNDMgMjUwIDQ0IDQ0IDUwMCA0NSA0NSAyNzcuODMyMDMgNDYgNDYgNTYzLjk2NDg0IDQ3IDQ3IDM4OS4xNjAxNiA0OCA0OSA3MjIuMTY3OTcgNTAgNTAgNjY2Ljk5MjIgNTEgNTEgNjEwLjgzOTg0IDUyIDUyIDUwMCA1MyA1MyA3NzcuODMyMDMgNTQgNTUgNzIyLjE2Nzk3IDU2IDU2IDY2Ni45OTIyIDU3IDU3IDUwMCA1OCA1OCA5NDMuODQ3NjYgNTkgNjEgNTAwIDYyIDYzIDcyMi4xNjc5NyA2NCA2OSA1MDAgNzAgNzAgOTIwLjg5ODQ0XT4+CmVuZG9iagoxMDEgMCBvYmoKPDwvVHlwZS9Gb250RGVzY3JpcHRvci9Gb250TmFtZS9LQUVGWkkrVGltZXNOZXdSb21hblBTTVQvRmxhZ3MgMTMxMDc2L0ZvbnRCQm94Wy03Ni42NjAxNiAtMjE1LjgyMDMxIDkzNi4wMzUxNiA2OTQuODI0Ml0vSXRhbGljQW5nbGUgMC9Bc2NlbnQgNjkzLjM1OTQvRGVzY2VudCAtMjE1LjgyMDMxL0NhcEhlaWdodCA2NjIuMTA5NC9TdGVtViA5NS40L0NJRFNldCAxMDYgMCBSL0ZvbnRGaWxlMiAxMDggMCBSPj4KZW5kb2JqCjEwMiAwIG9iago8PC9UeXBlL0ZvbnQvU3VidHlwZS9UeXBlMC9CYXNlRm9udC9SUkdZTEwrVGltZXNOZXdSb21hblBTLUJvbGRNVC9FbmNvZGluZy9JZGVudGl0eS1IL0Rlc2NlbmRhbnRGb250c1sxMDMgMCBSXS9Ub1VuaWNvZGUgMTEwIDAgUj4+CmVuZG9iagoxMDMgMCBvYmoKPDwvVHlwZS9Gb250L1N1YnR5cGUvQ0lERm9udFR5cGUyL0Jhc2VGb250L1JSR1lMTCtUaW1lc05ld1JvbWFuUFMtQm9sZE1UL0NJRFN5c3RlbUluZm88PC9SZWdpc3RyeShBZG9iZSkvT3JkZXJpbmcoSWRlbnRpdHkpL1N1cHBsZW1lbnQgMD4+L0ZvbnREZXNjcmlwdG9yIDEwNCAwIFIvRFcgMC9DSURUb0dJRE1hcC9JZGVudGl0eS9XWzAgMCA3NzcuODMyMDMgMSAxIDYxMC44Mzk4NCAyIDIgNzc3LjgzMjAzIDMgMyA1NTYuMTUyMzQgNCA0IDM4OS4xNjAxNiA1IDUgNjY2Ljk5MjIgNiA2IDcyMi4xNjc5NyA3IDcgMjUwIDggOCA2MTAuODM5ODQgOSA5IDcyMi4xNjc5NyAxMCAxMiA2NjYuOTkyMiAxMyAxMyA3MjIuMTY3OTcgMTQgMTQgNzc3LjgzMjAzIDE1IDE2IDcyMi4xNjc5NyAxNyAxNyA3NzcuODMyMDMgMTggMTggNzIyLjE2Nzk3IDE5IDE5IDUwMCAyMCAyMCAzMzMuMDA3OCAyMSAyMiAyNzcuODMyMDMgMjMgMjMgNTU2LjE1MjM0IDI0IDI1IDQ0My44NDc2NiAyNiAyNiA1MDAgMjcgMjcgNzIyLjE2Nzk3IDI4IDI4IDUwMCAyOSAyOSAzODkuMTYwMTYgMzAgMzAgNTAwIDMxIDMxIDI1MCAzMiAzMyA1NTYuMTUyMzQgMzQgMzQgNDQzLjg0NzY2IDM1IDM1IDgzMy4wMDc4IDM2IDM2IDMzMy4wMDc4IDM3IDM3IDU1Ni4xNTIzNCAzOCAzOCAyMjAuMjE0ODQgMzkgNDAgNzc3LjgzMjAzIDQxIDQxIDUwMCA0MiA0MiA5NDMuODQ3NjYgNDMgNDMgNTU2LjE1MjM0IDQ0IDQ0IDgzMy4wMDc4IDQ1IDQ1IDU1Ni4xNTIzNCA0NiA0NiA1MDAgNDcgNDcgMzMzLjAwNzggNDggNDggMjc3LjgzMjAzIDQ5IDQ5IDcyMi4xNjc5NyA1MCA1MSAzMzMuMDA3OCA1MiA1MiA3MjIuMTY3OTcgNTMgNTMgNTAwIDU0IDU0IDU1Ni4xNTIzNCA1NSA1NSAxMDAwXT4+CmVuZG9iagoxMDQgMCBvYmoKPDwvVHlwZS9Gb250RGVzY3JpcHRvci9Gb250TmFtZS9SUkdZTEwrVGltZXNOZXdSb21hblBTLUJvbGRNVC9GbGFncyAxMzEwNzYvRm9udEJCb3hbMC45NzY1NjI1IC0yMTUuODIwMzEgOTkxLjIxMDk0IDY3Ny43MzQ0XS9JdGFsaWNBbmdsZSAwL0FzY2VudCA2NzcuMjQ2MS9EZXNjZW50IC0yMTUuODIwMzEvQ2FwSGVpZ2h0IDY2Mi4xMDk0L1N0ZW1WIDE2OC42L0NJRFNldCAxMDkgMCBSL0ZvbnRGaWxlMiAxMTEgMCBSPj4KZW5kb2JqCjEwNSAwIG9iago8PC9UeXBlL1BhZ2UvUmVzb3VyY2VzIDk4IDAgUi9NZWRpYUJveFswIDAgNTk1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DK40rkAuV19nACCyG3cKZW5kc3RyZWFtCmVuZG9iagoxMjIgMCBvYmoKPDwvVGl0bGUoQVNISVNIIEpBREhBVl9SRVNVTUUucGRmKS9LZXl3b3JkcyhEQUhiQTAyeWZpQSxCQUhYSGZoek9GQSkvQXV0aG9yKEFzaGlzaCBKYWRoYXYpL0NyZWF0b3IoQ2FudmEpL1Byb2R1Y2VyKENhbnZhIChOUERGKSkvTW9kRGF0ZShEOjIwMjYxMTE1MTkyNzU5WikvQ3JlYXRpb25EYXRlKEQ6MjAyNjExMTUxOTI3NTlaKT4+CmVuZG9iagoxMjMgMCBvYmoKPDwvTGVuZ3RoIDEzMzEvVHlwZS9NZXRhZGF0YS9TdWJ0eXBlL1hNTD4+CnN0cmVhbQo8P3hwYWNrZXQgYmVnaW49Iu+7vyIgaWQ9Ilc1TTBNcENlaGlIenJlU3pOVGN6a2M5ZCI/Pjx4OnhtcG1ldGEgeG1sbnM6eD0iYWRvYmU6bnM6bWV0YS8iIHg6eG1wdGs9InhtcC13cml0ZXIiPjxyZGY6UkRGIHhtbG5zOnJkZj0iaHR0cDovL3d3dy53My5vcmcvMTk5OS8wMi8yMi1yZGYtc3ludGF4LW5zIyI+PHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6ZGM9Imh0dHA6Ly9wdXJsLm9yZy9kYy9lbGVtZW50cy8xLjEvIiAgeG1sbnM6eG1wPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvIiAgeG1sbnM6eG1wTU09Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9tbS8iICB4bWxuczp4bXBUUGc9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC90L3BnLyIgIHhtbG5zOnBkZj0iaHR0cDovL25zLmFkb2JlLmNvbS9wZGYvMS4zLyIgIHhtbG5zOnBkZnVhaWQ9Imh0dHA6Ly93d3cuYWlpbS5vcmcvcGRmdWEvbnMvaWQvIiA+PGRjOnRpdGxlPjxyZGY6QWx0PjxyZGY6bGkgeG1sOmxhbmc9IngtZGVmYXVsdCI+QVNISVNIIEpBREhBVl9SRVNVTUUucGRmPC9yZGY6bGk+PC9yZGY6QWx0PjwvZGM6dGl0bGU+PHBkZjpLZXl3b3Jkcz5EQUhiQTAyeWZpQSxCQUhYSGZoek9GQTwvcGRmOktleXdvcmRzPjxkYzpjcmVhdG9yPjxyZGY6U2VxPjxyZGY6bGk+QXNoaXNoIEphZGhhdjwvcmRmOmxpPjwvcmRmOlNlcT48L2RjOmNyZWF0b3I+PHhtcDpDcmVhdG9yVG9vbD5DYW52YTwveG1wOkNyZWF0b3JUb29sPjxwZGY6UHJvZHVjZXI+Q2FudmEgKE5QREYpPC9wZGY6UHJvZHVjZXI+PGRjOmxhbmd1YWdlPjxyZGY6QmFnPjxyZGY6bGk+ZW4tSU48L3JkZjpsaT48L3JkZjpCYWc+PC9kYzpsYW5ndWFnZT48eG1wOk1vZGlmeURhdGU+MjAyNi0xMS0xNVQxOToyNzo1OVo8L3htcDpNb2RpZnlEYXRlPjx4bXA6Q3JlYXRlRGF0ZT4yMDI2LTExLTE1VDE5OjI3OjU5WjwveG1wOkNyZWF0ZURhdGU+PHBkZnVhaWQ6cGFydD4xPC9wZGZ1YWlkOnBhcnQ+PHhtcFRQZzpOUGFnZXM+MTwveG1wVFBnOk5QYWdlcz48ZGM6Zm9ybWF0PmFwcGxpY2F0aW9uL3BkZjwvZGM6Zm9ybWF0Pjx4bXBNTTpJbnN0YW5jZUlEPmNuZGVHdEtaK1g0UFJXL3RVdVU1VkE9PTwveG1wTU06SW5zdGFuY2VJRD48eG1wTU06RG9jdW1lbnRJRD5GTDQwTFlnNTk3aU82RWZMRlkvS01RPT08L3htcE1NOkRvY3VtZW50SUQ+PHhtcE1NOlJlbmRpdGlvbkNsYXNzPnByb29mPC94bXBNTTpSZW5kaXRpb25DbGFzcz48cGRmOlBERlZlcnNpb24+MS43PC9wZGY6UERGVmVyc2lvbj48L3JkZjpEZXNjcmlwdGlvbj48L3JkZjpSREY+PC94OnhtcG1ldGE+PD94cGFja2V0IGVuZD0iciI/PgplbmRzdHJlYW0KZW5kb2JqCjEyNCAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMSAwIFIvTWV0YWRhdGEgMTIzIDAgUi9MYW5nKGVuLUlOKS9TdHJ1Y3RUcmVlUm9vdCAzIDAgUi9NYXJrSW5mbzw8L01hcmtlZCB0cnVlL1N1c3BlY3RzIGZhbHNlPj4vVmlld2VyUHJlZmVyZW5jZXM8PC9EaXNwbGF5RG9jVGl0bGUgdHJ1ZT4+L091dGxpbmVzIDIgMCBSPj4KZW5kb2JqCnhyZWYKMCAxMjUKMDAwMDAwMDAwMCA2NTUzNSBmDQowMDAwMDAwMDE2IDAwMDAwIG4NCjAwMDAwMDAwNjkgMDAwMDAgbg0KMDAwMDAwMDEwMyAwMDAwMCBuDQowMDAwMDAwMzU0IDAwMDAwIG4NCjAwMDAwMDAzNzggMDAwMDAgbg0KMDAwMDAwMDQwMiAwMDAwMCBuDQowMDAwMDAwNDI2IDAwMDAwIG4NCjAwMDAwMDA0NTAgMDAwMDAgbg0KMDAwMDAwMDQ3NCAwMDAwMCBuDQowMDAwMDAwNDk4IDAwMDAwIG4NCjAwMDAwMDA1MjMgMDAwMDAgbg0KMDAwMDAwMDU0OCAwMDAwMCBuDQowMDAwMDAxMDAwIDAwMDAwIG4NCjAwMDAwMDEwNzAgMDAwMDAgbg0KMDAwMDAwMTIxMCAwMDAwMCBuDQowMDAwMDAxMjg0IDAwMDAwIG4NCjAwMDAwMDEzNTQgMDAwMDAgbg0KMDAwMDAwMTQ5NCAwMDAwMCBuDQowMDAwMDAxNTcxIDAwMDAwIG4NCjAwMDAwMDE2MzggMDAwMDAgbg0KMDAwMDAwMTc5NCAwMDAwMCBuDQowMDAwMDAxOTgwIDAwMDAwIG4NCjAwMDAwMDIxNjYgMDAwMDAgbg0KMDAwMDAwMjIzMyAwMDAwMCBuDQowMDAwMDAyMzAwIDAwMDAwIG4NCjAwMDAwMDI0NTggMDAwMDAgbg0KMDAwMDAwMjY0NSAwMDAwMCBuDQowMDAwMDAyNzEyIDAwMDAwIG4NCjAwMDAwMDI3NzkgMDAwMDAgbg0KMDAwMDAwMjg0NiAwMDAwMCBuDQowMDAwMDAyOTEzIDAwMDAwIG4NCjAwMDAwMDI5ODAgMDAwMDAgbg0KMDAwMDAwMzEzNiAwMDAwMCBuDQowMDAwMDAzMzIyIDAwMDAwIG4NCjAwMDAwMDMzODkgMDAwMDAgbg0KMDAwMDAwMzQ1NiAwMDAwMCBuDQowMDAwMDAzNjEwIDAwMDAwIG4NCjAwMDAwMDM2NzcgMDAwMDAgbg0KMDAwMDAwMzc0NCAwMDAwMCBuDQowMDAwMDAzODExIDAwMDAwIG4NCjAwMDAwMDM5NjQgMDAwMDAgbg0KMDAwMDAwNDExOSAwMDAwMCBuDQowMDAwMDA0MTg2IDAwMDAwIG4NCjAwMDAwMDQyNTMgMDAwMDAgbg0KMDAwMDAwNDQwOSAwMDAwMCBuDQowMDAwMDA0NDc2IDAwMDAwIG4NCjAwMDAwMDQ1NDMgMDAwMDAgbg0KMDAwMDAwNDYxMCAwMDAwMCBuDQowMDAwMDA0NzY3IDAwMDAwIG4NCjAwMDAwMDQ5MjQgMDAwMDAgbg0KMDAwMDAwNDk5MSAwMDAwMCBuDQowMDAwMDA1MTQ3IDAwMDAwIG4NCjAwMDAwMDUzMzQgMDAwMDAgbg0KMDAwMDAwNTQwMSAwMDAwMCBuDQowMDAwMDA1NTUzIDAwMDAwIG4NCjAwMDAwMDU2MjAgMDAwMDAgbg0KMDAwMDAwNTc3MSAwMDAwMCBuDQowMDAwMDA1ODM4IDAwMDAwIG4NCjAwMDAwMDU5OTQgMDAwMDAgbg0KMDAwMDAwNjA2MSAwMDAwMCBuDQowMDAwMDA2MTI4IDAwMDAwIG4NCjAwMDAwMDYyODUgMDAwMDAgbg0KMDAwMDAwNjM1MiAwMDAwMCBuDQowMDAwMDA2NTA5IDAwMDAwIG4NCjAwMDAwMDY2OTcgMDAwMDAgbg0KMDAwMDAwNjc2NCAwMDAwMCBuDQowMDAwMDA2ODMxIDAwMDAwIG4NCjAwMDAwMDY4OTggMDAwMDAgbg0KMDAwMDAwNjk2NSAwMDAwMCBuDQowMDAwMDA3MDMyIDAwMDAwIG4NCjAwMDAwMDcxOTAgMDAwMDAgbg0KMDAwMDAwNzM3OSAwMDAwMCBuDQowMDAwMDA3NDQ2IDAwMDAwIG4NCjAwMDAwMDc1MTMgMDAwMDAgbg0KMDAwMDAwNzY2OSAwMDAwMCBuDQowMDAwMDA3NzM2IDAwMDAwIG4NCjAwMDAwMDc4MDMgMDAwMDAgbg0KMDAwMDAwNzk2MCAwMDAwMCBuDQowMDAwMDA4MDI3IDAwMDAwIG4NCjAwMDAwMDgxODQgMDAwMDAgbg0KMDAwMDAwODM3MSAwMDAwMCBuDQowMDAwMDA4NDM4IDAwMDAwIG4NCjAwMDAwMDg1MDUgMDAwMDAgbg0KMDAwMDAwODU3MiAwMDAwMCBuDQowMDAwMDA5MDk3IDAwMDAwIG4NCjAwMDAwMDkxNjMgMDAwMDAgbg0KMDAwMDAwOTQ4NCAwMDAwMCBuDQowMDAwMDA5ODA4IDAwMDAwIG4NCjAwMDAwMDk4NDQgMDAwMDAgbg0KMDAwMDAwOTg5MCAwMDAwMCBuDQowMDAwMDA5OTY5IDAwMDAwIG4NCjAwMDAwMTAwNDggMDAwMDAgbg0KMDAwMDAxMDEyNyAwMDAwMCBuDQowMDAwMDEwMjA2IDAwMDAwIG4NCjAwMDAwMTAyODUgMDAwMDAgbg0KMDAwMDAxMDM2NCAwMDAwMCBuDQowMDAwMDEwNDQzIDAwMDAwIG4NCjAwMDAwMTA1MjIgMDAwMDAgbg0KMDAwMDAxMDc1NSAwMDAwMCBuDQowMDAwMDEwODk3IDAwMDAwIG4NCjAwMDAwMTE4OTcgMDAwMDAgbg0KMDAwMDAxMjE0OCAwMDAwMCBuDQowMDAwMDEyMjk2IDAwMDAwIG4NCjAwMDAwMTMxODcgMDAwMDAgbg0KMDAwMDAxMzQ0NCAwMDAwMCBuDQowMDAwMDEzNjAxIDAwMDAwIG4NCjAwMDAwMTM2ODMgMDAwMDAgbg0KMDAwMDAxNDQyMSAwMDAwMCBuDQowMDAwMDU0MzgxIDAwMDAwIG4NCjAwMDAwNTQ0NjEgMDAwMDAgbg0KMDAwMDA1NTEzNyAwMDAwMCBuDQowMDAwMDgyMjgyIDAwMDAwIG4NCjAwMDAwOTE1ODIgMDAwMDAgbg0KMDAwMDA5MTk4OSAwMDAwMCBuDQowMDAwMDkyMzAxIDAwMDAwIG4NCjAwMDAwOTI2MjIgMDAwMDAgbg0KMDAwMDA5MjkzNyAwMDAwMCBuDQowMDAwMDkzMjUyIDAwMDAwIG4NCjAwMDAwOTM1NzIgMDAwMDAgbg0KMDAwMDA5Mzg4OCAwMDAwMCBuDQowMDAwMDk0MjA5IDAwMDAwIG4NCjAwMDAwOTQ1MzIgMDAwMDAgbg0KMDAwMDA5NDczOSAwMDAwMCBuDQowMDAwMDk2MTQ4IDAwMDAwIG4NCnRyYWlsZXIKPDwvU2l6ZSAxMjUvUm9vdCAxMjQgMCBSL0luZm8gMTIyIDAgUi9JRFsoRkw0MExZZzU5N2lPNkVmTEZZL0tNUT09KShjbmRlR3RLWitYNFBSVy90VXVVNVZBPT0pXT4+CnN0YXJ0eHJlZgo5NjM0MwolJUVPRg==";
