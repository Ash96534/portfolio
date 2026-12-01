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
            'Cache-Control': 'public, max-age=31536000',
          },
        });
      }
    } catch (e) {
    }

    if (key === 'css/main.css') {
      return new Response(INLINE_CSS, {
        headers: { 'Content-Type': 'text/css', 'Cache-Control': 'public, max-age=31536000' },
      });
    }
    if (key === 'js/app.js') {
      return new Response(INLINE_JS, {
        headers: { 'Content-Type': 'application/javascript', 'Cache-Control': 'public, max-age=31536000' },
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

const INLINE_CSS = `/* Portfolio CSS — extracted and optimized */
* { margin: 0; padding: 0; box-sizing: border-box; }
:root {
  --bg: #0a0a0a;
  --surface: #141414;
  --surface-hover: #1e1e1e;
  --text: #e5e7eb;
  --text-muted: #9ca3af;
  --accent: #2563eb;
  --accent-glow: rgba(37, 99, 235, 0.3);
  --border: #27272a;
  --radius: 0.75rem;
}
html { scroll-behavior: smooth; }
body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
  min-height: 100vh;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

nav {
  position: fixed; top: 0; left: 0; right: 0;
  z-index: 100; background: rgba(10, 10, 10, 0.8);
  backdrop-filter: blur(10px); border-bottom: 1px solid var(--border);
  padding: 1rem 2rem;
}
.nav-container {
  max-width: 1000px; margin: 0 auto;
  display: flex; justify-content: space-between; align-items: center;
}
.logo { font-weight: 700; font-size: 1.25rem; letter-spacing: -0.025em; }
.logo .accent { color: var(--accent); }
.nav-links { display: flex; gap: 2rem; list-style: none; }
.nav-links a { color: var(--text-muted); font-size: 0.9rem; font-weight: 500; }
.nav-links a:hover { color: var(--text); }

.hero {
  min-height: 100vh; display: flex; flex-direction: column;
  justify-content: center; align-items: center; text-align: center;
  padding: 6rem 1rem 3rem;
  background: radial-gradient(circle at 50% 30%, var(--accent-glow) 0%, transparent 50%);
}
.hero h1 { font-size: 3rem; font-weight: 800; line-height: 1.1; margin-bottom: 1rem; letter-spacing: -0.03em; }
.hero h1 .accent { color: var(--accent); }
.hero p.subtitle { font-size: 1.25rem; color: var(--text-muted); max-width: 600px; margin: 0 auto 2rem; }
.hero-buttons { display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap; }
.btn { padding: 0.875rem 1.75rem; border-radius: 0.5rem; font-weight: 600; font-size: 0.95rem; cursor: pointer; transition: all 0.2s; border: none; }
.btn-primary { background: var(--accent); color: white; }
.btn-primary:hover { background: #1d4ed8; transform: translateY(-2px); }
.btn-secondary { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.btn-secondary:hover { background: var(--surface-hover); }

section { padding: 5rem 1rem; max-width: 1000px; margin: 0 auto; }
.section-header { margin-bottom: 3rem; text-align: center; }
.section-header h2 { font-size: 2rem; font-weight: 700; margin-bottom: 0.5rem; }
.section-header p { color: var(--text-muted); }

.about-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem; align-items: start; }
.about-card { background: var(--surface); padding: 2rem; border-radius: var(--radius); border: 1px solid var(--border); }
.about-card h3 { font-size: 1.25rem; margin-bottom: 1rem; }
.about-card p { color: var(--text-muted); margin-bottom: 1rem; }
.about-card ul { list-style: none; color: var(--text-muted); }
.about-card li { margin-bottom: 0.5rem; }

.projects-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; }
.project-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; transition: all 0.2s; }
.project-card:hover { border-color: var(--accent-glow); transform: translateY(-4px); }
.project-image { height: 180px; background: linear-gradient(135deg, var(--surface-hover) 0%, var(--surface) 100%); display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 3rem; }
.project-content { padding: 1.5rem; }
.project-content h3 { font-size: 1.25rem; margin-bottom: 0.5rem; }
.project-content p { color: var(--text-muted); margin-bottom: 1rem; font-size: 0.9rem; }
.project-tags { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 1rem; }
.tag { font-size: 0.75rem; padding: 0.25rem 0.6rem; background: var(--surface-hover); border: 1px solid var(--border); border-radius: 0.375rem; color: var(--text-muted); }
.project-link { font-size: 0.85rem; font-weight: 600; color: var(--accent); }

.skills-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.5rem; }
.skill-item { background: var(--surface); border: 1px solid var(--border); padding: 1.5rem; border-radius: var(--radius); display: flex; align-items: center; gap: 1rem; }
.skill-icon { font-size: 2rem; }
.skill-info h4 { font-size: 1rem; margin-bottom: 0.25rem; }
.skill-info p { font-size: 0.8rem; color: var(--text-muted); }

.contact-card { background: var(--surface); border: 1px solid var(--border); padding: 3rem; border-radius: var(--radius); text-align: center; max-width: 500px; margin: 0 auto; }
.contact-card h2 { font-size: 1.75rem; margin-bottom: 1rem; }
.contact-card p { color: var(--text-muted); margin-bottom: 2rem; }
.contact-links { display: flex; justify-content: center; gap: 1.5rem; }
.contact-link { width: 48px; height: 48px; background: var(--surface-hover); border: 1px solid var(--border); border-radius: var(--radius); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; transition: all 0.2s; }
.contact-link:hover { border-color: var(--accent); color: var(--accent); transform: translateY(-2px); }

footer { border-top: 1px solid var(--border); padding: 2rem 1rem; text-align: center; color: var(--text-muted); font-size: 0.85rem; }

@media (max-width: 640px) {
  .hero h1 { font-size: 2rem; }
  .about-grid { grid-template-columns: 1fr; }
  .nav-links { display: none; }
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
  <p class="subtitle">Hardware engineer · Distributed systems · MLOps · Builder of DevSearch and AI tools</p>
  <div class="hero-buttons">
    <a href="#projects" class="btn btn-primary">View Work</a>
    <a href="#contact" class="btn btn-secondary">Get in Touch</a>
  </div>
</header>

<section id="about">
  <div class="section-header">
    <h2>About Me</h2>
    <p>Engineer and builder focused on autonomous systems, developer tools, and AI infrastructure.</p>
  </div>
  <div class="about-grid">
    <div class="about-card">
      <h3>Background</h3>
      <p>Technical background in hardware, distributed systems, and MLOps. Currently building open-source alternatives to paid AI platforms and autonomous idea-to-production pipelines.</p>
      <h3 style="margin-top: 1.5rem;">Focus Areas</h3>
      <ul>
        <li>AI agent orchestration & automation</li>
        <li>Developer tools & search infrastructure</li>
        <li>Crypto-native payments & subscriptions</li>
        <li>Local-first, privacy-preserving software</li>
      </ul>
    </div>
    <div class="about-card">
      <h3>Projects</h3>
      <ul>
        <li><strong>DevSearch</strong> — Vertical developer search engine with strict query operators, SaaS licensing model</li>
        <li><strong>Crypto Pay Monitor</strong> — Wallet-based subscription payment system (no Stripe, no KYC)</li>
        <li><strong>AgentOps / AgentIDE / ModelMesh</strong> — Open-source alternatives to paid AI platforms</li>
        <li><strong>Video clipping pipeline</strong> — yt-dlp + Whisper + ffmpeg for content creation</li>
      </ul>
    </div>
  </div>
</section>

<section id="projects">
  <div class="section-header">
    <h2>Featured Projects</h2>
    <p>Selected work spanning AI, dev tools, and infrastructure.</p>
  </div>
  <div class="projects-grid">
    <div class="project-card">
      <div class="project-image">🔍</div>
      <div class="project-content">
        <div class="project-tags">
          <span class="tag">Search</span>
          <span class="tag">SaaS</span>
          <span class="tag">Python</span>
        </div>
        <h3>DevSearch</h3>
        <p>Vertical code search engine with 15 strict query operators (license:, stars:, language:, site:). SQLite FTS5 + Meilisearch backends. $5-10/mo SaaS model.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
    <div class="project-card">
      <div class="project-image">💳</div>
      <div class="project-content">
        <div class="project-tags">
          <span class="tag">Crypto</span>
          <span class="tag">Payments</span>
          <span class="tag">Solana</span>
        </div>
        <h3>Crypto Pay Monitor</h3>
        <p>Wallet-based subscription payment system. No Stripe, no KYC, no identity verification. Fully programmatic USDC/SOL payments.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
    <div class="project-card">
      <div class="project-image">🤖</div>
      <div class="project-content">
        <div class="project-tags">
          <span class="tag">AI</span>
          <span class="tag">Open Source</span>
          <span class="tag">Agent</span>
        </div>
        <h3>AgentOps / AgentIDE / ModelMesh</h3>
        <p>Three open-source alternatives to paid AI platforms — AgentOps (observability), AgentIDE (development), ModelMesh (model serving). Local-first, Apache 2.0/MIT.</p>
        <a href="#" class="project-link">Live →</a>
      </div>
    </div>
    <div class="project-card">
      <div class="project-image">🎬</div>
      <div class="project-content">
        <div class="project-tags">
          <span class="tag">Video</span>
          <span class="tag">FFmpeg</span>
          <span class="tag">Whisper</span>
        </div>
        <h3>Video Clipping Pipeline</h3>
        <p>yt-dlp + Whisper + ffmpeg pipeline for automated video clip creation. Vertical reels, transcription, and AI-assisted editing.</p>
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
    <div class="skill-item">
      <span class="skill-icon">🖥️</span>
      <div class="skill-info"><h4>Hardware</h4><p>Enterprise hardware, distributed systems, GPU clusters</p></div>
    </div>
    <div class="skill-item">
      <span class="skill-icon">☁️</span>
      <div class="skill-info"><h4>MLOps</h4><p>Distributed training, inference, model serving, GPU cloud</p></div>
    </div>
    <div class="skill-item">
      <span class="skill-icon">🐍</span>
      <div class="skill-info"><h4>Python</h4><p>Backend APIs, automation scripts, data pipelines</p></div>
    </div>
    <div class="skill-item">
      <span class="skill-icon">🌐</span>
      <div class="skill-info"><h4>Web</h4><p>HTML/CSS/JS, Cloudflare Workers, Docker, deployment</p></div>
    </div>
    <div class="skill-item">
      <span class="skill-icon">₿</span>
      <div class="skill-info"><h4>Crypto</h4><p>EVM, Solana, Hyperliquid, wallet payments, DeFi</p></div>
    </div>
    <div class="skill-item">
      <span class="skill-icon">🎥</span>
      <div class="skill-info"><h4>Video</h4><p>yt-dlp, Whisper, ffmpeg, automated clipping pipelines</p></div>
    </div>
  </div>
</section>

<section id="contact">
  <div class="contact-card">
    <h2>Let's Build Together</h2>
    <p>Open to collaborations on AI agents, dev tools, and crypto-native applications.</p>
    <div class="contact-links">
      <a href="https://github.com" target="_blank" class="contact-link" aria-label="GitHub">🐙</a>
      <a href="https://twitter.com" target="_blank" class="contact-link" aria-label="Twitter">🐦</a>
      <a href="mailto:hello@example.com" class="contact-link" aria-label="Email">✉️</a>
      <a href="https://t.me/ashishjadhav" target="_blank" class="contact-link" aria-label="Telegram">📱</a>
    </div>
  </div>
</section>

<footer>
  <p>© 2026 Ashish Jadhav. Built with vanilla HTML/CSS/JS. Deployed on Cloudflare Workers.</p>
</footer>

<script src="/static/js/app.js"></script>
</body>
</html>`;
