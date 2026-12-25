// On a phone, windows come up from the bottom and are pushed back down with the finger (app.css).
const phone = matchMedia('(max-width: 899px)');

/** `zone` is held, `sheet` follows the finger; `done` once it is pushed far or fast enough. */
export function pushDown(zone, sheet, done, allowed = () => phone.matches) {
  let start = null, moving = false, dy = 0;
  const end = pushed => {
    if (moving) { sheet.classList.remove('dragging'); sheet.style.translate = ''; }
    const fast = start && dy > 30 && dy / Math.max(1, performance.now() - start.t) > 0.5;
    if (pushed && moving && (dy > 90 || fast)) done();
    start = null; moving = false; dy = 0;
  };
  zone.addEventListener('pointerdown', e => { if (e.isPrimary && !e.button && allowed()) start = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  zone.addEventListener('pointermove', e => {
    if (!start || !e.isPrimary) return;
    dy = e.clientY - start.y;
    if (!moving) {
      if (dy < 8 || dy < Math.abs(e.clientX - start.x)) return;
      moving = true; sheet.classList.add('dragging'); zone.setPointerCapture(e.pointerId);
    }
    sheet.style.translate = `0 ${Math.max(0, dy)}px`;
  });
  zone.addEventListener('pointerup', () => end(true));
  zone.addEventListener('pointercancel', () => end(false));
}

export function wireSheets() {
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
  document.querySelectorAll('dialog').forEach(d => {
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    pushDown(d.querySelector('.dhead'), d, () => d.close());
  });
}
