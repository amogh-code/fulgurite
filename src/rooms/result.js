import { createSculpture } from '../stage/sculpture.js';
import { drawPiece, ORDER } from './pieces.js';
import { score } from './closing.js';
import { SCALE } from '../engine/scale.js';

const LINK = 'amogh-code.github.io/fulgurite', KEY = 'fulgurite.last';
const NAMES = { bell: 'Bell', window: 'Window', lens: 'Lens', sand: 'Sand', mirror: 'Mirror' };

export const lastRun = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

export function grade(results) {
  const rooms = ORDER.map(k => { const s = score(results[k]), top = SCALE[k].ceiling; return { key: k, ...s, mark: Math.min(100, 100 * s.glass / top), up: s.smoke / top, down: s.glass / top }; });
  return { rooms, mark: Math.round(rooms.reduce((a, r) => a + r.mark, 0) / rooms.length) };
}

// Before any number appears: which one do you believe in?
export async function keep(app) {
  const { el, sound, results } = app;
  app.hour('clear', 3);
  app.ledger.fade(0);
  el.where.textContent = '';
  document.body.classList.add('keeping');
  app.say('Which one would you keep?');
  const row = document.createElement('div');
  row.className = 'wall';
  el.stage.append(row);
  const kept = await new Promise(done => ORDER.forEach(k => {
    const b = frame(k, results[k], 'button');
    b.onclick = () => { sound.wake(); sound.note(440, { loud: 0.4 }); b.classList.add('kept'); setTimeout(() => done(k), 650); };
    row.append(b);
  }));
  row.remove();
  document.body.classList.remove('keeping');
  return kept;
}

function frame(k, result, tag = 'div', px = 520) {
  const b = document.createElement(tag), c = document.createElement('canvas'), n = document.createElement('span');
  if (tag === 'button') b.type = 'button';
  b.className = 'work';
  c.width = c.height = px;
  document.fonts.ready.then(() => { const g = c.getContext('2d'); g.clearRect(0, 0, px, px); drawPiece(g, k, result, 0, 0, px); });
  n.textContent = NAMES[k];
  b.append(c, n);
  return b;
}

