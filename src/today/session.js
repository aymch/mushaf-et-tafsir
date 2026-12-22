// The daily path: listen and read, understand, go deeper, test yourself, reflect.
import { $, el } from '../dom.js';
import { core, surah, getPage, getTafsir, getTr, getTrNotes, getPh, pageVerses, verseIndex } from '../data.js';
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

const STEPS = ['Écouter et lire', 'Comprendre', 'Approfondir', 'Se tester', 'Réfléchir'];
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
  $('pathTitle').textContent = `${surah(s)[1]} · ${b > a ? `versets ${a} à ${b}` : `verset ${a}`}`;
  $('pathStep').textContent = `Étape ${step + 1} sur ${STEPS.length} : ${STEPS[step]}`;
  $('pathBar').value = step + 1;
  $('pathBack').disabled = step === 0;
  $('pathNext').textContent = step === STEPS.length - 1 ? 'Terminer' : 'Suivant';
  host.quizRun = (host.quizRun || 0) + 1;
  host.replaceChildren(el('p', '', 'Chargement…'));
  host.scrollTop = 0;
  const out = [];
  try {
    if (step === 0) {
      const [list, ph] = await Promise.all([verses(), getPh()]);
      const listen = el('button', 'primary', 'Écouter le passage'); listen.type = 'button'; listen.id = 'pathListen';
      listen.onclick = () => toggleRange(s, a, b);
      out.push(listen, ...list.flatMap(x => [arabicBlock(x.v, x.p), el('p', 'ph', ph[verseIndex(s, x.n)])]));
    } else if (step === 1) {
      const isAr = document.documentElement.lang === 'ar';
      const info = core.tr.find(t => t.id === prefs.tr);
      const [list, tr, trNotes] = await Promise.all([
        verses(),
        isAr ? null : getTr(),
        !isAr && info.notes ? getTrNotes(info.id) : null,
      ]);
      if (isAr) out.push(...list.map(x => arabicBlock(x.v, x.p)));
      else out.push(el('p', 'hint', `Traduction : ${info.by}${info.version ? ` (QuranEnc v${info.version})` : ''}`), ...list.flatMap(x => [arabicBlock(x.v, x.p), translation(tr[verseIndex(s, x.n)], info, trNotes?.[x.v.k] || null)]));
    } else if (step === 2) {
      const info = core.tf.find(t => t.id === prefs.tf), pick = el('select');
      pick.setAttribute('aria-label', 'Choisir le mufassir'); pick.append(...[...$('tfSel').children].map(g => g.cloneNode(true)));
      pick.value = info.id; pick.onchange = () => { prefs.tf = pick.value; save(); draw(); };
      out.push(pick);
      let last = '';
      for (let n = a; n <= b; n++) {
        const { hit } = await getTafsir(info.id, s, n);
        if (!hit) { out.push(el('p', 'hint', `Pas d’entrée pour le verset ${n} chez ce mufassir.`)); continue; }
        const key = hit.slice(0, 3).join(':');
        if (key === last) continue;
        last = key;
        const box = el('div', 'tafsir-text'); box.lang = info.lang; box.dir = info.lang === 'ar' ? 'rtl' : 'ltr';
        richText(box, hit[3]);
        out.push(el('h3', '', hit[2] > hit[1] ? `Versets ${hit[1]} à ${hit[2]}` : `Verset ${hit[1]}`), box);
      }
    } else if (step === 3) {
      const texts = await quizTexts();
      if (mine !== drawn) return;
      const range = Array.from({ length: b - a + 1 }, (_, k) => a + k);
      return await runQuiz(host, shuffle(range).slice(0, 3).map(n => meaningQuestion(s, n, texts)));
    } else {
      const label = el('label', 'field', 'Qu’est-ce que je retiens, et que vais-je mettre en pratique ?'), area = el('textarea');
      area.rows = 7; area.value = session.note; area.oninput = () => { session.note = area.value; };
      label.append(area);
      out.push(label, el('p', 'hint', 'Facultatif. Cette note reste sur ton appareil.'));
    }
  } catch (e) {
    console.warn(e);
    out.splice(0, out.length, el('p', '', 'Le chargement a échoué. Reviens à l’étape précédente puis réessaie.'));
  }
  if (mine === drawn) { host.replaceChildren(...out); label(); }
}

// true when the player holds the passage of this session
const ours = () => session && player.status !== 'idle' && player.s === session.s && player.from === session.a && player.to === session.b;

function label() {
  const b = $('pathListen');
  if (b && session) b.textContent = ours() && ['loading', 'playing', 'gap'].includes(player.status) ? 'Pause' : 'Écouter le passage';
}

export function wireSession() {
  onPlayer(label);
  $('pathBack').onclick = () => { session.step--; draw(); };
  $('pathNext').onclick = () => {
    if (session.step < STEPS.length - 1) { if (ours()) pause(); session.step++; return draw(); }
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
