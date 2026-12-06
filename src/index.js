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
      return { allowed: true, remaining: maxRequests };
    }
  },

  async handleContact(request, env, ctx) {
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
    "dateModified": "2026-12-06"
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
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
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
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&amp;family=Inter:wght@400;500;600&amp;family=Plus+Jakarta+Sans:wght@600;700&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons { display: inline-block; width: 1em; height: 1em; line-height: 1 !important; box-sizing: content-box; overflow: hidden; white-space: nowrap; direction: ltr; vertical-align: middle; }
    html { color-scheme: dark; }
    @media (prefers-color-scheme: light) { html:not(.dark-theme) { color-scheme: light; } }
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
    .skip-to-content { position: absolute; top: -10000px; left: 0; z-index: 10001; background: #D97707; color: #000000; padding: 8px 16px; text-decoration: none; font-weight: 700; border-radius: 4px; border: 2px solid #000000; }
    .skip-to-content:focus { top: 10px; left: 10px; }
    button, a[role="button"], input[type="button"], input[type="submit"] { min-height: 44px; min-width: 44px; }
    :focus-visible { outline: 2px solid #D97707; outline-offset: 2px; }
    button:focus-visible, a:focus-visible { outline: 2px solid #D97707; outline-offset: 2px; z-index: 10; }
    .skip-links { position: absolute; top: 40px; left: 10px; list-style: none; padding: 0; margin: 0; z-index: 10000; }
    .skip-links a { position: absolute; top: -10000px; left: 0; background: #D97707; color: #000000; padding: 8px 16px; text-decoration: none; font-weight: 700; border-radius: 4px; border: 2px solid #000000; font-family: var(--font-body); font-size: 0.875rem; }
    .skip-links a:focus { top: 40px; left: 10px; }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; } }
    @media print { .skip-to-content, nav, aside, footer { display: none !important; } body { background: #ffffff !important; color: #000000 !important; } a { color: #000000 !important; text-decoration: underline; } .project-card, section { break-inside: avoid; border: 1px solid #000000 !important; } }
  </style>
</head>
<body class="bg-light-surface text-light-on-surface font-body antialiased min-h-[1024px] lg:min-h-screen" data-stitch-vh="min-h-[1024px]===min-h-screen">
  <a href="#main-content" class="skip-to-content">Skip to content</a>

  <nav class="skip-links" aria-label="Section navigation">
    <a href="#overview">Overview</a>
    <a href="#projects">Featured Projects</a>
    <a href="#repos">GitHub Repositories</a>
    <a href="#stack">Tech Stack</a>
    <a href="#certifications">Certifications</a>
    <a href="#education">Education &amp; Experience</a>
    <a href="#contact">Contact</a>
  </nav>

  <!-- Mobile Header -->
  <header class="block lg:hidden sticky top-0 z-20 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-3 flex items-center justify-between gap-2">
    <div class="flex items-center gap-2.5 min-w-0">
      <div class="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
        <span class="font-headline text-label-lg" data-design-text-token="label-lg">A</span>
      </div>
      <div class="flex flex-col min-w-0">
        <span class="font-title text-label-lg text-light-on-surface leading-tight truncate" data-design-text-token="label-lg">Ashish Jadhav</span>
        <span class="font-mono text-mono-sm text-light-primary leading-tight truncate" data-design-text-token="mono-sm">@Ash96534</span>
      </div>
    </div>

    <div class="flex items-center gap-1.5 shrink-0">
      <button id="m-theme-toggle-btn" type="button" aria-label="Toggle dark mode" aria-pressed="false" class="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface">
        <span id="m-theme-toggle-icon" class="material-symbols-outlined text-[18px]" aria-hidden="true">dark_mode</span>
      </button>
      <button id="m-customizer-open-btn" type="button" aria-label="Open theme customizer" aria-expanded="false" class="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">palette</span>
      </button>
      <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" aria-label="Open GitHub profile" class="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">code</span>
      </a>
      <button id="mobile-menu-toggle" type="button" aria-label="Toggle section menu" aria-expanded="false" class="inline-flex items-center justify-center w-9 h-9 rounded bg-light-primary text-light-on-primary">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">menu</span>
      </button>
    </div>
  </header>

  <!-- Mobile Nav Drawer -->
  <nav id="mobile-nav-drawer" aria-label="Mobile sections" class="hidden lg:hidden bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-3 flex-col gap-1">
    <a href="#projects" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low" data-design-text-token="label-lg">01. Projects</a>
    <a href="#repos" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low" data-design-text-token="label-lg">02. GitHub Repositories</a>
    <a href="#stack" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low" data-design-text-token="label-lg">03. Tech Stack</a>
    <a href="#certifications" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low" data-design-text-token="label-lg">04. Certifications</a>
    <a href="#education" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low" data-design-text-token="label-lg">05. Education &amp; Contact</a>
  </nav>

  <div id="main-content" class="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg sm:py-gutter-xl grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-gutter-lg sm:gap-gutter-xl items-start">

    <!-- Desktop Sidebar -->
    <aside class="hidden lg:block lg:sticky lg:top-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-lg">
      <div class="flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between gap-gutter-sm">
          <div id="profile-avatar-box" class="w-14 h-14 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center border border-light-outline-variant overflow-hidden">
            <span class="font-display text-headline-md" data-design-text-token="headline-md">A</span>
          </div>
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">schedule</span>
            <span data-design-text-token="label-sm">Available</span>
          </span>
        </div>
        <div class="flex flex-col gap-1">
          <h1 class="font-headline text-headline-md text-light-on-surface text-balance" data-design-text-token="headline-md">Ashish Jadhav</h1>
          <p class="font-mono text-mono-sm text-light-primary" data-design-text-token="mono-sm">@Ash96534 · B.S. Computer Science</p>
        </div>
        <p id="profile-bio" class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
          CS student with hands-on experience in AI/ML, computer vision, developer tools, data-driven applications, and real-time systems. Taking projects from concept to production.
        </p>
      </div>

      <div class="flex flex-col gap-gutter-sm">
        <a href="/resume" rel="noopener noreferrer" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">description</span>
          <span data-design-text-token="label-lg">Download Resume</span>
        </a>
        <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change font-label text-label-lg">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">code</span>
          <span data-design-text-token="label-lg">GitHub · Ash96534</span>
        </a>
      </div>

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
      </nav>
    </aside>

    <!-- Main Content -->
    <main class="flex flex-col gap-section min-w-0">

      <!-- 01. Overview -->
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
          <article data-category="cli" data-stack="python,docker" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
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
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">Python</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">Flask</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">OpenRouter</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">Rich / watchdog</span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <a href="#repos" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Inspect in Repo Roster →</a>
              </div>
            </footer>
          </article>
          <article data-category="web" data-stack="python,postgresql" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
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
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">Python</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">NiceGUI</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">SQLite</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">Selenium / httpx</span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <a href="#repos" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Inspect in Repo Roster →</a>
              </div>
            </footer>
          </article>
          <article data-category="ml" data-stack="python" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 03 · AI/ML &amp; VISION</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">2D/3D Crack Detection Pipeline</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2026</span>
              </header>
              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                End-to-end 2D/3D crack detection combining an ESP32 automated turntable, 3,500+ curated images, COLMAP photogrammetry, and lightweight mixed-precision segmentation models.
              </p>
            </div>
            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">PyTorch</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">OpenCV</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">CUDA</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">COLMAP / ESP32</span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <a href="#education" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Bennett Univ. Research →</a>
              </div>
            </footer>
          </article>
          <article data-category="systems" data-stack="cpp,docker" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 04 · SYSTEMS</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Autocon VB6 → VB.NET Migration</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2025</span>
              </header>
              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">
                Reverse-engineered legacy VB6 Autocon framework and DeltaV/OPC interconnects, rebuilding 40+ WinForms and 20+ faceplates into modular VB.NET components at Emerson.
              </p>
            </div>
            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">VB.NET / C#</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">WinForms</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface">DeltaV / OPC</span>
              </div>
              <div class="flex items-center justify-between pt-1">
                <a href="#education" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Emerson EEEC Internship →</a>
              </div>
            </footer>
          </article>
        </div>
      </section>

      <!-- 03. GitHub Repositories -->
      <section id="repos" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">GitHub Repositories</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              Scroll the dynamic-slot github.com/Ash96534 roster to inspect stats &amp; README.
            </p>
          </div>
          <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:underline">
            <span data-design-text-token="label-lg">Open @Ash96534</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
          </a>
        </div>

        <div class="bg-dark-surface border-2 border-light-primary rounded-lg p-5 flex flex-col gap-gutter-md text-dark-on-surface">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dark-outline-variant">
            <div class="flex items-center gap-2.5">
              <span class="px-2.5 py-0.5 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1 SELECT</span>
              <span id="repo-roster-label" class="font-mono text-mono-md text-dark-on-surface" data-design-text-token="mono-md">ASH96534 // REPO ROSTER</span>
            </div>
            <div class="flex items-center gap-2.5">
              <button id="repo-sync-btn" type="button" class="px-2 py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-primary transition-colors duration-state-change ease-state-change">
                <span data-design-text-token="mono-sm">Sync GitHub</span>
              </button>
              <span id="repo-slot-counter" class="font-mono text-mono-sm text-dark-primary tabular-nums" data-design-text-token="mono-sm">SLOT 01 / —</span>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-[1.05fr_1.1fr] gap-gutter-lg items-start">
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">ROSTER GRID (SCROLL ↕)</span>
                <span id="repo-slots-badge" class="font-mono text-mono-sm text-dark-secondary tabular-nums" data-design-text-token="mono-sm">— SLOTS</span>
              </div>
              <div id="repo-grid-scroll" class="grid grid-cols-4 gap-2 max-h-[380px] overflow-y-auto pr-1" role="listbox" aria-label="Select from 20 GitHub repositories">
                <button type="button" role="option" aria-selected="true" data-repo-idx="0" class="repo-char-btn text-left bg-dark-surface-container-high border-2 border-accent rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">memory</span>
                    <span class="repo-p1-badge absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-primary truncate" data-design-text-token="mono-sm">repo-01</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="1" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">language</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-02</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="2" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">hub</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-03</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="3" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">terminal</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-04</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="4" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">database</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-05</span>
                </button>
              </div>
            </div>

            <div class="bg-dark-surface-container border border-dark-outline-variant rounded-md p-4 flex flex-col gap-3">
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

              <div class="flex flex-col gap-1">
                <div class="flex items-center justify-between">
                  <span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">README.md // SCROLLABLE BIO</span>
                  <span class="font-mono text-mono-sm text-dark-secondary" data-design-text-token="mono-sm">↕</span>
                </div>
                <div id="repo-readme-scroll" class="h-44 overflow-y-auto bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm p-3.5 font-mono text-mono-sm text-dark-on-surface flex flex-col gap-2">
                  <p class="text-dark-primary" data-design-text-token="mono-sm"># Ash96534/repo-01</p>
                  <p class="text-dark-on-surface-variant" data-design-text-token="mono-sm">[Paste your repository overview here — problem solved, architecture, and key results.]</p>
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

      <!-- 04. Tech Stack -->
      <section id="stack" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Tech Stack &amp; Terminal</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">
              Click any skill in the matrix to inspect it in the terminal, or switch views.
            </p>
          </div>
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
          <div id="stack-matrix-panel" class="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <div data-matrix-group="languages" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Languages</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">04</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="python" data-skill-label="Python" data-skill-level="Core · 92%" data-skill-repos="12 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Python</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 92%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[92%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="csharp" data-skill-label="C# / VB.NET" data-skill-level="Core · 84%" data-skill-repos="Emerson EEEC" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">C# / VB.NET</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 84%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[84%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="cpp" data-skill-label="C / C++" data-skill-level="Proficient · 80%" data-skill-repos="5 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">C / C++</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 80%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[80%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="javascript" data-skill-label="JavaScript" data-skill-level="Proficient · 82%" data-skill-repos="6 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">JavaScript</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 82%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[82%]"></div>
                  </div>
                </button>
              </div>
            </div>

            <div data-matrix-group="frameworks" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">APIs &amp; Frameworks</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="fastapi" data-skill-label="FastAPI" data-skill-level="Core · 86%" data-skill-repos="4 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">FastAPI</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 86%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[86%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="flask" data-skill-label="Flask" data-skill-level="Core · 85%" data-skill-repos="Aider Shell" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Flask</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 85%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[85%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="rest" data-skill-label="REST APIs / NiceGUI" data-skill-level="Proficient · 84%" data-skill-repos="Lapicomp" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">REST APIs / NiceGUI</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 84%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[84%]"></div>
                  </div>
                </button>
              </div>
            </div>

            <div data-matrix-group="data" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">AI/ML &amp; Vision</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="pytorch" data-skill-label="PyTorch" data-skill-level="Core · 88%" data-skill-repos="Bennett Univ." class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PyTorch</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 88%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[88%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="opencv" data-skill-label="OpenCV" data-skill-level="Core · 86%" data-skill-repos="Crack Pipeline" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">OpenCV</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 86%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[86%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="cuda" data-skill-label="CUDA / Deep Learning" data-skill-level="Proficient · 80%" data-skill-repos="Cloud GPU" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">CUDA / Deep Learning</span>
                    <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 80%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[80%]"></div>
                  </div>
                </button>
              </div>
            </div>

            <div data-matrix-group="systems" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between">
                <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Data &amp; DevOps</h3>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span>
              </div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="sql" data-skill-label="PostgreSQL / MySQL / SQLite" data-skill-level="Core · 85%" data-skill-repos="Lapicomp" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PostgreSQL / SQLite</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 85%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[85%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="docker" data-skill-label="Docker" data-skill-level="Core · 82%" data-skill-repos="9 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Docker</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 82%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[82%]"></div>
                  </div>
                </button>
                <button type="button" data-skill="git" data-skill-label="Git / Azure DevOps" data-skill-level="Core · 90%" data-skill-repos="24 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Git / Azure DevOps</span>
                    <span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 90%</span>
                  </div>
                  <div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden">
                    <div class="h-full bg-light-primary w-[90%]"></div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <div id="stack-terminal-panel" class="bg-dark-surface border-2 border-light-primary rounded-lg p-4 flex flex-col gap-3 text-dark-on-surface">
            <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-dark-outline-variant">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">BASH</span>
                <span class="font-mono text-mono-sm text-dark-on-surface" data-design-text-token="mono-sm">ash96534@portfolio:~</span>
              </div>
              <span class="font-mono text-mono-sm text-dark-primary" data-design-text-token="mono-sm">INTERACTIVE</span>
            </div>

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

</body></html>`;



