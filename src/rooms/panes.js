import { GLASS } from '../stage/glass.js';
import { EMPTY } from '../engine/grid.js';

export const TONES = [220, 392, 293.66, 329.63, 493.88];

// The controls for glazing a window: a grid you can click, drag across or walk with the
// arrow keys, and a tray of glass. `put(i, colour)` is called for each empty pane touched.
export function createPanes(app, N, board, put) {
  const { el, sound } = app, cells = N * N;
  const grid = document.createElement('div'), tray = document.createElement('div');
  const state = { colour: 0, over: -1, grid, tray, x: 0, y: 0, s: 0 };
  grid.className = 'panes';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'The window');
  tray.className = 'glasses';
  tray.setAttribute('role', 'radiogroup');
  tray.setAttribute('aria-label', 'Colour of glass');
  const where = i => `Row ${Math.floor(i / N) + 1}, pane ${i % N + 1}`;
  const panes = board.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = i ? -1 : 0;
    b.setAttribute('aria-label', `${where(i)}, empty`);
    grid.append(b);
    return b;
  });
  const choose = k => { state.colour = k; picks.forEach((b, j) => b.setAttribute('aria-checked', String(j === k))); };
  const picks = GLASS.map((c, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.setProperty('--c', c.css);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', c.name);
    b.onclick = () => { choose(k); sound.wake(); sound.note(TONES[k], { loud: 0.25 }); };
    tray.append(b);
    return b;
  });
  choose(0);
  el.stage.append(grid, tray);

  const touch = i => {
    if (i < 0 || board[i] !== EMPTY) return;
    const k = state.colour;
    if (put(i, k) !== false) panes[i].setAttribute('aria-label', `${where(i)}, ${GLASS[k].name}`);
  };
  let held = false;
  const under = e => { const c = Math.floor((e.clientX - state.x) / state.s * N), r = Math.floor((e.clientY - state.y) / state.s * N); return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : -1; };
  grid.addEventListener('pointerdown', e => { e.preventDefault(); held = true; sound.wake(); grid.setPointerCapture(e.pointerId); touch(under(e)); });
  grid.addEventListener('pointermove', e => { state.over = under(e); if (held) touch(state.over); });
  for (const type of ['pointerup', 'pointercancel']) grid.addEventListener(type, e => { held = false; if (e.pointerType === 'touch') state.over = -1; });
  grid.addEventListener('pointerleave', () => { state.over = -1; });
  const keys = e => {
    const k = '12345'.indexOf(e.key);
    if (e.key.length === 1 && k >= 0) return choose(k);
    const i = panes.indexOf(document.activeElement);
    if (i < 0) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[e.key];
    if (step) {
      const j = i + step;
      if (j < 0 || j >= cells || (Math.abs(step) === 1 && Math.floor(j / N) !== Math.floor(i / N))) return;
      e.preventDefault();
      panes[i].tabIndex = -1;
      panes[j].tabIndex = 0;
      panes[j].focus();
    } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); touch(i); }
  };
  addEventListener('keydown', keys);

  state.fit = (x, y, s) => {
    Object.assign(state, { x, y, s });
    Object.assign(grid.style, { left: x + 'px', top: y + 'px', width: s + 'px', height: s + 'px', gridTemplate: `repeat(${N}, 1fr) / repeat(${N}, 1fr)` });
  };
  state.close = () => { removeEventListener('keydown', keys); tray.remove(); grid.style.pointerEvents = 'none'; };
  return state;
}
