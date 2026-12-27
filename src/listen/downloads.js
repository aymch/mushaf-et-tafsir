// Recitations kept on the device, one surah at a time for one reciter. No page elements here.
// The files themselves are the only record of what is downloaded: recitations/<reciter>/<surah>/<verse>.mp3
// (000.mp3 for the reciters who have one file for the whole surah).
// In the app only: islamic.network does not let a web page save its files.
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { surah, verseIndex } from '../data.js';
import { BITRATES, RENAMED, reciterUrl } from './reciters.js';

export const canDownload = Capacitor.isNativePlatform();
const ROOT = 'recitations';
// left out of the cloud backups; on Android by res/xml/backup_rules.xml
const directory = Capacitor.getPlatform() === 'ios' ? Directory.LibraryNoCloud : Directory.Data;
const AT_ONCE = 4;
const pad = n => String(n).padStart(3, '0');
const folder = (r, s) => `${ROOT}/${r.id}/${pad(s)}`;

const disk = new Map(); // "reciter/001" -> Map(verse -> bytes)
let base = '';
const jobs = []; // the first one is running
const failed = new Set();
const listeners = new Set();
export const onDownloads = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => fn());

const key = (r, s) => `${r.id}/${pad(s)}`;
const wanted = (r, s) => r.surahServer ? [0] : Array.from({ length: surah(s)[3] }, (_, i) => i + 1);
export const offered = (r, s) => !r.surahs || r.surahs.includes(s);

export async function loadDownloads() {
  if (!canDownload) return;
  const list = async path => { try { return (await Filesystem.readdir({ path, directory })).files; } catch { return []; } };
  base = Capacitor.convertFileSrc((await Filesystem.getUri({ path: ROOT, directory })).uri);
  const kept = await list(ROOT), old = kept.filter(r => Object.hasOwn(RENAMED, r.name));
  // files of a reciter now served otherwise: they can no longer be played, nor removed from the screen
  for (const r of old) Filesystem.rmdir({ path: `${ROOT}/${r.name}`, directory, recursive: true }).catch(e => console.warn('downloads', e));
  await Promise.all(kept.filter(r => !old.includes(r)).map(async r => Promise.all((await list(`${ROOT}/${r.name}`)).map(async s => {
    const files = (await list(`${ROOT}/${r.name}/${s.name}`)).filter(f => /^\d{3}\.mp3$/.test(f.name) && f.size > 0);
    if (files.length) disk.set(`${r.name}/${s.name}`, new Map(files.map(f => [parseInt(f.name, 10), f.size])));
  }))));
  emit();
}

// address of a verse on the device, or '' when it has to come from the network
export function localUrl(r, s, a) {
  const file = r.surahServer ? 0 : a;
  return disk.get(key(r, s))?.has(file) ? `${base}/${key(r, s)}/${pad(file)}.mp3` : '';
}

// status: none, partial, wait, run, done, error
export function downloadState(r, s) {
  const files = disk.get(key(r, s)), total = r.surahServer ? 1 : surah(s)[3], n = files?.size || 0;
  const job = jobs.find(j => j.key === key(r, s));
  let bytes = 0;
  files?.forEach(size => { bytes += size; });
  if (job) job.flying.forEach(f => { bytes += f.bytes; });
  const flying = job ? [...job.flying.values()].reduce((sum, f) => sum + (f.total > 0 ? Math.min(1, f.bytes / f.total) : 0), 0) : 0;
  const status = n >= total ? 'done' : job ? (job === jobs[0] ? 'run' : 'wait') : failed.has(key(r, s)) ? 'error' : n ? 'partial' : 'none';
  return { status, bytes, ratio: Math.min(1, (n + flying) / total) };
}
export function downloadedOf(r) {
  let count = 0, bytes = 0;
  for (let s = 1; s <= 114; s++) {
    if (!disk.has(key(r, s))) continue;
    const state = downloadState(r, s);
    bytes += state.bytes;
    if (state.status === 'done') count++;
  }
  return { count, bytes };
}

