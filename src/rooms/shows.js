// Five small looping films, one per room, each played by a ghost hand. Nothing here is recorded:
// they are drawn live with the same parts the rooms use.
import { GLASS, drawWindow } from '../stage/glass.js';
import { createTray } from '../engine/law.js';
import { drawBead, drawHand } from './bell.js';
import { drawGrains } from './sand.js';

const ease = v => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
const hand = () => ({ x: 0, y: 0, tx: 0, ty: 0, a: 0, press: 0 });

// Runs a list of [seconds, action] pairs over and over.
function script(steps, restart) {
  let k = -1, left = 0;
  return dt => {
    left -= dt;
    while (left <= 0) {
      k++;
      if (k >= steps.length) k = 0;
      if (!k) restart();
      left += steps[k][0];
      steps[k][1]?.();
    }
  };
}

function bell() {
  const h = hand(), hit = new Float32Array(8), glow = new Float32Array(8), at = [];
  let threads = [], guess = 0, last = -1;
  const press = (i, next, leap) => () => {
    h.tx = at[i]?.[0] ?? 0; h.ty = at[i]?.[1] ?? 0; h.a = 1; h.press = 1;
    hit[i] = 1;
    if (last >= 0) threads.push({ a: last, b: i, leap, glass: 0, age: 0 });
    last = i;
    guess = next;
  };
  const steps = [];
  for (const pass of [0, 1]) {
    for (let i = 0; i < 5; i++) steps.push([i === 4 ? 0.7 : 0.34, press(i, i + 1, 0)]);
    steps.push([0.55, press(7, -1, 1)], [0.55, press(2, -1, 1)], [pass ? 0.5 : 0.9, press(6, 0, 1)]);
  }
  steps.push([2.6, () => { h.a = 0; guess = -1; threads.forEach(t => { if (t.leap) t.goal = 1; }); }]);
  const run = script(steps, () => { threads = []; last = -1; guess = 0; });
  return (g, s, t, dt) => {
    const R = s * 0.35;
    for (let i = 0; i < 8; i++) { const a = Math.PI * (0.75 + 1.5 * i / 7); at[i] = [s / 2 + Math.cos(a) * R, s * 0.53 + Math.sin(a) * R]; }
    run(dt);
    g.lineCap = 'round';
    threads.forEach((l, i) => {
      l.age = Math.min(1, l.age + dt * 5);
      l.glass += ((l.goal || 0) - l.glass) * Math.min(1, dt * 2.5);
      const [x0, y0] = at[l.a], [x1, y1] = at[l.b], bend = ((i * 0.618) % 1 - 0.5) * 0.4;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * bend, (y0 + y1) / 2 - (x1 - x0) * bend, x0 + (x1 - x0) * l.age, y0 + (y1 - y0) * l.age);
      g.strokeStyle = l.leap ? `rgba(${255 - 112 * l.glass | 0},${236 - 8 * l.glass | 0},${240 - 30 * l.glass | 0},${0.5 + 0.45 * l.glass})` : 'rgba(200,220,226,.22)';
      g.lineWidth = s * (l.leap ? 0.006 + 0.008 * l.glass : 0.004);
      g.stroke();
    });
    for (let i = 0; i < 8; i++) {
      hit[i] *= Math.exp(-dt * 4);
      glow[i] += ((i === guess ? 0.8 : 0) - glow[i]) * Math.min(1, dt * 9);
      drawBead(g, at[i][0], at[i][1], s * 0.045 * (1 + hit[i] * 0.1), glow[i], hit[i]);
    }
    drawHand(g, h, s * 0.045, dt);
  };
}

