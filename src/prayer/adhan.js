// The adhan at the time of prayer, Android only: AdhanService.java plays it, screen off or app closed.
// The muezzin chosen is fetched once from the site that offers him (voices.js), then kept on the device. No page elements here.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { prefs } from '../state.js';
import { muezzinOf, voiceFor } from './voices.js';

export const canAdhan = Capacitor.getPlatform() === 'android';
const Adhan = registerPlugin('Adhan');
const FOLDER = 'adhan', directory = Directory.Data; // left out of the backups by res/xml/backup_rules.xml
export const fileOf = v => `${v.id}.mp3`;
const chosenVoices = () => prefs.adhan === 'off' ? [] : ['dhuhr', 'fajr'].map(key => voiceFor(muezzinOf(prefs.muezzin), key));

/** list: { at, title, body, stop, channel, reminders, file, end }, all those to come; empty: none. */
export const setAdhans = list => Adhan.set({ list });

export const keeping = { status: '', ratio: 0 }; // '', 'run', 'done' or 'error'
const tell = (status, ratio = 0) => { Object.assign(keeping, { status, ratio }); document.dispatchEvent(new Event('adhan')); };
let flying = null, listening = false, queue = Promise.resolve();

// A file that is not the one checked for the app is refused: another recording may have taken its place on the site.
const has = v => Filesystem.stat({ path: `${FOLDER}/${fileOf(v)}`, directory }).then(f => f.size === v.size, () => false);
async function fetchVoice(v, share) {
  const temp = `adhan-${Date.now()}.mp3`;
  flying = { url: v.url, share };
  try {
    await Filesystem.downloadFile({ url: v.url, path: temp, directory: Directory.Cache, progress: true, connectTimeout: 20000, readTimeout: 30000 });
    const { size } = await Filesystem.stat({ path: temp, directory: Directory.Cache });
    if (size !== v.size) throw new Error(`${v.id}: ${size} bytes instead of ${v.size}`);
    await Filesystem.deleteFile({ path: `${FOLDER}/${fileOf(v)}`, directory }).catch(() => {});
    await Filesystem.rename({ from: temp, to: `${FOLDER}/${fileOf(v)}`, directory: Directory.Cache, toDirectory: directory });
  } catch (e) {
    Filesystem.deleteFile({ path: temp, directory: Directory.Cache }).catch(() => {});
    throw e;
  } finally { flying = null; }
}
/** Fetches the voices chosen if they are missing, and removes the others. */
export function keepVoices() {
  if (!canAdhan) return queue;
  if (!listening) {
    listening = true;
    Filesystem.addListener('progress', ({ url, bytes, contentLength }) => { if (flying?.url === url && contentLength > 0) tell('run', flying.share(Math.min(1, bytes / contentLength))); });
  }
  queue = queue.then(async () => {
    const wanted = chosenVoices(), missing = [];
    const files = await Filesystem.readdir({ path: FOLDER, directory }).then(r => r.files, () => []);
    for (const f of files) if (!wanted.some(v => fileOf(v) === f.name)) await Filesystem.deleteFile({ path: `${FOLDER}/${f.name}`, directory }).catch(() => {});
    for (const v of wanted) if (!await has(v)) missing.push(v);
    if (missing.length) {
      tell('run');
      await Filesystem.mkdir({ path: FOLDER, directory, recursive: true }).catch(() => {}); // already there
      for (const [i, v] of missing.entries()) await fetchVoice(v, x => (i + x) / missing.length);
    }
    tell(wanted.length ? 'done' : '');
  }).catch(e => { console.warn('adhan', e); tell('error'); });
  return queue;
}
