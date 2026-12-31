// Before the web files are copied into the Android or iPhone app: takes out the long tafsirs, which the app reads from the
// web version (src/tafsirs.js), and the second copy of the menu fonts (.woff), for browsers older than those of these phones. Run by Capacitor itself (package.json, capacitor:copy:before), so it cannot be forgotten.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { ONLINE } from '../src/tafsirs.js';

for (const id of Object.keys(ONLINE)) {
  const folder = new URL(`../dist/data/f/${id}/`, import.meta.url);
  if (existsSync(folder)) { rmSync(folder, { recursive: true }); console.log('left out of the app:', id); }
}
const assets = new URL('../dist/assets/', import.meta.url), names = readdirSync(assets);
const font = f => f.replace(/-[\w-]{8}\.woff2?$/, ''); // its name without the mark added by the build
for (const f of names) if (f.endsWith('.woff') && names.some(x => x.endsWith('.woff2') && font(x) === font(f))) rmSync(new URL(f, assets));
