import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/400-italic.css';
import '@fontsource/source-serif-4/600.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import './styles/app.css';
import { makeBackup, restoreBackup } from './backup.js';
import { loadJourney } from './today/store.js';
import { openNote } from './today/journal.js';
import { openReminder, wireToday } from './today/screen.js';
import { wirePrayer } from './prayer/screen.js';
import { playIntro } from './home/intro.js';
import { cardReady, wireHome } from './home/screen.js';
import { openedByReminder, toggleChrome, wireNative } from './native.js';
import { clearCache, core, loadCore, surah } from './data.js';
import { $, buzz, el } from './dom.js';
import { playRange } from './listen/player.js';
import { wireListen } from './listen/screen.js';
import { hideLast, inspectPracticedWord, passageWords, practice, reveal, stopPractice, togglePracticedWord, turnPractice, wireMemo } from './memo/practice.js';
import { loadHifz } from './memo/store.js';
import { fit } from './reader/leaf.js';
import { wireNav } from './reader/nav.js';
import { chrome, page, redraw, setPage, show, slideTo, syncStudyMode } from './reader/pages.js';
import { paintBookmarks } from './reader/leaf.js';
import { t as trText } from './i18n.js';
import { closeTafsir, openTafsir, selected, stepVerse, tellOnline } from './reader/tafsir.js';
import { loadPrefs, prefs, save } from './state.js';
import { fail, leafWrap, stage, toast } from './ui/elements.js';
import { wireTips } from './ui/tips.js';
import { wirePicker } from './ui/picker.js';
import { pushDown, wireSheets } from './ui/sheet.js';
import { applyTheme, wireTheme } from './ui/theme.js';

