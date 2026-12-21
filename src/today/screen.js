// The "Aujourd'hui" section.
import { $, el } from '../dom.js';
import { core, surah } from '../data.js';
import { day, openMemo } from '../memo/dashboard.js';
import { hifz, valid } from '../memo/store.js';
import { show } from '../reader/pages.js';
import { go } from '../reader/tafsir.js';
import { showScreen } from '../listen/screen.js';
import { journey, markActive, saveJourney } from './store.js';
import { addDays, streak, portion, khatmaToday, khatmaRead, PAGES } from './logic.js';
import { noteList, wireNote } from './journal.js';
import { startSession, wireSession } from './session.js';
import { canRemind, setReminder } from './reminder.js';

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

export function renderToday() {
  const today = day(), n = streak(journey.days, today);
  $('streak').textContent = plural(n, 'jour') + ' d’affilée';
  $('streakSub').textContent = journey.days.includes(today) ? 'C’est fait pour aujourd’hui.' : `Le parcours, un quiz, une révision ou la khatma suffit pour compter ce jour. Total : ${plural(journey.days.length, 'jour')}.`;
  const set = new Set(journey.days);
  $('dots').replaceChildren(...Array.from({ length: 14 }, (_, k) => {
    const d = addDays(today, k - 13), dot = el('i', set.has(d) ? 'on' : '', d.slice(8));
    dot.setAttribute('aria-label', `${d} : ${set.has(d) ? 'actif' : 'sans activité'}`);
    return dot;
  }));

  const p = portion(journey.path, surah(journey.path.s)[3]), done = journey.path.done === today;
  $('pathRange').textContent = `${surah(p.s)[1]}, ${p.b > p.a ? `versets ${p.a} à ${p.b}` : `verset ${p.a}`}`;
  $('pathState').textContent = done ? 'Parcours du jour terminé. Voici la suite si tu veux continuer.' : 'Écouter, comprendre, approfondir, se tester, réfléchir.';
  $('pathStart').textContent = done ? 'Faire la suite' : 'Commencer';
  $('pS').value = journey.path.s; $('pA').max = surah(journey.path.s)[3]; $('pA').value = journey.path.a; $('pN').value = journey.path.n;

  const due = Object.values(hifz.items).filter(r => valid(r) && r.due <= today).length;
  $('dueText').textContent = due ? `${plural(due, 'passage')} à réviser aujourd’hui.` : 'Aucune révision en attente.';

  const k = journey.khatma;
  $('khatmaNew').hidden = !!k; $('khatmaOn').hidden = !k;
  if (k) {
    const t = khatmaToday(k, today);
    $('khatmaBar').value = k.read;
    $('khatmaState').textContent = t.finished ? 'Khatma terminée : les 604 pages sont lues.'
      : `${k.read} pages lues sur ${PAGES} · ${t.late ? 'durée prévue dépassée' : `${plural(t.daysLeft, 'jour')} restant${t.daysLeft > 1 ? 's' : ''}`}`;
    $('khatmaDay').textContent = t.finished ? '' : t.done ? `Objectif du jour atteint (jusqu’à la page ${t.to}).` : `Aujourd’hui : pages ${t.from} à ${t.to}.`;
    $('khatmaDo').hidden = t.finished;
    $('khatmaPage').value = Math.max(t.to, k.read);
    $('khatmaRead').onclick = () => { showScreen('read'); show(Math.min(PAGES, Math.max(k.read + 1, 1))); };
  }
  $('notes').replaceChildren(...noteList((s, a) => { showScreen('read'); go(s, a); }));

  $('remindOn').checked = journey.reminder.on; $('remindAt').value = journey.reminder.time;
}

export function wireToday() {
  core.surahs.forEach((x, i) => { const o = el('option', '', `${i + 1}. ${x[1]}`); o.value = i + 1; $('pS').append(o); });
  wireNote(); wireSession();
  $('pathStart').onclick = startSession;
  const move = () => {
    const s = +$('pS').value, a = Math.min(surah(s)[3], Math.max(1, Math.round(+$('pA').value) || 1));
    Object.assign(journey.path, { s, a: s === journey.path.s ? a : 1, n: +$('pN').value, done: '' });
    saveJourney(); renderToday();
  };
  $('pS').onchange = $('pA').onchange = $('pN').onchange = move;
  $('dueOpen').onclick = () => { showScreen('read'); openMemo(); };

  $('khatmaStart').onclick = () => {
    journey.khatma = { start: day(), days: +$('khatmaDays').value, read: 0, base: null };
    saveJourney(); renderToday();
  };
  $('khatmaSave').onclick = () => {
    const page = Math.round(+$('khatmaPage').value);
    if (!(page >= 0 && page <= PAGES)) return;
    const more = page > journey.khatma.read;
    journey.khatma = khatmaRead(journey.khatma, page, day());
    if (more) markActive(); else saveJourney();
    renderToday();
  };
  const stop = $('khatmaStop');
  stop.onclick = () => {
    if (!stop.dataset.sure) { stop.dataset.sure = '1'; stop.textContent = 'Confirmer l’arrêt'; return; }
    delete stop.dataset.sure; stop.textContent = 'Arrêter la khatma';
    journey.khatma = null; saveJourney(); renderToday();
  };

  const remind = async () => {
    journey.reminder = { on: $('remindOn').checked, time: $('remindAt').value || '08:00' };
    try {
      if (journey.reminder.on && !(await setReminder(true, journey.reminder.time))) {
        journey.reminder.on = false;
        $('remindMsg').textContent = 'Autorise les notifications dans les réglages du téléphone.';
      } else if (!journey.reminder.on) await setReminder(false);
    } catch (e) { console.warn(e); journey.reminder.on = false; $('remindMsg').textContent = 'Le rappel n’a pas pu être programmé.'; }
    saveJourney(); renderToday();
  };
  $('remindOn').onchange = $('remindAt').onchange = remind;
  $('remindOn').disabled = $('remindAt').disabled = !canRemind();
  if (!canRemind()) $('remindMsg').textContent = 'Les rappels fonctionnent dans l’application Android ou iOS.';

  document.addEventListener('screen', e => { if (e.detail === 'today') renderToday(); });
  // whatever changes while a dialog is open is shown once it closes
  for (const id of ['pathDlg', 'memoDlg', 'noteDlg', 'quizDlg']) $(id).addEventListener('close', renderToday);
  document.addEventListener('journal', renderToday);
}
