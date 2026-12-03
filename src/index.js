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
        },
      });
    }

    // Default: serve portfolio HTML
    return this.handlePortfolio(request, env, ctx);
  },

  async handleApi(request, env, ctx, path) {
    const url = new URL(request.url);

    // Visitor counter
    if (path === '/api/visitor' && request.method === 'GET') {
      return this.handleVisitor(env);
    }

    // Projects
    if (path === '/api/projects' && request.method === 'GET') {
      return this.handleProjects(env);
    }

    // Contact form
    if (path === '/api/contact' && request.method === 'POST') {
      return this.handleContact(request, env, ctx);
    }

    // Health check
    if (path === '/api/health') {
      return new Response(JSON.stringify({ status: 'ok', timestamp: Date.now() }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  },

  async handleVisitor(env) {
    let count = 0;
    try {
      const existing = await env.VISITOR_KV.get('visitor_count');
      count = existing ? parseInt(existing, 10) + 1 : 1;
      await env.VISITOR_KV.put('visitor_count', String(count));
    } catch (e) {
      count = 0;
    }
    return new Response(JSON.stringify({ count }), {
      headers: { 'Content-Type': 'application/json' },
    });
  },

  async handleProjects(env) {
    try {
      const { results } = await env.DB.prepare(
        'SELECT title, description, emoji, tags, url, featured FROM projects WHERE featured = 1 ORDER BY created_at DESC'
      ).all();
      return new Response(JSON.stringify(results), {
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (e) {
      return new Response(JSON.stringify([]), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
  },

  async handleContact(request, env, ctx) {
    try {
      const data = await request.json();
      await env.DB.prepare(
        'INSERT INTO contact_messages (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(data.name, data.email, data.subject, data.message, Date.now()).run();

      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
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
            'Cache-Control': 'no-cache, no-store, must-revalidate',
          },
        });
      }
    } catch (e) {
    }

    if (key === 'css/main.css') {
      return new Response(INLINE_CSS, {
        headers: { 'Content-Type': 'text/css', 'Cache-Control': 'no-cache, no-store, must-revalidate' },
      });
    }
    if (key === 'js/app.js') {
      return new Response(INLINE_JS, {
        headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-cache, no-store, must-revalidate' },
      });
    }

    return new Response('Not found', { status: 404 });
  },

  async handlePortfolio(request, env, ctx) {
    return new Response(INLINE_HTML, {
      headers: {
        'Content-Type': 'text/html;charset=UTF-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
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

const INLINE_CSS = `/* Ashish Jadhav Portfolio — Neobrutalist / Cyber-Minimalist
   No generic rounded corners, no soft gradients, no AI-template look.
   Pure black canvas, monospace type, thick borders, offset shadows. */

* { margin: 0; padding: 0; box-sizing: border-box; }

:root {
  --bg: #000000;
  --surface: #0a0a0a;
  --surface-hover: #141414;
  --text: #e5e7eb;
  --text-muted: #9ca3af;
  --accent: #2563eb;
  --accent-hover: #3b82f6;
  --border: #e5e7eb;
  --shadow: 4px 4px 0px #000000;
  --radius: 0px;
  --border-width: 3px;
  --font-mono: "JetBrains Mono", "Fira Code", "Courier New", monospace;
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

html { scroll-behavior: smooth; }

body {
  font-family: var(--font-mono);
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
  min-height: 100vh;
  font-size: 16px;
}

a { color: var(--accent); text-decoration: none; }
a:hover { color: var(--accent-hover); }

nav {
  position: fixed;
  top: 0; left: 0; right: 0;
  z-index: 100;
  background: var(--bg);
  border-bottom: var(--border-width) solid var(--border);
  padding: 1.5rem 2rem;
}

.nav-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.logo {
  font-family: var(--font-sans);
  font-weight: 900;
  font-size: 1.5rem;
  letter-spacing: -0.05em;
  text-transform: uppercase;
}

.logo .accent { color: var(--accent); }

.nav-links { display: flex; gap: 2.5rem; list-style: none; }
.nav-links a {
  color: var(--text-muted);
  font-size: 0.85rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.5rem 1rem;
  border: var(--border-width) solid transparent;
  box-shadow: var(--shadow);
  transition: all 0.1s;
}
.nav-links a:hover {
  color: var(--text);
  border-color: var(--border);
  transform: translate(-2px, -2px);
  box-shadow: 6px 6px 0px #000000;
}

.hero {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  padding: 8rem 2rem 4rem;
  background: radial-gradient(circle at 50% 20%, #111111 0%, #000000 60%);
  border-bottom: var(--border-width) solid var(--border);
}

.hero h1 {
  font-family: var(--font-sans);
  font-size: clamp(2.5rem, 8vw, 5rem);
  font-weight: 900;
  line-height: 1.05;
  margin-bottom: 1.5rem;
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

.hero h1 .accent { color: var(--accent); }

.hero p.subtitle {
  font-family: var(--font-sans);
  font-size: 1.1rem;
  color: var(--text-muted);
  max-width: 600px;
  margin: 0 auto 3rem;
  font-weight: 500;
}

.hero-buttons { display: flex; gap: 1.5rem; justify-content: center; flex-wrap: wrap; }

.btn {
  padding: 1rem 2rem;
  border-radius: var(--radius);
  font-family: var(--font-sans);
  font-weight: 900;
  font-size: 0.9rem;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  cursor: pointer;
  transition: all 0.1s;
  border: none;
  display: inline-block;
  text-align: center;
}

.btn-primary {
  background: var(--accent);
  color: #ffffff;
  box-shadow: var(--shadow);
  border: var(--border-width) solid #000;
}
.btn-primary:hover {
  background: var(--accent-hover);
  transform: translate(-2px, -2px);
  box-shadow: 6px 6px 0px #000;
}
.btn-primary:active {
  transform: translate(2px, 2px);
  box-shadow: 0 0 0 #000;
}

.btn-secondary {
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow);
  border: var(--border-width) solid var(--border);
}
.btn-secondary:hover {
  background: var(--surface-hover);
  transform: translate(-2px, -2px);
  box-shadow: 6px 6px 0px #000;
}

section { padding: 5rem 2rem; max-width: 1200px; margin: 0 auto; }
.section + section { border-top: var(--border-width) solid var(--border); }

.section-header { margin-bottom: 3rem; text-align: center; }
.section-header h2 {
  font-family: var(--font-sans);
  font-size: 2rem;
  font-weight: 900;
  margin-bottom: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.section-header p { color: var(--text-muted); font-size: 0.95rem; }

.about-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem; align-items: start; }

.about-card {
  background: var(--surface);
  border: var(--border-width) solid var(--border);
  box-shadow: var(--shadow);
  padding: 2.5rem;
}

.about-card h3 {
  font-family: var(--font-sans);
  font-size: 1.25rem;
  font-weight: 800;
  margin-bottom: 1rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.about-card p { color: var(--text-muted); margin-bottom: 1.5rem; font-size: 0.95rem; }

.about-card ul { list-style: none; color: var(--text-muted); }
.about-card li {
  margin-bottom: 0.75rem;
  padding-left: 1.5rem;
  position: relative;
  font-size: 0.9rem;
}
.about-card li::before {
  content: "▹";
  position: absolute;
  left: 0;
  color: var(--accent);
}

.projects-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 2rem; }

.project-card {
  background: var(--surface);
  border: var(--border-width) solid var(--border);
  box-shadow: var(--shadow);
  overflow: hidden;
  transition: all 0.1s;
}

.project-card:hover {
  transform: translate(-4px, -4px);
  box-shadow: 8px 8px 0px #000;
  border-color: var(--accent);
}

.project-image {
  height: 160px;
  background: var(--surface-hover);
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: var(--border-width) solid var(--border);
  padding: 1rem;
}

.project-icon { width: 64px; height: 64px; }

.project-content { padding: 2rem; }

.project-content h3 {
  font-family: var(--font-sans);
  font-size: 1.25rem;
  font-weight: 800;
  margin-bottom: 0.75rem;
}

.project-content p { color: var(--text-muted); margin-bottom: 1.5rem; font-size: 0.9rem; }

.project-tags { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1.5rem; }

.tag {
  font-size: 0.7rem;
  padding: 0.4rem 0.9rem;
  background: var(--surface-hover);
  border: var(--border-width) solid var(--border);
  box-shadow: 2px 2px 0px #000;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 700;
  font-family: var(--font-mono);
}

.project-link {
  font-size: 0.85rem;
  font-weight: 900;
  color: var(--text);
  text-transform: uppercase;
  letter-spacing: 0.1em;
  display: inline-block;
  padding: 0.5rem 1rem;
  border: var(--border-width) solid var(--text);
  box-shadow: var(--shadow);
}
.project-link:hover {
  background: var(--accent);
  color: #000;
  transform: translate(-2px, -2px);
  box-shadow: 6px 6px 0px #000;
}

.skills-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.5rem; }

.skill-item {
  background: var(--surface);
  border: var(--border-width) solid var(--border);
  box-shadow: var(--shadow);
  padding: 2rem;
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.skill-icon { width: 48px; height: 48px; flex-shrink: 0; }

.skill-info h4 {
  font-family: var(--font-sans);
  font-size: 1rem;
  font-weight: 800;
  margin-bottom: 0.25rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.skill-info p { font-size: 0.8rem; color: var(--text-muted); }

.contact-card {
  background: var(--surface);
  border: var(--border-width) solid var(--border);
  box-shadow: var(--shadow);
  padding: 3rem;
  text-align: center;
  max-width: 600px;
  margin: 0 auto;
}

.contact-card h2 {
  font-family: var(--font-sans);
  font-size: 1.75rem;
  font-weight: 900;
  margin-bottom: 1rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.contact-card p { color: var(--text-muted); margin-bottom: 2rem; font-size: 0.95rem; }

.contact-links { display: flex; justify-content: center; gap: 2rem; }

.contact-link {
  width: 64px; height: 64px;
  background: var(--surface-hover);
  border: var(--border-width) solid var(--border);
  box-shadow: var(--shadow);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  transition: all 0.1s;
}
.contact-link:hover {
  border-color: var(--accent);
  color: var(--accent);
  transform: translate(-3px, -3px);
  box-shadow: 7px 7px 0px #000;
}

footer {
  border-top: var(--border-width) solid var(--border);
  padding: 3rem 2rem;
  text-align: center;
  color: var(--text-muted);
  font-size: 0.8rem;
  font-family: var(--font-mono);
}

@media (max-width: 640px) {
  .hero h1 { font-size: 2.5rem; }
  .about-grid { grid-template-columns: 1fr; }
  .nav-links { display: none; }
  .project-card { transform: none; box-shadow: var(--shadow); }
  .project-card:hover { transform: none; box-shadow: var(--shadow); }
}`;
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
const INLINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="description" content="Ashish Jadhav — Portfolio. Engineer focused on autonomous systems, developer tools, and AI infrastructure. Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.">
<title>Portfolio | Ashish Jadhav</title>
<link rel="stylesheet" href="/static/css/main.css">
</head>
<body>
<nav>
  <div class="nav-container">
    <div class="logo">Ash<span class="accent">ish</span>J.</div>
    <ul class="nav-links">
      <li><a href="#about">About</a></li>
      <li><a href="#projects">Projects</a></li>
      <li><a href="#skills">Skills</a></li>
      <li><a href="#contact">Contact</a></li>
    </ul>
  </div>
</nav>

<header class="hero">
  <h1>Building <span class="accent">things that matter.</span></h1>
  <p class="subtitle">Hardware · Distributed Systems · MLOps · Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh</p>
  <div class="hero-buttons">
    <a href="#projects" class="btn btn-primary">View Work</a>
    <a href="#contact" class="btn btn-secondary">Get in Touch</a>
  </div>
</header>

<section id="about">
  <div class="section-header">
    <h2>About Me</h2>
    <p>Engineer focused on autonomous systems, developer tools, and AI infrastructure. Local-first, Apache 2.0/MIT, no vendor lock-in.</p>
  </div>
  <div class="about-grid">
    <div class="about-card">
      <h3>Background</h3>
      <p>Technical background in hardware, distributed systems, and MLOps. Currently building open-source alternatives to paid AI platforms and autonomous idea-to-production pipelines.</p>
      <h3 style="margin-top: 1.5rem;">Focus Areas</h3>
      <ul>
        <li>AI agent orchestration &amp; automation</li>
        <li>Developer tools &amp; search infrastructure</li>
        <li>Crypto-native payments &amp; subscriptions</li>
        <li>Local-first, privacy-preserving software</li>
      </ul>
    </div>
    <div class="about-card">
      <h3>Core Stack</h3>
      <ul>
        <li>Hardware · GPU clusters · Enterprise gear</li>
        <li>Python · Distributed systems · MLOps</li>
        <li>Cloudflare Workers · D1 · KV · R2</li>
        <li>EVM · Solana · Hyperliquid · USDC</li>
        <li>yt-dlp · Whisper · ffmpeg · Video pipelines</li>
      </ul>
    </div>
  </div>
</section>

<section id="projects">
  <div class="section-header">
    <h2>Featured Projects</h2>
    <p>Selected work spanning AI, dev tools, crypto, and infrastructure.</p>
  </div>
  <div class="projects-grid">
    <div class="project-card">
      <div class="project-image"><svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="5" stroke-width="6" /><line x1="15" y1="15" x2="20" y2="20" stroke-width="6" /><rect x="2" y="2" width="20" height="20" rx="2" fill="none" stroke-width="2" stroke-opacity="0.3" /></svg></div>
      <div class="project-content">
        <div class="project-tags"><span class="tag">Search</span><span class="tag">SaaS</span><span class="tag">Python</span></div>
        <h3>DevSearch</h3>
        <p>Vertical developer search engine with 15 strict query operators, SQLite FTS5 + Meilisearch backends, $5-10/mo SaaS model.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
    <div class="project-card">
      <div class="project-image"><svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" stroke-width="6" /><line x1="1" y1="10" x2="23" y2="10" stroke-width="3" stroke-opacity="0.3" /><circle cx="7" cy="8" r="2" fill="#2563eb" /><circle cx="12" cy="8" r="2" fill="#2563eb" /><circle cx="17" cy="8" r="2" fill="#2563eb" /></svg></div>
      <div class="project-content">
        <div class="project-tags"><span class="tag">Crypto</span><span class="tag">Payments</span><span class="tag">Solana</span></div>
        <h3>Crypto Pay Monitor</h3>
        <p>Wallet-based subscription payment system. No Stripe, no KYC, no identity verification. Fully programmatic USDC/SOL payments.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
    <div class="project-card">
      <div class="project-image"><svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2" stroke-width="6" /><polygon points="8,6 18,12 8,18" fill="#2563eb" /></svg></div>
      <div class="project-content">
        <div class="project-tags"><span class="tag">AI</span><span class="tag">Open Source</span><span class="tag">Agent</span></div>
        <h3>AgentOps / AgentIDE / ModelMesh</h3>
        <p>Three open-source alternatives to paid AI platforms — observability, development, and model serving. Local-first, Apache 2.0/MIT.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
    <div class="project-card">
      <div class="project-image"><svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2" stroke-width="6" /><polygon points="8,6 18,12 8,18" fill="#2563eb" /></svg></div>
      <div class="project-content">
        <div class="project-tags"><span class="tag">Video</span><span class="tag">FFmpeg</span><span class="tag">Whisper</span></div>
        <h3>Video Clipping Pipeline</h3>
        <p>yt-dlp + Whisper + ffmpeg pipeline for automated video clip creation. Vertical reels, transcription, AI-assisted editing.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
    <div class="project-card">
      <div class="project-image"><svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="20" x2="20" y2="20" stroke-width="2" stroke-opacity="0.3" /><line x1="20" y1="20" x2="20" y2="4" stroke-width="2" stroke-opacity="0.3" /><polyline points="6,14 10,10 15,18 19,6" fill="none" stroke="#2563eb" stroke-width="6" stroke-linecap="round" /></svg></div>
      <div class="project-content">
        <div class="project-tags"><span class="tag">Crypto</span><span class="tag">DeFi</span><span class="tag">Trading</span></div>
        <h3>Hyperliquid Funding Arb Scanner</h3>
        <p>Read-only funding rate arbitrage scanner for 235 perp markets. Delta-neutral opportunities with annualized yield estimates.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
  </div>
</section>

<section id="skills">
  <div class="section-header">
    <h2>Skills</h2>
    <p>Technical tools and technologies I work with.</p>
  </div>
  <div class="skills-grid">
    <div class="skill-item"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2" stroke-width="6" /><rect x="4" y="4" width="16" height="16" fill="none" stroke-width="3" stroke-opacity="0.3" /><circle cx="6" cy="6" r="2" fill="#2563eb" /><circle cx="18" cy="6" r="2" fill="#2563eb" /><circle cx="6" cy="18" r="2" fill="#2563eb" /><circle cx="18" cy="18" r="2" fill="#2563eb" /><line x1="12" y1="2" x2="12" y2="4" stroke-width="3" /><line x1="12" y1="20" x2="12" y2="22" stroke-width="3" /><line x1="2" y1="12" x2="4" y2="12" stroke-width="3" /><line x1="20" y1="12" x2="22" y2="12" stroke-width="3" /></svg>
      <div class="skill-info"><h3>Hardware</h3><p>Enterprise hardware, distributed systems, GPU clusters</p></div>
    </div>
    <div class="skill-item"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8" stroke-width="6" /><path d="M8 12a4 4 0 0 1 8 0a4 4 0 0 1 -8 0" fill="none" stroke-width="3" stroke-opacity="0.3" /><circle cx="9" cy="9" r="2" fill="#2563eb" /><circle cx="15" cy="9" r="2" fill="#2563eb" /><circle cx="12" cy="15" r="2" fill="#2563eb" /><line x1="9" y1="9" x2="12" y2="12" stroke="#2563eb" stroke-width="3" /><line x1="15" y1="9" x2="12" y2="12" stroke="#2563eb" stroke-width="3" /><line x1="12" y1="15" x2="12" y2="12" stroke="#2563eb" stroke-width="3" /></svg>
      <div class="skill-info"><h3>MLOps</h3><p>Distributed training, inference, model serving, GPU cloud</p></div>
    </div>
    <div class="skill-item"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2Z" fill="#2563eb" /><path d="M6 12c0-3.314 2.686-6 6-6s6 2.686 6 6" fill="none" stroke="#000000" stroke-width="4" stroke-linecap="butt" /><circle cx="12" cy="12" r="1.5" fill="#ffffff" /></svg>
      <div class="skill-info"><h3>Python</h3><p>Backend APIs, automation scripts, data pipelines</p></div>
    </div>
    <div class="skill-item"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="14" rx="2" stroke-width="6" /><line x1="7" y1="6" x2="7" y2="6.01" stroke-width="4" /><line x1="12" y1="6" x2="12" y2="6.01" stroke-width="4" /><line x1="17" y1="6" x2="17" y2="6.01" stroke-width="4" /><path d="M4 10h16v6H4z" fill="none" stroke-width="4" /></svg>
      <div class="skill-info"><h3>Web</h3><p>HTML/CSS/JS, Cloudflare Workers, Docker, deployment</p></div>
    </div>
    <div class="skill-item"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2Z" fill="#2563eb" /><path d="M8 12h8" fill="none" stroke="#000000" stroke-width="5" stroke-linecap="butt" /><path d="M8 15h8" fill="none" stroke="#000000" stroke-width="5" stroke-linecap="butt" /><path d="M8 9h8" fill="none" stroke="#000000" stroke-width="5" stroke-linecap="butt" /></svg>
      <div class="skill-info"><h3>Crypto</h3><p>EVM, Solana, Hyperliquid, wallet payments, DeFi</p></div>
    </div>
    <div class="skill-item"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2" stroke-width="6" /><polygon points="8,6 18,12 8,18" fill="#2563eb" /></svg>
      <div class="skill-info"><h3>Video</h3><p>yt-dlp, Whisper, ffmpeg, automated clipping pipelines</p></div>
    </div>
  </div>
</section>

<section id="contact">
  <div class="contact-card">
    <h2>Let's Build Together</h2>
    <p>Open to collaborations on AI agents, dev tools, and crypto-native applications.</p>
    <div class="contact-links">
      <a href="https://github.com/Ash96534" target="_blank" class="contact-link" aria-label="GitHub">🐙</a>
      <a href="https://t.me/ashishjadhav" target="_blank" class="contact-link" aria-label="Telegram">📱</a>
      <a href="mailto:hello@example.com" class="contact-link" aria-label="Email">✉️</a>
    </div>
  </div>
</section>

<footer>
  <p>© 2026 Ashish Jadhav. Built with vanilla HTML/CSS/JS. Deployed on Cloudflare Workers.</p>
</footer>

<script src="/static/js/app.js"></script>
</body>
</html>`;
