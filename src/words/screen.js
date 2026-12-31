// "Mots du Coran", in French and in English: the most frequent words, a few new ones a day, asked again further and further apart.
// Each one with its meaning in a verse, taken from the translation (list.js); nothing is written by the app.
import { core, getPage, getTr, getTrNotes, pageFont, pageVerses, surahName, verseIndex } from '../data.js';
import { $, buzz, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { onPlayer, playRange, player, stop } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { translation } from '../reader/study.js';
import { read, write } from '../storage.js';
import { arabicBlock, fail, highlight, wordNodes } from '../ui/elements.js';
import { TOTAL, WORDS } from './list.js';
import { alreadyKnown, answered, due, fresh, learnt, meaning, newToday, others, PACES, share, toLearn, wait } from './rules.js';

const KEY = 'mushaf-words-v1', IDS = WORDS.map(x => x.id), TR = { fr: 'fr1', en: 'en1' };
let words = fresh();
const set = next => { words = next; write(KEY, words); paint(); };
const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const known = () => IDS.filter(id => words.known[id]);
const wordOf = id => WORDS.find(x => x.id === id);
const lang = () => (currentLang() === 'en' ? 'en' : 'fr');
const dueNow = () => due(words, today()).filter(wordOf); // a word may have been taken out of the list
const button = (cls, text, onclick) => Object.assign(el('button', cls, text), { type: 'button', onclick });

/* ---------- a word, a verse ---------- */
async function verseOf(v) {
  const [s, a] = v.k.split(':').map(Number), p = core.vp[s - 1][a - 1];
  return { s, a, p, verse: pageVerses(await getPage(p)).find(x => x.k === v.k) };
}
async function arabicWord(v, cls) {
  const { p, verse } = await verseOf(v), box = el('div', cls), g = el('span', 'g');
  box.lang = 'ar'; box.style.fontFamily = pageFont(p);
  g.append(wordNodes(verse.g[v.at], verse.t[v.at], p)[0]); box.append(g);
  return box;
}
async function verseBox(v) {
  const id = TR[lang()], info = core.tr.find(x => x.id === id), { s, a, p, verse } = await verseOf(v);
  const [tr, notes] = await Promise.all([getTr(id), info.notes ? getTrNotes(id) : null]);
  const box = el('div', 'w-verse'), ar = arabicBlock(verse, p), text = translation(tr[verseIndex(s, a)], info, notes?.[v.k] || null);
  ar.children[v.at].firstChild.classList.add('hit'); // the word, without the number of the verse
  highlight(text, v[lang()]);
  box.append(ar, text, el('small', '', `${surahName(s)} ${v.k} · ${info.by}`));
  return box;
}

/* ---------- learning ---------- */
let queue = [], done = 0, turn = 0, sounding = null; // sounding: the verse listened to from here
const hush = () => { if (sounding && player.status !== 'idle' && player.s === sounding.s && player.from === sounding.a) stop(); sounding = null; };
function listener(v) {
  const [s, a] = v.k.split(':').map(Number), b = button('', t('listen'), () => {
    if (['loading', 'playing'].includes(player.status) && sounding?.k === v.k) return hush();
    sounding = { s, a, k: v.k }; playRange(s, a, a);
  });
  b.paint = () => { b.textContent = t(sounding?.k !== v.k ? 'listen' : { loading: 'wordsWait', playing: 'listenPauseLabel', error: 'wordsNoSound' }[player.status] || 'listen'); };
  return b;
}
let listening = null;
onPlayer(() => listening?.paint());

const put = (body, foot) => { $('wordBody').replaceChildren(...body); $('wordFoot').replaceChildren(...foot); $('wordBody').scrollTop = 0; };
async function draw(make) { // only the last one asked for is shown
  const mine = ++turn;
  hush(); listening = null;
  $('wordBar').hidden = !queue.length; $('wordBar').max = done + queue.length; $('wordBar').value = done;
  try { const parts = await make(); if (mine === turn) put(...parts); } catch (e) { console.warn(e); if (mine === turn) { fail($('wordBody'), () => draw(make)); $('wordFoot').replaceChildren(); } }
}
/** The word, large, with its meaning in a verse; several verses when it has several meanings. */
async function lesson(word, i = 0) {
  const v = word.verses[i], [big, box] = await Promise.all([arabicWord(v, 'w-ar'), verseBox(v)]), top = el('div', 'w-word');
  top.append(big, el('b', '', meaning(v[lang()])), el('small', '', t('wordsTimes')(Math.max(10, Math.round(word.n / 10) * 10))));
  if (word.verses.length > 1) {
    const seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', t('wordsSenses'));
    top.classList.add('less');
    word.verses.forEach((x, j) => { const b = button('', meaning(x[lang()]), () => show(word, j)); b.setAttribute('aria-pressed', i === j); seg.append(b); });
    top.append(seg);
  }
  return [top, box];
}
let foot = () => []; // the buttons under a lesson, the same for each of its meanings
const show = (word, i = 0) => draw(async () => { const parts = await lesson(word, i); listening = listener(word.verses[i]); listening.paint(); return [parts, foot(listening)]; });

const next = () => { queue.shift(); done++; step(); };
function step() {
  const now = queue[0];
  if (!now) return finish();
  const word = wordOf(now.id);
  if (now.kind !== 'show') return ask(word, now.kind);
  foot = listen => [listen, button('primary', t(queue[1]?.kind === 'show' ? 'wordsNext' : 'btnContinue'), next), button('quiet', t('wordsKnew'), () => {
    set(alreadyKnown(words, word.id, today()));
    queue = queue.filter(x => x.id !== word.id);
    const more = IDS.find(id => !words.known[id] && !queue.some(x => x.id === id)); // another one in its place
    if (more) { const at = queue.findIndex(x => x.kind !== 'show'); queue.splice(at < 0 ? queue.length : at, 0, { id: more, kind: 'show' }); queue.push({ id: more, kind: 'first' }); }
    step();
  })];
  show(word);
}
/** kind: 'first', a word of today; 'due', one learnt before; 'again', one missed a moment ago. */
function ask(word, kind) {
  const v = word.verses[0], code = lang();
  draw(async () => {
    const top = el('div', 'w-word'), choices = el('div', 'w-choices'), said = el('p', 'said');
    top.append(await arabicWord(v, 'w-ar'), el('small', '', t('wordsAsk')));
    said.setAttribute('aria-live', 'polite');
    const all = [word, ...others(word, WORDS, code, known())].map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
    choices.append(...all.map(x => {
      const b = button('', '', async () => {
        const right = x === word;
        if (kind === 'first' && right) set(learnt(words, word.id, today()));
        if (kind === 'due') set(answered(words, word.id, right, today()));
        if (!right) queue.push({ id: word.id, kind: kind === 'first' ? 'first' : 'again' }); else buzz();
        b.classList.add(right ? 'ok' : 'no');
        for (const y of [...choices.children]) { y.disabled = true; if (y.dataset.ok) y.classList.add('ok'); else if (y !== b) y.remove(); }
        top.classList.add('less'); // room for the verse
        said.textContent = right ? t('wordsRight')(wait(words, word.id)) : t('wordsWrong');
        $('wordFoot').replaceChildren(button('primary', t('btnContinue'), next));
        const mine = turn;
        try { const box = await verseBox(v); if (mine === turn) { $('wordBody').append(box); $('wordBody').scrollTo({ top: 1e4, behavior: 'smooth' }); } } catch (e) { console.warn(e); }
      });
      b.append(el('span', '', meaning(x.verses[0][code])));
      if (x === word) b.dataset.ok = '1';
      return b;
    }));
    return [[top, choices, said], []];
  });
}
function finish() {
  draw(async () => {
    const n = known().length, top = el('div', 'w-word w-end'), rest = Math.min(words.pace, WORDS.length - n);
    top.append(el('b', '', t('wordsDone')), el('p', '', t('wordsSum')(n, percent())), el('small', '', t(rest ? 'wordsTomorrow' : 'wordsAll')));
    return [[top], [...(rest ? [button('', t('wordsMore')(rest), () => start(rest))] : []), button('primary', t('btnDone'), () => $('wordDlg').close())]];
  });
}
/** Those to ask first, then the new ones, then a first question on each of them. */
function start(more = 0) {
  const now = today(), list = toLearn(words, IDS, now, more);
  queue = [...dueNow().map(id => ({ id, kind: 'due' })), ...list.map(id => ({ id, kind: 'show' })), ...list.map(id => ({ id, kind: 'first' }))];
  done = 0;
  if (!$('wordDlg').open) $('wordDlg').showModal();
  step();
}

/* ---------- the screen, the button of the home screen ---------- */
const percent = () => Math.max(1, Math.round(share(known(), WORDS, TOTAL) * 100));
let seen = null;
function rows() {
  seen?.disconnect();
  // the letters of a page need its font: only for the lines that are looked at
  seen = new IntersectionObserver(list => list.forEach(async x => {
    if (!x.isIntersecting) return;
    seen.unobserve(x.target);
    try { x.target.append(await arabicWord(wordOf(x.target.dataset.word).verses[0], 'w-ar')); } catch (e) { console.warn(e); }
  }), { root: $('words'), rootMargin: '300px' });
  return known().reverse().map(id => {
    const b = button('', '', () => { queue = []; foot = listen => [listen, button('primary', t('btnDone'), () => $('wordDlg').close())]; if (!$('wordDlg').open) $('wordDlg').showModal(); show(wordOf(id)); });
    b.dataset.word = id; b.append(el('span', '', meaning(wordOf(id).verses[0][lang()]))); seen.observe(b);
    return b;
  });
}
let drawn = '';
function paint() {
  const now = today(), n = known().length, got = Math.min(newToday(words, now), words.pace), all = n === WORDS.length;
  $('goWordsN').textContent = all ? `${n}/${n}` : `${got}/${words.pace}`;
  const ring = $('goWords').querySelector('circle:last-of-type'), part = all ? 1 : got / words.pace;
  ring.setAttribute('stroke-dasharray', `${part * 99} 99`); ring.style.display = part ? '' : 'none';
  if (document.body.dataset.screen !== 'words') return;
  const news = toLearn(words, IDS, now).length, old = dueNow().length, rest = Math.min(words.pace, WORDS.length - n), go = $('wordsGo');
  $('wordsN').textContent = n || WORDS.length;
  $('wordsWhat').textContent = n ? t('wordsKnown')(n) : t('wordsFew');
  $('wordsShare').textContent = t('wordsShare')(n ? percent() : Math.round(share(IDS, WORDS, TOTAL) * 100));
  go.hidden = !news && !old;
  go.textContent = t('wordsGo')(news, old, n > 0);
  $('wordsOk').hidden = !go.hidden; $('wordsOk').textContent = t(rest ? 'wordsTomorrow' : 'wordsAll');
  $('wordsMore').hidden = !go.hidden || !rest; $('wordsMore').textContent = t('wordsMore')(rest);
  $('wordsPace').value = words.pace;
  const key = [lang(), ...known()].join();
  if (key === drawn) return;
  drawn = key;
  $('wordsListHead').hidden = !n;
  $('wordsList').replaceChildren(...rows());
}
/** French and English only: in Arabic, the tasbih keeps this place on the home screen. */
function place() {
  const ar = currentLang() === 'ar';
  $('goWords').hidden = ar; $('goTasbih').hidden = !ar;
  document.querySelector('[data-more=words]').hidden = ar;
  document.querySelector('[data-more=names]').classList.toggle('wide-card', ar);
  if (ar && document.body.dataset.screen === 'words') showScreen('more');
  paint();
}
export async function wireWords() {
  $('goWords').onclick = () => showScreen('words');
  $('wordsGo').onclick = () => start();
  $('wordsMore').onclick = () => start(Math.min(words.pace, WORDS.length - known().length));
  $('wordsPace').replaceChildren(...PACES.map(n => Object.assign(el('option', '', n), { value: n })));
  $('wordsPace').onchange = e => set({ ...words, pace: +e.target.value });
  $('wordDlg').addEventListener('close', () => { turn++; hush(); listening = null; paint(); });
  document.addEventListener('screen', e => { if (e.detail === 'home' || e.detail === 'words') paint(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); }); // another day
  document.addEventListener('langchange', place);
  place();
  Object.assign(words, await read(KEY, {}));
  paint();
}
