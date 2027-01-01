// "Mots du Coran", in French and in English: the most frequent words, a few at a time and at one's own pace, asked again further and further apart.
// Each one with its meaning in a verse, taken from the translation (list.js); nothing is written by the app.
import { core, getPage, getTr, getTrNotes, pageFont, pageVerses, surahName, verseIndex } from '../data.js';
import { $, buzz, el } from '../dom.js';
import { currentLang, t } from '../i18n.js';
import { onPlayer, playRange, player, stop } from '../listen/player.js';
import { showScreen } from '../listen/screen.js';
import { translation } from '../reader/study.js';
import { read, write } from '../storage.js';
import { arabicBlock, fail, highlight, wordNodes } from '../ui/elements.js';
import { WORDS } from './list.js';
import { alreadyKnown, answered, due, fresh, learnt, meaning, others, QUIZ, quizzed, toLearn, wait } from './rules.js';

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
let quiz = null; // a quiz on every word known, each asked once: { all, missed }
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
  top.append(big, el('b', '', meaning(v[lang()])));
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
/** kind: 'first', a new word; 'due', one learnt before; 'again', one missed a moment ago; 'quiz', see startQuiz. */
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
        if (kind === 'quiz') set(quizzed(words, word.id, right, today()));
        if (right) buzz(); else if (kind === 'quiz') quiz.missed.push(word.id); else queue.push({ id: word.id, kind: kind === 'first' ? 'first' : 'again' });
        b.classList.add(right ? 'ok' : 'no');
        for (const y of [...choices.children]) { y.disabled = true; if (y.dataset.ok) y.classList.add('ok'); else if (y !== b) y.remove(); }
        top.classList.add('less'); // room for the verse
        said.textContent = kind === 'quiz' ? t(right ? 'wordsYes' : 'wordsNo') : right ? t('wordsRight')(wait(words, word.id)) : t('wordsWrong');
        const mine = turn;
        if (kind === 'quiz' && right) { setTimeout(() => { if (mine === turn) next(); }, 700); return; } // the quiz goes on by itself
        $('wordFoot').replaceChildren(button('primary', t('btnContinue'), next));
        try { const box = await verseBox(v); if (mine === turn) { $('wordBody').append(box); $('wordBody').scrollTo({ top: 1e4, behavior: 'smooth' }); } } catch (e) { console.warn(e); }
      });
      b.append(el('span', '', meaning(x.verses[0][code])));
      if (x === word) b.dataset.ok = '1';
      return b;
    }));
    return [[top, choices, said], []];
  });
}
/** The result of the quiz, and the words to see again. */
function score({ all, missed }) {
  draw(async () => {
    const top = el('div', `w-word w-end${missed.length ? ' w-score' : ''}`), list = el('div', 'w-missed');
    top.append(el('b', '', t('wordsScore')(all - missed.length, all)), el('p', '', t(missed.length ? 'wordsMissed' : 'wordsPerfect')));
    list.append(...await Promise.all(missed.map(async id => { const row = el('div'), v = wordOf(id).verses[0]; row.append(el('span', '', meaning(v[lang()])), await arabicWord(v, 'w-ar')); return row; })));
    const again = () => { quiz = null; queue = missed.map(id => ({ id, kind: 'again' })); done = 0; step(); };
    return [[top, ...(missed.length ? [list] : [])], [...(missed.length ? [button('', t('wordsAgain')(missed.length), again)] : []), button('primary', t('btnDone'), () => $('wordDlg').close())]];
  });
}
function finish() {
  if (quiz) return score(quiz);
  draw(async () => {
    const n = known().length, top = el('div', 'w-word w-end'), rest = toLearn(words, IDS).length;
    top.append(el('b', '', t('wordsDone')), el('p', '', t('wordsSum')(n)), ...(rest ? [] : [el('small', '', t('wordsAll'))]));
    return [[top], [...(rest ? [button('', t('wordsMore')(rest), () => start())] : []), button('primary', t('btnDone'), () => $('wordDlg').close())]];
  });
}
/** The next new words, then a first question on each of them; review: those to ask again. */
function start(review) {
  const list = toLearn(words, IDS);
  run(review ? dueNow().map(id => ({ id, kind: 'due' })) : ['show', 'first'].flatMap(kind => list.map(id => ({ id, kind }))));
}
function startQuiz() {
  const list = known().map(id => [Math.random(), id]).sort((a, b) => a[0] - b[0]);
  run(list.map(([, id]) => ({ id, kind: 'quiz' })), { all: list.length, missed: [] });
}
function run(list, asQuiz = null) {
  queue = list; quiz = asQuiz; done = 0;
  if (!$('wordDlg').open) $('wordDlg').showModal();
  step();
}

/* ---------- the screen, the button of the home screen ---------- */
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
    const b = button('', '', () => { queue = []; quiz = null; foot = listen => [listen, button('primary', t('btnDone'), () => $('wordDlg').close())]; if (!$('wordDlg').open) $('wordDlg').showModal(); show(wordOf(id)); });
    b.dataset.word = id; b.append(el('span', '', meaning(wordOf(id).verses[0][lang()]))); seen.observe(b);
    return b;
  });
}
let drawn = '';
function paint() {
  const n = known().length, ring = $('goWords').querySelector('circle:last-of-type');
  $('goWordsN').textContent = `${n}/${WORDS.length}`;
  ring.setAttribute('stroke-dasharray', `${n / WORDS.length * 99} 99`); ring.style.display = n ? '' : 'none';
  if (document.body.dataset.screen !== 'words') return;
  const news = toLearn(words, IDS).length, old = dueNow().length, go = $('wordsGo');
  $('wordsN').textContent = n || WORDS.length;
  $('wordsWhat').textContent = n ? t('wordsKnown')(n) : t('wordsFew');
  $('wordsWhy').textContent = n ? '' : t('wordsWhy');
  go.hidden = !news && !old;
  go.textContent = old ? t('wordsReview')(old) : t('wordsGo')(news, n > 0);
  $('wordsOk').hidden = !go.hidden;
  $('wordsMore').hidden = !old || !news; $('wordsMore').textContent = t('wordsMore')(news);
  $('wordsQuiz').hidden = n < QUIZ; $('wordsQuiz').textContent = t('wordsQuiz')(n);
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
  $('wordsGo').onclick = () => start(dueNow().length > 0);
  $('wordsMore').onclick = () => start();
  $('wordsQuiz').onclick = startQuiz;
  $('wordDlg').addEventListener('close', () => { turn++; hush(); listening = null; paint(); });
  document.addEventListener('screen', e => { if (e.detail === 'home' || e.detail === 'words') paint(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); }); // another day
  document.addEventListener('langchange', place);
  place();
  words = { known: (await read(KEY, {})).known || {} };
  paint();
}