export function download(r, s) {
  if (!canDownload || !offered(r, s) || ['done', 'run', 'wait'].includes(downloadState(r, s).status)) return;
  failed.delete(key(r, s));
  jobs.push({ r, s, key: key(r, s), stopped: false, flying: new Map() });
  emit();
  if (jobs.length === 1) next();
}
// also cancels a download under way
export async function removeDownload(r, s) {
  const k = key(r, s), i = jobs.findIndex(j => j.key === k);
  if (i >= 0) {
    jobs[i].stopped = true;
    jobs.splice(i, 1);
    if (i === 0) next();
  }
  failed.delete(k); disk.delete(k);
  emit();
  await Filesystem.rmdir({ path: folder(r, s), directory, recursive: true }).catch(() => {});
}

async function next() {
  const job = jobs[0];
  if (!job) return;
  try { await run(job); }
  catch (e) { if (!job.stopped) { console.warn('download', e); failed.add(job.key); } job.stopped ||= true; }
  if (jobs[0] !== job) return; // removed meanwhile: the following one has already started
  jobs.shift();
  emit();
  next();
}

let count = 0;
async function fetchFile(job, a, kbps) {
  const { r, s } = job;
  const url = reciterUrl(r, kbps, verseIndex(s, a || 1) + 1, s, a || 1);
  // first in the cache, then moved: a download cut short never leaves half a verse in the folder
  const temp = `recitation-${Date.now()}-${++count}.mp3`, name = `${folder(r, s)}/${pad(a)}.mp3`;
  job.flying.set(url, { bytes: 0, total: 0 });
  try {
    await Filesystem.downloadFile({ url, path: temp, directory: Directory.Cache, progress: true, connectTimeout: 20000, readTimeout: 30000 });
    const { size } = await Filesystem.stat({ path: temp, directory: Directory.Cache });
    if (!size) throw new Error('empty file');
    if (job.stopped) throw new Error('stopped');
    await Filesystem.rename({ from: temp, to: name, directory: Directory.Cache, toDirectory: directory });
    if (job.stopped) { await Filesystem.deleteFile({ path: name, directory }).catch(() => {}); return; }
    if (!disk.has(job.key)) disk.set(job.key, new Map());
    disk.get(job.key).set(a, size);
  } catch (e) {
    Filesystem.deleteFile({ path: temp, directory: Directory.Cache }).catch(() => {});
    throw e;
  } finally { job.flying.delete(url); }
  emit();
}
async function run(job) {
  const { r, s } = job;
  const todo = wanted(r, s).filter(a => !disk.get(job.key)?.has(a));
  await Filesystem.mkdir({ path: folder(r, s), directory, recursive: true }).catch(() => {}); // already there
  // the first file tells which quality the server has
  const rates = r.surahServer ? r.kbps : [...new Set([...r.kbps, ...BITRATES])];
  let kbps = 0, error;
  for (const rate of rates) {
    if (job.stopped) return;
    try { await fetchFile(job, todo[0], rate); kbps = rate; break; } catch (e) { error = e; }
  }
  if (!kbps) throw error;
  todo.shift();
  const worker = async () => {
    while (todo.length && !job.stopped) {
      const a = todo.shift();
      try { await fetchFile(job, a, kbps); }
      catch (e) { if (job.stopped) return; await fetchFile(job, a, kbps).catch(() => { throw e; }); } // one more try
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
}

if (canDownload) {
  let painted = 0;
  Filesystem.addListener('progress', ({ url, bytes, contentLength }) => {
    const flying = jobs[0]?.flying;
    if (!flying?.has(url)) return;
    flying.set(url, { bytes, total: contentLength });
    if (Date.now() - painted > 250) { painted = Date.now(); emit(); }
  });
}
