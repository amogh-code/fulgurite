// How much glass can be left in each room at all? A search with nothing better to do tries to
// find out, and its best attempts become the 100 on each room's scale. Also scores a metronome
// (never surprises) and a coin (never means it).
//   node tools/ceiling.mjs bell 60     room, seconds
import fs from 'node:fs';
import { createLineReader } from '../src/engine/line.js';
import { createGridReader } from '../src/engine/grid.js';
import { createWords } from '../src/engine/words.js';
import { createAtlas, lcg } from '../src/engine/law.js';

const data = f => fs.readFileSync(new URL('../data/' + f, import.meta.url));
const [, , room = 'sand', seconds = '20', seed = '1'] = process.argv;
const r = lcg(+seed), int = n => Math.floor(r() * n), bits = p => -Math.log2(p), sum = a => a.reduce((x, y) => x + y, 0);

const rooms = {
  bell() {
    const reader = createLineReader(JSON.parse(data('tunes.json')), 8), n = 64;
    const motif = () => Array.from({ length: 8 }, () => int(8));
    const make = () => { const out = []; while (out.length < n) { const m = motif(), k = int(3); out.push(...m, ...(k === 0 ? m : k === 1 ? m.map(v => 7 - v) : m.slice().reverse())); } return out.slice(0, n); };
    return {
      make,
      nudge(a) { const b = a.slice(); if (r() < 0.5) b[int(n)] = int(8); else { const len = 2 + int(8), i = int(n - len), j = int(n - len), k = int(3); for (let q = 0; q < len; q++) b[j + q] = k === 0 ? a[i + q] : k === 1 ? 7 - a[i + q] : a[i + len - 1 - q]; } return b; },
      read: a => { const { strike, smoke } = reader.read(a); return [sum(strike), sum(strike) - sum(smoke)]; },
      metronome: () => new Array(n).fill(3), coin: () => Array.from({ length: n }, () => int(8)),
    };
  },
  window: () => glazing(7), mirror: () => glazing(6),
  lens() {
    const b = data('words.bin'), W = createWords(data('words.txt').toString().split('\n'), b.buffer.slice(b.byteOffset, b.byteOffset + b.length), {});
    const common = [...Array(6000).keys()], any = () => common[int(common.length)], first = W.find('glass');
    const read = a => { let strike = 0, glass = 0; for (let k = 0; k < 3; k++) { const [x, y, f] = a.slice(k * 3, k * 3 + 3), w = k ? a[k * 3 - 1] : first, set = [w, x, y], next = k < 2 ? a[k * 3 + 5] : null; const s = [W.ahead(x, [w]), W.ahead(y, [w, x]), W.ahead(f, set)], q = [W.back(x, f), W.back(y, f), next === null ? W.back(f, first) : W.back(f, next)]; strike += sum(s); glass += sum(s.map((v, i) => Math.max(0, v - q[i]))); } return { strike, glass }; };
    return { make: () => Array.from({ length: 9 }, any), nudge(a) { const b = a.slice(), i = int(9); if (r() < 0.6 && i % 3 < 2) { const near = W.hold([b[i - i % 3 + 2]], 40); b[i] = near[int(near.length)].word; } else b[i] = any(); return new Set([...b, first]).size === 10 ? b : a; }, read: a => { const v = read(a); return [v.strike, v.glass]; }, metronome: () => null, coin: () => Array.from({ length: 9 }, any) };
  },
  sand() {
    const A = createAtlas(JSON.parse(data('atlas.json'))), any = () => { let u = r(); for (let i = 0; i < 24; i++) if ((u -= A.worlds[i].share) < 0) return i; return 0; };
    return { make: () => Array.from({ length: 8 }, () => int(24)), nudge(a) { const b = a.slice(); b[int(8)] = r() < 0.5 ? b[int(8)] : int(24); return b; }, read: a => { const s = a.map((w, t) => bits(A.ahead(a.slice(0, t))[w])); return [sum(s), sum(s) - sum(a.map((w, t) => bits(A.back(a, t)[w])))]; }, metronome: () => new Array(8).fill(0), coin: () => Array.from({ length: 8 }, any) };
  },
};
function glazing(N) {
  const reader = createGridReader(N, 5), cells = N * N, order = [...Array(cells).keys()];
  const make = () => { const b = new Array(cells), swap = [0, 1, 2, 3, 4].sort(() => r() - 0.5), k = int(3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) b[y * N + x] = x <= (N - 1) / 2 ? int(5) : k === 2 ? b[y * N + N - 1 - x] : swap[b[y * N + N - 1 - x]]; return b; };
  const read = b => { const part = new Array(cells).fill(-1); let g = 0; for (const i of order) { g += bits(reader.predict(part, i)[b[i]]); part[i] = b[i]; } const s = g; for (const i of order) g -= bits(reader.predict(b, i)[b[i]]); return [s, g]; };
  return { make, nudge(a) { const b = a.slice(); const n = 1 + int(3); for (let k = 0; k < n; k++) b[int(cells)] = r() < 0.5 ? int(5) : b[int(cells)]; return b; }, read, metronome: () => new Array(cells).fill(0), coin: () => Array.from({ length: cells }, () => int(5)) };
}

const game = rooms[room](), end = Date.now() + seconds * 1000, glass = a => game.read(a)[1];
const average = f => { const v = Array.from({ length: 12 }, () => game.read(f())); return [0, 1].map(i => +(sum(v.map(x => x[i])) / 12).toFixed(1)); };
const still = game.metronome(), low = { metronome: still ? game.read(still).map(v => +v.toFixed(1)) : [0, 0], coin: average(game.coin) };
let best = null, top = -Infinity, tries = 0;
while (Date.now() < end) {
  // Restart from the best of a few fresh starts, then cool down from there.
  let now = null, g = -Infinity;
  for (let k = 0; k < 12; k++) { const a = game.make(), v = glass(a); tries++; if (v > g) { g = v; now = a; } }
  const span = Math.min(end - Date.now(), seconds * 340), t0 = Date.now();
  while (Date.now() - t0 < span) {
    const heat = 1.6 * (1 - (Date.now() - t0) / span) ** 2 + 0.02, a = game.nudge(now), v = glass(a);
    tries++;
    if (v > g || r() < Math.exp((v - g) / heat)) { now = a; g = v; }
    if (g > top) { top = g; best = now.slice(); }
  }
}
console.log(JSON.stringify({ room, ceiling: +top.toFixed(1), ...low, tries, best }));