/* ---------- wiring ---------- */
const EDGE = 44; // px
// the verse under the finger, or the nearest one when it falls between two words
function verseAt(e) {
  const hit = e.target.closest('[data-v]');
  if (hit) return hit;
  const far = n => { const r = n.getBoundingClientRect(); return Math.max(r.left - e.clientX, e.clientX - r.right); };
  const [near] = [...e.target.closest('.ln')?.querySelectorAll('[data-v]') || []].sort((a, b) => far(a) - far(b));
  return near && far(near) < 24 ? near : null;
}
function wire() {
  const turn = d => { if (practice) return turnPractice(d); const p = page + d; if (p >= 1 && p <= 604) show(p); };
  $('next').onclick = () => turn(1);
  $('prev').onclick = () => turn(-1);
  $('slider').oninput = () => slideTo();
  $('slider').onchange = e => { $('navDlg').close(); show(+e.target.value); };
  document.querySelectorAll('#tabs [data-go]').forEach(b => { b.onclick = () => $(b.dataset.go).click(); }); // the same as from the home screen

  const groups = (select, list, label, text) => {
    const g = new Map();
    list.forEach(t => { const k = label(t); if (!g.has(k)) { const og = el('optgroup'); og.label = k; g.set(k, og); select.append(og); } const o = el('option', '', text(t)); o.value = t.id; g.get(k).append(o); });
  };
  groups($('trSel'), core.tr, t => t.language, t => `${t.language} — ${t.by}`);
  groups($('tfSel'), [...core.tf].sort((a, b) => ['fr', 'ar', 'en'].indexOf(a.lang) - ['fr', 'ar', 'en'].indexOf(b.lang)),
    t => ({ fr: 'Français', ar: 'العربية — arabe', en: 'English' })[t.lang], t => `${t.name} — ${t.ar}`);
  $('trSel').value = prefs.tr; $('tfSel').value = prefs.tf;
  $('trSel').onchange = e => { prefs.tr = e.target.value; save(); redraw(); };
  for (const k of ['showPh', 'showTr', 'showTajweed']) {
    $(k).checked = Boolean(prefs[k]);
    $(k).onchange = e => { prefs[k] = e.target.checked; save(); syncStudyMode(); redraw(); };
  }
  // off: a tap on the page only shows or hides the menus
  $('showTafsir').onchange = e => { prefs.readCtx = e.target.checked ? 'tafsir' : 'read'; closeTafsir(); syncStudyMode(); };
  for (const [k, v] of [['arSize', '--ar-size'], ['txtSize', '--txt-size']]) {
    const apply = () => {
      document.documentElement.style.setProperty(v, prefs[k] + 'px');
    };
    $(k).value = prefs[k]; apply(); $(k).oninput = e => { prefs[k] = +e.target.value; apply(); save(); };
  }

  const scale = d => { prefs.tfScale = Math.min(1.8, Math.max(.8, +(prefs.tfScale + d).toFixed(2))); document.documentElement.style.setProperty('--tf-scale', prefs.tfScale); save(); };
  scale(0);
  $('tfSmall').onclick = () => scale(-.1);
  $('tfBig').onclick = () => scale(.1);
  $('tfClose').onclick = closeTafsir;
  $('tfSel').onchange = e => { prefs.tf = e.target.value; save(); tellOnline(prefs.tf); if (selected) openTafsir(selected.s, selected.a); };
  $('tfNote').onclick = () => { if (selected) openNote(selected.s, selected.a); };
  $('tfNext').onclick = () => stepVerse(1);
  $('tfPrev').onclick = () => stepVerse(-1);

  let pressTimer = 0, pressOrigin = null, didLongPress = false;
  const cancelPress = () => { clearTimeout(pressTimer); pressTimer = 0; pressOrigin = null; };
  stage.addEventListener('pointerdown', e => {
    const vEl = e.target.closest('[data-v]');
    if (!vEl || practice || e.target.closest('button, a, .fn, .note')) return;
    const k = vEl.dataset.v;
    pressOrigin = [e.clientX, e.clientY]; didLongPress = false;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      didLongPress = true;
      if (!Array.isArray(prefs.verseMarks)) prefs.verseMarks = [];
      const i = prefs.verseMarks.indexOf(k);
      if (i < 0) { prefs.verseMarks.push(k); toast(`${trText('toastMarked')} ${k}`); }
      else { prefs.verseMarks.splice(i, 1); toast(`${trText('toastUnmarked')} ${k}`); }
      buzz(25);
      save(); paintBookmarks(); chrome();
    }, 520);
  });
  stage.addEventListener('pointermove', e => {
    if (pressOrigin && Math.hypot(e.clientX - pressOrigin[0], e.clientY - pressOrigin[1]) > 14) cancelPress();
  });
  stage.addEventListener('pointerup', cancelPress);
  stage.addEventListener('pointercancel', cancelPress);
  stage.addEventListener('contextmenu', e => { if (e.target.closest('[data-v]') && !practice) e.preventDefault(); });

  stage.addEventListener('click', e => {
    if (didLongPress) { didLongPress = false; return; }
    if (e.target.closest('.fn, .note, .tr-credit a, .opts')) return; // the boxes above the page are not the page
    const listen = e.target.closest('[data-listen]');
    if (listen) { const [s, a] = listen.dataset.listen.split(':').map(Number); return playRange(s, a, surah(s)[3], true); }
    const asked = e.target.closest('[data-tafsir]');
    if (asked) return openTafsir(...asked.dataset.tafsir.split(':').map(Number));
    if (practice) { // tap an orange word to see what was heard; otherwise uncover/cover
      const t = e.target.closest('[data-v]');
      if (!t || String(getSelection())) return;
      const w = passageWords().find(x => x.n === t);
      if (w && !inspectPracticedWord(w)) togglePracticedWord(w);
      return;
    }
    if (String(getSelection())) return;
    const alone = document.body.classList.contains('chrome-hidden'), t = verseAt(e);
    // reading only: a tap shows or hides the menus. With the tafsir, in full screen: the top and the bottom of the screen, or beside the verses.
    if (prefs.readCtx === 'read' || (alone && (!t || e.clientY < EDGE || e.clientY > innerHeight - EDGE))) return toggleChrome();
    if (!t) return;
    const [s, a] = t.dataset.v.split(':').map(Number);
    openTafsir(s, a);
  });
  let hovered = '';
  const hover = k => {
    if (k === hovered) return; hovered = k;
    leafWrap.querySelectorAll('.hv').forEach(n => n.classList.remove('hv'));
    if (k) leafWrap.querySelectorAll(`[data-v="${k}"]`).forEach(n => n.classList.add('hv'));
  };
  leafWrap.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !practice && prefs.readCtx !== 'read') hover(e.target.closest('[data-v]')?.dataset.v || ''); });
  leafWrap.addEventListener('pointerleave', () => hover(''));

  // swiping rightwards turns to the next page, as in an Arabic book
  let start = null;
  stage.addEventListener('touchstart', e => { start = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start[0], dy = e.changedTouches[0].clientY - start[1];
    start = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2 && (window.visualViewport?.scale || 1) < 1.05) turn(dx > 0 ? 1 : -1);
  }, { passive: true });

  addEventListener('keydown', e => {
    if (e.target.closest('input,select,textarea') || document.body.dataset.screen !== 'read' || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') turn(1);
    else if (e.key === 'ArrowRight') turn(-1);
    else if (e.key === 'Escape' && practice) stopPractice();
    else if (e.key === 'Escape' && !$('tafsir').hidden) closeTafsir();
    else if (e.key === 'Escape' && document.body.classList.contains('chrome-hidden')) toggleChrome();
    else if (e.key === 'Backspace' && practice) { e.preventDefault(); hideLast(); }
    else if (e.key === ' ' && practice && !e.target.closest('button')) { e.preventDefault(); reveal(false); }
  });
  wireMemo();
  wireTips();

  $('setBtn').onclick = $('homeSet').onclick = () => $('setDlg').showModal();
  document.addEventListener('touchstart', () => {}, { passive: true }); // iPhone: buttons react to the finger only with this
  wireSheets();
  wirePicker();
  wireTheme();
  pushDown(document.querySelector('#tafsir .top'), $('tafsir'), closeTafsir);
  $('tafsir').onclick = e => { if (e.target === $('tafsir')) closeTafsir(); }; // beside the sheet
  let frame = 0;
  new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); }).observe(stage);
  addEventListener('hashchange', () => { const m = location.hash.match(/^#page-(\d+)$/); if (m && +m[1] !== page) { stopPractice(null); show(+m[1]); } });
}

function wireBackup() {
  const text = $('backupText'), msg = $('backupMsg'), load = $('backupLoad');
  $('backupMake').onclick = () => { text.value = makeBackup(); text.select(); msg.textContent = 'Copiez ce texte et gardez-le en lieu sûr.'; };
  $('backupCopy').onclick = () => {
    if (!text.value) $('backupMake').onclick();
    navigator.clipboard.writeText(text.value).then(() => { msg.textContent = 'Copié.'; }, () => { text.select(); msg.textContent = 'Sélectionné : utilisez « Copier » de votre appareil.'; });
  };
  text.oninput = () => { delete load.dataset.sure; load.textContent = 'Restaurer ce texte'; };
  load.onclick = async () => {
    if (!load.dataset.sure) { load.dataset.sure = '1'; load.textContent = 'Confirmer : remplacer mes données'; return; }
    text.oninput();
    try { await restoreBackup(text.value); location.reload(); }
    catch (e) { console.warn(e); msg.textContent = 'Ce texte n’est pas une sauvegarde valide. Rien n’a été modifié.'; }
  };
}

// The opening screen leaves once the first screen is whole, fonts and card included, and never waits long for them.
async function lift(reminded) {
  const splash = $('splash'), first = document.body.dataset.screen === 'lang';
  const ready = Promise.race([Promise.all([cardReady, document.fonts.ready]), new Promise(r => { setTimeout(r, 700); })]);
  // whole the first time, short afterwards; none when a reminder opened the app, or when the data could not be read
  if (first || (document.body.dataset.screen === 'home' && !reminded.now)) await playIntro(splash, { short: !first, skip: reminded.tap });
  if (!first) await ready;
  splash.classList.add('gone');
  setTimeout(() => splash.remove(), 600);
}

async function boot() {
  const reminded = { now: false };
  let tapped = id => { reminded.id = id; }; // until the screens are ready
  reminded.tap = openedByReminder(id => tapped(id)).then(() => { reminded.now = true; });
  try {
    await Promise.all([loadPrefs(), loadHifz(), loadJourney()]);
    applyTheme();
    await loadCore();
    if (!core.tr.some(t => t.id === prefs.tr)) prefs.tr = 'fr1';
    if (!core.tf.some(t => t.id === prefs.tf)) prefs.tf = String(prefs.tf).endsWith('-en') ? 'mukhtasar-en' : 'mukhtasar-fr'; // one that is no longer in the app
    if (prefs.lang === 'en' && !prefs.tr.startsWith('en')) prefs.tr = 'en1';
    if (prefs.lang === 'fr' && !prefs.tr.startsWith('fr')) prefs.tr = 'fr1';
    if (prefs.lang === 'ar') { prefs.showPh = false; prefs.showTr = false; }
    prefs.marks = (Array.isArray(prefs.marks) ? prefs.marks : []).filter(p => p >= 1 && p <= 604);
    prefs.verseMarks = (Array.isArray(prefs.verseMarks) ? prefs.verseMarks : []).filter(k => /^\d{1,3}:\d{1,3}$/.test(k));
    const m = location.hash.match(/^#page-(\d+)$/);
    setPage(m ? +m[1] : prefs.page);
    wire();
    wireNav();
    wireListen();
    wireToday();
    wirePrayer();
    if (import.meta.env.MODE !== 'coran') (await import('./more.js')).wireMore();
    wireHome();
    wireBackup();
    wireNative();
    syncStudyMode();
    redraw();
    tapped = openReminder;
    openReminder(reminded.id);
  } catch (e) {
    console.error(e);
    stage.dataset.mode = 'page';
    fail(leafWrap, () => { clearCache(); location.reload(); });
  }
  lift(reminded);
}
boot();
