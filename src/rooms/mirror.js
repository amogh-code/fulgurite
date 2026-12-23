import { createGridReader, habitsFrom, EMPTY } from '../engine/grid.js';
import { GLASS, drawWindow } from '../stage/glass.js';
import { createPanes, TONES } from './panes.js';
import { halo } from './window.js';
import { closing } from './closing.js';
import { lcg } from '../engine/law.js';

export const N = 6;
const K = GLASS.length, CELLS = N * N, bits = p => -Math.log2(Math.max(p, 1e-6));
// Upright on a phone, the reflection lies foreshortened in the water so your own panes stay big.
const SQUASH = innerHeight < 720 ? 0.3 : 0.5;
const best = p => p.indexOf(Math.max(...p));

// The double has studied the window you made in room two. It glazes the whole of this one ahead
// of you, and re-imagines the rest each time you do something it didn't expect.
export async function mirror(app) {
  const { ledger, sound } = app, before = app.results.window;
  const reader = createGridReader(N, K, before ? habitsFrom(before.N, K, before.piece) : null);
  app.hour('still', 4);
  app.sky.set({ wet: 1, seconds: 4 });
  sound.drone(0.25);
  app.room(5, 'Mirror');
  ledger.open({ count: CELLS, unit: 50, dark: false });
  app.say('It has already guessed.', 'Fill your side. Prove it wrong.');

  const board = new Array(CELLS).fill(EMPTY), double = new Array(CELLS).fill(EMPTY), order = [], strike = [], glass = [];
  const fresh = new Float32Array(CELLS), glint = new Float32Array(CELLS), turn = new Float32Array(CELLS), crack = new Float32Array(CELLS), sure = new Float32Array(CELLS);
  let bets = [], queue = [], done, gap = 0, wide = true, knew = 0, told = false;
  const finished = new Promise(r => { done = r; });
  // It pictures a whole window, not an average one: where it has no strong view it follows its
  // own hunches, and it keeps a hunch until your moves make it unlikely.
  const luck = lcg(before ? before.piece.reduce((s, v, i) => s + v * (i + 3), 11) : 29), path = [...Array(CELLS).keys()].sort(() => luck() - 0.5);
  const imagine = () => {
    const dream = board.slice();
    board.forEach((v, i) => { bets[i] = v === EMPTY ? reader.predict(board, i) : null; });
    const keep = i => double[i] !== EMPTY && bets[i][double[i]] > 0.55 * Math.max(...bets[i]);
    for (const i of path) if (bets[i] && keep(i)) dream[i] = double[i];
    for (const i of path) {
      if (!bets[i] || keep(i)) continue;
      let k = best(bets[i]);
      if (bets[i][k] < 0.45) {
        const p = reader.predict(dream, i).map(v => v ** 2.2);
        let u = luck() * p.reduce((x, y) => x + y, 0);
        k = p.findIndex(v => (u -= v) < 0);
        if (k < 0) k = best(p);
      }
      dream[i] = k;
      if (double[i] !== k) { double[i] = k; turn[i] = 1; }
    }
  };
  imagine();

  const ui = createPanes(app, N, board, (i, colour) => {
    if (order.length >= CELLS) return false;
    const s = bits(bets[i][colour]), t = order.length, u = ui.s / N, right = double[i] === colour;
    board[i] = colour;
    order.push(i);
    strike.push(s);
    glass.push(0);
    fresh[i] = 1;
    if (right) knew++; else crack[i] = 0.001;
    sound.note(TONES[colour], { loud: 0.3 });
    sound.thunder(right ? 0 : Math.max(0.2, (s - 1.4) / 4));
    ledger.strike(t, s, { x: ui.x + (i % N + 0.5) * u, y: ui.y + (Math.floor(i / N) + 0.5) * u });
    imagine();
    queue = order.map((_, k) => k).reverse();
    if (!right && !told) { told = true; app.aside('It didn’t expect that of you.', 4200); }
    if (order.length === CELLS) setTimeout(done, 1300);
    return true;
  });
  app.fit = () => {
    const a = app.region(), { W, H } = app;
    wide = a.wide;
    if (wide) {
      gap = Math.max(26, W * 0.022);
      const low = H * 0.655, S = Math.floor(Math.min(low - a.y, (W * 0.63 - gap * 2) / 2));
      ui.fit(Math.round(W * 0.95 - S * 2 - gap * 2), Math.round(low - S), S);
      Object.assign(ui.tray.style, { left: 'var(--pad)', top: 'calc(13vh + 11.5rem)', transform: '' });
    } else {
      gap = 9;
      const top = a.y + 62, S = Math.floor(Math.min(W - 40, (H * 0.705 - top - gap * 2) / (1 + SQUASH)));
      ui.fit(Math.round((W - S) / 2), top, S);
      Object.assign(ui.tray.style, { left: '50%', top: a.y - 4 + 'px', transform: 'translateX(-50%)' });
    }
  };
  app.fit();

  app.draw = (g, t, dt) => {
    const until = performance.now() + 5, { x, y, s: S } = ui;
    while (queue.length && performance.now() < until) {
      const k = queue.shift(), i = order[k], was = glass[k];
      glass[k] = strike[k] - bits(reader.predict(board, i)[board[i]]);
      ledger.explain(k, glass[k]);
      if (glass[k] - was > 0.8 && strike[k] > 1.4 && order.length > 6) { glint[i] = 1; sound.fuse(glass[k] - was); }
    }
    for (let i = 0; i < CELLS; i++) {
      fresh[i] *= Math.exp(-dt * 5);
      turn[i] *= Math.exp(-dt * 3.4);
      glint[i] = Math.max(0, glint[i] - dt * 1.1);
      if (crack[i]) crack[i] = Math.min(1, crack[i] + dt * 5);
      sure[i] += ((bets[i] ? 0.22 + 0.62 * Math.max(0, (Math.max(...bets[i]) - 0.2) / 0.8) : 1) - sure[i]) * Math.min(1, dt * 5);
    }
    halo(g, x, y, S, 0.3);
    drawWindow(g, board, N, x, y, S, i => (board[i] === EMPTY ? { ghost: i === ui.over ? ui.colour : undefined } : { fresh: fresh[i], glint: glint[i] }), { dark: 0.62 });
    drawDouble(g, double, x, y, S, gap, wide, { sure, turn, crack, t });
  };

  await finished;
  ui.close();
  const smoke = order.map(i => bits(reader.predict(board, i)[board[i]]));
  smoke.forEach((v, k) => ledger.explain(k, strike[k] - v));
  const result = { name: 'Mirror', piece: board, double: double.slice(), N, order, strike, smoke, knew };
  const end = closing(app, result);
  app.aside(`Your reflection guessed ${knew} of ${CELLS}.`);
  await end;
  app.sky.set({ wet: 0, seconds: 3 });
  return result;
}