const PANES = [0, 0, 4, 0, 0, 0, 2, 1, 2, 0, 4, 1, 3, 1, 4, 0, 2, 1, 2, 0, 0, 0, 4, 0, 0];
function pane() {
  const N = 5, h = hand(), board = new Array(25).fill(-1), fresh = new Float32Array(25), glint = new Float32Array(25);
  let size = 1, box = [0, 0, 1], next = 0;
  const steps = PANES.map((c, i) => [i % N === N - 1 ? 0.34 : 0.2, () => {
    const [x, y, S] = box, u = S / N;
    h.a = 1; h.press = 0.6; h.tx = x + (i % N + 0.5) * u; h.ty = y + (Math.floor(i / N) + 0.5) * u;
    board[i] = c; fresh[i] = 0.7; next = i + 1;
    const twin = 24 - i;
    if (twin < i && c) { glint[i] = glint[twin] = 1; }
  }]);
  steps.push([2.4, () => { h.a = 0; }]);
  const run = script(steps, () => { board.fill(-1); next = 0; });
  return (g, s, t, dt) => {
    size = s; box = [size * 0.14, size * 0.14, size * 0.72];
    run(dt);
    for (let i = 0; i < 25; i++) { fresh[i] *= Math.exp(-dt * 6); glint[i] = Math.max(0, glint[i] - dt * 1.2); }
    drawWindow(g, board, N, ...box, i => (board[i] < 0 ? { tint: i === next && i ? [board[i - 1], 0.6] : null } : { fresh: fresh[i], glint: glint[i] }));
    drawHand(g, h, s * 0.045, dt);
  };
}

const LINKS = [['glass', 'cinderella', 'foot', 'slipper'], ['piano', 'door', 'florida', 'key'], ['tree', 'elephant', 'car', 'trunk']];
function lens() {
  const LIGHT = ['150,184,255', '255,196,106', '132,232,200'];
  let k = -1, clock = 0;
  return (g, s, t, dt) => {
    clock -= dt;
    if (clock <= 0) { clock = 6.4; k = (k + 1) % LINKS.length; }
    const age = 6.4 - clock, words = LINKS[k], out = 1 - ease((age - 5.9) / 0.5), hold = ease((age - 3.5) / 0.7);
    const lx = s * 0.55, fx = s * 0.8, y = [0.24, 0.5, 0.76];
    g.save();
    g.globalAlpha = out;
    g.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 3; j++) {
      const on = ease((age - 0.3 - j * 0.9) / 0.5);
      for (let r = -3; r <= 3; r++) {
        const my = s * (0.5 + r * 0.095), miss = (1 - hold) * (r * 0.1 + (j - 1) * -0.14) * s;
        g.strokeStyle = `rgba(${LIGHT[j]},${on * (0.12 + 0.3 * hold)})`;
        g.lineWidth = s * (0.004 + 0.004 * hold);
        g.beginPath(); g.moveTo(s * 0.4, s * y[j]); g.lineTo(lx, my); g.lineTo(fx, s * 0.5 + miss); g.stroke();
      }
    }
    if (hold > 0) { const R = s * 0.3 * hold, c = g.createRadialGradient(fx, s / 2, 0, fx, s / 2, R); c.addColorStop(0, `rgba(255,248,228,${0.6 * hold})`); c.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = c; g.fillRect(fx - R, s / 2 - R, R * 2, R * 2); }
    g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.moveTo(lx, s * 0.12); g.quadraticCurveTo(lx + s * 0.085, s / 2, lx, s * 0.88); g.quadraticCurveTo(lx - s * 0.085, s / 2, lx, s * 0.12);
    g.fillStyle = 'rgba(200,228,234,.16)'; g.fill();
    g.strokeStyle = 'rgba(236,247,250,.8)'; g.lineWidth = 1.3; g.stroke();
    g.fillStyle = '#eff4f4';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#0f1d26'; g.shadowBlur = 8;
    const type = (w, x, yy, from, px, weight) => { const n = Math.floor((age - from) / 0.07); if (n < 1) return; g.font = `${weight} ${px}px Geologica, sans-serif`; for (let r = 0; r < 2; r++) g.fillText(w.slice(0, n), x, yy); };
    for (let j = 0; j < 3; j++) type(words[j], s * 0.25, s * y[j], 0.2 + j * 0.9, s * 0.074, 350);
    type(words[3], fx, s / 2, 3.1, s * 0.09, 500);
    g.restore();
  };
}

