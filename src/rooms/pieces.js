// The five things a player makes, each drawn small enough to hang on a wall.
import { GLASS, drawWindow } from '../stage/glass.js';
import { createTray } from '../engine/law.js';
import { drawGrains } from './sand.js';
import { drawChain } from './lens.js';

export const ORDER = ['bell', 'window', 'lens', 'sand', 'mirror'];
const trays = new Map();

export function drawPiece(g, key, result, x, y, s) {
  g.save();
  g.beginPath();
  g.rect(x, y, s, s);
  g.clip();
  ({ bell, window: pane, lens, sand, mirror })[key](g, result, x, y, s);
  g.restore();
}

// The tune as a web of threads: eight bells in a ring, one thread per step, brighter where it
// was later explained.
function bell(g, { piece, strike, smoke }, x, y, s) {
  const c = s / 2, R = s * 0.4, at = i => { const a = Math.PI * (0.75 + 1.5 * i / 7); return [x + c + Math.cos(a) * R, y + c * 1.06 + Math.sin(a) * R]; };
  disc(g, x + c, y + c, s * 0.49);
  g.lineCap = 'round';
  for (let i = 1; i < piece.length; i++) {
    const [x0, y0] = at(piece[i - 1]), [x1, y1] = at(piece[i]), k = Math.max(0, Math.min(1, (strike[i] - smoke[i]) / 4)), bend = ((i * 0.618) % 1 - 0.5) * 0.5;
    g.beginPath();
    g.moveTo(x0, y0);
    if (piece[i] === piece[i - 1]) g.arc(x0 + (x + c - x0) * 0.09, y0 + (y + c - y0) * 0.09, R * (0.06 + 0.02 * (i % 4)), 0, 7);
    else g.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * bend, (y0 + y1) / 2 - (x1 - x0) * bend, x1, y1);
    g.strokeStyle = `rgba(${170 + 60 * k | 0},${225 + 20 * k | 0},${222 + 20 * k | 0},${0.16 + 0.7 * k})`;
    g.lineWidth = s * (0.0025 + 0.007 * k);
    g.stroke();
  }
  for (let i = 0; i < 8; i++) { const [a, b] = at(i); g.beginPath(); g.arc(a, b, s * 0.022, 0, 7); g.fillStyle = '#eef8f6'; g.fill(); }
}

function pane(g, { piece, N }, x, y, s) { const m = s * 0.045; drawWindow(g, piece, N, x + m, y + m, s - m * 2); }

function lens(g, { piece }, x, y, s) {
  disc(g, x + s / 2, y + s / 2, s * 0.49);
  drawChain(g, piece, { x: x + s * 0.17, y: y + s * 0.14, w: s * 0.66, h: s * 0.74 }, '239,244,244', 1, { left: x, right: x + s, size: s / 23 });
}

function sand(g, { piece, strike, smoke }, x, y, s) {
  const best = strike.map((v, i) => v - smoke[i]).reduce((b, v, i, a) => (v > a[b] ? i : b), 0), key = piece.laws[best].join();
  if (!trays.has(key)) {
    const t = createTray({ count: 390, width: 420, height: 420, reach: 60, seed: 5 });
    t.law.set(piece.laws[best]);
    for (let i = 0; i < 340; i++) t.step();
    trays.set(key, t);
  }
  g.save();
  disc(g, x + s / 2, y + s / 2, s * 0.49, true);
  g.translate(x, y);
  g.scale(s / 420, s / 420);
  drawGrains(g, trays.get(key), 3.7, 1, ['#7fb0f2', '#ff8a4c', '#7be0c3']);
  g.restore();
}

function mirror(g, { piece, double, N }, x, y, s) {
  // Half what you made, half what your reflection expected.
  const m = s * 0.045, S = s - m * 2, u = S / N;
  drawWindow(g, piece, N, x + m, y + m, S);
  g.save();
  g.beginPath();
  g.moveTo(x + s - m, y + m); g.lineTo(x + s - m, y + s - m); g.lineTo(x + m, y + s - m);
  g.clip();
  for (let i = 0; i < piece.length; i++) {
    const [r, gg, b] = GLASS[double[i]].rgb, w = piece[i] !== double[i];
    g.fillStyle = `rgb(${r * 0.5 | 0},${gg * 0.56 | 0},${b * 0.62 | 0})`;
    g.fillRect(x + m + (i % N) * u + 1, y + m + Math.floor(i / N) * u + 1, u - 2, u - 2);
    if (w) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1; g.beginPath(); const cx = x + m + (i % N + 0.5) * u, cy = y + m + (Math.floor(i / N) + 0.5) * u; for (let k = 0; k < 5; k++) { const a = k * 1.26 + i; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * u * 0.5, cy + Math.sin(a) * u * 0.5); } g.stroke(); }
  }
  g.restore();
  g.strokeStyle = 'rgba(240,248,250,.95)';
  g.lineWidth = Math.max(1.5, s * 0.008);
  g.beginPath(); g.moveTo(x + s - m, y + m); g.lineTo(x + m, y + s - m); g.stroke();
}

function disc(g, x, y, r, clip) {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = '#0f1d26';
  g.fill();
  g.strokeStyle = 'rgba(214,232,236,.4)';
  g.lineWidth = 1.2;
  g.stroke();
  if (clip) g.clip();
}
