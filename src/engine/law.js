// A small physics in which the player writes the law.
// Three kinds of grain. law[a * 3 + b] says how a grain of kind a feels about kind b:
// +1 is drawn to it, -1 is driven off. Everything else is fixed.
// Also: describes what a law gives rise to, and places it in an atlas of 24 kinds of world
// built from 3,000 laws written at random.

export const KINDS = 3;
const NEAR = 0.3;       // closer than this share of the reach, grains always push apart
const DRAG = 0.86;

export function createTray({ count, width, height, reach, seed = 1, pull = 0.42 }) {
  const x = new Float32Array(count), y = new Float32Array(count);
  const vx = new Float32Array(count), vy = new Float32Array(count);
  const kind = new Uint8Array(count);
  const random = lcg(seed);
  for (let i = 0; i < count; i++) {
    x[i] = random() * width;
    y[i] = random() * height;
    kind[i] = i % KINDS;
  }
  const tray = { count, width, height, reach, x, y, vx, vy, kind, law: new Float32Array(KINDS * KINDS) };

  // Neighbour search on a grid with cells as wide as the reach; edges wrap.
  const cols = Math.max(3, Math.floor(width / reach)), rows = Math.max(3, Math.floor(height / reach));
  const head = new Int32Array(cols * rows), next = new Int32Array(count);
  const cw = width / cols, ch = height / rows;

  tray.step = (touch = null) => {
    head.fill(-1);
    for (let i = 0; i < count; i++) {
      const c = Math.min(cols - 1, (x[i] / cw) | 0) + cols * Math.min(rows - 1, (y[i] / ch) | 0);
      next[i] = head[c];
      head[c] = i;
    }
    const r2 = reach * reach, law = tray.law, k = pull * reach / 40;
    for (let i = 0; i < count; i++) {
      const cx = Math.min(cols - 1, (x[i] / cw) | 0), cy = Math.min(rows - 1, (y[i] / ch) | 0);
      let fx = 0, fy = 0;
      const a = kind[i] * KINDS;
      for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) {
        let j = head[(cx + gx + cols) % cols + cols * ((cy + gy + rows) % rows)];
        for (; j >= 0; j = next[j]) {
          if (j === i) continue;
          let dx = x[j] - x[i], dy = y[j] - y[i];
          if (dx > width / 2) dx -= width; else if (dx < -width / 2) dx += width;
          if (dy > height / 2) dy -= height; else if (dy < -height / 2) dy += height;
          const d2 = dx * dx + dy * dy;
          if (d2 > r2 || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), r = d / reach;
          const f = r < NEAR ? r / NEAR - 1 : law[a + kind[j]] * (1 - Math.abs(2 * r - 1 - NEAR) / (1 - NEAR));
          fx += dx / d * f;
          fy += dy / d * f;
        }
      }
      if (touch) {
        const dx = x[i] - touch.x, dy = y[i] - touch.y, d2 = dx * dx + dy * dy;
        if (d2 < touch.r * touch.r) { const f = touch.push * (1 - Math.sqrt(d2) / touch.r) / (Math.sqrt(d2) + 1); fx += dx * f; fy += dy * f; }
      }
      vx[i] = (vx[i] + fx * k) * DRAG;
      vy[i] = (vy[i] + fy * k) * DRAG;
    }
    for (let i = 0; i < count; i++) {
      x[i] = (x[i] + vx[i] + width) % width;
      y[i] = (y[i] + vy[i] + height) % height;
    }
  };
  return tray;
}

