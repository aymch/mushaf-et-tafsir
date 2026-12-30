// The opening scene, around the drawing already on the screen: a light rises from the Quran and the basmala is written in it, from right to left.
// Whole the very first time, before the choice of the language, then twice as fast. A tap skips it. Styles at the end of app.css.
import { el } from '../dom.js';
import { BASMALA } from './basmala.js';

const WHOLE = 3600, SHORT = 1800, STILL = 1500; // ms; still: the first time, for those who ask for fewer animations
const STARS = [[8, 12, 2], [19, 27, 3], [31, 9, 2], [44, 19, 2], [57, 7, 3], [69, 24, 2], [90, 31, 2], [13, 41, 2], [86, 46, 3], [26, 50, 2], [74, 55, 2], [5, 58, 3], [95, 14, 2], [38, 33, 2]];
const minaret = (x, top, w) => `M${x - w} 300V${top + 46}h${-w * 0.6}v-6h${w * 0.6}V${top + 16}L${x} ${top}l${w} 16v24h${w * 0.6}v6h${-w * 0.6}V300Z`;
const dome = (x, y, r) => `M${x - r} 300V${y}c${-r * 0.16} ${-r * 0.75} ${r * 0.55} ${-r * 0.95} ${r} ${-r * 1.5} ${r * 0.45} ${r * 0.55} ${r * 1.16} ${r * 0.75} ${r} ${r * 1.5}V300Z`;
export const SKYLINE = `<svg class="in-sky" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <g class="in-far"><path d="${dome(52, 236, 26)}${dome(350, 230, 30)}${minaret(18, 148, 4)}${minaret(92, 160, 4)}${minaret(304, 152, 4)}${minaret(388, 164, 4)}M-2000 262H2400V300H-2000Z"/></g>
  <g class="in-near"><path d="${dome(200, 222, 50)}${dome(138, 252, 20)}${dome(262, 252, 20)}${minaret(104, 116, 5)}${minaret(296, 116, 5)}M-2000 278H2400V300H-2000ZM112 254H288V300H112Z"/>
    <path class="in-lit" d="M190 300v-22c0-8 6-9 10-15 4 6 10 7 10 15v22ZM134 300v-14c0-5 3-6 5-9 2 3 5 4 5 9v14ZM256 300v-14c0-5 3-6 5-9 2 3 5 4 5 9v14Z"/>
    <path class="in-gold" d="M200 147v-13M138 222v-8M262 222v-8M104 116v-8M296 116v-8"/></g>
</svg>`;

/** Resolves when the scene is over, or skipped: by a tap, or as soon as the promise `skip` resolves. */
export function playIntro(splash, { short = false, skip } = {}) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (short && still) return Promise.resolve();
  const sky = el('div', 'in-stars'), basmala = el('div', 'in-bsm');
  sky.append(...STARS.map(([x, y, r], i) => { const s = el('i'); s.style.cssText = `left:${x}%;top:${y}%;width:${r}px;height:${r}px;animation-delay:calc(${(0.2 + (i * 0.37) % 1.6).toFixed(2)}s*var(--k))`; return s; }));
  // twice: the gold that stays, and over it the light it is written with, which fades
  basmala.innerHTML = ['in-ink', 'in-pen'].map(c => `<svg class="${c}" viewBox="${BASMALA.box}"><path d="${BASMALA.path}"/></svg>`).join('');
  splash.prepend(sky, el('div', 'in-glow'), el('div', 'in-ray'), basmala);
  splash.insertAdjacentHTML('beforeend', SKYLINE);
  splash.classList.add('intro'); splash.classList.toggle('short', short);
  return new Promise(done => {
    setTimeout(done, short ? SHORT : still ? STILL : WHOLE);
    splash.onclick = done;
    skip?.then(done);
  });
}
