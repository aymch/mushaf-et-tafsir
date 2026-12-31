// After the web files have been copied into the Android app: the data, the engine of the recitation and the large lists are
// packed again with Brotli, about a quarter smaller than in an ordinary app file. PackedFiles.java unpacks them as the page asks
// for them: the app reads the same bytes. Run by Capacitor itself (package.json, capacitor:copy:after); dist is not touched.
// Left as they are: all that the app reads to open and to show the Quran (the program, the pages, the first translations, the timings of the
// reciter), so that it opens as fast as before; and the fonts and the speech model, which would gain nothing.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { brotliCompress, brotliDecompressSync, constants, gunzipSync } from 'node:zlib';
import { promisify } from 'node:util';

const packed = path => /^(data\/(t|f)\/.+\.json|data\/ph\.json|assets\/.+\.(js|wasm))$/.test(path) && !/^(assets\/((index|more|web)-|mp3q\.)|data\/t\/(fr1|en1)\.)/.test(path);
/** The tafsirs are already zipped inside their file, as text: plain, they take less room once packed. */
const plain = (path, bytes) => (path.startsWith('data/f/') ? gunzipSync(Buffer.from(JSON.parse(bytes).z, 'base64')) : bytes);

export async function pack(folder) {
  const compress = promisify(brotliCompress), files = readdirSync(folder, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(packed);
  const size = f => readFileSync(`${folder}/${f}`).length, queue = files.map(f => [size(f), f]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  let before = 0, after = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let f; (f = queue.shift());) {
      const old = readFileSync(`${folder}/${f}`), bytes = plain(f, old), { BROTLI_PARAM_QUALITY: q, BROTLI_PARAM_LGWIN: w, BROTLI_PARAM_SIZE_HINT: n } = constants;
      const small = await compress(bytes, { params: { [q]: 11, [w]: 24, [n]: bytes.length } });
      if (!brotliDecompressSync(small).equals(bytes)) throw new Error(`${f}: not the same once unpacked`);
      writeFileSync(`${folder}/${f}.br`, small); rmSync(`${folder}/${f}`);
      before += old.length; after += small.length;
    }
  }));
  return { files: files.length, before, after };
}

if (process.env.CAPACITOR_PLATFORM_NAME === 'android') {
  const { files, before, after } = await pack(`${process.env.CAPACITOR_ROOT_DIR}/android/app/src/main/assets/public`);
  if (!files) throw new Error('nothing packed: the files of the app have moved');
  console.log(`packed: ${files} files, ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`);
}
