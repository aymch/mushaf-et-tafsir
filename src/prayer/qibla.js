// The Qibla: a dial that turns with the phone, the Kaaba on its edge, and what to do in words.
import { buzz, el, icon } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { sunAt, turn } from './bearing.js';
import { compassOn, startCompass, stopCompass } from './compass.js';

const IN = 2.5, OUT = 4; // degrees: facing it from the first, no longer beyond the second
const LETTERS = { fr: 'NESO', en: 'NESW', ar: 'شقجغ' };
const at = (deg, inside) => `<g transform="rotate(${deg.toFixed(2)} 160 160)">${inside}</g>`;

function dial(qibla, sun) {
  let marks = '';
  for (let i = 0; i < 360; i += 5) marks += at(i, `<path d="M160 ${i % 30 ? 22 : 18}V30" class="${i % 30 ? '' : 'big'}"/>`);
  const letters = [...LETTERS[currentLang()]].map((l, i) => at(i * 90, `<text x="160" y="${i ? 77 : 78}"${i ? '' : ' class="north"'}>${l}</text>`)).join('');
  const rays = Array.from({ length: 8 }, (_, i) => `<path d="M160 ${(sun?.near ? 81 : 46) - 13}v-4" transform="rotate(${i * 45} 160 ${sun?.near ? 81 : 46})"/>`).join('');
  return `<svg class="qb-back" viewBox="0 0 320 320" aria-hidden="true">
    <defs><radialGradient id="qbFace" cx="50%" cy="38%" r="68%"><stop stop-color="#14735b"/><stop offset="1" stop-color="#062c22"/></radialGradient>
    <linearGradient id="qbGold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f0d78e"/><stop offset=".5" stop-color="#b88f3b"/><stop offset="1" stop-color="#ebd088"/></linearGradient></defs>
    <circle cx="160" cy="160" r="153" fill="url(#qbFace)"/><circle class="qb-ring" cx="160" cy="160" r="154" fill="none" stroke="url(#qbGold)" stroke-width="4"/>
  </svg>
  <svg id="qiblaDial" viewBox="0 0 320 320" aria-hidden="true">
    <g class="qb-marks">${marks}</g><g class="qb-letters">${letters}</g>
    ${sun ? at(sun.azimuth, `<g class="qb-sun">${rays}<circle cx="160" cy="${sun.near ? 81 : 46}" r="8.5"/></g>`) : ''}
    ${at(qibla, `<path d="M151 99 160 68l9 31-9-6Z" fill="url(#qbGold)"/><circle cx="160" cy="45" r="21" fill="#fffefa" stroke="url(#qbGold)" stroke-width="3"/>
      <path d="M149 38l11-5 11 5v15l-11 5-11-5Z" fill="#1b1f1d"/><path d="M149 41.500l11 4.500 11-4.500" fill="none" stroke="#e0b957" stroke-width="2.600"/>`)}
  </svg>
  <svg class="qb-front" viewBox="0 0 320 320" aria-hidden="true"><path id="qiblaArc"/><path d="M160 1l10 17h-20Z" fill="url(#qbGold)" stroke="#062c22" stroke-width="1.500"/></svg>`;
}
/** From the top of the dial to the Kaaba, by the short way. */
function arc(gap) {
  const a = gap * Math.PI / 180;
  return `M160 16A144 144 0 0 ${gap > 0 ? 1 : 0} ${(160 + 144 * Math.sin(a)).toFixed(1)} ${(160 - 144 * Math.cos(a)).toFixed(1)}`;
}

// Android gives the compass without asking. The iPhone asks, at a tap: only the first time by our button,
// then (prefs.compass) at the tap that opens the Qibla.
const mustAsk = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

/** loc: { lat, lng }; qibla: degrees from the true north; where: the line that names the place; gps: the button of the position. */
export function renderQibla(host, { loc, qibla, where, gps }) {
  stopCompass();
  const box = el('article', 'box'), face = el('div', 'qb-dial'), mid = el('b', 'qb-mid'), say = el('p', 'qb-say'), sure = el('p', 'qb-sure'), angles = el('small', 'qb-angles');
  const none = el('p', 'hint', t('prCompassNone')), ask = el('button', 'primary', t('prCompassBtn')), now = sunAt(new Date(), loc.lat, loc.lng);
  // too high, nobody can tell which way it is
  const sun = now.height > 1 && now.height < 55 ? { ...now, near: Math.abs(turn(now.azimuth, qibla)) < 20 } : null, deg = Math.round(qibla);
  box.id = 'qiblaBox'; say.id = 'qiblaSay'; sure.id = 'qiblaSure'; angles.id = 'qiblaHeading'; none.id = 'qiblaNone';
  say.setAttribute('role', 'status'); sure.setAttribute('role', 'status'); mid.setAttribute('aria-hidden', 'true');
  face.innerHTML = dial(qibla, sun); face.append(mid);
  const plate = face.querySelector('#qiblaDial'), way = face.querySelector('#qiblaArc');
  let facing = false;
  const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const still = () => { write(mid, `${deg}°`); write(say, t('prQiblaFrom')(deg)); write(angles, ''); };
  const paint = (heading, trust) => {
    const gap = turn(heading, qibla), before = facing, shaky = trust === 'bad' || trust === 'metal';
    facing = Math.abs(gap) <= (before ? OUT : IN);
    plate.style.transform = `rotate(${-heading}deg)`;
    way.setAttribute('d', facing ? '' : arc(gap));
    box.classList.toggle('facing', facing && !shaky);
    if (facing && !shaky) { if (!mid.querySelector('svg')) mid.replaceChildren(icon('check')); } else write(mid, `${Math.round(Math.abs(gap))}°`);
    write(say, t(facing ? shaky ? 'prQiblaMaybe' : 'prQiblaAligned' : gap > 0 ? 'prQiblaRight' : 'prQiblaLeft'));
    write(angles, `${t('prQiblaWord')} ${deg}° · ${t('prHeadingWord')} ${Math.round(heading) % 360}°`);
    sure.hidden = !trust;
    if (trust && sure.dataset.is !== trust) { sure.dataset.is = trust; sure.textContent = t('prTrust')(trust); }
    if (facing && !before) buzz(shaky ? 20 : 60);
  };
  const go = () => { ask.hidden = true; startCompass(loc, paint, () => { none.hidden = false; }); };
  ask.type = 'button'; ask.hidden = true; none.hidden = true; sure.hidden = true;
  ask.onclick = () => DeviceOrientationEvent.requestPermission().then(res => {
    if (prefs.compass !== (res === 'granted')) { prefs.compass = res === 'granted'; save(); }
    if (res === 'granted' && !compassOn() && box.isConnected && document.body.dataset.screen === 'prayer') go(); // not left in the meantime
  }).catch(() => {});
  box.append(where, face, say, angles, sure, none, ask, ...(sun ? [el('p', 'hint', t('prQiblaSun'))] : []), el('p', 'hint', t('prQiblaHint')), gps);
  host.replaceChildren(box);
  still();
  if (!mustAsk()) go();
  else { ask.hidden = false; if (prefs.compass) ask.onclick(); }
}