export async function result(app, kept) {
  const { el, sky, sound, results } = app, { rooms, mark } = grade(results);
  try { localStorage.setItem(KEY, JSON.stringify({ results, kept })); } catch { /* private window: the result just isn't remembered */ }
  app.clear();
  app.ledger.open({ count: 0 });
  el.say.classList.add('off');
  document.body.classList.add('result');
  app.hour('dug', 2.5);
  const wide = app.W > 860 && app.W > app.H, near = wide ? 0.24 : 0.2;
  sky.set({ far: near - 0.05, near, wet: 0, seconds: 2.5 });
  sound.drone(0.5);

  const best = rooms.reduce((a, b) => (b.mark > a.mark ? b : a)), mine = rooms.find(r => r.key === kept) || best;
  // One plain sentence about how the glass was won or lost.
  const up = rooms.reduce((a, r) => a + r.up, 0) / 5, down = rooms.reduce((a, r) => a + r.down, 0) / 5;
  const plain = up + down < 0.5 ? 'It guessed most of your moves. Break your own patterns more.'
    : down < 0.28 ? 'You were hard to guess, but it rarely found a reason. Bring your surprises back.'
      : 'You were hard to guess, and it still made sense.';
  const taste = mine === best ? `You kept ${NAMES[kept]}. The ground agrees.` : `You kept ${NAMES[kept]}. Most of your glass is in ${NAMES[best.key]}.`;
  el.after.hidden = false;
  el.after.innerHTML = `
    <section class="dig">
      <canvas class="body" role="img" aria-label="A glass sculpture grown from your moves"></canvas>
      <div class="told"><p class="mark"><span>0</span></p>
        <div class="words"><p class="of">out of 100</p><p class="plain">${plain}</p></div>
        <div class="acts2"><button type="button" class="go save">Save picture</button><button type="button" class="quiet again">Play again</button></div></div>
      ${ORDER.map(k => `<p class="callout">${NAMES[k]}</p>`).join('')}
    </section>
    <section class="hang"><h2>${taste}</h2><div class="wall"></div></section>
    <section class="depths"><h2>Up: surprises with no reason. Down: surprises that made sense.</h2><canvas class="bars" role="img"></canvas>
      <p>Your mark counts only what is below the line. A metronome repeats itself, a coin means nothing, and 100 is the most a computer search could find. It can’t rank you against people yet.</p></section>
    <now-you-know><p>Random is easy to make and impossible to explain.</p><p>Habit is easy to explain and never strikes.</p><p>An idea does both: a surprise, then a reason.</p></now-you-know>
    <footer><a href="how.html">How it works</a></footer>`;
  window.Amogh?.tuck(false);
  const $ = s => el.after.querySelector(s), canvas = $('.body'), bars = $('.bars');
  document.body.classList.add('scrolls');
  scrollTo(0, 0);
  const wall = $('.wall');
  ORDER.forEach(k => { const f = frame(k, results[k]); if (k === kept) f.classList.add('kept'); f.lastChild.textContent = `${NAMES[k]} ${Math.round(rooms.find(r => r.key === k).mark)}`; wall.append(f); });
  bars.setAttribute('aria-label', rooms.map(r => `${NAMES[r.key]}: ${Math.round(r.glass)} bits of glass, ${Math.round(r.smoke)} of smoke`).join('. '));

  const glass = createSculpture(canvas, ORDER.map(k => results[k]));
  const labels = [...el.after.querySelectorAll('.callout')];
  app.fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    glass.resize(w, h, Math.min(app.dpr, 1.75), { near: near * app.H / h, x: app.W > 860 && app.W > app.H ? 0.2 : 0 });
    drawBars(bars, rooms, app.dpr);
  };
  app.fit();
  document.fonts.ready.then(() => drawBars(bars, rooms, app.dpr));

  let yaw = 0, spin = 0.16, grip = null, grown = app.calm ? 1.4 : 0;
  canvas.addEventListener('pointerdown', e => { grip = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (grip === null) return; spin = (e.clientX - grip) * 0.35; yaw += (e.clientX - grip) * 0.008; grip = e.clientX; });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { grip = null; });
  app.draw = (g, t, dt) => {
    const y = scrollY / app.H;
    sky.scroll = y;
    if (y > 1.05) return;
    if (grown < 1.6) {
      grown += dt * 0.24;
      const n = $('.mark span');
      n.textContent = Math.round(mark * Math.min(1, grown / 1.02));
      if (Math.random() < dt * 6 && grown < 1) sound.fuse(2);
    }
    if (grip === null) { spin += ((app.calm ? 0 : 0.16) - spin) * Math.min(1, dt * 1.6); yaw += spin * dt; }
    glass.draw(t, yaw, grown);
    labels.forEach((c, k) => {
      const p = glass.project([0, glass.body.middles[k][1], 0]);
      if (!p) return;
      const w = canvas.clientWidth, side = Math.min(w - c.offsetWidth - 14, p[0] * w + Math.min(170, w * 0.3));
      c.style.transform = `translate(${side}px, ${p[1] * canvas.clientHeight - 12}px)`;
      c.style.opacity = grown > 0.2 + k * 0.17 ? 1 : 0;
    });
  };
  sky.flash(wide ? 0.6 : 0.5, 0.05, 1);
  sound.thunder(1);
  $('.again').onclick = () => { location.href = './'; };
  $('.save').onclick = async e => {
    const b = e.target;
    b.disabled = true;
    const blob = await card(results, rooms, mark, yaw), file = new File([blob], 'fulgurite.png', { type: 'image/png' });
    b.disabled = false;
    try { if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch { return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'fulgurite.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
}

function drawBars(c, rooms, dpr) {
  const W = c.clientWidth, H = c.clientHeight, g = c.getContext('2d');
  c.width = W * dpr; c.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const mean = k => ORDER.reduce((s, r) => s + Math.max(0, SCALE[r][k][1]) / SCALE[r].ceiling, 0) / 5, air = k => ORDER.reduce((s, r) => s + Math.min(1.6, (SCALE[r][k][0] - Math.max(0, SCALE[r][k][1])) / SCALE[r].ceiling), 0) / 5;
  const all = [...rooms.map(r => ({ name: NAMES[r.key], up: r.up, down: r.down })), { name: 'Metronome', up: air('metronome'), down: mean('metronome'), other: 1 }, { name: 'Coin', up: air('coin'), down: mean('coin'), other: 1 }];
  const small = W < 600, y = H * 0.5, u = H * 0.4;
  g.strokeStyle = 'rgba(232,240,240,.5)';
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
  g.font = `350 ${small ? 11.5 : 16}px Geologica, sans-serif`;
  g.textAlign = 'center';
  g.lineCap = 'round';
  all.forEach((b, i) => {
    const x = W * (i + 0.5 + (i > 4 ? 0.12 : -0.06)) / 7.1, up = Math.min(1, b.up / 1.6) * u, down = b.down * u, w = small ? 8 : 15;
    const s = g.createLinearGradient(0, y, 0, y - up);
    s.addColorStop(0, 'rgba(226,236,238,.62)'); s.addColorStop(1, 'rgba(226,236,238,.04)');
    g.strokeStyle = s; g.lineWidth = 1.3;
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + k * w * 0.18, y - 2); g.bezierCurveTo(x + k * w * 0.3, y - up * 0.4, x + k * w * 0.1 - 5, y - up * 0.7, x + k * w * 0.5 + 3, y - up * (1 - Math.abs(k) * 0.07)); g.stroke(); }
    if (down > 1) {
      const q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      q.addColorStop(0, '#d9fff3'); q.addColorStop(0.3, '#8fdcc6'); q.addColorStop(1, '#2f7d70');
      g.fillStyle = q;
      g.beginPath(); g.moveTo(x - w / 2, y + 1); g.bezierCurveTo(x - w * 0.5, y + down * 0.6, x - w * 0.1, y + down * 0.8, x, y + down); g.bezierCurveTo(x + w * 0.2, y + down * 0.8, x + w * 0.5, y + down * 0.6, x + w / 2, y + 1); g.fill();
    }
    g.fillStyle = b.other ? 'rgba(232,240,240,.72)' : '#eff4f4';
    g.fillText(b.name, x, H - 6);
  });
}

