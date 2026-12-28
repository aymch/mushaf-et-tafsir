// A browser cannot draw the letters of a font in several colours any heavier, as it does those of the page. Each letter of such a font
// is made of pieces, one per colour: here every piece gets a character of its own. The drawings are not touched: only the table that
// leads from the characters to the drawings is written again, on the device. The page then lays the pieces one over the other.
const FIRST = 0xF0000; // private characters, for the pieces
const tagOf = (v, at) => String.fromCharCode(...new Uint8Array(v.buffer, v.byteOffset + at, 4));

async function tables(woff) {
  const v = new DataView(woff), out = new Map();
  if (tagOf(v, 0) !== 'wOFF') throw new Error('not a WOFF font');
  await Promise.all(Array.from({ length: v.getUint16(12) }, async (_, i) => {
    const at = 44 + i * 20, from = v.getUint32(at + 4), packed = v.getUint32(at + 8), size = v.getUint32(at + 12), part = woff.slice(from, from + packed);
    out.set(tagOf(v, at), packed < size ? await new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer() : part);
  }));
  return out;
}
// character -> drawing
function readCmap(v) {
  const map = new Map();
  for (let i = 0; i < v.getUint16(2); i++) {
    const at = v.getUint32(8 + i * 8), format = v.getUint16(at);
    if (format === 12) for (let g = 0; g < v.getUint32(at + 12); g++) {
      const [a, b, id] = [0, 4, 8].map(x => v.getUint32(at + 16 + g * 12 + x));
      for (let c = a; c <= b; c++) map.set(c, id + c - a);
    }
    if (format !== 4) continue;
    const n = v.getUint16(at + 6), ends = at + 14, starts = ends + n + 2, deltas = starts + n, offsets = deltas + n;
    for (let s = 0; s < n; s += 2) {
      const a = v.getUint16(starts + s), b = v.getUint16(ends + s), delta = v.getUint16(deltas + s), off = v.getUint16(offsets + s);
      for (let c = a; c <= b && c < 0xFFFF; c++) {
        const id = off ? v.getUint16(offsets + s + off + (c - a) * 2) : c;
        if (id || !off) map.set(c, (id + delta) & 0xFFFF);
      }
    }
  }
  return map;
}
function writeCmap(map) {
  const list = [...map].sort((a, b) => a[0] - b[0]), v = new DataView(new ArrayBuffer(28 + list.length * 12));
  [[2, 1], [4, 3], [6, 10], [12, 12]].forEach(([at, x]) => v.setUint16(at, x));
  [[8, 12], [16, 16 + list.length * 12], [24, list.length]].forEach(([at, x]) => v.setUint32(at, x));
  list.forEach(([c, id], i) => [c, c, id].forEach((x, k) => v.setUint32(28 + i * 12 + k * 4, x)));
  return v.buffer;
}
function build(parts) {
  const list = [...parts].sort((a, b) => (a[0] < b[0] ? -1 : 1)), n = list.length, pad = x => (x + 3) & ~3;
  const out = new Uint8Array(12 + n * 16 + list.reduce((s, [, b]) => s + pad(b.byteLength), 0)), v = new DataView(out.buffer), power = Math.floor(Math.log2(n));
  v.setUint32(0, 0x00010000); [n, 16 << power, power, (n - (1 << power)) * 16].forEach((x, i) => v.setUint16(4 + i * 2, x));
  let at = 12 + n * 16;
  list.forEach(([tag, b], i) => {
    const row = 12 + i * 16; let sum = 0;
    out.set(new Uint8Array(b), at);
    for (let k = 0; k < pad(b.byteLength); k += 4) sum = (sum + v.getUint32(at + k)) >>> 0;
    [...tag].forEach((c, k) => { out[row + k] = c.charCodeAt(0); });
    v.setUint32(row + 4, sum); v.setUint32(row + 8, at); v.setUint32(row + 12, b.byteLength);
    at += pad(b.byteLength);
  });
  return out.buffer;
}

const KEPT = ['OS/2', 'cvt ', 'fpgm', 'gasp', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post', 'prep'];
/** From a WOFF font in colours (COLR 0): { font, pieces: character -> [[character of the piece, number of its colour]], palettes: [[css colour]] }. */
export async function splitColours(woff) {
  const all = await tables(woff), view = tag => { const b = all.get(tag); if (!b) throw new Error(`no ${tag}`); return new DataView(b); };
  const colr = view('COLR'), cpal = view('CPAL'), cmap = readCmap(view('cmap')), hmtx = view('hmtx'), wide = view('hhea').getUint16(34);
  if (colr.getUint16(0) !== 0) throw new Error('another kind of colours');
  const base = colr.getUint32(4), layers = colr.getUint32(8), made = new Map(), pieces = new Map(), chars = new Map(cmap);
  for (let i = 0; i < colr.getUint16(2); i++) made.set(colr.getUint16(base + i * 6), [colr.getUint16(base + i * 6 + 2), colr.getUint16(base + i * 6 + 4)]);
  let next = FIRST;
  for (const [c, id] of cmap) {
    if (!made.has(id)) continue;
    const [first, n] = made.get(id);
    pieces.set(String.fromCodePoint(c), Array.from({ length: n }, (_, k) => {
      const at = layers + (first + k) * 4, piece = colr.getUint16(at);
      chars.set(next, piece);
      if (piece < wide && id < wide) hmtx.setUint16(piece * 4, hmtx.getUint16(id * 4)); // a few pieces are not as wide as their letter
      return [String.fromCodePoint(next++), colr.getUint16(at + 2)];
    }));
  }
  const colours = cpal.getUint16(2), start = cpal.getUint32(8), hex = x => x.toString(16).padStart(2, '0');
  const palettes = Array.from({ length: cpal.getUint16(4) }, (_, p) => Array.from({ length: colours }, (_, i) => {
    const at = start + (cpal.getUint16(12 + p * 2) + i) * 4;
    return '#' + [2, 1, 0].map(k => hex(cpal.getUint8(at + k))).join('');
  }));
  return { font: build([...KEPT.filter(t => all.has(t)).map(t => [t, all.get(t)]), ['cmap', writeCmap(chars)]]), pieces, palettes };
}
