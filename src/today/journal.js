// Personal notes attached to a verse. They never leave the device.
import { $, el } from '../dom.js';
import { surah } from '../data.js';
import { day, niceDay } from '../memo/dashboard.js';
import { journey, saveJourney } from './store.js';

export const getNote = (s, a) => journey.notes[`${s}:${a}`]?.text || '';
export function setNote(s, a, text) {
  const k = `${s}:${a}`;
  if (text.trim()) {
    if (journey.notes[k]?.text !== text) journey.notes[k] = { text, date: day() };
  } else delete journey.notes[k];
  saveJourney();
}

let editing = null, after = () => {};
export function openNote(s, a, onClose = () => {}) {
  editing = [s, a]; after = onClose;
  $('noteTitle').textContent = `Ma note · ${surah(s)[1]} ${s}:${a}`;
  $('noteText').value = getNote(s, a);
  $('noteDlg').showModal();
}
export function wireNote() {
  // saved when the dialog closes, however it is closed
  $('noteDlg').addEventListener('close', () => { if (editing) { setNote(...editing, $('noteText').value); editing = null; after(); } });
}

export function noteList(onOpen) {
  const entries = Object.entries(journey.notes).sort((x, y) => y[1].date.localeCompare(x[1].date));
  if (!entries.length) return [el('p', 'hint', 'Aucune note. Écris une réflexion à la fin du parcours du jour, ou avec « Ma note » dans le tafsir d’un verset.')];
  return entries.map(([k, n]) => {
    const [s, a] = k.split(':').map(Number);
    const row = el('div', 'note-row'), body = el('p', '', n.text), head = el('div', 'row');
    const read = el('button', '', 'Verset'), edit = el('button', '', 'Modifier');
    read.onclick = () => onOpen(s, a);
    edit.onclick = () => openNote(s, a, () => document.dispatchEvent(new Event('journal')));
    head.append(el('b', '', `${surah(s)[1]} ${k}`), el('small', '', niceDay(n.date)), read, edit);
    row.append(head, body);
    return row;
  });
}
