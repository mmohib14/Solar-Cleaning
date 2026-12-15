// Shared progressive enhancements: mobile drawer, scroll reveals, counters, seasonal tabs, carousel, lightbox, FAQ accordions, analytics, cookie banner, ZIP checker

const menuBtn = document.querySelector('[data-mobile-menu-toggle]');
const drawer = document.querySelector('[data-mobile-drawer]');
if (menuBtn && drawer) {
  const setMenuOpen = (isOpen) => {
    drawer.classList.toggle('is-open', isOpen);
    drawer.setAttribute('aria-hidden', String(!isOpen));
    menuBtn.setAttribute('aria-expanded', String(isOpen));
    menuBtn.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
  };

  menuBtn.addEventListener('click', () => {
    setMenuOpen(menuBtn.getAttribute('aria-expanded') !== 'true');
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setMenuOpen(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      menuBtn.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (menuBtn.getAttribute('aria-expanded') === 'true' && !drawer.contains(event.target) && !menuBtn.contains(event.target)) {
      setMenuOpen(false);
    }
  });
}

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const siteHeader = document.querySelector('.site-header');
if (siteHeader) {
  const updateHeaderState = () => siteHeader.classList.toggle('is-scrolled', window.scrollY > 8);
  updateHeaderState();
  window.addEventListener('scroll', updateHeaderState, { passive: true });
}

// IntersectionObserver scroll reveals
const revealEls = document.querySelectorAll('[data-reveal]');
if (prefersReduced || !('IntersectionObserver' in window)) {
  revealEls.forEach((el) => el.classList.add('is-visible'));
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
  );
  revealEls.forEach((el) => observer.observe(el));
}

// Animated factual counters (falls back immediately on reduced-motion)
const counterEls = document.querySelectorAll('[data-counter-target]');
function animateCounter(el) {
  const target = Number(el.getAttribute('data-counter-target'));
  const prefix = el.getAttribute('data-counter-prefix') || '';
  const suffix = el.getAttribute('data-counter-suffix') || '';
  if (!Number.isFinite(target) || prefersReduced) {
    el.textContent = `${prefix}${target}${suffix}`;
    return;
  }
  const duration = 680;
  const start = performance.now();
  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    const val = Math.round(target * (1 - Math.pow(1 - progress, 3)));
    el.textContent = `${prefix}${val}${suffix}`;
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (counterEls.length > 0) {
  if (prefersReduced || !('IntersectionObserver' in window)) {
    counterEls.forEach((el) => animateCounter(el));
  } else {
    const cObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            cObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25 }
    );
    counterEls.forEach((el) => cObs.observe(el));
  }
}

// Seasonal Image Tabs (Spring / Summer / Autumn / Winter)
document.querySelectorAll('[data-season-tabs]').forEach((wrap) => {
  const buttons = wrap.querySelectorAll('[data-season-tab]');
  const panels = wrap.querySelectorAll('[data-season-panel]');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-season-tab');
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      panels.forEach((p) => {
        const match = p.getAttribute('data-season-panel') === target;
        p.classList.toggle('hidden', !match);
      });
    });
  });
});

// Touch-swipe horizontal carousel buttons
document.querySelectorAll('[data-carousel-wrap]').forEach((wrap) => {
  const track = wrap.querySelector('[data-carousel-track]');
  const prev = wrap.querySelector('[data-carousel-prev]');
  const next = wrap.querySelector('[data-carousel-next]');
  if (!track) return;
  const step = 320;
  prev?.addEventListener('click', () => track.scrollBy({ left: -step, behavior: prefersReduced ? 'auto' : 'smooth' }));
  next?.addEventListener('click', () => track.scrollBy({ left: step, behavior: prefersReduced ? 'auto' : 'smooth' }));
});

// Gallery category filters + Lightbox dialog
document.querySelectorAll('[data-gallery-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const cat = btn.getAttribute('data-gallery-filter');
    document.querySelectorAll('[data-gallery-filter]').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
    document.querySelectorAll('[data-gallery-card]').forEach((card) => {
      const itemCat = card.getAttribute('data-gallery-card');
      const visible = cat === 'all' || itemCat === cat;
      card.classList.toggle('hidden', !visible);
    });
  });
});

