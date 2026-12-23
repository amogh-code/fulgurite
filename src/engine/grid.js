// Reads a window of coloured panes twice, the same way line.js reads notes.
// The library of reasons here: which colours this player favours, and every way one pane can
// answer another (beside it, across the middle, turned a quarter, repeated at a distance).
// For each relation the reader keeps a small table, "when that pane is a, this one is b", so
// it recognises colour swaps and cycles as readily as plain copies.

export const EMPTY = -1;

export function relations(N) {
  const m = N - 1, list = [];
  const add = (name, prior, map) => list.push({ name, prior, map });
  add('left mirrors right', 0.13, (x, y) => [m - x, y]);
  add('top mirrors bottom', 0.08, (x, y) => [x, m - y]);
  add('half turn', 0.07, (x, y) => [m - x, m - y]);
  add('diagonal mirror', 0.04, (x, y) => [y, x]);
  add('other diagonal mirror', 0.04, (x, y) => [m - y, m - x]);
  add('quarter turn', 0.03, (x, y) => [m - y, x]);
  add('quarter turn back', 0.03, (x, y) => [y, m - x]);
  // Neighbours and repeats. Each is looked at in both directions.
  const near = [[1, 0, 0.11], [0, 1, 0.11], [1, 1, 0.05], [1, -1, 0.05], [2, 0, 0.06], [0, 2, 0.06], [3, 0, 0.03], [0, 3, 0.03], [2, 2, 0.02], [2, -2, 0.02], [2, 1, 0.01], [1, 2, 0.01], [2, -1, 0.01], [1, -2, 0.01]];
  for (const [a, b, p] of near) {
    add(`repeats every ${a},${b}`, p / 2, (x, y) => [x - a, y - b]);
    add(`repeats every ${-a},${-b}`, p / 2, (x, y) => [x + a, y + b]);
  }
  return list;
}

export function createGridReader(N, K, habits = null) {
  const cells = N * N;
  const rel = relations(N).map(r => ({
    ...r,
    partner: Array.from({ length: cells }, (_, i) => {
      const [x, y] = r.map(i % N, Math.floor(i / N));
      const j = x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
      return j === i ? -1 : j;
    }),
  }));
  const SAME = 1.1, OTHER = 0.22;  // what a table expects before it has seen anything
  const taste = habits?.colours || new Array(K).fill(0);
  const prior = habits?.relations || rel.map(r => r.prior);
  const learnt = habits?.tables || null;

  // P(colour of pane t | board), never looking at pane t itself.
  function predict(board, t) {
    const c = new Array(K).fill(0);
    let known = 0;
    for (let i = 0; i < cells; i++) if (i !== t && board[i] >= 0) { c[board[i]]++; known++; }
    const q = normalise(c.map((v, k) => v + 0.7 + taste[k]));
    // What we would say with no relation at all: favourites, flattened a little.
    const base = q.map(v => 0.75 * v + 0.25 / K);
    const RELATE = 0.75;
    const out = base.map(v => v * (1 - RELATE));
    let mass = 1 - RELATE;

    for (let r = 0; r < rel.length; r++) {
      const { partner } = rel[r];
      const j = partner[t];
      if (j < 0 || board[j] < 0) continue;
      const a = board[j];
      // Evidence from every other pair of panes in this relation.
      const table = learnt ? Float64Array.from(learnt[r]) : new Float64Array(K * K);
      const row = new Float64Array(K);
      if (learnt) for (let k = 0; k < K; k++) for (let b = 0; b < K; b++) row[k] += table[k * K + b];
      let log = 0;
      const involution = partner[j] === t;
      for (let i = 0; i < cells; i++) {
        const p = partner[i];
        if (i === t || p < 0 || p === t || board[i] < 0 || board[p] < 0) continue;
        if (partner[p] === i && p < i) continue;  // count a mutual pair once
        const from = board[p], to = board[i];
        const guess = (table[from * K + to] + (from === to ? SAME : OTHER)) / (row[from] + SAME + OTHER * (K - 1));
        log += Math.log(guess / base[to]);
        table[from * K + to]++; row[from]++;
        if (partner[p] === i) { table[to * K + from]++; row[to]++; }
      }
      const w = RELATE * prior[r] * Math.exp(Math.max(-30, Math.min(30, log * 0.8)));
      mass += w;
      for (let b = 0; b < K; b++) out[b] += w * (table[a * K + b] + (a === b ? SAME : OTHER)) / (row[a] + SAME + OTHER * (K - 1));
    }
    return out.map(v => v / mass);
  }

  return { predict, relations: rel };
}

// What a finished window says about the person who glazed it: favourite colours, the relations
// they lean on, and how they answer one colour with another. Feeds the double in the last room.
export function habitsFrom(N, K, board, weight = 0.6) {
  const cells = N * N, rel = relations(N), count = new Array(K).fill(0);
  board.forEach(v => { if (v >= 0) count[v]++; });
  const base = normalise(count.map(v => v + 1));
  const tables = [], pull = rel.map(r => {
    const table = new Float64Array(K * K), row = new Float64Array(K);
    let log = 0;
    for (let i = 0; i < cells; i++) {
      const [x, y] = r.map(i % N, Math.floor(i / N));
      if (x < 0 || y < 0 || x >= N || y >= N || y * N + x === i) continue;
      const from = board[y * N + x], to = board[i];
      log += Math.log((table[from * K + to] + (from === to ? 1.1 : 0.22)) / (row[from] + 1.1 + 0.22 * (K - 1)) / base[to]);
      table[from * K + to]++;
      row[from]++;
    }
    tables.push(table.map(v => v * weight * 0.35));
    return r.prior * Math.exp(Math.max(-4, Math.min(4, log * 0.12)));
  });
  const fresh = rel.reduce((s, r) => s + r.prior, 0), sum = pull.reduce((a, b) => a + b, 0);
  return { colours: count.map(v => v * weight * 0.25), relations: pull.map((v, i) => 0.4 * rel[i].prior + 0.6 * v / sum * fresh), tables };
}

function normalise(p) {
  let s = 0;
  for (const v of p) s += v;
  return p.map(v => v / s);
}
