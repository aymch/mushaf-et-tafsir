// The daily path: listen and read, understand, go deeper, test yourself, reflect.
import { $, el } from '../dom.js';
import { core, surah, surahName, getPage, getTafsir, getTr, getTrNotes, getPh, pageVerses, verseIndex } from '../data.js';
import { t } from '../i18n.js';
import { prefs, save } from '../state.js';
import { arabicBlock } from '../ui/elements.js';
import { translation } from '../reader/study.js';
import { richText } from '../reader/tafsir.js';
import { day } from '../memo/dashboard.js';
import { player, onPlayer, toggleRange, pause, stop } from '../listen/player.js';
import { meaningQuestion, shuffle } from '../quiz/questions.js';
import { quizTexts, runQuiz } from '../quiz/view.js';
import { journey, markActive } from './store.js';
import { getNote, setNote } from './journal.js';
import { portion, nextStart } from './logic.js';

let session = null, drawn = 0;

export function startSession() {
  session = { ...portion(journey.path, surah(journey.path.s)[3]), step: 0, note: null };
  session.note = getNote(session.s, session.a);
  $('pathDlg').showModal();
  draw().catch(console.warn);
}

async function verses() {
  const { s, a, b } = session;
  return Promise.all(Array.from({ length: b - a + 1 }, async (_, k) => {
    const n = a + k, p = core.vp[s - 1][n - 1], d = await getPage(p);
    return { n, p, v: pageVerses(d).find(x => x.s === s && x.a === n) };
  }));
}

async function draw() {
  const mine = ++drawn, { s, a, b, step } = session, host = $('pathBody');
  const steps = t('pathSteps');
  $('pathTitle').textContent = t('todayPathRange')(surahName(s), a, b);
  $('pathStep').textContent = t('pathStepLabel')(step + 1, steps.length, steps[step]);
  $('pathBar').value = step + 1;
  $('pathBack').disabled = step === 0;
  $('pathNext').textContent = step === steps.length - 1 ? t('pathFinish') : t('pNext');
  host.quizRun = (host.quizRun || 0) + 1;
  host.replaceChildren(el('p', '', t('statusLoading')));
  host.scrollTop = 0;
  const out = [];
  try {
    if (step === 0) {
      const isAr = document.documentElement.lang === 'ar';
      const [list, ph] = await Promise.all([verses(), isAr ? null : getPh()]);
      const listen = el('button', 'primary', t('pathListenBtn')); listen.type = 'button'; listen.id = 'pathListen';
      listen.onclick = () => toggleRange(s, a, b);
      out.push(listen, ...list.flatMap(x => isAr ? [arabicBlock(x.v, x.p)] : [arabicBlock(x.v, x.p), el('p', 'ph', ph[verseIndex(s, x.n)])]));
    } else if (step === 1) {
      const isAr = document.documentElement.lang === 'ar';
      const info = core.tr.find(x => x.id === prefs.tr);
      const [list, tr, trNotes] = await Promise.all([
        verses(),
        isAr ? null : getTr(),
        !isAr && info.notes ? getTrNotes(info.id) : null,
      ]);
      if (isAr) out.push(...list.map(x => arabicBlock(x.v, x.p)));
      else out.push(el('p', 'hint', t('pathTrLabel')(info.by, info.version)), ...list.flatMap(x => [arabicBlock(x.v, x.p), translation(tr[verseIndex(s, x.n)], info, trNotes?.[x.v.k] || null)]));
    } else if (step === 2) {
      const info = core.tf.find(x => x.id === prefs.tf), pick = el('select');
      pick.setAttribute('aria-label', t('tafsir')); pick.append(...[...$('tfSel').children].map(g => g.cloneNode(true)));
      pick.value = info.id; pick.onchange = () => { prefs.tf = pick.value; save(); draw(); };
      out.push(pick);
      let last = '';
      for (let n = a; n <= b; n++) {
        const { hit } = await getTafsir(info.id, s, n);
        if (!hit) { out.push(el('p', 'hint', t('pathNoEntry')(n))); continue; }
        const key = hit.slice(0, 3).join(':');
        if (key === last) continue;
        last = key;
        const box = el('div', 'tafsir-text'); box.lang = info.lang; box.dir = info.lang === 'ar' ? 'rtl' : 'ltr';
        richText(box, hit[3]);
        out.push(el('h3', '', hit[2] > hit[1] ? t('versesRange')(hit[1], hit[2]) : t('verseSingle')(hit[1])), box);
      }
    } else if (step === 3) {
      const texts = await quizTexts();
      if (mine !== drawn) return;
      const range = Array.from({ length: b - a + 1 }, (_, k) => a + k);
      return await runQuiz(host, shuffle(range).slice(0, 3).map(n => meaningQuestion(s, n, texts)));
    } else {
      const label = el('label', 'field', t('pathReflectPrompt')), area = el('textarea');
      area.rows = 7; area.value = session.note; area.oninput = () => { session.note = area.value; };
      label.append(area);
      out.push(label, el('p', 'hint', t('pathReflectHint')));
    }
  } catch (e) {
    console.warn(e);
    out.splice(0, out.length, el('p', '', t('pathLoadErr')));
  }
  if (mine === drawn) { host.replaceChildren(...out); label(); }
}

// true when the player holds the passage of this session
const ours = () => session && player.status !== 'idle' && player.s === session.s && player.from === session.a && player.to === session.b;

function label() {
  const b = $('pathListen');
  if (b && session) b.textContent = ours() && ['loading', 'playing', 'gap'].includes(player.status) ? t('listenPauseLabel') : t('pathListenBtn');
}

export function wireSession() {
  onPlayer(label);
  $('pathBack').onclick = () => { session.step--; draw(); };
  $('pathNext').onclick = () => {
    if (session.step < t('pathSteps').length - 1) { if (ours()) pause(); session.step++; return draw(); }
    setNote(session.s, session.a, session.note);
    Object.assign(journey.path, nextStart(journey.path, surah(journey.path.s)[3]), { done: day() });
    markActive();
    session.done = true;
    $('pathDlg').close();
  };
  $('pathDlg').addEventListener('close', () => {
    if (!session) return;
    if (!session.done && session.note.trim()) setNote(session.s, session.a, session.note); // keep what was written
    if (ours()) stop();
    session = null;
    document.dispatchEvent(new Event('journal'));
  });
}
