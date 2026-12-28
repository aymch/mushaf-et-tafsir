// Files fetched once, then kept on the device (IndexedDB): each kind has its own base, with one store.
export function keeper(name, box) {
  let db = null;
  const open = () => (db ||= new Promise((done, fail) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(box);
    r.onsuccess = () => done(r.result); r.onerror = () => { db = null; fail(r.error); };
  }));
  return async (mode, run) => {
    const s = (await open()).transaction(box, mode).objectStore(box);
    return new Promise((done, fail) => { const r = run(s); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
  };
}