// What a law gives rise to, as nine numbers. Always run on the same small tray from the same
// start, so the answer depends on the law and nothing else.
export function describe(law, { steps = 420, count = 240 } = {}) {
  const size = 330, reach = 60;
  const t = createTray({ count, width: size, height: size, reach, seed: 5 });
  t.law.set(law);
  for (let s = 0; s < steps - 40; s++) t.step();
  const before = neighbours(t);
  let speed = 0, align = 0, turn = 0;
  for (let s = 0; s < 40; s++) {
    t.step();
    for (let i = 0; i < count; i++) speed += Math.hypot(t.vx[i], t.vy[i]);
  }
  const after = neighbours(t);
  let same = 0, pairs = 0, kept = 0, crowd = 0, crowd2 = 0;
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const root = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let i = 0; i < count; i++) {
    const a = after[i];
    crowd += a.length;
    crowd2 += a.length ** 2;
    const vi = Math.hypot(t.vx[i], t.vy[i]) + 1e-6;
    for (const j of a) {
      pairs++;
      if (t.kind[i] === t.kind[j]) same++;
      if (before[i].includes(j)) kept++;
      const vj = Math.hypot(t.vx[j], t.vy[j]) + 1e-6;
      align += (t.vx[i] * t.vx[j] + t.vy[i] * t.vy[j]) / vi / vj;
      parent[root(i)] = root(j);
    }
  }
  const sizes = new Map();
  for (let i = 0; i < count; i++) sizes.set(root(i), (sizes.get(root(i)) || 0) + 1);
  const biggest = Math.max(...sizes.values()), groups = [...sizes.values()].filter(v => v > 3).length;
  crowd /= count;
  const spread = Math.sqrt(Math.max(0, crowd2 / count - crowd * crowd));
  return [
    Math.log(0.02 + speed / count / 40) * 0.9,
    Math.sqrt(crowd) * 1.1,
    pairs ? same / pairs * 3.2 : 1,
    pairs ? align / pairs * 2.2 : 0,
    spread / (crowd + 1) * 2,
    biggest / count * 2.2,
    Math.log(1 + groups) * 0.8,
    pairs ? kept / pairs * 2.4 : 0,
    [0, 1, 2].reduce((s, k) => s + Math.abs(mean(after, t.kind, k) - crowd), 0) / (crowd + 1) * 1.2,
  ];
}

function mean(lists, kind, k) {
  let s = 0, n = 0;
  lists.forEach((l, i) => { if (kind[i] === k) { s += l.length; n++; } });
  return s / n;
}

function neighbours(t) {
  const r2 = (t.reach * 0.42) ** 2, out = Array.from({ length: t.count }, () => []);
  for (let i = 0; i < t.count; i++) for (let j = i + 1; j < t.count; j++) {
    let dx = Math.abs(t.x[i] - t.x[j]), dy = Math.abs(t.y[i] - t.y[j]);
    if (dx > t.width / 2) dx = t.width - dx;
    if (dy > t.height / 2) dy = t.height - dy;
    if (dx * dx + dy * dy < r2) { out[i].push(j); out[j].push(i); }
  }
  return out;
}

export function createAtlas({ worlds, near }) {
  const dist = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);
  const place = d => {
    let best = 0, low = Infinity;
    worlds.forEach((w, i) => { const v = dist(d, w.at); if (v < low) { low = v; best = i; } });
    return best;
  };
  // Where one world tends to lead: often straight back to itself, otherwise somewhere close.
  const step = near.map((row, i) => row.map((v, j) => 0.55 * v + (i === j ? 0.45 : 0)));
  const mix = parts => {
    const p = new Array(worlds.length).fill(0);
    let mass = 0;
    for (const [weight, row] of parts) { mass += weight; row.forEach((v, i) => { p[i] += weight * v; }); }
    return p.map(v => v / mass);
  };
  const common = worlds.map(w => w.share), blend = list => mix(list.map(s => [1, step[s]]));
  // The prophet: how likely each kind of world is to come next.
  function ahead(seen) {
    const parts = [[0.3, common]];
    if (seen.length) parts.push([0.45, step[seen[seen.length - 1]]]);
    if (seen.length > 1) parts.push([0.25, blend(seen.slice(0, -1))]);
    return mix(parts);
  }
  // The historian: the same question about world t, with everything before and after it in view.
  function back(list, t) {
    const parts = [[0.2, common]], rest = list.filter((_, i) => Math.abs(i - t) > 1);
    if (t > 0) parts.push([0.22, step[list[t - 1]]]);
    if (t < list.length - 1) parts.push([0.22, step[list[t + 1]]]);
    if (rest.length) parts.push([0.36, blend(rest)]);
    return mix(parts);
  }
  return { worlds, place, ahead, back, visit: law => place(describe(law)) };
}

export function lcg(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
