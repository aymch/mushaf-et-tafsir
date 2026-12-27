// Checks that every reciter answers on the recitation servers (first and last verse).
// Run: npm run check:audio
import { RECITERS, BITRATES, reciterUrl } from '../src/listen/reciters.js';

const exists = async url => {
  try { return (await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) })).ok; } catch { return false; }
};
let missing = 0;
for (const r of RECITERS) {
  const found = [];
  const rates = r.surahServer ? r.kbps : BITRATES;
  for (const kbps of rates) if (await exists(reciterUrl(r, kbps, 1, 1, 1)) && await exists(reciterUrl(r, kbps, 6236, 114, 6))) found.push(kbps);
  if (!found.length) missing++;
  const hint = found.length && !r.kbps.includes(found[0]) ? `  -> mettre kbps: [${found[0]}] dans reciters.js` : '';
  console.log(`${found.length ? 'OK   ' : 'ABSENT'} ${r.id.padEnd(28)} ${found.join(', ')}${hint}`);
}
process.exit(missing ? 1 : 0);