async function card(results, rooms, mark, yaw) {
  await document.fonts.ready;
  const W = 1080, H = 1350, c = document.createElement('canvas'), g = c.getContext('2d'), near = 0.2;
  c.width = W; c.height = H;
  const sky = g.createLinearGradient(0, 0, 0, H * near);
  sky.addColorStop(0, '#c3dae5'); sky.addColorStop(1, '#f8f5ec');
  g.fillStyle = sky; g.fillRect(0, 0, W, H * near);
  const earth = g.createLinearGradient(0, H * near, 0, H);
  earth.addColorStop(0, '#4d5f68'); earth.addColorStop(0.55, '#1c2b34'); earth.addColorStop(1, '#101c23');
  g.fillStyle = earth; g.fillRect(0, H * near, W, H);
  g.fillStyle = '#eef0ec'; g.fillRect(0, H * near - 2, W, 3);
  const s = document.createElement('canvas'), glass = createSculpture(s, ORDER.map(k => results[k]));
  glass.resize(W, 1010, 1, { near: H * near / 1010, x: 0.16 });
  glass.draw(3, yaw, 3);
  g.drawImage(s, 0, 0);
  const type = (text, x, y, size, weight, sharp, align = 'left') => { c.style.fontVariationSettings = `"SHRP" ${sharp}`; g.font = `${weight} ${size}px Geologica, sans-serif`; g.textAlign = align; g.fillText(text, x, y); };
  g.fillStyle = '#eff4f4';
  type(String(mark), 58, H * near + 290, 290, 200, 100);
  type('out of 100', 74, H * near + 348, 34, 300, 0);
  ORDER.forEach((k, i) => { const u = 178, x = 60 + i * 195.5; drawPiece(g, k, results[k], x, 1030, u); g.fillStyle = '#eff4f4'; type(`${NAMES[k]} ${Math.round(rooms[i].mark)}`, x + u / 2, 1030 + u + 34, 23, 400, 0, 'center'); });
  type('Fulgurite', 60, H - 38, 30, 450, 0);
  type(LINK, 222, H - 38, 24, 300, 0);
  type('Built by Amogh Sai Krishnan', W - 60, H - 38, 24, 300, 0, 'right');
  return new Promise(r => c.toBlob(r, 'image/png'));
}
