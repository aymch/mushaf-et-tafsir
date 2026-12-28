// A small font in colours made for the tests: the characters of the coloured pages (U+FC41 to U+FEFF) are all the same letter,
// a square in two pieces, one in ink and one green. The second piece is wider than the letter, as a few are in the real fonts.
import { deflateSync } from 'node:zlib';

const u16 = (...l) => { const b = Buffer.alloc(l.length * 2); l.forEach((x, i) => b.writeUInt16BE(x & 0xFFFF, i * 2)); return b; };
const u32 = (...l) => { const b = Buffer.alloc(l.length * 4); l.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4)); return b; };
const square = (x0, x1) => Buffer.concat([u16(1, x0, 0, x1, 700, 3, 0), Buffer.from([1, 1, 1, 1]), u16(x0, 0, x1 - x0, 0, 0, 700, 0, -700), Buffer.alloc(2)]);
export const FIRST = 0xFC41, LAST = 0xFEFF;

function colourWoff() {
  const glyphs = [Buffer.alloc(0), square(0, 300), square(0, 150), square(150, 300)], at = [0];
  for (const g of glyphs) at.push(at.at(-1) + g.length);
  const n = LAST - FIRST + 1, cmap = Buffer.concat([u16(4, 32 + n * 2, 0, 4, 4, 1, 0, LAST, 0xFFFF, 0, FIRST, 0xFFFF, 0, 1, 4, 0), u16(...Array(n).fill(1))]);
  const names = Buffer.from('Test', 'utf16le').swap16();
  const tables = {
    'OS/2': Buffer.concat([u16(4, 300, 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0), Buffer.alloc(10), u32(0, 0, 0, 0), Buffer.from('TEST'), u16(64, FIRST, LAST, 800, -200, 0, 1000, 200), u32(1, 0), u16(500, 700, 0, 32, 1)]),
    COLR: Buffer.concat([u16(0, 1), u32(14, 20), u16(2), u16(1, 0, 2), u16(2, 0, 3, 6)]),
    CPAL: Buffer.concat([u16(0, 16, 2, 32), u32(16), u16(0, 16), ...[[0x00, 0xb0, 0x09], [0x5d, 0xb5, 0x26]].flatMap(c => Array.from({ length: 16 }, (_, i) => Buffer.from([...(i === 6 ? c : [0, 0, 0]), 255])))]),
    cmap: Buffer.concat([u16(0, 1, 3, 1), u32(12), cmap]),
    glyf: Buffer.concat(glyphs),
    head: Buffer.concat([u32(0x00010000, 0x00010000, 0, 0x5F0F3CF5), u16(0, 1000), Buffer.alloc(16), u16(0, 0, 300, 700, 0, 8, 2, 0, 0)]),
    hhea: Buffer.concat([u32(0x00010000), u16(800, -200, 0, 400, 0, 0, 300, 1, 0, 0, 0, 0, 0, 0, 0, 4)]),
    hmtx: u16(300, 0, 300, 0, 300, 0, 400, 150),
    loca: u16(...at.map(x => x / 2)),
    maxp: Buffer.concat([u32(0x00010000), u16(4, 4, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)]),
    name: Buffer.concat([u16(0, 4, 54), ...[1, 2, 4, 6].map(id => u16(3, 1, 0x409, id, names.length, 0)), names]),
    post: Buffer.concat([u32(0x00030000, 0), u16(0, 0), u32(0, 0, 0, 0, 0)]),
  };
  const list = Object.entries(tables), parts = [], rows = [];
  let where = 44 + list.length * 20;
  for (const [tag, raw] of list) {
    const small = deflateSync(raw), data = small.length < raw.length ? small : raw;
    rows.push(Buffer.from(tag), u32(where, data.length, raw.length, 0));
    parts.push(data, Buffer.alloc(-data.length & 3)); where += data.length + (-data.length & 3);
  }
  return Buffer.concat([Buffer.from('wOFF'), u32(0x00010000, where), u16(list.length, 0), u32(12 + list.length * 16), u16(1, 0), u32(0, 0, 0, 0, 0), ...rows, ...parts]);
}
export const colourFont = colourWoff();