const lightboxDialog = document.querySelector('[data-lightbox-dialog]');
if (lightboxDialog) {
  const lbImg = lightboxDialog.querySelector('[data-lightbox-img]');
  const lbCaption = lightboxDialog.querySelector('[data-lightbox-caption]');
  const lbClose = lightboxDialog.querySelector('[data-lightbox-close]');
  const lbPrev = lightboxDialog.querySelector('[data-lightbox-prev]');
  const lbNext = lightboxDialog.querySelector('[data-lightbox-next]');
  let items = [];
  let activeIndex = 0;

  function showSlide(idx) {
    if (!items.length) return;
    activeIndex = (idx + items.length) % items.length;
    const item = items[activeIndex];
    if (lbImg) {
      lbImg.src = item.src;
      lbImg.alt = item.alt;
    }
    if (lbCaption) {
      lbCaption.textContent = item.caption;
    }
  }

  document.querySelectorAll('[data-lightbox-trigger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      items = Array.from(document.querySelectorAll('[data-lightbox-trigger]'))
        .filter((el) => !el.closest('[data-gallery-card]')?.classList.contains('hidden'))
        .map((el) => ({
          src: el.getAttribute('data-lb-src') || '',
          alt: el.getAttribute('data-lb-alt') || '',
          caption: el.getAttribute('data-lb-caption') || '',
        }));
      const clickedSrc = btn.getAttribute('data-lb-src') || '';
      const foundIdx = items.findIndex((i) => i.src === clickedSrc);
      showSlide(foundIdx >= 0 ? foundIdx : 0);
      if (typeof lightboxDialog.showModal === 'function') {
        lightboxDialog.showModal();
      }
    });
  });

  lbClose?.addEventListener('click', () => lightboxDialog.close());
  lbPrev?.addEventListener('click', () => showSlide(activeIndex - 1));
  lbNext?.addEventListener('click', () => showSlide(activeIndex + 1));
  lightboxDialog.addEventListener('click', (e) => {
    if (e.target === lightboxDialog) lightboxDialog.close();
  });
}

// FAQ Accordions
document.querySelectorAll('[data-faq-trigger]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const expanded = btn.getAttribute('aria-expanded') === 'true';
    const panelId = btn.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    btn.setAttribute('aria-expanded', String(!expanded));
    const icon = btn.querySelector('[data-faq-icon]');
    if (icon) icon.textContent = !expanded ? '−' : '+';
    if (panel) panel.classList.toggle('hidden', expanded);
  });
});

// Privacy-clean analytics event dispatcher (no personal data ever included)
export function trackAnalyticsEvent(eventName, params = {}) {
  const consent = localStorage.getItem('msw_cookie_consent');
  if (window.__MSW_USES_COOKIES__ && consent !== 'accepted') {
    return;
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event: eventName, ...params });
  }
}

document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
  link.addEventListener('click', () => {
    trackAnalyticsEvent('call_click', { location: link.getAttribute('data-call-location') || 'page' });
  });
});

// Optional Cookie Consent Banner
const cookieBanner = document.querySelector('[data-cookie-banner]');
if (cookieBanner) {
  const existing = localStorage.getItem('msw_cookie_consent');
  if (!existing) {
    setTimeout(() => cookieBanner.classList.remove('hidden'), 1800);
  }
  cookieBanner.querySelector('[data-cookie-accept]')?.addEventListener('click', () => {
    localStorage.setItem('msw_cookie_consent', 'accepted');
    cookieBanner.classList.add('hidden');
  });
  cookieBanner.querySelector('[data-cookie-decline]')?.addEventListener('click', () => {
    localStorage.setItem('msw_cookie_consent', 'essential_only');
    cookieBanner.classList.add('hidden');
  });
}

// Interactive Service-Area ZIP Checker (22101 & 22102)
const zipForm = document.querySelector('[data-zip-check-form]');
if (zipForm) {
  zipForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = zipForm.querySelector('input[name="zipCheck"]');
    const out = document.querySelector('[data-zip-check-result]');
    if (!input || !out) return;
    const z = input.value.trim();
    if (z === '22101' || z === '22102') {
      out.className = 'alert alert-success';
      out.textContent = `Yes — McLean ZIP ${z} is inside our primary service route. Request a call back below or call us directly.`;
    } else if (/^\d{5}$/.test(z)) {
      out.className = 'alert alert-info';
      out.textContent = `ZIP ${z} is outside McLean (22101 / 22102). Call our office to ask if your nearby Fairfax address qualifies.`;
    } else {
      out.className = 'alert alert-error';
      out.textContent = 'Enter a valid 5-digit Virginia ZIP code (e.g., 22101 or 22102).';
    }
    out.classList.remove('hidden');
  });
}
