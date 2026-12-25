// The bar of the memorisation session: pushed down, the page has the whole screen; pulled up, it comes back.
import { $ } from '../dom.js';
import { syncFullscreen } from '../native.js';
import { pushDown } from '../ui/sheet.js';
import { leafWrap, stage } from '../ui/elements.js';

export const barHidden = () => document.body.classList.contains('memo-min');
export function showBar(on = true) {
  if (barHidden() !== on) return;
  document.body.classList.toggle('memo-min', !on);
  $('memoGrip').setAttribute('aria-expanded', String(on));
  if (on && !matchMedia('(prefers-reduced-motion: reduce)').matches) $('memoBar').animate([{ transform: 'translateY(45%)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' });
  syncFullscreen();
}
export function wireBar() {
  const bar = $('memoBar');
  $('memoGrip').onclick = () => showBar(barHidden());
  pushDown(bar, bar, () => showBar(false), () => !barHidden());
  // pulled up from the grip, or from anywhere on the page when it has nothing left to scroll
  const pull = (zone, far, ready) => {
    let start = null;
    zone.addEventListener('touchstart', e => { start = barHidden() && e.touches.length === 1 && ready() ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    zone.addEventListener('touchmove', e => {
      if (!start) return;
      const up = start[1] - e.touches[0].clientY;
      if (up > far && up > 2 * Math.abs(e.touches[0].clientX - start[0])) { start = null; showBar(); }
    }, { passive: true });
  };
  pull(bar, 16, () => true);
  pull(stage, 60, () => leafWrap.scrollTop + leafWrap.clientHeight >= leafWrap.scrollHeight - 2);
}
