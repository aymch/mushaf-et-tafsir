// The long tafsirs in the Android and iPhone apps: read from the web version of the app, then kept on the device.
import { Capacitor } from '@capacitor/core';
import { keeper } from '../kept.js';
import { ONLINE } from '../tafsirs.js';

const SITE = 'https://aymch.github.io/mushaf-et-tafsir/';
const store = keeper('tafsirs', 'parts');
export const isOnline = id => Capacitor.isNativePlatform() && id in ONLINE;
export const megabytes = id => ONLINE[id];

export const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
export async function unzip(data) {
  return JSON.parse(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
/** Part n of a tafsir. `start`: where it begins (surah * 1000 + verse) for this version of the app. */
export async function part(id, n, start) {
  const key = `${id}/${n}`, right = list => list[0][0] * 1000 + list[0][1] === start;
  const have = await store('readonly', s => s.get(key)).catch(() => null);
  if (have) { const list = await unzip(have).catch(() => null); if (list && right(list)) return list; }
  const r = await fetch(`${SITE}data/f/${key}.json`, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = bytes((await r.json()).z), list = await unzip(data);
  if (!right(list)) throw new Error(`${key}: cut elsewhere`); // the site has a newer cut than this app: never a wrong verse
  await store('readwrite', s => s.put(data, key)).catch(e => console.warn('not kept', e)); // storage full or refused: shown all the same
  return list;
}
const missing = async (id, starts) => {
  const have = new Set(await store('readonly', s => s.getAllKeys()));
  return starts.map((_, n) => n).filter(n => !have.has(`${id}/${n}`));
};
export const isKept = (id, starts) => missing(id, starts).then(l => !l.length).catch(() => true);
const keeping = new Map();
/** Fetches the parts still missing, to read this tafsir without a connection. */
export function keepWhole(id, starts, progress) {
  if (!keeping.has(id)) keeping.set(id, (async () => {
    const left = await missing(id, starts); let n = starts.length - left.length, failed = null;
    await Promise.all([1, 2, 3].map(async () => {
      while (left.length && !failed) { const k = left.shift(); try { await part(id, k, starts[k]); progress(++n / starts.length); } catch (e) { failed = e; } }
    }));
    if (failed) throw failed;
  })().finally(() => keeping.delete(id)));
  return keeping.get(id);
}