// Drawn as a true reflection: flipped, cooler, and moving a little like something in water.
export function drawDouble(g, double, x, y, S, gap, wide, { sure, turn, crack, t = 0, plain = false }) {
  g.save();
  if (!plain) {
    // The mirror itself
    const s = wide ? g.createLinearGradient(0, y - 20, 0, y + S + 20) : g.createLinearGradient(x - 10, 0, x + S + 10, 0);
    s.addColorStop(0, 'rgba(21,36,45,0)'); s.addColorStop(0.5, 'rgba(21,36,45,.65)'); s.addColorStop(1, 'rgba(21,36,45,0)');
    g.fillStyle = s;
    if (wide) g.fillRect(x + S + gap - 0.75, y - 20, 1.5, S + 40); else g.fillRect(x - 10, y + S + gap - 0.75, S + 20, 1.5);
  }
  if (wide) { g.translate(2 * (x + S + gap), 0); g.scale(-1, 1); } else { g.translate(0, (y + S + gap) * (1 + SQUASH)); g.scale(1, -SQUASH); }
  const none = double.map(() => EMPTY), u = S / N;
  drawWindow(g, none, N, x, y, S, () => ({}), { dark: 0.4, lead: '#2c3d47' });
  for (let i = 0; i < CELLS; i++) {
    const px = x + (i % N) * u, py = y + Math.floor(i / N) * u, b = S * 0.0043, a = sure ? sure[i] : 1;
    const [r, gg, bb] = GLASS[double[i]].rgb, sway = sure ? Math.sin(t * 1.3 + i * 0.9) * 0.03 : 0;
    g.fillStyle = `rgba(${r * 0.86 | 0},${gg * 0.92 | 0},${bb * 0.98 + 6 | 0},${Math.min(1, a + sway)})`;
    g.fillRect(px + b, py + b, u - b * 2, u - b * 2);
    if (turn?.[i] > 0.02) { g.fillStyle = `rgba(255,255,255,${0.6 * turn[i]})`; g.fillRect(px + b, py + b, u - b * 2, u - b * 2); }
    if (crack?.[i]) breakPane(g, px, py, u, i, crack[i]);
  }
  g.restore();
}

function breakPane(g, x, y, u, seed, grow) {
  const h = k => { const v = Math.sin(seed * 91.7 + k * 47.3) * 43758.5; return v - Math.floor(v); };
  const cx = x + u * (0.35 + 0.3 * h(1)), cy = y + u * (0.35 + 0.3 * h(2));
  g.save();
  g.beginPath(); g.rect(x, y, u, u); g.clip();
  g.fillStyle = `rgba(18,30,38,${0.42 * grow})`;
  g.fillRect(x, y, u, u);
  for (const [w, c] of [[2.6, 'rgba(18,30,38,.6)'], [1.1, 'rgba(255,255,255,.95)']]) {
    g.lineWidth = w; g.strokeStyle = c;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      let a = (k + h(k + 3) * 0.8) / 6 * 6.283, px = cx, py = cy;
      g.moveTo(px, py);
      for (let j = 0; j < 3; j++) { a += (h(k * 5 + j + 9) - 0.5) * 0.8; px += Math.cos(a) * u * 0.34 * grow; py += Math.sin(a) * u * 0.34 * grow; g.lineTo(px, py); }
    }
    g.stroke();
  }
  g.restore();
}
