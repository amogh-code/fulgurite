// Coloured window glass: how it looks, and the light it throws on the sand.

export const GLASS = [
  { name: 'blue', css: '#2f5cd0', rgb: [47, 92, 208] },
  { name: 'amber', css: '#f4b23a', rgb: [244, 178, 58] },
  { name: 'red', css: '#d23446', rgb: [210, 52, 70] },
  { name: 'green', css: '#4fb596', rgb: [79, 181, 150] },
  { name: 'milk', css: '#f0ebdf', rgb: [240, 235, 223] },
];

let tiles = null;
function makeTiles() {
  // Streaks and seeds, the way hand-poured sheets come out.
  const S = 128, lattice = n => { const v = Float32Array.from({ length: n * n }, Math.random); return (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), at = (p, q) => v[((q % n + n) % n) * n + ((p % n + n) % n)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  return GLASS.map(({ rgb }) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), n = lattice(16);
    c.width = c.height = S;
    const im = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const w = n(x / 26 + 3, y / 9) * 1.4;
      const v = 0.62 * n(x / 40 + w, y / 7 + w * 1.5) + 0.38 * n(x / 9, y / 4 + w * 2);
      const light = 0.74 + 0.5 * v, o = (y * S + x) * 4;
      for (let k = 0; k < 3; k++) im.data[o + k] = Math.min(255, rgb[k] * light + 255 * Math.max(0, v - 0.62) * 0.55);
      im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let k = 0; k < 9; k++) {
      const x = Math.random() * S, y = Math.random() * S, r = 0.6 + Math.random() * 1.8;
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.beginPath(); g.ellipse(x, y, r * 1.8, r, 0, 0, 7); g.fill();
    }
    return c;
  });
}

// board[i] is a colour or -1. `extra(i)` may return { tint: [colour, strength], ghost: colour, glint, fresh }.
export function drawWindow(g, board, N, x, y, size, extra = () => ({}), { alpha = 1, lead = '#121b21', dark = 1 } = {}) {
  tiles ||= makeTiles();
  const u = size / N, bar = Math.max(1.5, size * 0.0085);
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = `rgba(12,24,34,${0.5 * dark})`;
  g.fillRect(x, y, size, size);
  for (let i = 0; i < board.length; i++) {
    const px = x + (i % N) * u, py = y + Math.floor(i / N) * u, k = board[i], e = extra(i);
    const show = k >= 0 ? k : e.ghost ?? -1;
    if (show >= 0) {
      g.save();
      g.globalAlpha *= k >= 0 ? 1 : 0.5;
      g.translate(px + u / 2, py + u / 2);
      g.rotate((i * 7 % 4) * Math.PI / 2);
      g.drawImage(tiles[show], (i * 37) % 48, (i * 53) % 48, 78, 78, -u / 2, -u / 2, u, u);
      g.restore();
      const s = g.createLinearGradient(px, py, px + u, py + u);
      s.addColorStop(0, 'rgba(255,255,255,.22)');
      s.addColorStop(0.45, 'rgba(255,255,255,0)');
      s.addColorStop(1, 'rgba(6,14,24,.2)');
      g.fillStyle = s;
      if (k >= 0) g.fillRect(px, py, u, u);
    }
    if (e.tint) {
      const [c, a] = e.tint, [r, gg, b] = GLASS[c].rgb;
      const h = g.createRadialGradient(px + u / 2, py + u / 2, 0, px + u / 2, py + u / 2, u * 0.72);
      h.addColorStop(0, `rgba(${r},${gg},${b},${a})`);
      h.addColorStop(1, `rgba(${r},${gg},${b},${a * 0.25})`);
      g.fillStyle = h;
      g.fillRect(px, py, u, u);
    }
    if (e.fresh > 0.02) { g.fillStyle = `rgba(255,255,255,${0.85 * e.fresh})`; g.fillRect(px, py, u, u); }
    if (e.glint > 0.02) {
      g.save();
      g.beginPath(); g.rect(px, py, u, u); g.clip();
      const c = px + u * (2.1 * (1 - e.glint) - 0.4), s = g.createLinearGradient(c - u * 0.35, py, c + u * 0.35, py + u * 0.35);
      s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.5, 'rgba(255,255,255,.8)'); s.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = s;
      g.fillRect(px, py, u, u);
      g.restore();
    }
  }
  // Lead
  g.strokeStyle = lead;
  g.lineWidth = bar;
  g.beginPath();
  for (let k = 1; k < N; k++) { g.moveTo(x + k * u, y); g.lineTo(x + k * u, y + size); g.moveTo(x, y + k * u); g.lineTo(x + size, y + k * u); }
  g.stroke();
  g.lineWidth = bar * 2.6;
  g.strokeRect(x - bar * 0.8, y - bar * 0.8, size + bar * 1.6, size + bar * 1.6);
  g.strokeStyle = 'rgba(210,226,232,.34)';
  g.lineWidth = 1;
  g.strokeRect(x - bar * 2, y - bar * 2, size + bar * 4, size + bar * 4);
  g.restore();
}

// Light from behind the window, lying on the ground in front of it: nearest row first.
const spot = document.createElement('canvas'), soft = document.createElement('canvas');
export function drawLight(g, board, N, cx, y0, y1, width, spread, strength = 0.6, slant = 0) {
  const p = N + 2, a = spot.getContext('2d'), b = soft.getContext('2d');
  if (spot.width !== p) { spot.width = spot.height = p; soft.width = soft.height = 72; }
  a.clearRect(0, 0, p, p);
  board.forEach((k, i) => { if (k >= 0) { a.fillStyle = GLASS[k].css; a.fillRect(i % N + 1, N - Math.floor(i / N), 1, 1); } });
  // Smear it along the ground: seen this flat, seven rows would only make stripes.
  a.globalAlpha = 0.5;
  for (const d of [1, -1, 2, -2]) a.drawImage(spot, 0, d);
  a.globalAlpha = 1;
  b.clearRect(0, 0, 72, 72);
  b.imageSmoothingEnabled = true;
  b.drawImage(spot, 0, 0, 72, 72);
  g.save();
  g.globalCompositeOperation = 'soft-light';
  const bands = 24, w1 = width * (p / N);
  for (let pass = 0; pass < 2; pass++) {
    g.globalCompositeOperation = pass ? 'source-over' : 'soft-light';
    for (let k = 0; k < bands; k++) {
      const f = k / bands, y = y0 + (y1 - y0) * f, w = w1 * (1 + (spread - 1) * f);
      g.globalAlpha = strength * (1 - f * 0.55) * (pass ? 0.55 : 1);
      g.drawImage(soft, 0, 72 * f, 72, 72 / bands, cx - w / 2 + slant * f, y, w, (y1 - y0) / bands + 0.6);
    }
  }
  g.restore();
}