// Laws whose first slider swings from side to side, with the name the room gives each world.
const LAWS = [
  ['Market', [-0.5, 0.8, 0.2, 0.9, -0.9, 0.7, -0.3, -0.9, -0.9]],
  ['Fingerprints', [1, -0.8, -0.1, -0.1, -0.8, -0.8, 0.2, 0.5, -0.8]],
  ['Flowerbeds', [0.3, 0.6, -0.7, 0.8, 0.5, -0.1, -0.2, -0.3, -0.8]],
  ['Islands', [-0.6, -0.9, -1, -0.7, 0.5, -0.8, -0.3, 0, 1]],
];
function sand() {
  const tray = createTray({ count: 330, width: 420, height: 420, reach: 60, seed: 5 }), h = hand(), HUE = ['#7fb0f2', '#ffb16a', '#7be0c3'];
  let k = 0, clock = 0, v = 0.5;
  tray.law.set(LAWS[0][1]);
  for (let i = 0; i < 90; i++) tray.step();
  return (g, s, t, dt) => {
    clock += dt;
    if (clock > 4.2) { clock = 0; k = (k + 1) % LAWS.length; tray.law.set(LAWS[k][1]); }
    tray.step();
    g.save();
    g.scale(s / 420, s / 420);
    drawGrains(g, tray, 3.4, 1, HUE);
    g.restore();
    // One slider, dragged each time the law changes.
    const goal = (LAWS[k][1][1] + 1) / 2, w = s * 0.4, x = s * 0.3, y = s * 0.86, r = s * 0.03;
    v += (goal - v) * Math.min(1, dt * 5);
    g.fillStyle = 'rgba(15,29,38,.86)';
    g.beginPath(); g.roundRect(x - r * 2, y - r * 2, w + r * 4, r * 4, r * 2); g.fill();
    g.strokeStyle = 'rgba(230,240,242,.6)'; g.lineWidth = 1.2; g.stroke();
    const ix = x + (w - r * 2.6) * v;
    g.fillStyle = HUE[1]; g.beginPath(); g.arc(x + w, y, r, 0, 7); g.fill();
    g.fillStyle = HUE[0]; g.beginPath(); g.arc(ix, y, r, 0, 7); g.fill();
    g.globalAlpha = ease((clock - 1.4) / 0.4) * (1 - ease((clock - 3.9) / 0.3));
    g.fillStyle = '#eff4f4'; g.textAlign = 'center'; g.font = `450 ${s * 0.066}px Geologica, sans-serif`;
    g.shadowColor = '#0f1d26'; g.shadowBlur = 8;
    for (let r = 0; r < 3; r++) g.fillText(LAWS[k][0], s / 2, s * 0.12);
    g.globalAlpha = 1; g.shadowBlur = 0;
    h.x = h.tx = ix; h.y = h.ty = y; h.a = clock < 1.5 ? 1 : 0;
    drawHand(g, h, s * 0.036, dt);
  };
}

const MINE = [0, 1, 1, 0, 2, 4, 4, 2, 2, 4, 4, 2, 0, 1, 1, 0], THEIRS = [0, 1, 0, 1, 0, 1, 4, 2, 2, 4, 4, 4, 0, 1, 1, 0];
function mirror() {
  const N = 4, h = hand(), board = new Array(16).fill(-1), fresh = new Float32Array(16), crack = new Float32Array(16);
  let box = [0, 0, 1];
  const steps = MINE.map((c, i) => [c === THEIRS[i] ? 0.26 : 0.5, () => {
    const [x, y, S] = box, u = S / N;
    h.a = 1; h.press = 0.6; h.tx = x + (i % N + 0.5) * u; h.ty = y + (Math.floor(i / N) + 0.5) * u;
    board[i] = c; fresh[i] = 0.7;
    if (c !== THEIRS[i]) crack[i] = 0.01;
  }]);
  steps.unshift([1.1, null]);
  steps.push([2.4, () => { h.a = 0; }]);
  const run = script(steps, () => { board.fill(-1); crack.fill(0); });
  return (g, s, t, dt) => {
    const S = s * 0.4, y = s * 0.3, x = s * 0.065;
    box = [x, y, S];
    run(dt);
    for (let i = 0; i < 16; i++) { fresh[i] *= Math.exp(-dt * 6); if (crack[i]) crack[i] = Math.min(1, crack[i] + dt * 6); }
    drawWindow(g, board, N, x, y, S, i => ({ fresh: fresh[i] }));
    g.strokeStyle = 'rgba(230,240,242,.55)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(s / 2, s * 0.2); g.lineTo(s / 2, s * 0.8); g.stroke();
    const u = S / N, X = s - x - S;
    for (let i = 0; i < 16; i++) {
      const [r, gg, b] = GLASS[THEIRS[i]].rgb, px = X + (N - 1 - i % N) * u, py = y + Math.floor(i / N) * u, dim = crack[i] ? 0.35 : 0.72;
      g.fillStyle = `rgb(${r * dim | 0},${gg * dim | 0},${b * dim + 8 | 0})`;
      g.fillRect(px + 1, py + 1, u - 2, u - 2);
      if (!crack[i]) continue;
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.2;
      g.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + i; g.moveTo(px + u / 2, py + u / 2); g.lineTo(px + u / 2 + Math.cos(a) * u * 0.48 * crack[i], py + u / 2 + Math.sin(a) * u * 0.48 * crack[i]); }
      g.stroke();
    }
    drawHand(g, h, s * 0.04, dt);
  };
}

