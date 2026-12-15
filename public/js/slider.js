// Interactive mouse + touch + keyboard Before/After Solar Panel Slider
document.querySelectorAll('[data-ba-slider]').forEach((container) => {
  const beforeWrap = container.querySelector('[data-ba-before]');
  const handle = container.querySelector('[data-ba-handle]');
  const range = container.parentElement?.querySelector('[data-ba-range]');

  if (!beforeWrap || !handle) return;

  let pct = 50;
  let dragging = false;

  function applyPosition(nextPct) {
    pct = Math.max(4, Math.min(96, nextPct));
    beforeWrap.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    handle.style.left = `${pct}%`;
    if (range) range.value = String(Math.round(pct));
  }

  function updateFromClientX(clientX) {
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rel = ((clientX - rect.left) / rect.width) * 100;
    applyPosition(rel);
  }

  container.addEventListener('pointerdown', (e) => {
    dragging = true;
    container.setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  });

  container.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  });

  container.addEventListener('pointerup', () => {
    dragging = false;
  });

  container.addEventListener('pointercancel', () => {
    dragging = false;
  });

  if (range) {
    range.addEventListener('input', () => {
      applyPosition(Number(range.value));
    });
  }

  applyPosition(50);
});
