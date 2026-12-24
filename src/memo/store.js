// Memorised passages, saved on the device.
// To synchronise between devices later, plug the remote store into loadHifz() and store().
import { read, write } from '../storage.js';
import { surah } from '../data.js';
import { refreshMemo } from './dashboard.js';

const KEY = 'mushaf-hifz-v1';
export const hifz = { items: {} };
export async function loadHifz() { hifz.items = (await read(KEY, {})).items || {}; }

export const valid = r => r && Number.isInteger(r.s) && r.s >= 1 && r.s <= 114 && Number.isInteger(r.a) && Number.isInteger(r.b) &&
  r.a >= 1 && r.a <= r.b && r.b <= surah(r.s)[3] && Number.isInteger(r.lvl) && /^\d{4}-\d\d-\d\d$/.test(r.due) &&
  [r.ok, r.hes].every(l => l === undefined || (Array.isArray(l) && l.every(a => Number.isInteger(a) && a >= r.a && a <= r.b))) &&
  (r.by === undefined || /^\d{4}-\d\d-\d\d$/.test(r.by));

export function store(id, rec) {
  if (rec) hifz.items[id] = rec; else delete hifz.items[id];
  saveHifz();
  refreshMemo();
}
export const saveHifz = () => write(KEY, hifz);