// The other kind of test: a row of patterns with one square missing and one right answer.
function quiz() {
  const h = hand();
  let clock = 0;
  const tile = (g, x, y, u, n) => { g.strokeStyle = 'rgba(230,240,242,.6)'; g.lineWidth = 1.3; g.strokeRect(x, y, u, u); g.fillStyle = '#eff4f4'; for (let k = 0; k < n; k++) { g.beginPath(); g.arc(x + u * (0.28 + 0.22 * (k % 3)), y + u * (0.28 + 0.22 * Math.floor(k / 3)), u * 0.075, 0, 7); g.fill(); } };
  return (g, s, t, dt) => {
    clock = (clock + dt) % 6;
    const u = s * 0.15, gap = s * 0.03, x0 = s / 2 - u * 1.5 - gap, y0 = s * 0.12, done = clock > 2.6;
    for (let k = 0; k < 9; k++) {
      const x = x0 + (k % 3) * (u + gap), y = y0 + Math.floor(k / 3) * (u + gap);
      if (k < 8 || done) tile(g, x, y, u, k + 1);
      else { g.setLineDash([4, 4]); g.strokeStyle = '#eff4f4'; g.lineWidth = 1.5; g.strokeRect(x, y, u, u); g.setLineDash([]); g.fillStyle = '#eff4f4'; g.font = `300 ${u * 0.7}px Geologica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x + u / 2, y + u * 0.54); }
    }
    [7, 9, 4].forEach((n, k) => {
      const x = x0 + k * (u + gap), y = s * 0.74;
      g.globalAlpha = done && n !== 9 ? 0.25 : 1;
      tile(g, x, y, u, n);
      g.globalAlpha = 1;
      if (done && n === 9) { g.strokeStyle = '#8fdcc6'; g.lineWidth = 3; g.strokeRect(x - 5, y - 5, u + 10, u + 10); }
    });
    h.tx = x0 + (clock < 1.2 ? 0.5 : 1.5) * (u + gap) - gap / 2; h.ty = s * 0.74 + u / 2; h.a = clock > 0.6 && clock < 4 ? 1 : 0;
    if (clock > 2.55 && clock < 2.65) h.press = 1;
    drawHand(g, h, s * 0.045, dt);
  };
}

const MAKE = { bell, window: pane, lens, sand, mirror, quiz };

// Puts a show on a canvas and plays it only while someone can see it.
export function play(canvas, key) {
  const g = canvas.getContext('2d');
  let show = null, seen = false, live = true, last = 0, asked = 0;
  const frame = now => {
    asked = 0;
    if (!live || !seen) return;
    const s = canvas.clientWidth, d = Math.min(2, devicePixelRatio || 1), px = Math.round(s * d);
    if (px) {
      if (canvas.width !== px) canvas.width = canvas.height = px;
      show ||= MAKE[key]();
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, s, s);
      show(g, s, now / 1000, Math.min(0.05, (now - (last || now)) / 1000));
    }
    last = now;
    asked = requestAnimationFrame(frame);
  };
  const eye = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; last = 0; if (seen && !asked) asked = requestAnimationFrame(frame); }, { rootMargin: '80px' });
  eye.observe(canvas);
  return () => { live = false; eye.disconnect(); };
}
