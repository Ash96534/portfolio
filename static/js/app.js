// Portfolio JS — vanilla, no frameworks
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
    grid.innerHTML = projects.map(p => `
      <div class="project-card">
        <div class="project-image">${p.emoji || '📦'}</div>
        <div class="project-content">
          <div class="project-tags">
            ${(p.tags || []).map(t => `<span class="tag">${t}</span>`).join('')}
          </div>
          <h3>${p.title}</h3>
          <p>${p.description}</p>
          <a href="${p.url || '#'}" class="project-link">Live →</a>
        </div>
      </div>
    `).join('');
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

document.addEventListener('DOMContentLoaded', () => new Portfolio());
