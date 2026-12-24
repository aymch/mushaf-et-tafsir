// The content of a sound file: from the device, or from the network. In the apps the request is made by the
// system, since islamic.network does not let a web page read its files.
import { Capacitor, CapacitorHttp } from '@capacitor/core';

const kept = new Map(), KEEP = 6; // the last ones, for repeats and steps back

async function read(url, local) {
  if (local || !Capacitor.isNativePlatform()) {
    const r = await fetch(url);
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    return r.arrayBuffer();
  }
  const r = await CapacitorHttp.get({ url, responseType: 'arraybuffer', connectTimeout: 15000, readTimeout: 30000 });
  if (r.status !== 200) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  return (await fetch(`data:audio/mpeg;base64,${r.data}`)).arrayBuffer();
}
export async function soundBytes(url, local = false) {
  let data = kept.get(url);
  if (!data) data = await read(url, local);
  if (!data.byteLength) throw new Error('empty file');
  kept.delete(url); kept.set(url, data);
  if (kept.size > KEEP) kept.delete(kept.keys().next().value);
  return data;
}
