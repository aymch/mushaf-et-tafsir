// Whisper always analyses 30 s of sound, padded with silence, which makes a 1 s phrase as slow as a
// 30 s one. Only the encoder's table of positions imposes that length, so its first rows are kept and
// the rest dropped. Weights are otherwise untouched. Works on the ONNX (protobuf) bytes, in memory.
const ROWS = 1500, FRAMES = 3000;

function readInt(b, o) {
  let v = 0, m = 1, c;
  do { c = b[o++]; v += (c & 127) * m; m *= 128; } while (c & 128);
  return [v, o];
}
function int(v) {
  const out = [];
  do { let c = v % 128; v = Math.floor(v / 128); if (v) c |= 128; out.push(c); } while (v);
  return Uint8Array.from(out);
}
function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const block = (id, body) => [int(id * 8 + 2), int(body.length), body];

// top-level fields of a message: `value` for integers, `body`..`end` for the others
function fields(b, o, end) {
  const out = [];
  while (o < end) {
    const f = { start: o };
    let key, len;
    [key, o] = readInt(b, o);
    f.id = Math.floor(key / 8);
    const wire = key & 7;
    if (wire === 0) [f.value, o] = readInt(b, o);
    else {
      if (wire === 2) [len, o] = readInt(b, o); else len = wire === 1 ? 8 : 4;
      f.body = o; o += len;
    }
    f.end = o;
    out.push(f);
  }
  return out;
}

// Returns the model for windows of `rows` × 20 ms, or the same bytes when it is not that encoder.
export function shrinkEncoder(source, rows) {
  if (rows < 128 || rows >= ROWS) return source; // below 128 the sizes would not fit in place
  const graph = fields(source, 0, source.length).find(f => f.id === 7 && f.body !== undefined);
  if (!graph) return source;
  const parts = fields(source, graph.body, graph.end);
  let table = null;
  for (const p of parts) {
    if (p.id !== 5) continue; // initializers
    // its name depends on the export, its shape does not: 1500 × width, in 32-bit numbers
    const t = fields(source, p.body, p.end), raw = t.find(f => f.id === 9), dims = t.filter(f => f.id === 1).map(f => f.value);
    if (raw && dims.length === 2 && dims[0] === ROWS && raw.end - raw.body === ROWS * dims[1] * 4) { table = { p, t, raw }; break; }
  }
  if (!table) return source;
  const rowBytes = (table.raw.end - table.raw.body) / ROWS;

  const b = source.slice();
  // declared sizes: value > type > tensor > shape > dimension; old and new numbers take two bytes each
  const resize = (o, end, path) => {
    for (const f of fields(b, o, end)) {
      if (path.length) { if (f.id === path[0] && f.body !== undefined) resize(f.body, f.end, path.slice(1)); }
      else if (f.id === 1 && (f.value === FRAMES || f.value === ROWS)) b.set(int(f.value === FRAMES ? rows * 2 : rows), f.start + 1);
    }
  };
  for (const p of parts) if (p.id >= 11 && p.id <= 13) resize(p.body, p.end, [2, 1, 2, 1]);

  const cut = f => b.subarray(f.start, f.end);
  const tensor = join([
    Uint8Array.of(8), int(rows), Uint8Array.of(8), int(rowBytes / 4),
    ...table.t.filter(f => f.id !== 1 && f.id !== 9).map(cut),
    ...block(9, b.subarray(table.raw.body, table.raw.body + rows * rowBytes)),
  ]);
  const body = join(parts.flatMap(p => (p === table.p ? block(5, tensor) : [cut(p)])));
  return join([b.subarray(0, graph.start), ...block(7, body), b.subarray(graph.end)]);
}
