// Reads a line of notes twice.
//   ahead(): what comes next, knowing only the past          -> the prophet
//   back():  why each note is there, knowing everything else -> the historian
// Both readers share one library of reasons: how folk tunes tend to move, which notes this
// player favours, and copies of other passages (as is, shifted, upside down, backwards).
// Only what they are allowed to see differs.

const SLIP = 0.04;      // chance that a copied note is altered
const CARRY = 0.86;     // chance that a copy goes on for one more note
const REACH = 12;       // furthest a match is followed, in notes
const COPY = 0.5;       // prior share given to "this is a copy of something"
const WAYS = [          // how passages get reused, and how often to expect it
  { back: false, flip: false, prior: 0.62 },
  { back: false, flip: true, prior: 0.14 },
  { back: true, flip: false, prior: 0.16 },
  { back: true, flip: true, prior: 0.08 },
];

export const bits = p => -Math.log2(p);

export function createLineReader(tunes, K = 8) {
  const { start, one, two } = tunes;

  // How tunes move, seen from the left only.
  function moveAhead(x, t) {
    if (t === 0) return start.slice();
    if (t === 1) return one[x[0]].slice();
    return two[x[t - 2]][x[t - 1]].slice();
  }

  // How tunes move, seen from both sides.
  function moveBack(x, t) {
    const p = moveAhead(x, t);
    const n = x.length;
    for (let v = 0; v < K; v++) {
      if (t + 1 < n) p[v] *= t > 0 ? two[x[t - 1]][v][x[t + 1]] : one[v][x[t + 1]];
      if (t + 2 < n) p[v] *= two[v][x[t + 1]][x[t + 2]];
    }
    return normalise(p);
  }

  // Which notes this player favours, leaving out note t.
  function habit(x, end, t) {
    const c = new Array(K).fill(0.6);
    for (let i = 0; i < end; i++) if (i !== t) c[x[i]]++;
    return normalise(c);
  }

  function predict(x, t, end) {
    const later = end > t + 1;
    const h = habit(x, end, t);
    const m = later ? moveBack(x, t) : moveAhead(x, t);
    const q = h.map((v, i) => 0.45 * v + 0.55 * m[i]);

    // How telling a match is: a common note matching by chance means little.
    const chance = i => 0.5 * h[x[i]] + 0.5 / 5;
    const out = q.map(v => v * (1 - COPY));
    let mass = 1 - COPY;
    const sources = Math.max(1, (later ? end : t) - 1);

    for (const way of WAYS) {
      const dir = way.back ? -1 : 1, sign = way.flip ? -1 : 1;
      for (let s = 0; s < end; s++) {
        if (s === t) continue;
        // Shifts worth trying: none, and those that line up a neighbour.
        const shifts = new Set(way.flip ? [] : [0]);
        for (const d of [-1, 1]) {
          const i = t + d, j = s + d * dir;
          if (i >= 0 && i < end && j >= 0 && j < end && i !== t && j !== t) shifts.add(x[i] - sign * x[j]);
        }
        for (const k of shifts) {
          const v = sign * x[s] + k;
          if (v < 0 || v >= K) continue;
          let weight = 1;
          for (const d of [-1, 1]) {
            let run = 1, sum = 1;
            for (let r = 1; r <= REACH; r++) {
              const i = t + d * r, j = s + d * r * dir;
              if (i < 0 || i >= end || j < 0 || j >= end || i === t || j === t || i === j) break;
              if (way.back && (d === -1) === (s < t) && (s < t ? i < j : i > j)) break;
              run *= CARRY * (x[i] === sign * x[j] + k ? (1 - SLIP) / chance(i) + SLIP : SLIP);
              sum += run;
              if (run < 1e-5) break;
            }
            weight *= (1 - CARRY) * sum;
          }
          const w = COPY * way.prior * weight * (k === 0 && !way.flip ? 0.6 : 0.4 / (1 + Math.abs(k))) / sources / 0.12;
          mass += w;
          out[v] += w * (1 - SLIP);
          for (let u = 0; u < K; u++) out[u] += w * SLIP * q[u];
        }
      }
    }
    return out.map(v => v / mass);
  }

  return {
    ahead: past => predict(past, past.length, past.length),
    back: (line, t) => predict(line, t, line.length),
    // Surprise of every note, before and after.
    read(line) {
      const strike = [], smoke = [];
      for (let t = 0; t < line.length; t++) {
        strike.push(bits(predict(line, t, t)[line[t]]));
        smoke.push(bits(predict(line, t, line.length)[line[t]]));
      }
      return { strike, smoke };
    },
  };
}

function normalise(p) {
  let s = 0;
  for (const v of p) s += v;
  return p.map(v => v / s);
}
