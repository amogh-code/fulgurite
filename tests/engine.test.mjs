import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLineReader } from '../src/engine/line.js';
import { createGridReader } from '../src/engine/grid.js';
import { createWords } from '../src/engine/words.js';
import { createAtlas, lcg } from '../src/engine/law.js';

const data = f => fs.readFileSync(new URL('../data/' + f, import.meta.url)), sum = a => a.reduce((x, y) => x + y, 0);
const r = lcg(4), int = n => Math.floor(r() * n), one = p => assert.ok(Math.abs(sum(p) - 1) < 1e-3, `adds to ${sum(p)}`);

test('notes: a phrase that returns leaves more glass than noise or a metronome', () => {
  const R = createLineReader(JSON.parse(data('tunes.json')), 8), glass = l => { const { strike, smoke } = R.read(l); return sum(strike) - sum(smoke); };
  const m = Array.from({ length: 8 }, () => int(8)), noise = Array.from({ length: 64 }, () => int(8));
  one(R.ahead(noise)); one(R.back(noise, 20));
  const made = glass([...m, ...noise.slice(0, 24), ...m, ...noise.slice(24, 48)]);
  assert.ok(made > glass(noise) + 8);
  assert.ok(glass([...m, ...m, ...m.map(v => 7 - v), ...m, ...m, ...m, ...m.map(v => 7 - v), ...m]) > glass(new Array(64).fill(2)));
});

test('window: a mirrored window leaves more glass than a random one', () => {
  const N = 7, R = createGridReader(N, 5), glass = b => { const p = b.map(() => -1); let g = 0; b.forEach((v, i) => { const q = R.predict(p, i); one(q); g -= Math.log2(q[v]); p[i] = v; }); b.forEach((v, i) => { g += Math.log2(R.predict(b, i)[v]); }); return g; };
  const noise = Array.from({ length: 49 }, () => int(5)), mirror = noise.map((v, i) => { const x = i % N; return x < 4 ? v : noise[i - x + N - 1 - x]; });
  assert.ok(glass(mirror) > glass(noise) + 20);
});

test('words: a word that joins two strangers makes them less surprising', () => {
  const b = data('words.bin'), W = createWords(data('words.txt').toString().split('\n'), b.buffer.slice(b.byteOffset, b.byteOffset + b.length), JSON.parse(data('irregular.json')));
  const w = s => W.find(s);
  assert.equal(W.spell(w('toothbrushes')), 'toothbrush');
  assert.equal(w('qwrt'), -1);
  assert.ok(W.back(w('cinderella'), w('slipper')) + 6 < W.ahead(w('cinderella'), [w('glass')]));
  assert.ok(W.back(w('cinderella'), w('politician')) > W.back(w('cinderella'), w('slipper')));
});

test('laws: rare worlds you return to leave glass, wandering does not', () => {
  const A = createAtlas(JSON.parse(data('atlas.json'))), glass = l => sum(l.map((w, t) => Math.log2(A.back(l, t)[w]) - Math.log2(A.ahead(l.slice(0, t))[w])));
  one(A.ahead([])); one(A.back([1, 2, 3], 1));
  const wander = sum(Array.from({ length: 200 }, () => glass(Array.from({ length: 8 }, () => int(24))))) / 200;
  assert.ok(glass([20, 20, 21, 23, 21, 23, 21, 23]) > wander + 8, `wandering leaves ${wander}`);
});
