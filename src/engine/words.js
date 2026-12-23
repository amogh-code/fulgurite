// What words mean to each other, in bits.
// P(word | another word) blends four sources: concept vectors (ConceptNet Numberbatch),
// newspaper-and-web vectors (GloVe), a quarter of a million two-word phrases ("ice cream",
// "sore throat") and 300,000 facts people wrote down ("a violin has strings"), the last two
// from ConceptNet.
// It answers two questions: how surprising is a word after another, and which single word
// makes three strangers unsurprising.

const HEAT_A = 18, HEAT_B = 13.6, FLAT = 0.6;
const MIX = { concept: 0.25, context: 0.1, phrase: 0.45, fact: 0.15, any: 0.05 };

export async function loadWords(base = 'data/', get = fetchParts) {
  const [text, buffer, irregular] = await get(base);
  return createWords(text.split('\n'), buffer, irregular);
}

async function fetchParts(base) {
  const [a, b, c] = await Promise.all(['words.txt', 'words.bin', 'irregular.json'].map(f => fetch(base + f)));
  if (!a.ok || !b.ok || !c.ok) throw new Error('The dictionary did not load.');
  return [await a.text(), await b.arrayBuffer(), await c.json()];
}

export function createWords(list, buffer, irregular = {}) {
  const [n, da, db, phrases, facts] = new Uint32Array(buffer, 0, 5);
  let at = 20;
  const take = (Type, len) => {
    at += (-at) & (Type.BYTES_PER_ELEMENT - 1);
    const v = new Type(buffer, at, len);
    at += v.byteLength;
    return v;
  };
  const rank = take(Uint16Array, n), plain = take(Uint8Array, n);
  const zA = take(Float32Array, n), zB = take(Float32Array, n);
  const startP = take(Uint32Array, n + 1), startF = take(Uint32Array, n + 1);
  const phrase = web(startP, take(Uint16Array, phrases)), fact = web(startF, take(Uint16Array, facts));
  at += (-at) & 3;
  const A = unit(take(Int8Array, n * da), n, da), B = unit(take(Int8Array, n * db), n, db);

  const index = new Map(list.map((w, i) => [w, i]));
  const freq = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += freq[i] = 1 / (rank[i] + 30);
  for (let i = 0; i < n; i++) freq[i] /= sum;
  const lp = freq.map(f => FLAT * Math.log(f));
  const pull = freq.map(f => f ** 0.35);

  // The dictionary entry for whatever was typed, or -1.
  function find(raw) {
    const w = raw.toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '');
    if (!w) return -1;
    if (index.has(w)) return index.get(w);
    if (index.has(irregular[w])) return index.get(irregular[w]);
    const tries = [[/ies$/, 'y'], [/es$/, ''], [/s$/, ''], [/ing$/, ''], [/ing$/, 'e'], [/ed$/, ''], [/ed$/, 'e'], [/er$/, ''], [/ness$/, ''], [/ly$/, ''], [/isation$/, 'ization'], [/ise$/, 'ize'], [/our$/, 'or'], [/re$/, 'er']];
    for (const [end, put] of tries) {
      const v = w.replace(end, put);
      if (v !== w && index.has(v)) return index.get(v);
      if (/(ing|ed|er)$/.test(w) && index.has(v.replace(/(.)\1$/, '$1'))) return index.get(v.replace(/(.)\1$/, '$1'));
    }
    return -1;
  }

  const dot = (V, d, i, j) => { let s = 0; for (let k = 0, a = i * d, b = j * d; k < d; k++) s += V[a + k] * V[b + k]; return s; };

  // P(w | c): how expected w is when you are thinking of c.
  function given(w, c) {
    if (w === c) return 0.5;
    let mass = MIX.concept + MIX.context + MIX.any;
    let p = MIX.concept * Math.exp(HEAT_A * dot(A, da, c, w) + lp[w] - zA[c])
          + MIX.context * Math.exp(HEAT_B * dot(B, db, c, w) + lp[w] - zB[c])
          + MIX.any * freq[w];
    for (const [net, weight] of [[phrase, MIX.phrase], [fact, MIX.fact]]) {
      if (!net.any(c)) continue;
      mass += weight;
      if (net.has(c, w)) p += weight * pull[w] / net.sum(c);
    }
    return Math.min(0.5, p / mass);
  }

  // A web of links, stored as sorted lists: which words does c touch?
  function web(start, link) {
    const sums = new Float32Array(n);
    return {
      any: c => start[c + 1] > start[c],
      has(c, w) {
        let lo = start[c], hi = start[c + 1] - 1;
        while (lo <= hi) {
          const m = (lo + hi) >> 1;
          if (link[m] === w) return true;
          if (link[m] < w) lo = m + 1; else hi = m - 1;
        }
        return false;
      },
      sum(c) {
        if (!sums[c]) for (let i = start[c]; i < start[c + 1]; i++) sums[c] += pull[link[i]];
        return sums[c];
      },
    };
  }

  const bits = p => -Math.log2(p);

  // Surprise of a word on arrival, given the words already on the table.
  function ahead(w, before) {
    if (!before.length) return bits(freq[w]);
    let p = 0;
    for (const c of before) p += given(w, c) / before.length;
    return bits(p);
  }

  // Surprise of a word once we know the word that is meant to hold it.
  function back(w, focus) { return bits(given(w, focus)); }

  const stem = w => list[w].slice(0, Math.max(4, Math.ceil(list[w].length * 0.6)));

  // What most minds would say next: the nearest thing you could draw a picture of.
  function guess(before, skip = []) {
    let best = -1, top = -9;
    const avoid = [...before, ...skip].map(stem);
    for (let w = 0; w < n; w++) {
      if (!(plain[w] & 2)) continue;
      let s = 0.1 * Math.log(freq[w]);
      before.forEach((c, k) => { s += (0.7 * dot(A, da, c, w) + 0.3 * dot(B, db, c, w)) * (k + 1) / before.length * 1.6; });
      if (s > top && !avoid.some(v => list[w].startsWith(v) || v.startsWith(list[w].slice(0, 4)))) { top = s; best = w; }
    }
    return best;
  }

  // The words that hold all of these at once, best first.
  function hold(words, count = 5) {
    const avoid = words.map(stem), found = [];
    const cold = words.map(w => bits(freq[w]));
    for (let f = 0; f < n; f++) {
      if (!(plain[f] & 1) || words.includes(f)) continue;
      let s = 0;
      for (let i = 0; i < words.length; i++) s += Math.max(-2, cold[i] - back(words[i], f));
      if (found.length < count || s > found[found.length - 1].score) {
        if (avoid.some(a => list[f].startsWith(a))) continue;
        found.push({ word: f, score: s });
        found.sort((a, b) => b.score - a.score);
        if (found.length > count) found.pop();
      }
    }
    return found;
  }

  return { size: n, find, spell: i => list[i], ahead, back, guess, hold, given, commonness: w => freq[w] };
}

function unit(q, n, d) {
  const v = new Float32Array(n * d);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < d; k++) s += q[i * d + k] ** 2;
    s = 1 / Math.sqrt(s || 1);
    for (let k = 0; k < d; k++) v[i * d + k] = q[i * d + k] * s;
  }
  return v;
}
