// The top of the home screen: the sky as it is outside (hour of the prayers, weather) above the mosque of the opening scene,
// and the time left before the next prayer. The colours are in app.css, under html[data-part] and html[data-cover].
import { $ } from '../dom.js';
import { t } from '../i18n.js';
import { SKYLINE } from './intro.js';
import { countdown, coverOf, partOfDay } from './sky.js';

const STARS = [[7, 48, 2], [16, 8, 2], [27, 62, 2], [41, 6, 2], [52, 30, 3], [60, 12, 2], [71, 40, 2], [80, 8, 2], [90, 46, 3], [96, 20, 2], [47, 52, 2], [66, 58, 2]];
const cloud = n => `<svg class="hs-cloud c${n}" viewBox="0 0 100 48"><path d="M20 44a14 14 0 0 1 2-28 20 20 0 0 1 38-5 15 15 0 0 1 24 9 12 12 0 0 1 2 24Z"/></svg>`;

let next = null, over = () => {}, drawing = ''; // the next prayer { name, at }; what to do once it has come; the weather

function paintLeft(left) {
  const text = countdown(left);
  if ($('nextIn').textContent !== text) $('nextIn').textContent = text;
}
function tick() {
  if (!next || document.hidden || document.body.dataset.screen !== 'home') return;
  const left = next.at - Date.now();
  if (left > 0) paintLeft(left); else { next = null; over(); }
}
/** pr: the prayers of the day (dayPrayers), without `place` when it is not known. */
export function paintHero(pr) {
  const { dataset } = document.documentElement;
  dataset.part = partOfDay(new Date(), pr.sun || null); dataset.cover = coverOf(drawing);
  next = pr.place ? { name: pr.name, at: pr.at } : null;
  $('homeNext').hidden = !next;
  if (!next) return;
  $('nextName').textContent = t('nextIn')(pr.name);
  paintLeft(Math.max(0, next.at - Date.now())); // never through tick: `over` paints again
}
/** The weather, once known ('' if it is not): called by the full edition. */
export function setWeather(name) {
  drawing = name;
  document.documentElement.dataset.cover = coverOf(name);
}
export function wireHero(again) {
  over = again;
  $('homeArt').innerHTML = `<div class="hs-stars">${STARS.map(([x, y, r]) => `<i style="inset-inline-start:${x}%;top:${y}%;width:${r}px;height:${r}px"></i>`).join('')}</div>
    <i class="hs-sun"></i><svg class="hs-moon" viewBox="0 0 48 48"><path d="M30 4a19 19 0 1 0 14 26A16 16 0 0 1 30 4Z"/></svg>
    ${[1, 2, 3, 4].map(cloud).join('')}<i class="hs-fog"></i>${SKYLINE}<i class="hs-land"></i><i class="hs-fall"></i>
    <svg class="hs-bolt" viewBox="0 0 24 40"><path d="M14 0 3 22h7L6 40 21 15h-8L18 0Z"/></svg>`;
  setInterval(tick, 1000);
}
