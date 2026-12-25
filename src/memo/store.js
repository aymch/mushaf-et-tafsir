// Memorised passages, saved on the device.
// To synchronise between devices later, plug the remote store into loadHifz() and store().
import { read, write } from '../storage.js';
import { refreshMemo } from './dashboard.js';
import { exists, parts } from './passage.js';

const KEY = 'mushaf-hifz-v1';
export const hifz = { items: {} };
export async function loadHifz() { hifz.items = (await read(KEY, {})).items || {}; }

export const valid = r => r && exists(r) && Number.isInteger(r.lvl) && /^\d{4}-\d\d-\d\d$/.test(r.due) &&
  [r.ok, r.hes].every(l => l === undefined || (Array.isArray(l) && (!l.length || l.every(x => parts(r).includes(x))))) &&
  (r.by === undefined || /^\d{4}-\d\d-\d\d$/.test(r.by));

export function store(id, rec) {
  if (rec) hifz.items[id] = rec; else delete hifz.items[id];
  saveHifz();
  refreshMemo();
}
export const saveHifz = () => write(KEY, hifz);
