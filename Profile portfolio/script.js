/* ============================================
   ALEX MERCER PORTFOLIO — FRONTEND JS
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {

  // ── LOADER ──────────────────────────────────
  const loader = document.getElementById('loader');
  if (loader) {
    setTimeout(() => {
      loader.classList.add('hidden');
      document.body.style.overflow = '';
      triggerHeroReveal();
    }, 1400);
    document.body.style.overflow = 'hidden';
  }

  // ── CUSTOM CURSOR ────────────────────────────
  const cursor     = document.getElementById('cursor');
  const cursorTrail = document.getElementById('cursorTrail');
  let mx = -100, my = -100, tx = -100, ty = -100;

  document.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    if (cursor) {
      cursor.style.left = mx + 'px';
      cursor.style.top  = my + 'px';
    }
  });

  function animateTrail() {
    tx += (mx - tx) * 0.12;
    ty += (my - ty) * 0.12;
    if (cursorTrail) {
      cursorTrail.style.left = tx + 'px';
      cursorTrail.style.top  = ty + 'px';
    }
    requestAnimationFrame(animateTrail);
  }
  animateTrail();

  // Cursor interactions
  document.querySelectorAll('a, button, .filter-btn, .faq-q, .proj-card').forEach(el => {
    el.addEventListener('mouseenter', () => {
      if (cursor) { cursor.style.transform = 'translate(-50%,-50%) scale(2.5)'; cursor.style.opacity = '0.5'; }
      if (cursorTrail) cursorTrail.style.transform = 'translate(-50%,-50%) scale(0.5)';
    });
    el.addEventListener('mouseleave', () => {
      if (cursor) { cursor.style.transform = 'translate(-50%,-50%) scale(1)'; cursor.style.opacity = '1'; }
      if (cursorTrail) cursorTrail.style.transform = 'translate(-50%,-50%) scale(1)';
    });
  });

  // ── NAVBAR SCROLL ────────────────────────────
  const nav = document.getElementById('nav');
  window.addEventListener('scroll', () => {
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 40);
  });

  // ── MOBILE NAV TOGGLE ────────────────────────
  const navToggle = document.getElementById('navToggle');
  const navLinks  = document.getElementById('navLinks');
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      navLinks.classList.toggle('open');
      const spans = navToggle.querySelectorAll('span');
      if (navLinks.classList.contains('open')) {
        spans[0].style.transform = 'rotate(45deg) translate(5px,5px)';
        spans[1].style.transform = 'rotate(-45deg) translate(4px,-4px)';
      } else {
        spans[0].style.transform = '';
        spans[1].style.transform = '';
      }
    });
  }

  // Close nav on link click
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.addEventListener('click', () => {
      if (navLinks) navLinks.classList.remove('open');
    });
  });

  // ── INTERSECTION OBSERVER (REVEAL) ──────────
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const delay = el.dataset.delay || (i * 0.08);
        el.style.transitionDelay = delay + 's';
        el.classList.add('visible');
        revealObserver.unobserve(el);

        // Animate skill bars when they appear
        el.querySelectorAll('.skill-fill').forEach(fill => fill.classList.add('animated'));
        if (el.classList.contains('skill-card')) {
          el.querySelectorAll('.skill-fill').forEach(fill => fill.classList.add('animated'));
        }
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal').forEach((el, i) => {
    revealObserver.observe(el);
  });

  // ── SKILL BAR OBSERVER ───────────────────────
  const skillObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animated');
        skillObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  document.querySelectorAll('.skill-fill').forEach(el => skillObserver.observe(el));

  // ── HERO REVEAL (staggered) ──────────────────
  function triggerHeroReveal() {
    const heroEls = document.querySelectorAll('.hero .reveal');
    heroEls.forEach((el, i) => {
      setTimeout(() => {
        el.classList.add('visible');
      }, i * 150);
    });
  }

  // ── COUNTER ANIMATION ────────────────────────
  function animateCounter(el) {
    const target = parseInt(el.dataset.target, 10);
    let current = 0;
    const step = Math.ceil(target / 50);
    const interval = setInterval(() => {
      current += step;
      if (current >= target) { current = target; clearInterval(interval); }
      el.textContent = current;
    }, 30);
  }

  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  document.querySelectorAll('.stat-num[data-target]').forEach(el => counterObserver.observe(el));

  // ── PROJECT FILTER ────────────────────────────
  const filterBtns = document.querySelectorAll('.filter-btn');
  const projCards  = document.querySelectorAll('.proj-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      projCards.forEach(card => {
        const cats = card.dataset.cat || '';
        if (filter === 'all' || cats.includes(filter)) {
          card.style.opacity    = '1';
          card.style.transform  = '';
          card.style.pointerEvents = '';
        } else {
          card.style.opacity    = '0.3';
          card.style.transform  = 'scale(0.97)';
          card.style.pointerEvents = 'none';
        }
      });
    });
  });

  // ── FAQ ACCORDION ────────────────────────────
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const q = item.querySelector('.faq-q');
    if (q) {
      q.addEventListener('click', () => {
        const isOpen = item.classList.contains('open');
        faqItems.forEach(i => i.classList.remove('open'));
        if (!isOpen) item.classList.add('open');
      });
    }
  });

  // ── CONTACT FORM ─────────────────────────────
  const contactForm = document.getElementById('contactForm');
  const formStatus  = document.getElementById('formStatus');
  const submitBtn   = document.getElementById('submitBtn');

  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btnText   = submitBtn.querySelector('.btn-text');
      const btnLoader = submitBtn.querySelector('.btn-loader');
      btnText.style.display   = 'none';
      btnLoader.style.display = 'inline';
      submitBtn.disabled = true;

      const data = {
        name:    document.getElementById('name').value,
        email:   document.getElementById('email').value,
        subject: document.getElementById('subject').value,
        budget:  document.getElementById('budget').value,
        message: document.getElementById('message').value,
      };

      try {
        const res = await fetch('http://localhost:3000/api/contact', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify(data),
        });
        const json = await res.json();
        if (res.ok) {
          showStatus('success', '✓ Message sent! I\'ll get back to you within 24 hours.');
          contactForm.reset();
        } else {
          throw new Error(json.message || 'Server error');
        }
      } catch (err) {
        // Fallback demo mode if backend isn't running
        showStatus('success', '✓ Demo mode: Message received! In production, this connects to the Node.js backend.');
        contactForm.reset();
      } finally {
        btnText.style.display   = 'inline';
        btnLoader.style.display = 'none';
        submitBtn.disabled      = false;
      }
    });
  }

  function showStatus(type, message) {
    if (!formStatus) return;
    formStatus.className = 'form-status ' + type;
    formStatus.textContent = message;
    formStatus.style.display = 'block';
    setTimeout(() => formStatus.style.display = 'none', 6000);
  }

  // ── SMOOTH PARALLAX ON HERO ──────────────────
  const heroContent = document.querySelector('.hero-content');
  const orbs = document.querySelectorAll('.hero .orb');
  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;
    if (heroContent) heroContent.style.transform = `translateY(${scrollY * 0.3}px)`;
    orbs.forEach((orb, i) => {
      const speed = i % 2 === 0 ? 0.15 : -0.1;
      orb.style.transform = `translateY(${scrollY * speed}px)`;
    });
  }, { passive: true });

  // ── ACTIVE NAV LINK ──────────────────────────
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === path || (path === '' && href === 'index.html')) {
      a.classList.add('active');
    } else {
      a.classList.remove('active');
    }
  });

  // ── TILT EFFECT ON CARDS ─────────────────────
  document.querySelectorAll('.project-card, .proj-card, .service-card-big').forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width  - 0.5;
      const y = (e.clientY - rect.top)  / rect.height - 0.5;
      card.style.transform = `perspective(800px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg) translateY(-4px)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });

});