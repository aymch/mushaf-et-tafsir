// Personal notes attached to a verse, written from its tafsir. They never leave the device.
import { $ } from '../dom.js';
import { surahName } from '../data.js';
import { t } from '../i18n.js';
import { day } from '../memo/dashboard.js';
import { journey, saveJourney } from './store.js';

function setNote(s, a, text) {
  const k = `${s}:${a}`;
  if (text.trim()) {
    if (journey.notes[k]?.text !== text) journey.notes[k] = { text, date: day() };
  } else delete journey.notes[k];
  saveJourney();
}

let editing = null;
export function openNote(s, a) {
  editing = [s, a];
  $('noteTitle').textContent = `${t('myNote')} · ${surahName(s)} ${s}:${a}`;
  $('noteText').value = journey.notes[`${s}:${a}`]?.text || '';
  $('noteDlg').showModal();
}
export function wireNote() {
  // saved when the dialog closes, however it is closed
  $('noteDlg').addEventListener('close', () => { if (editing) { setNote(...editing, $('noteText').value); editing = null; } });
}
