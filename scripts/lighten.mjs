// Before the web files are copied into the Android or iPhone app: takes out the long tafsirs, which the app reads from the
// web version (src/tafsirs.js). Run by Capacitor itself (package.json, capacitor:copy:before), so it cannot be forgotten.
import { existsSync, rmSync } from 'node:fs';
import { ONLINE } from '../src/tafsirs.js';

for (const id of Object.keys(ONLINE)) {
  const folder = new URL(`../dist/data/f/${id}/`, import.meta.url);
  if (existsSync(folder)) { rmSync(folder, { recursive: true }); console.log('left out of the app:', id); }
}
