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
const INLINE_HTML = `<!DOCTYPE html><html lang="en" class="scroll-smooth dark-theme"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="Ashish Jadhav — Portfolio. Engineer focused on autonomous systems, developer tools, and AI infrastructure. Builder of DevSearch, Crypto Pay Monitor, AgentOps/AgentIDE/ModelMesh.">
  <title>Portfolio | Ashish Jadhav</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">globalThis.tailwind=globalThis.tailwind||{};globalThis.tailwind.config={darkMode:'class',theme:{extend:{colors:{accent:'#D97707','light-primary':'#012D1D','light-on-primary':'#FFFFFF','light-primary-container':'#1B4332','light-on-primary-container':'#C1ECD4','light-secondary':'#904D00','light-on-secondary':'#FFFFFF','light-secondary-container':'#FFEDE3','light-on-secondary-container':'#6E3900','light-error':'#BA1A1A','light-on-error':'#FFFFFF','light-error-container':'#FFDAD6','light-on-error-container':'#93000A','light-background':'#FBF9F6','light-on-background':'#1B1C1A','light-surface':'#FBF9F6','light-surface-container-lowest':'#FFFFFF','light-surface-container-low':'#F5F3F0','light-surface-container':'#EFEEEB','light-surface-container-high':'#EAE8E5','light-on-surface':'#1B1C1A','light-surface-variant':'#DDE4DE','light-on-surface-variant':'#414844','light-outline':'#717973','light-outline-variant':'#C1C8C2','dark-primary':'#A5D0B9','dark-on-primary':'#0E3727','dark-primary-container':'#1B4332','dark-on-primary-container':'#C1ECD4','dark-secondary':'#FFB77D','dark-on-secondary':'#4D2600','dark-secondary-container':'#6E3900','dark-on-secondary-container':'#FFDCC3','dark-error':'#FFB4AB','dark-on-error':'#690005','dark-error-container':'#93000A','dark-on-error-container':'#FFDAD6','dark-background':'#131412','dark-on-background':'#E4E2DF','dark-surface':'#131412','dark-surface-container-lowest':'#0E0E0D','dark-surface-container-low':'#1B1C1A','dark-surface-container':'#1F201E','dark-surface-container-high':'#2A2A28','dark-on-surface':'#E4E2DF','dark-surface-variant':'#414844','dark-on-surface-variant':'#C1C8C2','dark-outline':'#8B938D','dark-outline-variant':'#414844'},borderRadius:{sm:'6px',DEFAULT:'8px',md:'12px',lg:'16px',full:'9999px'},spacing:{gutter-xs:'4px',gutter-sm:'8px',gutter-md:'16px',gutter-lg:'24px',gutter-xl:'32px',section:'48px','page-margin':'24px'},fontFamily:{display:['"Plus Jakarta Sans"','sans-serif'],headline:['"Plus Jakarta Sans"','sans-serif'],title:['"Plus Jakarta Sans"','sans-serif'],body:['"Inter"','sans-serif'],label:['"Inter"','sans-serif'],mono:['"IBM Plex Mono"','monospace']},fontSize:{'display-lg':['44px',{lineHeight:'52px',letterSpacing:'-0.5px',fontWeight:'700'}],'display-lg-mobile':['32px',{lineHeight:'38px',letterSpacing:'-0.25px',fontWeight:'700'}],'headline-lg':['28px',{lineHeight:'34px',letterSpacing:'-0.2px',fontWeight:'700'}],'headline-md':['22px',{lineHeight:'28px',letterSpacing:'-0.1px',fontWeight:'600'}],'title-md':['18px',{lineHeight:'24px',letterSpacing:'0px',fontWeight:'600'}],'body-lg':['16px',{lineHeight:'24px',letterSpacing:'0px',fontWeight:'400'}],'body-md':['14px',{lineHeight:'22px',letterSpacing:'0px',fontWeight:'400'}],'label-lg':['14px',{lineHeight:'20px',letterSpacing:'0px',fontWeight:'600'}],'label-sm':['12px',{lineHeight:'16px',letterSpacing:'0.1px',fontWeight:'500'}],'mono-md':['13px',{lineHeight:'18px',letterSpacing:'0px',fontWeight:'500'}],'mono-sm':['12px',{lineHeight:'16px',letterSpacing:'0px',fontWeight:'400'}]},transitionDuration:{'state-change':'120ms','surface-enter':'220ms'},transitionTimingFunction:{'state-change':'ease-out','surface-enter':'cubic-bezier(0.2,0,0,1)'}}}};</script>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&amp;family=Inter:wght@400;500;600&amp;family=Plus+Jakarta+Sans:wght@600;700&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined,.material-symbols-rounded,.material-symbols-sharp,.material-icons{display:inline-block;width:1em;height:1em;line-height:1!important;box-sizing:content-box;overflow:hidden;white-space:nowrap;direction:ltr;vertical-align:middle}
    html.dark-theme body,html.dark-theme .bg-light-surface{background-color:#131412!important;color:#E4E2DF!important}
    html.dark-theme .bg-light-surface-container-lowest{background-color:#1F201E!important}
    html.dark-theme .bg-light-surface-container-low{background-color:#191A18!important}
    html.dark-theme .bg-light-surface-variant{background-color:#2A2B28!important}
    html.dark-theme .text-light-on-surface{color:#E4E2DF!important}
    html.dark-theme .text-light-on-surface-variant{color:#C1C8C2!important}
    html.dark-theme .border-light-outline-variant{border-color:#414844!important}
    html.dark-theme .border-light-surface-container{border-color:#2A2B28!important}
    html.dark-theme .bg-light-primary{background-color:#A5D0B9!important;color:#012D1D!important}
    html.dark-theme .text-light-on-primary{color:#012D1D!important}
    html.dark-theme .text-light-primary{color:#A5D0B9!important}
    html.dark-theme .border-light-primary{border-color:#A5D0B9!important}
    html.dark-theme .bg-light-secondary-container{background-color:#3B2816!important}
    html.dark-theme .text-light-secondary{color:#FFB77D!important}
    html.dark-theme .border-light-secondary{border-color:#FFB77D!important}
    html[data-accent="amber"] .bg-light-primary{background-color:#904D00!important;color:#FFFFFF!important}
    html[data-accent="amber"] .text-light-primary{color:#904D00!important}
    html[data-accent="amber"] .border-light-primary{border-color:#904D00!important}
    html.dark-theme[data-accent="amber"] .bg-light-primary{background-color:#FFB77D!important;color:#3D1E00!important}
    html.dark-theme[data-accent="amber"] .text-light-primary{color:#FFB77D!important}
    html.dark-theme[data-accent="amber"] .border-light-primary{border-color:#FFB77D!important}
    html[data-accent="cobalt"] .bg-light-primary{background-color:#1E3A5F!important;color:#FFFFFF!important}
    html[data-accent="cobalt"] .text-light-primary{color:#1E3A5F!important}
    html[data-accent="cobalt"] .border-light-primary{border-color:#1E3A5F!important}
    html.dark-theme[data-accent="cobalt"] .bg-light-primary{background-color:#93C5FD!important;color:#0F233D!important}
    html.dark-theme[data-accent="cobalt"] .text-light-primary{color:#93C5FD!important}
    html.dark-theme[data-accent="cobalt"] .border-light-primary{border-color:#93C5FD!important}
    html[data-radius="pixel"] .rounded-lg,html[data-radius="pixel"] .rounded-md,html[data-radius="pixel"] .rounded{border-radius:2px!important}
    html[data-crt="on"] .bg-dark-surface{background-image:repeating-linear-gradient(0deg,rgba(255,255,255,0.03)0,rgba(255,255,255,0.03)1px,transparent 1px,transparent 3px)}
    /* Mobile top bar + drawer overrides */
    .mobile-topbar{position:sticky;top:0;z-index:50}
    @media (min-width:1024px){.mobile-only{display:none!important}}
  </style>
</head>
<body class="bg-light-surface text-light-on-surface font-body antialiased min-h-screen">

  <!-- Mobile-only sticky top bar -->
  <header class="mobile-topbar bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-3 flex items-center justify-between gap-2 mobile-only">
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

  <!-- Collapsible Mobile Section Drawer -->
  <nav id="mobile-nav-drawer" aria-label="Mobile sections" class="hidden fixed inset-0 z-[60] bg-light-surface-container-lowest border-r border-light-outline-variant flex-col px-gutter-md py-4 gap-1 lg:hidden">
    <div class="flex items-center justify-between pb-2 border-b border-light-surface-container mb-2">
      <span class="font-mono text-mono-sm text-light-on-surface-variant">INDEX</span>
      <button id="mobile-menu-close" type="button" class="w-7 h-7 rounded flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low">
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
      </button>
    </div>
    <a href="#overview" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface bg-light-surface-container-low" data-design-text-token="label-lg">01. Overview</a>
    <a href="#projects" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low" data-design-text-token="label-lg">02. Featured Projects</a>
    <a href="#repos" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low" data-design-text-token="label-lg">03. GitHub Repositories</a>
    <a href="#stack" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low" data-design-text-token="label-lg">04. Tech Stack</a>
    <a href="#certifications" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low" data-design-text-token="label-lg">05. Certifications</a>
    <a href="#education" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low" data-design-text-token="label-lg">06. Education &amp; Experience</a>
    <a href="#contact" class="mobile-nav-link px-3 py-2 rounded font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low" data-design-text-token="label-lg">07. Contact</a>
  </nav>

  <!-- Desktop layout shell: sticky sidebar + main -->
  <div class="max-w-7xl mx-auto px-gutter-lg py-gutter-xl grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-gutter-xl items-start lg:py-0">

    <!-- Sticky Left Sidebar Index (desktop) -->
    <aside class="hidden lg:block lg:sticky lg:top-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-lg">
      <div class="flex flex-col gap-gutter-md">
        <div class="flex items-center justify-between gap-gutter-sm">
          <div id="profile-avatar-box" class="w-14 h-14 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center border border-light-outline-variant overflow-hidden">
            <span class="font-display text-headline-md" data-design-text-token="headline-md">A</span>
          </div>
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-variant text-light-primary">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">schedule</span>
            <span class="font-label text-label-sm" data-design-text-token="label-sm">[Availability]</span>
          </span>
        </div>
        <div class="flex flex-col gap-1">
          <h1 class="font-headline text-headline-md text-light-on-surface text-balance" data-design-text-token="headline-md">Ashish Jadhav</h1>
          <p class="font-mono text-mono-sm text-light-primary" data-design-text-token="mono-sm">@Ash96534 · B.S. Computer Science</p>
        </div>
        <p id="profile-bio" class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">[2-line bio slot: focus areas such as systems programming, full-stack web, or machine learning.]</p>
      </div>

      <div class="flex flex-col gap-gutter-sm">
        <a href="../../uploads/ashish_jadhav_resume_nov_2026-ab9ac0.pdf" target="_blank" rel="noopener noreferrer" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">description</span>
          <span class="font-label text-label-lg" data-design-text-token="label-lg">Download Resume</span>
        </a>
        <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">code</span>
          <span class="font-label text-label-lg" data-design-text-token="label-lg">GitHub · Ash96534</span>
        </a>
        <div class="grid grid-cols-2 gap-2 pt-1">
          <button id="theme-toggle-btn" type="button" aria-pressed="false" class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary transition-colors duration-state-change ease-state-change">
            <span id="theme-toggle-icon" class="material-symbols-outlined text-[16px]" aria-hidden="true">dark_mode</span>
            <span id="theme-toggle-label" class="font-label text-label-sm" data-design-text-token="label-sm">Dark Mode</span>
          </button>
          <button id="customizer-open-btn" type="button" aria-expanded="false" class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary transition-colors duration-state-change ease-state-change">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">tune</span>
            <span class="font-label text-label-sm" data-design-text-token="label-sm">Customize</span>
          </button>
        </div>
      </div>

      <nav aria-label="Portfolio sections" class="border-t border-light-surface-container pt-gutter-md flex flex-col gap-1">
        <span class="font-mono text-mono-sm text-light-on-surface-variant px-2 pb-1" data-design-text-token="mono-sm">INDEX</span>
        <a href="#overview" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface bg-light-surface-container-low font-label text-label-lg" data-design-text-token="label-lg">01. Overview<span class="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">arrow_forward</span></a>
        <a href="#projects" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg" data-design-text-token="label-lg">02. Featured Projects<span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03+</span></a>
        <a href="#repos" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg" data-design-text-token="label-lg">03. GitHub Repositories<span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">04</span></a>
        <a href="#stack" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg" data-design-text-token="label-lg">04. Tech Stack<span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">04</span></a>
        <a href="#certifications" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg" data-design-text-token="label-lg">05. Certifications<span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03+</span></a>
        <a href="#education" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg" data-design-text-token="label-lg">06. Education &amp; Experience</a>
        <a href="#contact" class="flex items-center justify-between px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change font-label text-label-lg" data-design-text-token="label-lg">07. Contact</a>
      </nav>
    </aside>

    <!-- Main Scrolling Content Column -->
    <main class="flex flex-col gap-section min-w-0">

      <!-- 01. Overview & Quick Metrics -->
      <section id="overview" class="flex flex-col gap-gutter-lg">
        <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-md">
          <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span class="font-mono text-mono-sm text-light-secondary bg-light-secondary-container px-2.5 py-1 rounded-sm" data-design-text-token="mono-sm">CSE UNDERGRAD · DYPIU PUNE</span>
            <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Pune, Maharashtra</span>
          </div>
          <h2 class="font-display text-display-lg text-light-on-surface text-balance" data-design-text-token="display-lg">AI/ML, Computer Vision &amp; Systems Builder</h2>
          <p class="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty" data-design-text-token="body-lg">Computer Science and Engineering student with hands-on experience across AI/ML, computer vision, developer tools, data-driven applications, and real-time systems—taking projects from concept to production.</p>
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
            <button type="button" data-profile-cat="all" aria-pressed="true" class="profile-cat-btn px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">All</span></button>
            <button type="button" data-profile-cat="systems" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Systems</span></button>
            <button type="button" data-profile-cat="web" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Web</span></button>
            <button type="button" data-profile-cat="ml" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">ML / AI</span></button>
            <button type="button" data-profile-cat="cli" aria-pressed="false" class="profile-cat-btn px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">CLI</span></button>
          </div>
          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter profile by tech stack">
            <span class="font-mono text-mono-sm text-light-on-surface-variant mr-1" data-design-text-token="mono-sm">Stack:</span>
            <button type="button" data-profile-stack="all" aria-pressed="true" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-secondary-container border border-light-secondary text-light-secondary font-mono text-mono-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">All Stacks</span></button>
            <button type="button" data-profile-stack="python" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">Python</span></button>
            <button type="button" data-profile-stack="typescript" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">TypeScript</span></button>
            <button type="button" data-profile-stack="cpp" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">C++</span></button>
            <button type="button" data-profile-stack="react" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">React</span></button>
            <button type="button" data-profile-stack="postgresql" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">PostgreSQL</span></button>
            <button type="button" data-profile-stack="docker" aria-pressed="false" class="profile-stack-btn px-2.5 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-mono text-mono-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">Docker</span></button>
          </div>
        </div>
      </section>

      <!-- 02. Featured Projects -->
      <section id="projects" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Featured Projects</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Case-study slots for flagship builds, architecture notes, and live demos.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter projects">
            <button type="button" data-filter="all" aria-pressed="true" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">All</span></button>
            <button type="button" data-filter="systems" aria-pressed="false" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Systems</span></button>
            <button type="button" data-filter="web" aria-pressed="false" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Web</span></button>
            <button type="button" data-filter="ml" aria-pressed="false" class="project-filter-btn px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">ML / AI</span></button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
          <!-- Project 1 -->
          <article data-category="cli" data-stack="python,docker" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 01 · CLI / DEV TOOLS</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Aider Shell / OpenRouter CLI Pro</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2026</span>
              </header>
              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">AI-assisted developer tool integrating coding-agent workflows with multi-model LLM access, project detection, file monitoring, and environment-aware execution.</p>
            </div>
            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Python</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Flask</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">OpenRouter</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Rich / watchdog</span>
              </div>
              <div class="flex items-center justify-between pt-1"><a href="#repos" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Inspect in Repo Roster →</a></div>
            </footer>
          </article>
          <!-- Project 2 -->
          <article data-category="web" data-stack="python,postgresql" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 02 · DATA APP</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Lapicomp</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2026</span>
              </header>
              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">Windows laptop comparison and price-tracking app for the Indian market with four-way comparisons, CPU/GPU benchmarking, SQLite persistence, and custom value scoring.</p>
            </div>
            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Python</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">NiceGUI</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">SQLite</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Selenium / httpx</span>
              </div>
              <div class="flex items-center justify-between pt-1"><a href="#repos" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Inspect in Repo Roster →</a></div>
            </footer>
          </article>
          <!-- Project 3 -->
          <article data-category="ml" data-stack="python" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 03 · AI/ML &amp; VISION</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">2D/3D Crack Detection Pipeline</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2026</span>
              </header>
              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">End-to-end 2D/3D crack detection combining an ESP32 automated turntable, 3,500+ curated images, COLMAP photogrammetry, and lightweight mixed-precision segmentation models.</p>
            </div>
            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PyTorch</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">OpenCV</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">CUDA</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">COLMAP / ESP32</span>
              </div>
              <div class="flex items-center justify-between pt-1"><a href="#education" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Bennett Univ. Research →</a></div>
            </footer>
          </article>
          <!-- Project 4 -->
          <article data-category="systems" data-stack="cpp,docker" class="project-card h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-2">
                <div class="flex flex-col gap-1">
                  <span class="font-mono text-mono-sm text-light-secondary" data-design-text-token="mono-sm">PROJECT 04 · SYSTEMS</span>
                  <h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Autocon VB6 → VB.NET Migration</h3>
                </div>
                <span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">2025</span>
              </header>
              <p class="font-body text-body-md text-light-on-surface-variant text-pretty" data-design-text-token="body-md">Reverse-engineered legacy VB6 Autocon framework and DeltaV/OPC interconnects, rebuilding 40+ WinForms and 20+ faceplates into modular VB.NET components at Emerson.</p>
            </div>
            <footer class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-surface-container">
              <div class="flex flex-wrap gap-1.5">
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">VB.NET / C#</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">WinForms</span>
                <span class="px-2.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">DeltaV / OPC</span>
              </div>
              <div class="flex items-center justify-between pt-1"><a href="#education" class="font-label text-label-sm text-light-primary hover:underline" data-design-text-token="label-sm">Emerson EEEC Internship →</a></div>
            </footer>
          </article>
        </div>
      </section>

      <!-- 03. GitHub Repositories — 20-Slot Retro Selector -->
      <section id="repos" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">GitHub Repositories</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Scroll the <span id="repo-subtitle-count" class="tabular-nums">dynamic</span>-slot <span class="font-mono text-mono-sm text-light-primary">github.com/Ash96534</span> roster to inspect stats &amp; README.</p>
          </div>
          <a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-label text-label-lg text-light-primary hover:underline"><span data-design-text-token="label-lg">Open @Ash96534</span><span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span></a>
        </div>

        <div class="bg-dark-surface border-2 border-light-primary rounded-lg p-5 flex flex-col gap-gutter-md text-dark-on-surface">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dark-outline-variant">
            <div class="flex items-center gap-2.5"><span class="px-2.5 py-0.5 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1 SELECT</span><span id="repo-roster-label" class="font-mono text-mono-md text-dark-on-surface" data-design-text-token="mono-md">ASH96534 // REPO ROSTER</span></div>
            <div class="flex items-center gap-2.5"><button id="repo-sync-btn" type="button" class="px-2 py-0.5 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-primary transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">Sync GitHub</span></button><span id="repo-slot-counter" class="font-mono text-mono-sm text-dark-primary tabular-nums" data-design-text-token="mono-sm">SLOT 01 / —</span></div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-[1.05fr_1.1fr] gap-gutter-lg items-start">
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between"><span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">ROSTER GRID (SCROLL ↕)</span><span id="repo-slots-badge" class="font-mono text-mono-sm text-dark-secondary tabular-nums" data-design-text-token="mono-sm">— SLOTS</span></div>
              <div id="repo-grid-scroll" class="grid grid-cols-4 gap-2 max-h-[380px] overflow-y-auto pr-1" role="listbox" aria-label="Select from 20 GitHub repositories">
                <button type="button" role="option" aria-selected="true" data-repo-idx="0" class="repo-char-btn text-left bg-dark-surface-container-high border-2 border-accent rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">memory</span>
                    <span class="repo-p1-badge absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-primary truncate" data-design-text-token="mono-sm">repo-1</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="1" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">language</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-2</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="2" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">hub</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-3</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="3" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">terminal</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-4</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="4" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">database</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-5</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="5" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">code</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-6</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="6" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">sports_esports</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-7</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="7" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">security</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-8</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="8" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">cloud</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-9</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="9" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">api</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-10</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="10" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">deployed_code</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-11</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="11" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">analytics</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-12</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="12" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">dns</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-13</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="13" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">bug_report</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-14</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="14" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">extension</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-15</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="15" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">smart_toy</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-16</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="16" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">grid_view</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-17</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="17" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">bolt</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-18</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="18" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">layers</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-19</span>
                </button>
                <button type="button" role="option" aria-selected="false" data-repo-idx="19" class="repo-char-btn text-left bg-dark-surface-container border-2 border-dark-outline-variant hover:border-dark-primary rounded-sm p-1.5 flex flex-col gap-1 transition-transform duration-state-change ease-state-change hover:-translate-y-0.5 active:scale-95">
                  <div class="relative w-full aspect-square rounded-sm bg-dark-surface-container-lowest border border-dark-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-[26px] text-dark-on-surface" aria-hidden="true">build</span>
                    <span class="repo-p1-badge hidden absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">P1</span>
                  </div>
                  <span class="font-mono text-mono-sm text-dark-on-surface truncate" data-design-text-token="mono-sm">repo-20</span>
                </button>
              </div>
            </div>

            <div class="bg-dark-surface-container border border-dark-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center gap-3 pb-3 border-b border-dark-outline-variant">
                <div class="w-14 h-14 rounded-sm bg-dark-surface-container-lowest border-2 border-accent flex items-center justify-center shrink-0"><span id="repo-bio-icon" class="material-symbols-outlined text-[28px] text-dark-on-surface" aria-hidden="true">memory</span></div>
                <div class="flex flex-col gap-0.5 min-w-0"><span id="repo-bio-class" class="font-mono text-mono-sm text-dark-secondary" data-design-text-token="mono-sm">TYPE: SYSTEMS / C++</span><h3 id="repo-bio-title" class="font-mono text-mono-md text-dark-on-surface truncate" data-design-text-token="mono-md">Ash96534/repo-01</h3><span id="repo-bio-meta" class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums" data-design-text-token="mono-sm">C++ · ★ [—] · Forks [—] · Updated [2026]</span></div>
              </div>
              <div class="bg-dark-surface-container-lowest border border-dark-outline-variant rounded-sm p-3 flex flex-col gap-2">
                <div class="grid grid-cols-3 gap-2">
                  <div class="flex flex-col"><span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">STACK</span><span id="repo-stat-stack" class="font-mono text-mono-sm text-dark-primary" data-design-text-token="mono-sm">C++20</span></div>
                  <div class="flex flex-col"><span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">COMMITS</span><span id="repo-stat-commits" class="font-mono text-mono-sm text-dark-primary tabular-nums" data-design-text-token="mono-sm">[48]</span></div>
                  <div class="flex flex-col"><span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">LICENSE</span><span id="repo-stat-license" class="font-mono text-mono-sm text-dark-primary" data-design-text-token="mono-sm">MIT</span></div>
                </div>
                <div class="flex flex-col gap-1.5 pt-1 border-t border-dark-outline-variant">
                  <div class="flex items-center gap-2"><span class="font-mono text-mono-sm text-dark-on-surface-variant w-16 shrink-0" data-design-text-token="mono-sm">COMPLEX</span><div class="flex-1 h-2 bg-dark-surface-container rounded-sm overflow-hidden"><div id="repo-bar-1" class="h-full bg-dark-primary w-4/5"></div></div></div>
                  <div class="flex items-center gap-2"><span class="font-mono text-mono-sm text-dark-on-surface-variant w-16 shrink-0" data-design-text-token="mono-sm">TESTS</span><div class="flex-1 h-2 bg-dark-surface-container rounded-sm overflow-hidden"><div id="repo-bar-2" class="h-full bg-dark-secondary w-3/4"></div></div></div>
                </div>
              </div>
              <div class="flex flex-col gap-1">
                <div class="flex items-center justify-between"><span class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">README.md // SCROLLABLE BIO</span><span class="font-mono text-mono-sm text-dark-secondary" data-design-text-token="mono-sm">↕</span></div>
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
              <div class="flex items-center justify-between pt-1"><span id="repo-slot-range-label" class="font-mono text-mono-sm text-dark-on-surface-variant" data-design-text-token="mono-sm">CLICK ANY SLOT</span><a id="repo-launch-link" href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-dark-primary text-dark-on-primary font-label text-label-sm"><span data-design-text-token="label-sm">Launch Repo →</span></a></div>
            </div>
          </div>
        </div>
      </section>

      <!-- 04. Tech Stack — Interactive Skills Matrix & Terminal View -->
      <section id="stack" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-wrap items-end justify-between gap-gutter-md">
          <div class="flex flex-col gap-1">
            <h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Tech Stack &amp; Terminal</h2>
            <p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Click any skill in the matrix to inspect it in the terminal, or switch views.</p>
          </div>
          <div class="flex items-center gap-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-md p-1" role="group" aria-label="Stack view mode">
            <button type="button" data-stack-view="split" aria-pressed="true" class="stack-view-btn px-3 py-1 rounded-sm bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Split View</span></button>
            <button type="button" data-stack-view="matrix" aria-pressed="false" class="stack-view-btn px-3 py-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Matrix Only</span></button>
            <button type="button" data-stack-view="terminal" aria-pressed="false" class="stack-view-btn px-3 py-1 rounded-sm text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Terminal Only</span></button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter skills matrix by category">
          <button type="button" data-matrix-cat="all" aria-pressed="true" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">All</span></button>
          <button type="button" data-matrix-cat="languages" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Languages</span></button>
          <button type="button" data-matrix-cat="frameworks" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Frameworks</span></button>
          <button type="button" data-matrix-cat="data" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Data</span></button>
          <button type="button" data-matrix-cat="systems" aria-pressed="false" class="matrix-cat-btn px-3 py-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-sm transition-colors duration-state-change ease-state-change"><span data-design-text-token="label-sm">Systems</span></button>
        </div>

        <div id="stack-split-container" class="grid grid-cols-1 lg:grid-cols-[1.15fr_0.95fr] gap-gutter-lg items-start">
          <div id="stack-matrix-panel" class="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <div data-matrix-group="languages" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Languages</h3><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">04</span></div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="python" data-skill-label="Python" data-skill-level="Core · 92%" data-skill-repos="12 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Python</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 92%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[92%]"></div></div></button>
                <button type="button" data-skill="csharp" data-skill-label="C# / VB.NET" data-skill-level="Core · 84%" data-skill-repos="Emerson EEEC" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">C# / VB.NET</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 84%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[84%]"></div></div></button>
                <button type="button" data-skill="cpp" data-skill-label="C / C++" data-skill-level="Proficient · 80%" data-skill-repos="5 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">C / C++</span><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 80%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[80%]"></div></div></button>
                <button type="button" data-skill="javascript" data-skill-label="JavaScript" data-skill-level="Proficient · 82%" data-skill-repos="6 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">JavaScript</span><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 82%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[82%]"></div></div></button>
              </div>
            </div>
            <div data-matrix-group="frameworks" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">APIs &amp; Frameworks</h3><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span></div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="fastapi" data-skill-label="FastAPI" data-skill-level="Core · 86%" data-skill-repos="4 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">FastAPI</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 86%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[86%]"></div></div></button>
                <button type="button" data-skill="flask" data-skill-label="Flask" data-skill-level="Core · 85%" data-skill-repos="Aider Shell" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Flask</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 85%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[85%]"></div></div></button>
                <button type="button" data-skill="rest" data-skill-label="REST APIs / NiceGUI" data-skill-level="Proficient · 84%" data-skill-repos="Lapicomp" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">REST APIs / NiceGUI</span><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 84%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[84%]"></div></div></button>
              </div>
            </div>
            <div data-matrix-group="data" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">AI/ML &amp; Vision</h3><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span></div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="pytorch" data-skill-label="PyTorch" data-skill-level="Core · 88%" data-skill-repos="Bennett Univ." class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PyTorch</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 88%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[88%]"></div></div></button>
                <button type="button" data-skill="opencv" data-skill-label="OpenCV" data-skill-level="Core · 86%" data-skill-repos="Crack Pipeline" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">OpenCV</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 86%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[86%]"></div></div></button>
                <button type="button" data-skill="cuda" data-skill-label="CUDA / Deep Learning" data-skill-level="Proficient · 80%" data-skill-repos="Cloud GPU" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">CUDA / Deep Learning</span><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">Prof · 80%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[80%]"></div></div></button>
              </div>
            </div>
            <div data-matrix-group="systems" class="matrix-group-card bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div class="flex items-center justify-between"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Data &amp; DevOps</h3><span class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" data-design-text-token="mono-sm">03</span></div>
              <div class="flex flex-col gap-2">
                <button type="button" data-skill="sql" data-skill-label="PostgreSQL / MySQL / SQLite" data-skill-level="Core · 85%" data-skill-repos="Lapicomp" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">PostgreSQL / SQLite</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 85%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[85%]"></div></div></button>
                <button type="button" data-skill="docker" data-skill-label="Docker" data-skill-level="Core · 82%" data-skill-repos="9 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Docker</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 82%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[82%]"></div></div></button>
                <button type="button" data-skill="git" data-skill-label="Git / Azure DevOps" data-skill-level="Core · 90%" data-skill-repos="24 repos" class="skill-matrix-btn w-full text-left p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change flex flex-col gap-1.5"><div class="flex items-center justify-between gap-2"><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">Git / Azure DevOps</span><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">Core · 90%</span></div><div class="w-full h-1.5 rounded-sm bg-light-surface-container-lowest overflow-hidden"><div class="h-full bg-light-primary w-[90%]"></div></div></button>
              </div>
            </div>
          </div>

          <div id="stack-terminal-panel" class="bg-dark-surface border-2 border-light-primary rounded-lg p-4 flex flex-col gap-3 text-dark-on-surface">
            <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-dark-outline-variant">
              <div class="flex items-center gap-2"><span class="px-2 py-0.5 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm" data-design-text-token="mono-sm">BASH</span><span class="font-mono text-mono-sm text-dark-on-surface" data-design-text-token="mono-sm">ash96534@portfolio:~</span></div>
              <span class="font-mono text-mono-sm text-dark-primary" data-design-text-token="mono-sm">INTERACTIVE</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Run terminal command">
              <button type="button" data-term-cmd="stack --all" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-primary transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">stack --all</span></button>
              <button type="button" data-term-cmd="stack --lang" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-on-surface transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">stack --lang</span></button>
              <button type="button" data-term-cmd="whoami" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-on-surface transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">whoami</span></button>
              <button type="button" data-term-cmd="certs --list" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary font-mono text-mono-sm text-dark-on-surface transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">certs --list</span></button>
              <button type="button" data-term-cmd="clear" class="term-cmd-btn px-2 py-1 rounded-sm bg-dark-surface-container border border-dark-outline-variant hover:border-dark-secondary font-mono text-mono-sm text-dark-secondary transition-colors duration-state-change ease-state-change"><span data-design-text-token="mono-sm">clear</span></button>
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
        <div class="flex flex-col gap-1"><h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Certifications</h2><p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Verified technical credentials across AI engineering, agentic systems, cloud, and project management.</p></div>
        <div class="flex flex-col gap-gutter-sm">
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md"><div class="flex items-center gap-3"><div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span></div><div class="flex flex-col"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">AI Engineering Specialization</h3><p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Scrimba</p></div></div><span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">AI / LLM</span></div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md"><div class="flex items-center gap-3"><div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span></div><div class="flex flex-col"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">AI Agents and Agentic AI Architecture in Python</h3><p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Vanderbilt University</p></div></div><span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">AGENTIC AI</span></div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md"><div class="flex items-center gap-3"><div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span></div><div class="flex flex-col"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Cloud Computing Essentials with Azure Management</h3><p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Microsoft</p></div></div><span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">AZURE CLOUD</span></div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-gutter-md"><div class="flex items-center gap-3"><div class="w-10 h-10 rounded bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">workspace_premium</span></div><div class="flex flex-col"><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Fundamentals of Project Planning and Management</h3><p class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">University of Virginia</p></div></div><span class="font-mono text-mono-sm text-light-secondary shrink-0" data-design-text-token="mono-sm">MANAGEMENT</span></div>
        </div>
      </section>

      <!-- 06. Education & Experience -->
      <section id="education" class="flex flex-col gap-gutter-lg">
        <div class="flex flex-col gap-1"><h2 class="font-headline text-headline-lg text-light-on-surface" data-design-text-token="headline-lg">Education &amp; Experience</h2><p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Degree progress, research and engineering internships, and community leadership.</p></div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2"><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">JUL 2023 — 2027</span><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Computer Science and Engineering</h3><p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">D Y Patil International University, Pune · CGPA: 7.2</p><p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">Focus: AI/ML, Computer Vision, Database Systems, API Development, and Real-Time Systems.</p></div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2"><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">MAY 2026 — AUG 2026</span><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Research Intern (AI/ML &amp; Computer Vision)</h3><p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Bennett University, Greater Noida</p><p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">Built 2D/3D crack detection with ESP32 turntable, COLMAP/Blender photogrammetry, 3,500+ curated images, and mixed-precision segmentation models.</p></div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2"><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">MAY 2025 — AUG 2025</span><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Software Development Intern</h3><p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Emerson Export Engineering Center (EEEC), Pune</p><p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">Reverse-engineered VB6 Autocon and DeltaV/OPC interconnects; rebuilt 40+ WinForms and 20+ faceplates in VB.NET while owning integration testing.</p></div>
          <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2"><span class="font-mono text-mono-sm text-light-secondary tabular-nums" data-design-text-token="mono-sm">JUN 2024 — JUL 2024</span><h3 class="font-title text-title-md text-light-on-surface" data-design-text-token="title-md">Community Development &amp; Survey Coordinator</h3><p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Gram Panchayat Jambe · Position of Responsibility</p><p class="font-body text-body-md text-light-on-surface-variant pt-1" data-design-text-token="body-md">Coordinated household surveys covering education, health, agriculture, and demographics; analyzed findings and prepared Panchayat reports.</p></div>
        </div>
      </section>

      <!-- 07. Socials & Contact Footer -->
      <footer id="contact" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div class="flex flex-wrap items-start justify-between gap-gutter-md">
          <div class="flex flex-col gap-1"><h2 class="font-headline text-headline-md text-light-on-surface" data-design-text-token="headline-md">Socials &amp; Contact</h2><p class="font-body text-body-md text-light-on-surface-variant" data-design-text-token="body-md">Pune, Maharashtra · Open to internships, research, and open-source collaboration.</p></div>
          <div class="flex flex-wrap items-center gap-2.5"><button id="copy-email-btn" type="button" class="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change font-label text-label-lg"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">content_copy</span><span id="copy-email-label" data-design-text-token="label-lg">Copy Email</span></button><a href="https://www.linkedin.com/in/aj96534/" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-lg"><span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">work</span><span data-design-text-token="label-lg">LinkedIn</span></a><a href="https://github.com/Ash96534" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-lg"><span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">code</span><span data-design-text-token="label-lg">GitHub</span></a></div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm pt-3 border-t border-light-surface-container">
          <a href="mailto:ashishjadhav96534@gmail.com" class="flex items-center gap-2.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change min-w-0"><span class="material-symbols-outlined text-[18px] text-light-primary shrink-0" aria-hidden="true">mail</span><span class="font-mono text-mono-sm text-light-on-surface truncate" data-design-text-token="mono-sm">ashishjadhav96534@gmail.com</span></a>
          <a href="tel:7028418827" class="flex items-center gap-2.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change min-w-0"><span class="material-symbols-outlined text-[18px] text-light-primary shrink-0" aria-hidden="true">call</span><span class="font-mono text-mono-sm text-light-on-surface tabular-nums truncate" data-design-text-token="mono-sm">7028418827</span></a>
          <a href="https://www.linkedin.com/in/aj96534/" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary transition-colors duration-state-change ease-state-change min-w-0"><span class="material-symbols-outlined text-[18px] text-light-primary shrink-0" aria-hidden="true">link</span><span class="font-mono text-mono-sm text-light-on-surface truncate" data-design-text-token="mono-sm">linkedin.com/in/aj96534</span></a>
        </div>
      </footer>

    </main>
  </div>

  <script>
    (function () {
      var PORTFOLIO_API_CONFIG = {
        githubUsername: 'Ash96534',
        endpoints: {
          githubUser: 'https://api.github.com/users/Ash96534',
          githubRepos: 'https://api.github.com/users/Ash96534/repos?per_page=100&sort=updated',
          projects: '',
          certifications: '',
          education: '',
          stack: ''
        }
      };

      /* ---------- Mobile drawer ---------- */
      var mToggle = document.getElementById('mobile-menu-toggle');
      var mClose = document.getElementById('mobile-menu-close');
      var mDrawer = document.getElementById('mobile-nav-drawer');
      if (mToggle && mDrawer) {
        mToggle.addEventListener('click', function () {
          var hidden = mDrawer.classList.contains('hidden');
          mDrawer.classList.toggle('hidden', !hidden);
          mDrawer.classList.toggle('flex', hidden);
          mToggle.setAttribute('aria-expanded', hidden ? 'true' : 'false');
        });
      }
      if (mClose && mDrawer) {
        mClose.addEventListener('click', function () {
          mDrawer.classList.add('hidden');
          mDrawer.classList.remove('flex');
          if (mToggle) mToggle.setAttribute('aria-expanded', 'false');
        });
      }
      document.querySelectorAll('.mobile-nav-link').forEach(function (link) {
        link.addEventListener('click', function () {
          if (mDrawer) { mDrawer.classList.add('hidden'); mDrawer.classList.remove('flex'); }
          if (mToggle) mToggle.setAttribute('aria-expanded', 'false');
        });
      });

      /* ---------- Profile filter (category + stack) ---------- */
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
        if (profileStatus) profileStatus.textContent = 'Showing ' + visibleProjects + ' projects · 20 repos';
      }
      profileCatBtns.forEach(function (btn) { btn.addEventListener('click', function () { activeCat = btn.getAttribute('data-profile-cat') || 'all'; syncProfileUI(); }); });
      profileStackBtns.forEach(function (btn) { btn.addEventListener('click', function () { activeStack = btn.getAttribute('data-profile-stack') || 'all'; syncProfileUI(); }); });
      filterBtns.forEach(function (btn) { btn.addEventListener('click', function () { activeCat = btn.getAttribute('data-filter') || 'all'; syncProfileUI(); }); });
      if (profileReset) profileReset.addEventListener('click', function () { activeCat = 'all'; activeStack = 'all'; syncProfileUI(); });

      /* ---------- Copy email ---------- */
      var copyBtn = document.getElementById('copy-email-btn');
      var copyLabel = document.getElementById('copy-email-label');
      if (copyBtn && copyLabel) {
        copyBtn.addEventListener('click', function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText('ashishjadhav96534@gmail.com').catch(function () {});
          }
          copyLabel.textContent = 'Email Copied';
          setTimeout(function () { copyLabel.textContent = 'Copy Email'; }, 1800);
        });
      }

      /* ---------- Repo roster (20 slots) ---------- */
      var repoIcons = ['memory','language','hub','terminal','database','code','sports_esports','security','cloud','api','deployed_code','analytics','dns','bug_report','extension','smart_toy','grid_view','bolt','layers','build'];
      var repoTypes = [['TYPE: SYSTEMS / C++','C++20','MIT','48','w-4/5','w-3/4'],['TYPE: FULL-STACK WEB','TS / NEXT','MIT','62','w-3/4','w-4/5'],['TYPE: ML / DATA','PYTORCH','APACHE-2.0','35','w-5/6','w-2/3'],['TYPE: CLI / TOOLING','CLI / BASH','MIT','29','w-2/3','w-5/6'],['TYPE: DATABASES','POSTGRES','MIT','41','w-3/4','w-3/4']];

      var repoGrid = document.getElementById('repo-grid-scroll');
      var statGithubRepos = document.getElementById('stat-github-repos');
      var rosterLabel = document.getElementById('repo-roster-label');
      var slotsBadge = document.getElementById('repo-slots-badge');
      var slotRangeLabel = document.getElementById('repo-slot-range-label');
      var syncBtn = document.getElementById('repo-sync-btn');
      var launchLink = document.getElementById('repo-launch-link');
      var slotCounter = document.getElementById('repo-slot-counter');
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

      function pad2(n) { return (n < 10 ? '0' : '') + n; }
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
          var allBtns = document.querySelectorAll('.repo-char-btn');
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
            var badge = b.querySelector('.repo-p1-badge');
            if (badge) badge.classList.toggle('hidden', !active);
          });
          if (slotCounter) slotCounter.textContent = 'SLOT ' + num + ' / ' + pad2(total);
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
            renderReadmeLines([['text-dark-primary', '# ' + repo.name], ['text-dark-on-surface-variant', repo.description || 'Loading README.md from GitHub...'], ['text-dark-secondary', '## Quick Start'], ['text-dark-on-surface-variant', '$ git clone ' + (repo.clone_url || ('https://github.com/Ash96534/' + repo.name + '.git'))]]);
            fetch('https://api.github.com/repos/Ash96534/' + encodeURIComponent(repo.name) + '/readme').then(function (r) { return r.ok ? r.json() : null; }).then(function (data) { if (!data || !data.content) return; var decoded = atob(data.content.replace(/\n/g, '')); var rawLines = decoded.split('\n').slice(0, 14); var formatted = rawLines.map(function (ln) { if (ln.indexOf('# ') === 0) return ['text-dark-primary', ln]; if (ln.indexOf('##') === 0) return ['text-dark-secondary', ln]; return ['text-dark-on-surface-variant', ln || ' ']; }); if (formatted.length > 0) renderReadmeLines(formatted); }).catch(function () {});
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
            renderReadmeLines([['text-dark-primary', '# Ash96534/repo-' + num], ['text-dark-on-surface-variant', '[Paste repository ' + num + ' overview here — problem solved, architecture, and key results.]'], ['text-dark-secondary', '## Features'], ['text-dark-on-surface-variant', '- [Feature 01: Core module & data structures]'], ['text-dark-on-surface-variant', '- [Feature 02: Automated test & benchmark suite]'], ['text-dark-secondary', '## Quick Start'], ['text-dark-on-surface-variant', '$ git clone https://github.com/Ash96534/repo-' + num + '.git']]);
          }
        });
      }
      document.querySelectorAll('.repo-char-btn').forEach(bindRepoBtn);

      function renderDynamicRepoGrid(repos) {
        if (!repoGrid || !repos || !repos.length) return;
        liveRepos = repos;
        repoGrid.innerHTML = '';
        var total = repos.length;
        var totalStr = pad2(total);
        if (statGithubRepos) statGithubRepos.textContent = totalStr;
        if (repoSubtitleCountEl) repoSubtitleCountEl.textContent = String(total);
        if (rosterLabel) rosterLabel.textContent = 'ASH96534 // ' + total + '-REPO ROSTER';
        if (slotsBadge) slotsBadge.textContent = total + ' SLOTS';
        if (slotRangeLabel) slotRangeLabel.textContent = 'CLICK ANY SLOT (01–' + totalStr + ')';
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
          var badge = document.createElement('span');
          badge.className = 'repo-p1-badge ' + (isFirst ? '' : 'hidden ') + 'absolute top-1 left-1 px-1 rounded-sm bg-dark-secondary text-dark-on-secondary font-mono text-mono-sm';
          badge.setAttribute('data-design-text-token', 'mono-sm');
          badge.textContent = 'P1';
          box.appendChild(ic);
          box.appendChild(badge);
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
      var repoSubtitleCountEl = document.getElementById('repo-subtitle-count');

      function syncGitHubUser() {
        var url = PORTFOLIO_API_CONFIG.endpoints.githubUser;
        if (!url) return;
        fetch(url).then(function (res) { return res.ok ? res.json() : null; }).then(function (user) {
          if (!user) return;
          if (typeof user.public_repos === 'number' && user.public_repos > 0) {
            if (statGithubRepos) statGithubRepos.textContent = pad2(user.public_repos);
            if (repoSubtitleCountEl) repoSubtitleCountEl.textContent = String(user.public_repos);
          }
          if (user.bio) {
            var bioEl = document.getElementById('profile-bio');
            if (bioEl) bioEl.textContent = user.bio;
          }
          if (user.avatar_url) {
            var avatarBox = document.getElementById('profile-avatar-box');
            if (avatarBox) {
              avatarBox.innerHTML = '';
              var img = document.createElement('img');
              img.src = user.avatar_url;
              img.alt = 'Ash96534 avatar';
              img.className = 'w-full h-full object-cover';
              avatarBox.appendChild(img);
            }
          }
        }).catch(function () {});
      }
      function fetchOptionalEndpoint(url, onData) {
        if (!url) return;
        fetch(url).then(function (res) { return res.ok ? res.json() : null; }).then(function (data) { if (data && onData) onData(data); }).catch(function () {});
      }
      function syncGitHubRepos() {
        var labelSpan = syncBtn ? syncBtn.querySelector('span') : null;
        if (labelSpan) labelSpan.textContent = 'Syncing...';
        var url = PORTFOLIO_API_CONFIG.endpoints.githubRepos;
        if (!url) return;
        fetch(url).then(function (res) { return res.ok ? res.json() : null; }).then(function (data) {
          if (Array.isArray(data) && data.length > 0) {
            renderDynamicRepoGrid(data);
            if (labelSpan) labelSpan.textContent = 'Synced (' + data.length + ')';
          } else { if (labelSpan) labelSpan.textContent = 'Sync GitHub'; }
        }).catch(function () { if (labelSpan) labelSpan.textContent = 'Sync GitHub'; });
      }
      if (syncBtn) syncBtn.addEventListener('click', function () { syncGitHubUser(); syncGitHubRepos(); });
      syncGitHubUser();
      syncGitHubRepos();
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.projects, function () {});
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.certifications, function () {});
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.education, function () {});
      fetchOptionalEndpoint(PORTFOLIO_API_CONFIG.endpoints.stack, function () {});

      /* ---------- Skills Matrix & Terminal ---------- */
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
          appendTermLines([['text-dark-primary pt-1', '$ stack --inspect ' + slug], ['text-dark-on-surface', label + ' [' + level + '] · Used across ' + repos + ' on @Ash96534'], ['text-dark-on-surface-variant', 'Status: Ready for production & coursework builds.']]);
        });
      });
      var termResponses = {
        'stack --all': [['text-dark-primary pt-1', '$ stack --all'], ['text-dark-on-surface', 'Languages: Python (92%), C# / VB.NET (84%), C/C++ (80%), JavaScript (82%)'], ['text-dark-on-surface', 'APIs & Vision: FastAPI, Flask, REST APIs, PyTorch, OpenCV, CUDA'], ['text-dark-secondary', 'Data & DevOps: PostgreSQL, MySQL, SQLite, Docker, Git, Azure DevOps']],
        'stack --lang': [['text-dark-primary pt-1', '$ stack --lang'], ['text-dark-on-surface', '1. Python     [#########-] 92% · 12 repos'], ['text-dark-on-surface', '2. C#/VB.NET  [########--] 84% · Emerson EEEC'], ['text-dark-on-surface', '3. JavaScript [########--] 82% · 6 repos'], ['text-dark-on-surface', '4. C / C++    [########--] 80% · 5 repos']],
        'whoami': [['text-dark-primary pt-1', '$ whoami'], ['text-dark-on-surface', 'Ashish Jadhav (@Ash96534) — Pune, Maharashtra'], ['text-dark-on-surface-variant', 'GitHub: github.com/Ash96534 · DYPIU CSE (2027) · Open to SWE / AI-ML roles']],
        'certs --list': [['text-dark-primary pt-1', '$ certs --list'], ['text-dark-on-surface', '[01] AI Engineering Specialization — Scrimba'], ['text-dark-on-surface', '[02] AI Agents & Agentic AI Architecture in Python — Vanderbilt Univ.'], ['text-dark-on-surface', '[03] Cloud Computing Essentials with Azure Management — Microsoft'], ['text-dark-secondary', '[04] Fundamentals of Project Planning & Management — Univ. of Virginia']]
      };
      termCmdBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cmd = btn.getAttribute('data-term-cmd') || '';
          if (cmd === 'clear') {
            if (termOutput) { termOutput.innerHTML = ''; appendTermLines([['text-dark-on-surface-variant', 'ash96534@portfolio:~$ Terminal cleared. Select a command or skill.']]); }
            return;
          }
          if (termResponses[cmd]) appendTermLines(termResponses[cmd]);
        });
      });

      /* ---------- Dark mode & theme customizer ---------- */
      var rootEl = document.documentElement;
      var themeToggleBtn = document.getElementById('theme-toggle-btn');
      var themeToggleIcon = document.getElementById('theme-toggle-icon');
      var themeToggleLabel = document.getElementById('theme-toggle-label');
      var customizerOpenBtn = document.getElementById('customizer-open-btn');
      var customizerPanel = document.getElementById('theme-customizer-panel');
      var customizerCloseBtn = document.getElementById('customizer-close-btn');
      var customizerResetBtn = document.getElementById('customizer-reset-btn');
      var modeBtns = document.querySelectorAll('.cust-mode-btn');
      var accentBtns = document.querySelectorAll('.cust-accent-btn');
      var radiusBtns = document.querySelectorAll('.cust-radius-btn');
      var crtBtns = document.querySelectorAll('.cust-crt-btn');
      var themeState = { mode: 'dark', accent: 'forest', radius: 'rounded', crt: 'off' };
      try { var saved = localStorage.getItem('ash96534_theme'); if (saved) themeState = JSON.parse(saved); } catch (e) {}

      function applyThemeState() {
        var isDark = themeState.mode === 'dark';
        rootEl.classList.toggle('dark-theme', isDark);
        rootEl.setAttribute('data-accent', themeState.accent || 'forest');
        rootEl.setAttribute('data-radius', themeState.radius || 'rounded');
        rootEl.setAttribute('data-crt', themeState.crt || 'off');
        if (themeToggleBtn) themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
        if (themeToggleIcon) themeToggleIcon.textContent = isDark ? 'light_mode' : 'dark_mode';
        if (themeToggleLabel) themeToggleLabel.textContent = isDark ? 'Light Mode' : 'Dark Mode';
        modeBtns.forEach(function (b) {
          var active = b.getAttribute('data-cust-mode') === themeState.mode;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-light-primary', active);
          b.classList.toggle('text-light-on-primary', active);
          b.classList.toggle('bg-light-surface-container-low', !active);
          b.classList.toggle('text-light-on-surface-variant', !active);
        });
        accentBtns.forEach(function (b) {
          var active = b.getAttribute('data-cust-accent') === themeState.accent;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('border-light-primary', active);
          b.classList.toggle('bg-light-secondary-container', active);
          b.classList.toggle('border-light-outline-variant', !active);
        });
        radiusBtns.forEach(function (b) {
          var active = b.getAttribute('data-cust-radius') === themeState.radius;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-light-primary', active);
          b.classList.toggle('text-light-on-primary', active);
          b.classList.toggle('bg-light-surface-container-low', !active);
          b.classList.toggle('text-light-on-surface-variant', !active);
        });
        crtBtns.forEach(function (b) {
          var active = b.getAttribute('data-cust-crt') === themeState.crt;
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
          b.classList.toggle('bg-light-primary', active);
          b.classList.toggle('text-light-on-primary', active);
          b.classList.toggle('bg-light-surface-container-low', !active);
          b.classList.toggle('text-light-on-surface-variant', !active);
        });
        try { localStorage.setItem('ash96534_theme', JSON.stringify(themeState); } catch (e) {}
      }
      if (themeToggleBtn) themeToggleBtn.addEventListener('click', function () { themeState.mode = themeState.mode === 'dark' ? 'light' : 'dark'; applyThemeState(); });
      if (customizerOpenBtn && customizerPanel) customizerOpenBtn.addEventListener('click', function () { var open = customizerPanel.classList.contains('hidden'); customizerPanel.classList.toggle('hidden', !open); customizerOpenBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); });
      if (customizerCloseBtn && customizerPanel && customizerOpenBtn) customizerCloseBtn.addEventListener('click', function () { customizerPanel.classList.add('hidden'); customizerOpenBtn.setAttribute('aria-expanded', 'false'); });
      modeBtns.forEach(function (b) { b.addEventListener('click', function () { themeState.mode = b.getAttribute('data-cust-mode') || 'dark'; applyThemeState(); }); });
      accentBtns.forEach(function (b) { b.addEventListener('click', function () { themeState.accent = b.getAttribute('data-cust-accent') || 'forest'; applyThemeState(); }); });
      radiusBtns.forEach(function (b) { b.addEventListener('click', function () { themeState.radius = b.getAttribute('data-cust-radius') || 'rounded'; applyThemeState(); }); });
      crtBtns.forEach(function (b) { b.addEventListener('click', function () { themeState.crt = b.getAttribute('data-cust-crt') || 'off'; applyThemeState(); }); });
      if (customizerResetBtn) customizerResetBtn.addEventListener('click', function () { themeState = { mode: 'dark', accent: 'forest', radius: 'rounded', crt: 'off' }; applyThemeState(); });
      applyThemeState();
    })();
  </script>

  <!-- Floating Theme Customizer Panel -->
  <aside id="theme-customizer-panel" aria-label="Theme customizer" class="hidden fixed bottom-6 right-6 z-40 w-80 bg-light-surface-container-lowest border-2 border-light-primary rounded-lg p-4 shadow-lg flex flex-col gap-3.5">
    <div class="flex items-center justify-between gap-2 pb-2 border-b border-light-surface-container">
      <div class="flex items-center gap-2"><span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">palette</span><span class="font-mono text-mono-sm text-light-on-surface" data-design-text-token="mono-sm">THEME CUSTOMIZER</span></div>
      <button id="customizer-close-btn" type="button" aria-label="Close theme customizer" class="w-7 h-7 rounded flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span></button>
    </div>
    <div class="flex flex-col gap-1.5"><span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Appearance</span><div class="grid grid-cols-2 gap-1.5"><button type="button" data-cust-mode="light" aria-pressed="true" class="cust-mode-btn px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm"><span data-design-text-token="label-sm">Light</span></button><button type="button" data-cust-mode="dark" aria-pressed="false" class="cust-mode-btn px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm"><span data-design-text-token="label-sm">Dark</span></button></div></div>
    <div class="flex flex-col gap-1.5"><span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Accent Palette</span><div class="grid grid-cols-3 gap-1.5"><button type="button" data-cust-accent="forest" aria-pressed="true" class="cust-accent-btn px-2.5 py-1.5 rounded border border-light-primary bg-light-secondary-container font-mono text-mono-sm text-light-on-surface"><span data-design-text-token="mono-sm">Forest</span></button><button type="button" data-cust-accent="amber" aria-pressed="false" class="cust-accent-btn px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm text-light-on-surface"><span data-design-text-token="mono-sm">Amber</span></button><button type="button" data-cust-accent="cobalt" aria-pressed="false" class="cust-accent-btn px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm text-light-on-surface"><span data-design-text-token="mono-sm">Cobalt</span></button></div></div>
    <div class="flex flex-col gap-1.5"><span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Corner Style</span><div class="grid grid-cols-2 gap-1.5"><button type="button" data-cust-radius="rounded" aria-pressed="true" class="cust-radius-btn px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm"><span data-design-text-token="label-sm">Academic</span></button><button type="button" data-cust-radius="pixel" aria-pressed="false" class="cust-radius-btn px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm"><span data-design-text-token="label-sm">Retro Pixel</span></button></div></div>
    <div class="flex flex-col gap-1.5"><span class="font-mono text-mono-sm text-light-on-surface-variant" data-design-text-token="mono-sm">Arcade CRT Scanlines</span><div class="grid grid-cols-2 gap-1.5"><button type="button" data-cust-crt="off" aria-pressed="true" class="cust-crt-btn px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm"><span data-design-text-token="label-sm">Off</span></button><button type="button" data-cust-crt="on" aria-pressed="false" class="cust-crt-btn px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm"><span data-design-text-token="label-sm">On</span></button></div></div>
    <button id="customizer-reset-btn" type="button" class="w-full py-1.5 rounded border border-light-outline-variant text-light-primary hover:bg-light-surface-container-low font-mono text-mono-sm" data-design-text-token="mono-sm">Reset Defaults</button>
  </aside>

</body></html>
`;
