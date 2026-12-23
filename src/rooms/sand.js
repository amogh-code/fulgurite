import { createTray, createAtlas, describe } from '../engine/law.js';
import { closing } from './closing.js';

const KEEPS = 8;
export const GRAIN = ['#1f4f86', '#ea6326', '#1d8f78'];
const NAMES = ['blue', 'orange', 'green'];
const bits = p => -Math.log2(Math.max(p, 1e-6));

export async function sand(app) {
  const { ledger, sound, el } = app;
  const atlas = createAtlas(await (await fetch('data/atlas.json')).json()), { worlds } = atlas;
  app.hour('morning', 4);
  sound.drone(0.35);
  app.room(4, 'Sand');
  ledger.open({ count: KEEPS, unit: 34, dark: false, left: 0.32, right: 0.68 });
  app.say('Keep 8 worlds.', 'Slide right to chase, left to run away.');

  // The machine that reads a law, on its own thread where the browser allows it.
  let worker = null, job = 0;
  const waiting = new Map();
  try { worker = new Worker(new URL('../engine/law-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { waiting.get(e.data.id)?.(e.data.at); waiting.delete(e.data.id); }; worker.onerror = () => { worker = null; waiting.forEach((f, id) => f(describe(pending.get(id)))); waiting.clear(); }; } catch { worker = null; }
  const pending = new Map();
  const read = law => new Promise(done => { if (!worker) return done(describe(law)); const id = ++job; waiting.set(id, done); pending.set(id, law); worker.postMessage({ id, law }); });

  // Nine sliders. In each, the left grain can be pulled toward the right one or pushed from it.
  const law = new Float32Array(9);
  const desk = document.createElement('div'), acts = document.createElement('div');
  desk.className = 'law';
  acts.className = 'acts';
  const cells = Array.from({ length: 9 }, (_, i) => {
    const a = Math.floor(i / 3), b = i % 3, c = document.createElement('div');
    c.className = 'cell';
    c.tabIndex = 0;
    c.setAttribute('role', 'slider');
    c.setAttribute('aria-label', `What ${NAMES[a]} feels for ${NAMES[b]}`);
    c.setAttribute('aria-valuemin', '-100');
    c.setAttribute('aria-valuemax', '100');
    c.innerHTML = `<i style="--c:${GRAIN[a]}"></i><b style="--c:${GRAIN[b]}"></b>`;
    desk.append(c);
    return c;
  });
  el.stage.append(desk, acts);
  const paint = () => cells.forEach((c, i) => {
    c.style.setProperty('--v', (law[i] + 1) / 2);
    c.setAttribute('aria-valuenow', Math.round(law[i] * 100));
    c.setAttribute('aria-valuetext', law[i] > 0.05 ? 'drawn to it' : law[i] < -0.05 ? 'driven off' : 'indifferent');
  });

  let tray, scale = 1, map = null, here = -1, seen = [], busy = false, stir = null, full = false, trail = [];
  const pin = { x: 0, y: 0, a: 0 }, glow = worlds.map(w => w.share);
  app.fit = () => {
    const { W, H } = app, a = app.region(), top = 0, h = app.sky.now.far * H;
    const count = Math.round(Math.max(420, Math.min(1500, W * h / 640)));
    const old = tray;
    tray = createTray({ count, width: W, height: h - top, reach: Math.sqrt(7.9 * W * h / count), seed: 5, pull: 0.3 });
    if (old) tray.law.set(law);
    scale = Math.sqrt(W * h / count) / 7;
    map = a.wide ? { x: W - W * 0.05 - 214, y: H * 0.15, s: 196 } : { x: W - 138, y: 142, s: 106 };
    Object.assign(desk.style, a.wide ? { left: 'var(--pad)', top: 'calc(13vh + 11.5rem)', width: 'min(21vw, 292px)' } : { left: '16px', top: H * app.sky.now.near - 166 + 'px', width: W - 32 + 'px' });
    Object.assign(acts.style, a.wide ? { left: 'var(--pad)', top: 'calc(13vh + 11.5rem + 182px)' } : { left: 'auto', right: '18px', top: 'auto', bottom: 'calc(14px + env(safe-area-inset-bottom))' });
  };
  app.fit();

  const write = (values, quick) => {
    law.set(values);
    tray.law.set(law);
    paint();
    clearTimeout(app.readTimer);
    app.readTimer = setTimeout(async () => {
      const now = Float32Array.from(law), at = await read(now);
      if (full) return;
      const w = atlas.place(at);
      if (w !== here) sound.tick();
      here = w;
      name.textContent = worlds[w].name;
    }, quick ? 10 : 160);
  };
  const name = document.createElement('p');
  name.className = 'world';
  el.stage.append(name);

  cells.forEach((c, i) => {
    const drag = e => { const r = c.getBoundingClientRect(), v = Math.max(-1, Math.min(1, ((e.clientX - r.left - 18) / (r.width - 52)) * 2 - 1)); const next = Array.from(law); next[i] = Math.abs(v) < 0.08 ? 0 : v; write(next); };
    c.addEventListener('pointerdown', e => { sound.wake(); c.setPointerCapture(e.pointerId); drag(e); });
    c.addEventListener('pointermove', e => { if (e.buttons) drag(e); });
    c.addEventListener('keydown', e => {
      const d = { ArrowLeft: -0.2, ArrowRight: 0.2, ArrowDown: -0.2, ArrowUp: 0.2 }[e.key];
      if (!d) return;
      e.preventDefault();
      const next = Array.from(law);
      next[i] = Math.max(-1, Math.min(1, next[i] + d));
      write(next);
    });
  });
  // The grains can be stirred by hand, which changes nothing about the law.
  const poke = e => { if (e.target.closest('.law, .acts, button, a')) { stir = null; return; } stir = e.type === 'pointerleave' || (e.pointerType === 'touch' && !e.buttons) ? null : { x: e.clientX, y: e.clientY, r: 90, push: e.buttons ? 9 : 2.2 }; };
  addEventListener('pointermove', poke);
  addEventListener('pointerdown', poke);
  const lift = e => { if (e.pointerType === 'touch') stir = null; };
  addEventListener('pointerup', lift);

  const button = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = label; b.onclick = () => { sound.wake(); fn(); }; acts.append(b); return b; };
  const strike = [], laws = [];
  let done;
  const finished = new Promise(r => { done = r; });
  button('Keep it', 'go', async () => {
    if (busy || full) return;
    busy = true;
    const kept = Float32Array.from(law), w = atlas.place(await read(kept)), t = seen.length;
    const s = bits(atlas.ahead(seen)[w]), at = spot(w);
    here = w;
    name.textContent = worlds[w].name;
    seen.push(w);
    laws.push(Array.from(kept, v => +v.toFixed(2)));
    strike.push(s);
    trail.push(0);
    ledger.strike(t, s, at);
    sound.thunder(s / 7);
    sound.note([293.66, 440, 587.33][t % 3], { loud: 0.3 });
    seen.forEach((_, k) => ledger.explain(k, strike[k] - bits(atlas.back(seen, k)[seen[k]])));
    app.say(seen.length < KEEPS ? `${KEEPS - seen.length} to go.` : 'All kept.', seen.length < 3 ? 'Now make one that behaves differently.' : '');
    busy = false;
    if (seen.length === KEEPS) { full = true; setTimeout(done, 1300); }
  });
  button('Roll', 'quiet', () => { const r = () => Math.random() * 2 - 1; write([r(), r(), r(), r(), r(), r(), r(), r(), r()], true); });

  const spot = w => ({ x: map.x + worlds[w].xy[0] * map.s, y: map.y + worlds[w].xy[1] * map.s });
  write([0.8, 0.2, -0.6, 0.3, 0.7, -0.2, 0.5, -0.4, 0.6], true);

  let slow = 0;
  app.draw = (g, t, dt) => {
    if (!app.calm || slow++ % 2) tray.step(stir);
    drawGrains(g, tray, scale, full ? 0.4 : 1);
    const p = atlas.ahead(seen), top = Math.max(...p);
    glow.forEach((v, i) => { glow[i] += ((full ? 0 : p[i] / top) - v) * Math.min(1, dt * 5); });
    for (let k = 0; k < trail.length; k++) trail[k] = Math.min(1, trail[k] + dt * 2.2);
    if (here >= 0) { const s = spot(here); if (!pin.a) { pin.x = s.x; pin.y = s.y; } pin.x += (s.x - pin.x) * Math.min(1, dt * 8); pin.y += (s.y - pin.y) * Math.min(1, dt * 8); pin.a = 1; }
    fog(g, app);
    drawMap(g, worlds, map, { glow, seen, trail, pin: full ? null : pin, t });
    name.style.left = Math.min(app.W - 60, Math.max(60, pin.x)) + 'px';
    name.style.top = pin.y + 12 + 'px';
  };

  await finished;
  removeEventListener('pointermove', poke);
  removeEventListener('pointerdown', poke);
  removeEventListener('pointerup', lift);
  clearTimeout(app.readTimer);
  worker?.terminate();
  desk.remove();
  acts.remove();
  name.remove();
  const smoke = seen.map((w, k) => bits(atlas.back(seen, k)[w]));
  const result = { name: 'Sand', piece: { laws, worlds: seen, names: seen.map(w => worlds[w].name), xy: seen.map(w => worlds[w].xy) }, strike, smoke };
  await closing(app, result);
  return result;
}

// Mist on the left, so the controls stay readable in front of a busy sky.
function fog(g, app) {
  const { W, H } = app, wide = W > 860 && W > H, [r, gg, b] = app.sky.now.mid.map(v => Math.round(v * 255));
  const s = wide ? g.createLinearGradient(0, 0, W * 0.34, 0) : g.createLinearGradient(0, 0, 0, 190);
  s.addColorStop(0, `rgba(${r},${gg},${b},.94)`);
  s.addColorStop(0.62, `rgba(${r},${gg},${b},.8)`);
  s.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = s;
  g.fillRect(0, 0, wide ? W * 0.34 : W, wide ? app.sky.now.far * H : 190);
  if (!wide) return;
  const bar = g.createLinearGradient(0, 0, 0, 74);
  bar.addColorStop(0.4, `rgba(${r},${gg},${b},.9)`);
  bar.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = bar;
  g.fillRect(W * 0.6, 0, W * 0.4, 74);
}

export function drawGrains(g, tray, scale, alpha = 1, colours = GRAIN) {
  const { x, y, vx, vy, kind, count } = tray, r = Math.max(1.6, 1.15 * scale);
  g.save();
  g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = colours[k];
    g.globalAlpha = 0.24 * alpha;
    g.lineWidth = r * 1.5;
    g.beginPath();
    for (let i = k; i < count; i += 3) { g.moveTo(x[i], y[i]); g.lineTo(x[i] - vx[i] * 4, y[i] - vy[i] * 4); }
    g.stroke();
    g.globalAlpha = 0.92 * alpha;
    g.lineWidth = r * 2;
    g.beginPath();
    for (let i = k; i < count; i += 3) { g.moveTo(x[i], y[i]); g.lineTo(x[i] - vx[i] * 0.8, y[i] - vy[i] * 0.8 + 0.01); }
    g.stroke();
    void kind;
  }
  g.restore();
}

// Every kind of world a law can make, close together when they behave alike.
export function drawMap(g, worlds, m, { glow = [], seen = [], trail = [], pin = null, ink = '21,36,45', plate = true }) {
  const at = i => [m.x + worlds[i].xy[0] * m.s, m.y + worlds[i].xy[1] * m.s], u = m.s / 178;
  g.save();
  if (plate) {
    g.fillStyle = 'rgba(232,239,241,.84)';
    g.beginPath();
    g.arc(m.x + m.s / 2, m.y + m.s / 2, m.s * 0.76, 0, 7);
    g.fill();
  }
  for (let i = 0; i < worlds.length; i++) {
    const [x, y] = at(i), v = glow[i] || 0;
    if (v > 0.03) {
      const h = g.createRadialGradient(x, y, 0, x, y, 24 * u);
      h.addColorStop(0, `rgba(255,255,255,${0.95 * v})`);
      h.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = h;
      g.fillRect(x - 24 * u, y - 24 * u, 48 * u, 48 * u);
    }
    g.beginPath();
    g.arc(x, y, 3.6 * u, 0, 7);
    g.fillStyle = `rgba(${ink},${0.3})`;
    g.fill();
  }
  g.lineJoin = g.lineCap = 'round';
  seen.forEach((w, k) => {
    if (!k) return;
    const [x0, y0] = at(seen[k - 1]), [x1, y1] = at(w), f = trail[k] ?? 1;
    const bend = 0.16, cx = (x0 + x1) / 2 + (y1 - y0) * bend, cy = (y0 + y1) / 2 - (x1 - x0) * bend;
    g.beginPath();
    g.moveTo(x0, y0);
    for (let s = 1; s <= 16 * f; s++) { const q = s / 16; g.lineTo((1 - q) ** 2 * x0 + 2 * q * (1 - q) * cx + q * q * x1, (1 - q) ** 2 * y0 + 2 * q * (1 - q) * cy + q * q * y1); }
    g.strokeStyle = `rgba(${ink},.62)`;
    g.lineWidth = 1.6 * u;
    g.stroke();
  });
  seen.forEach((w, k) => {
    const [x, y] = at(w), again = seen.slice(0, k).filter(v => v === w).length;
    g.beginPath();
    g.arc(x, y, (6 + again * 4) * u, 0, 7);
    if (again) { g.strokeStyle = `rgba(${ink},.8)`; g.lineWidth = 1.5 * u; g.stroke(); } else { g.fillStyle = `rgb(${ink})`; g.fill(); }
  });
  if (pin) { g.beginPath(); g.arc(pin.x, pin.y, 9.5 * u, 0, 7); g.strokeStyle = '#e2561c'; g.lineWidth = 2.4 * u; g.stroke(); }
  g.restore();
}
