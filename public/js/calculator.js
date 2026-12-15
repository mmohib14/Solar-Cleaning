import { trackAnalyticsEvent } from './main.js';

const calcRoot = document.querySelector('[data-calculator-root]');
if (calcRoot) {
  const rulesRaw = calcRoot.getAttribute('data-pricing-rules') || '[]';
  const rules = JSON.parse(rulesRaw);

  const byKey = new Map();
  rules.forEach((r) => byKey.set(r.rule_key, r));

  const panelsInput = calcRoot.querySelector('[data-calc-panels]');
  const panelsDisplay = calcRoot.querySelector('[data-calc-panels-val]');
  const storyBtns = calcRoot.querySelectorAll('[data-calc-story]');
  const accessBtns = calcRoot.querySelectorAll('[data-calc-access]');
  const cgCheck = calcRoot.querySelector('[data-calc-addon="critter"]');
  const gutCheck = calcRoot.querySelector('[data-calc-addon="gutter"]');
  const winCheck = calcRoot.querySelector('[data-calc-addon="window"]');
  const rangeEl = calcRoot.querySelector('[data-calc-range]');
  const itemsEl = calcRoot.querySelector('[data-calc-items]');
  const lockBtn = calcRoot.querySelector('[data-calc-lock]');

  let roofHeight = 2;
  let accessibility = 'standard';
  let latestEstimate = { minTotal: 0, maxTotal: 0, panelCount: 20 };

  [...storyBtns, ...accessBtns].forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('is-active')));
  });

  function compute() {
    const panels = Math.max(4, Math.min(160, Number(panelsInput?.value || 20)));
    if (panelsDisplay) panelsDisplay.textContent = `${panels} Panels`;
    panelsInput?.setAttribute('aria-valuetext', `${panels} panels`);

    const baseRule = byKey.get('panel_base_rate') || {};
    const unitPrice = Number(baseRule.unit_price || 0);
    const floorPrice = Number(baseRule.min_price || 0);

    const hMult = Number(byKey.get(`story_${roofHeight}`)?.multiplier || 1);
    const aMult = Number(byKey.get(`access_${accessibility}`)?.multiplier || 1);

    const baseClean = Math.round(Math.max(floorPrice, panels * unitPrice * hMult * aMult));
    const lines = [
      {
        label: `Deionized Solar Wash (${panels} panels · ${roofHeight}-story · ${accessibility})`,
        amount: baseClean,
      },
    ];

    let addons = 0;
    if (cgCheck?.checked) {
      const cg = byKey.get('addon_critter_guard') || {};
      const cost = Math.round(Math.max(Number(cg.min_price || 0), panels * Number(cg.unit_price || 0)));
      addons += cost;
      lines.push({ label: 'Critter & Squirrel Guard Mesh', amount: cost });
    }
    if (gutCheck?.checked) {
      const gut = byKey.get('addon_gutter_cleaning') || {};
      const cost = Math.round(Number(gut.unit_price || gut.min_price || 0));
      addons += cost;
      lines.push({ label: 'Gutter & Downspout Clearing', amount: cost });
    }
    if (winCheck?.checked) {
      const win = byKey.get('addon_window_washing') || {};
      const cost = Math.round(Number(win.unit_price || win.min_price || 0));
      addons += cost;
      lines.push({ label: 'Pure-Water Window Wash', amount: cost });
    }

    const spreadPct = Number(byKey.get('range_spread_pct')?.multiplier || 15);
    const minTotal = baseClean + addons;
    const maxTotal = Math.round(minTotal * (1 + Math.max(0, spreadPct) / 100));

    latestEstimate = { minTotal, maxTotal, panelCount: panels };

    if (rangeEl) {
      rangeEl.textContent = `$${minTotal.toLocaleString()} – $${maxTotal.toLocaleString()}`;
    }

    if (itemsEl) {
      itemsEl.innerHTML = '';
      lines.forEach((line) => {
        const li = document.createElement('li');
        li.style.display = 'flex';
        li.style.justifyContent = 'space-between';
        li.style.padding = '8px 0';
        li.style.borderBottom = '1px solid rgba(15,23,42,0.08)';
        const lbl = document.createElement('span');
        lbl.textContent = line.label;
        const amt = document.createElement('strong');
        amt.className = 'tabular';
        amt.textContent = `$${line.amount.toLocaleString()}`;
        li.appendChild(lbl);
        li.appendChild(amt);
        itemsEl.appendChild(li);
      });
    }
  }

  panelsInput?.addEventListener('input', compute);
  [cgCheck, gutCheck, winCheck].forEach((el) => el?.addEventListener('change', compute));

  storyBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      roofHeight = Number(btn.getAttribute('data-calc-story') || 2);
      storyBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      compute();
    });
  });

  accessBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      accessibility = btn.getAttribute('data-calc-access') || 'standard';
      accessBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      compute();
    });
  });

  lockBtn?.addEventListener('click', () => {
    trackAnalyticsEvent('calculator_lock_in', { panels: latestEstimate.panelCount });
    const summaryAddons = [
      cgCheck?.checked ? 'Critter Guards' : '',
      gutCheck?.checked ? 'Gutter Cleaning' : '',
      winCheck?.checked ? 'Window Washing' : '',
    ]
      .filter(Boolean)
      .join(', ');

    window.dispatchEvent(
      new CustomEvent('msw:prefill-form', {
        detail: {
          purpose: 'Quote / Call-Back Request',
          panelCount: latestEstimate.panelCount,
          roofHeight,
          accessibility,
          estimatedMin: latestEstimate.minTotal,
          estimatedMax: latestEstimate.maxTotal,
          source: 'calculator',
          message: `Calculator estimate for ${latestEstimate.panelCount} panels (${roofHeight}-story, ${accessibility} access)${summaryAddons ? ` + Add-ons: ${summaryAddons}` : ''}. Range: $${latestEstimate.minTotal.toLocaleString()}–$${latestEstimate.maxTotal.toLocaleString()}.`,
        },
      })
    );
  });

  compute();
}
