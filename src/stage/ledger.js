// The record along the cut edge of the ground. Every move is one filament of fixed length:
// its strike, in bits. The part nobody can explain yet stands above ground as smoke. The part
// the historian has explained has sunk below it and turned to glass. Nothing is ever added or
// lost; it only moves from air to ground.

const TAU = Math.PI * 2;

export function createLedger(ground, bolts, sky) {
  const g = ground.getContext('2d'), b = bolts.getContext('2d');
  let W = 0, H = 0, dpr = 1, slots = [], live = [], edge = 0.72, scale = 30, ink = '239,244,244', from = 0.05, to = 0.95, quiet = 1;

  const seeded = i => { let s = (i * 7919 + 13) >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };

  function root(i) {
    // A fulgurite: a tube that wanders down, forking where the current split.
    const r = seeded(i + 1), path = [[0, 0]], twigs = [];
    let x = 0, lean = (r() - 0.5) * 0.5;
    for (let k = 1; k <= 26; k++) {
      lean = lean * 0.72 + (r() - 0.5) * 0.9;
      x += lean * 5;
      path.push([x, k * 10]);
      if (k > 2 && r() < 0.2) {
        const side = r() < 0.5 ? -1 : 1, len = 2 + Math.floor(r() * 4), twig = [[x, k * 10]];
        let tx = x, ty = k * 10;
        for (let j = 0; j < len; j++) { tx += side * (4 + r() * 5); ty += 5 + r() * 7; twig.push([tx, ty]); }
        twigs.push({ at: k * 10, twig });
      }
    }
    return { path, twigs, wide: 0.8 + r() * 0.5, sway: r() * TAU };
  }

  const place = i => W * (from + (to - from) * (slots.length > 1 ? i / (slots.length - 1) : 0.5));

  function tube(points, depth, width, heat, alpha) {
    // Draw the part of the tube above `depth`, tapering to a point.
    const seg = [];
    for (let k = 1; k < points.length; k++) {
      const [x0, y0] = points[k - 1], [x1, y1] = points[k];
      if (y0 >= depth) break;
      const f = Math.min(1, (depth - y0) / (y1 - y0 || 1));
      seg.push([x0, y0, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]);
    }
    const n = seg.length;
    const layer = (style, grow, shift) => {
      g.strokeStyle = style;
      for (let k = 0; k < n; k++) {
        const w = Math.max(0.5, width * (1 - 0.72 * (k + 0.5) / n)) * grow[0] + grow[1];
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(seg[k][0] + shift * w, seg[k][1]);
        g.lineTo(seg[k][2] + shift * w, seg[k][3]);
        g.stroke();
      }
    };
    layer(`rgba(24,58,58,${0.34 * alpha})`, [1, 2.2], 0);
    layer(`rgba(186,236,220,${0.78 * alpha})`, [1, 0], 0);
    layer(`rgba(64,140,126,${0.42 * alpha})`, [0.36, 0], 0.12);
    layer(`rgba(255,255,255,${0.92 * alpha})`, [0, 1], -0.24);
    if (heat > 0.02) { layer(`rgba(255,122,48,${0.75 * heat})`, [1, 1.5], 0); layer(`rgba(255,226,170,${0.8 * heat})`, [0.4, 0], 0); }
  }

  const api = {
    slots: () => slots,
    resize(w, h, ratio) {
      W = w; H = h; dpr = ratio;
      for (const c of [ground, bolts]) { c.width = w * dpr; c.height = h * dpr; }
    },
    // Lay out room for `count` moves. `unit` is pixels per bit at a 900 px tall window.
    open({ count, unit = 30, dark = false, left = 0.05, right = 0.95 }) {
      slots = Array.from({ length: count }, (_, i) => ({ ...root(i), bits: 0, glass: 0, goal: 0, heat: 0, rise: 0, hit: false }));
      live = [];
      scale = unit;
      from = left; to = right;
      quiet = 1;
      ink = dark ? '239,244,244' : '40,58,68';
    },
    tone(dark) { ink = dark ? '239,244,244' : '40,58,68'; },
    fade(v) { quiet = v; },
    edge(v) { edge = v; },
    // A move lands. `touch` is where it was made, in pixels.
    strike(i, bits, touch) {
      const s = slots[i];
      if (!s) return;
      s.bits = Math.max(0.04, bits);
      s.hit = true;
      const x = place(i), y = edge * H, power = Math.min(1, Math.max(0, (bits - 1.2) / 4));
      if (power > 0 && touch) {
        const top = { x: touch.x + (Math.random() - 0.5) * W * 0.18, y: -10 };
        const parts = power > 0.28 ? [jag(top, touch, 0.16), jag(touch, { x, y }, 0.12)] : [jag(touch, { x, y }, 0.14)];
        live.push({ parts, age: 0, power });
        sky.flash(touch.x / W, Math.min(0.3, touch.y / H * 0.5), power * 0.95);
      }
    },
    // The historian's latest view: how much of each strike is explained now.
    explain(i, bits) {
      const s = slots[i];
      if (!s || !s.hit) return;
      const goal = Math.max(0, Math.min(s.bits, bits));
      if (goal > s.goal + 0.25) s.heat = 1;
      s.goal = goal;
    },
    sweep(done) {   // one last pass from right to left
      const mine = slots;
      let i = slots.length - 1;
      const step = () => { if (i < 0 || slots !== mine) return done?.(); if (slots[i].goal > 0.3) slots[i].heat = 0.9; i--; setTimeout(step, 900 / slots.length); };
      step();
    },
    draw(time, dt) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const y = edge * H, px = scale * H / 900, crowd = Math.min(1, W / 900);
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i], x = place(i);
        if (!s.hit) {
          g.fillStyle = `rgba(${ink},${0.28 * quiet})`;
          g.fillRect(x - 0.5, y - 3, 1, 3);
          continue;
        }
        s.rise += (1 - s.rise) * Math.min(1, dt * 9);
        s.glass += (s.goal - s.glass) * Math.min(1, dt * 3.2);
        s.heat *= Math.exp(-dt * 1.15);
        const above = Math.max(0, s.bits * s.rise - s.glass) * px, below = s.glass * px;
        if (above > 1) {
          g.beginPath();
          g.moveTo(x, y);
          for (let k = 1; k <= 8; k++) { const h = k / 8; g.lineTo(x + Math.sin(time * 0.9 + s.sway + h * 5) * 3.2 * h * h, y - above * h); }
          const fade = g.createLinearGradient(0, y, 0, y - above);
          fade.addColorStop(0, `rgba(${ink},${0.62 * quiet})`);
          fade.addColorStop(1, `rgba(${ink},${0.05 * quiet})`);
          g.strokeStyle = fade;
          g.lineWidth = 1.3;
          g.stroke();
        }
        if (below > 1.5) {
          g.save();
          g.translate(x, y);
          g.scale(crowd * 0.7 + 0.3, 1);
          const w = (2.6 + Math.sqrt(s.glass) * 1.7) * s.wide * (0.55 + 0.45 * crowd);
          for (const { at, twig } of s.twigs) if (at < below - 8) tube(twig, Math.min(below, at + (below - at) * 0.7), w * 0.5, s.heat, quiet);
          tube(s.path, below, w, s.heat, quiet);
          g.restore();
        }
      }
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (live.length || api.dirty) b.clearRect(0, 0, W, H);
      api.dirty = live.length > 0;
      for (const l of live) {
        l.age += dt;
        const a = Math.max(0, 1 - l.age / 0.42) * (0.7 + 0.3 * Math.sin(l.age * 80));
        b.lineCap = 'round';
        b.lineJoin = 'round';
        for (const [w, o] of [[22, 0.06], [9, 0.16], [3.4, 0.5], [1.5, 1]]) {
          b.strokeStyle = `rgba(${w > 4 ? '176,186,255' : '248,249,255'},${o * a})`;
          b.lineWidth = w * (0.45 + 0.55 * l.power);
          b.beginPath();
          for (const part of l.parts) for (const line of part) line.forEach(([x0, y0], k) => (k ? b.lineTo(x0, y0) : b.moveTo(x0, y0)));
          b.stroke();
        }
      }
      live = live.filter(l => l.age < 0.42);
    },
  };
  return api;
}

function jag(a, b, rough) {
  // Midpoint displacement, with a few dead-end forks.
  let line = [[a.x, a.y], [b.x, b.y]];
  const forks = [];
  let d = Math.hypot(b.x - a.x, b.y - a.y) * rough;
  while (line.length < 40) {
    const next = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const [x0, y0] = line[i - 1], [x1, y1] = line[i];
      const n = Math.hypot(x1 - x0, y1 - y0) || 1, k = (Math.random() - 0.5) * 2 * d;
      const m = [(x0 + x1) / 2 - (y1 - y0) / n * k, (y0 + y1) / 2 + (x1 - x0) / n * k];
      if (line.length > 4 && line.length < 20 && Math.random() < 0.16) {
        const f = [m];
        let [fx, fy] = m;
        for (let j = 0; j < 5; j++) { fx += (x1 - x0) * 0.8 + (Math.random() - 0.5) * d * 3; fy += Math.abs(y1 - y0) * 0.7 + Math.random() * 6; f.push([fx, fy]); }
        forks.push(f);
      }
      next.push(m, line[i]);
    }
    line = next;
    d *= 0.55;
  }
  return [line, ...forks];
}
