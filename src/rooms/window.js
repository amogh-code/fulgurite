import { createGridReader, EMPTY } from '../engine/grid.js';
import { GLASS, drawWindow, drawLight } from '../stage/glass.js';
import { createPanes, TONES } from './panes.js';
import { closing } from './closing.js';

export const N = 7, K = GLASS.length;
const CELLS = N * N, bits = p => -Math.log2(Math.max(p, 1e-6));
const best = p => p.indexOf(Math.max(...p));

export async function glazing(app) {
  const { ledger, sound } = app;
  const reader = createGridReader(N, K);
  app.hour('night', 3);
  sound.drone(0.8);
  app.room(2, 'Window');
  ledger.open({ count: CELLS, unit: 50, dark: true });
  app.say('Fill the window.', 'The faint tint is its guess.');

  const board = new Array(CELLS).fill(EMPTY), order = [], strike = [], glass = [], told = new Set();
  const fresh = new Float32Array(CELLS), glint = new Float32Array(CELLS), lean = new Float32Array(CELLS);
  let bets = [], queue = [], done;
  const finished = new Promise(r => { done = r; });
  const bet = () => { bets = board.map((v, i) => (v === EMPTY ? reader.predict(board, i) : null)); };
  bet();
  const once = (key, text, hold = 4200) => { if (!told.has(key)) { told.add(key); app.aside(text, hold); } };

  const ui = createPanes(app, N, board, (i, colour) => {
    if (order.length >= CELLS) return false;
    const s = bits(bets[i][colour]), t = order.length, u = ui.s / N;
    board[i] = colour;
    order.push(i);
    strike.push(s);
    glass.push(0);
    fresh[i] = 1;
    sound.note(TONES[colour], { loud: 0.34 });
    sound.thunder(Math.max(0, (s - 1.7) / 4));
    ledger.strike(t, s, { x: ui.x + (i % N + 0.5) * u, y: ui.y + (Math.floor(i / N) + 0.5) * u });
    bet();
    queue = order.map((_, k) => k).reverse();
    if (t === 20 && strike.slice(-10).reduce((a, b) => a + b, 0) < 9) once('flat', 'It knows what you’ll do.');
    if (order.length === CELLS) setTimeout(done, 1100);
    return true;
  });
  app.fit = () => {
    const a = app.region(), low = app.H * (a.wide ? 0.655 : 0.71);
    const S = Math.floor(Math.min(a.w - (a.wide ? 0 : 6), low - a.y - (a.wide ? 0 : 74)));
    ui.fit(Math.round(app.W / 2 - S / 2), Math.round(a.wide ? low - S : a.y + 72), S);
    ui.tray.classList.toggle('tall', a.wide);
    Object.assign(ui.tray.style, a.wide ? { left: ui.x + S + 44 + 'px', top: ui.y + S / 2 + 'px', transform: 'translateY(-50%)' } : { left: '50%', top: a.y + 'px', transform: 'translateX(-50%)' });
  };
  app.fit();

  app.draw = (g, t, dt) => {
    const until = performance.now() + 5, { x, y, s: S } = ui;
    while (queue.length && performance.now() < until) {
      const k = queue.shift(), i = order[k], before = glass[k];
      glass[k] = strike[k] - bits(reader.predict(board, i)[board[i]]);
      ledger.explain(k, glass[k]);
      if (glass[k] - before > 0.8 && strike[k] > 1.4 && order.length > 6) { glint[i] = 1; sound.fuse(glass[k] - before); once('glass', 'You gave it a reason.'); }
    }
    for (let i = 0; i < CELLS; i++) {
      fresh[i] *= Math.exp(-dt * 5);
      glint[i] = Math.max(0, glint[i] - dt * 1.1);
      lean[i] += ((bets[i] ? Math.max(0, (Math.max(...bets[i]) - 0.24) / 0.76) : 0) - lean[i]) * Math.min(1, dt * 6);
    }
    drawLight(g, board, N, x + S / 2, y + S + 4, app.sky.now.near * app.H - 1, S, 1.5, 0.85);
    halo(g, x, y, S, 0.1 + 0.2 * order.length / CELLS);
    drawWindow(g, board, N, x, y, S, i => (board[i] === EMPTY
      ? { tint: bets[i] ? [best(bets[i]), 0.05 + 0.6 * lean[i]] : null, ghost: i === ui.over ? ui.colour : undefined }
      : { fresh: fresh[i], glint: glint[i] }));
  };

  await finished;
  ui.close();
  const smoke = order.map(i => bits(reader.predict(board, i)[board[i]]));
  smoke.forEach((v, k) => ledger.explain(k, strike[k] - v));
  const result = { name: 'Window', piece: board, N, order, strike, smoke };
  await closing(app, result, () => order.forEach((i, k) => setTimeout(() => { fresh[i] = 0.5; if (k % 2 === 0) sound.note(TONES[board[i]], { loud: 0.14 }); }, k * 45)));
  return result;
}

// A pale glow behind a window, so the glass always has something to let through.
export function halo(g, x, y, S, a) {
  const h = g.createRadialGradient(x + S / 2, y + S * 0.45, S * 0.1, x + S / 2, y + S * 0.45, S * 1.05);
  h.addColorStop(0, `rgba(224,236,244,${a})`);
  h.addColorStop(1, 'rgba(224,236,244,0)');
  g.fillStyle = h;
  g.fillRect(x - S, y - S, S * 3, S * 2.1);
}
