import { loadWords } from '../engine/words.js';
import { closing } from './closing.js';

// Three lenses in a row. Each holds three words; the word that holds them starts the next one.
const LENSES = 3, FIRST = 'glass', LIGHT = [[150, 184, 255], [255, 196, 106], [132, 232, 200]];
let shelf = null;
export const readyWords = () => (shelf ||= loadWords());

export async function lens(app) {
  const { ledger, sound, el } = app;
  app.hour('dawn', 3);
  sound.drone(0.6);
  app.room(3, 'Lens');
  ledger.open({ count: LENSES * 3, unit: 19, dark: true, left: 0.3, right: 0.94 });
  app.say('Type an unrelated word.');
  const words = await readyWords();
  const share = (w, f) => Math.max(0, Math.min(1, (words.ahead(w, []) - words.back(w, f)) / 8));

  const form = document.createElement('form'), input = document.createElement('input'), enter = document.createElement('button'), hint = document.createElement('p');
  form.className = 'lens-ask';
  Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go', maxLength: 18 });
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  enter.type = 'submit';
  enter.textContent = 'Enter';
  hint.setAttribute('aria-live', 'polite');
  form.append(input, enter, hint);
  el.stage.append(form);

  const chain = [], strike = [], smoke = [];
  let row = 0, set = [], focus = -1, held = [0, 0, 0], aim = [0, 0, 0], lit = 0, spotlight = 0, geo = null, gone = 0;
  const tags = [0, 1, 2, 3].map(() => { const t = document.createElement('span'); t.className = 'lens-word'; el.stage.append(t); return t; });

  app.fit = () => {
    const { W, H } = app, a = app.region(), wide = a.wide;
    geo = wide
      ? { wide, words: [0.16, 0.48, 0.8].map(f => ({ x: W * 0.385, y: a.y + a.h * f })), lens: { x: W * 0.575, y: a.y + a.h * 0.48, long: a.h * 0.88, thick: W * 0.034 }, focus: { x: W * 0.8, y: a.y + a.h * 0.48 } }
      : { wide, words: [0, 1, 2].map(k => ({ x: W * (0.27 + 0.23 * k), y: a.y + 24 + k * 44 })), lens: { x: W / 2, y: a.y + 176, long: W * 0.8, thick: 20 }, focus: { x: W / 2, y: a.y + 268 } };
    tags.forEach((t, k) => { const p = geo.words[k] || geo.focus; t.style.left = p.x + 'px'; t.style.top = p.y + 'px'; });
    place();
  };
  const place = () => {
    const p = row < 3 ? geo.words[row] : geo.focus;
    form.style.left = Math.max(app.W < 500 ? 100 : 0, Math.min(app.W - (app.W < 500 ? 100 : 0), p.x)) + 'px';
    form.style.top = p.y + 'px';
  };
  app.fit();

  const stem = w => w.slice(0, Math.max(4, Math.ceil(w.length * 0.6)));
  const check = () => {
    const w = words.find(input.value);
    if (!input.value.trim()) return { w: -1, why: '' };
    if (w < 0) return { w, why: 'Not in its dictionary.' };
    const s = words.spell(w);
    const twin = [...set, ...chain.flatMap(c => [...c.set, c.focus])].some(v => { const t = words.spell(v); return t === s || (row === 3 && set.includes(v) && (t.startsWith(stem(s)) || s.startsWith(stem(t)))); });
    return twin ? { w: -1, why: 'Already used.' } : { w, why: '' };
  };
  let ask;
  input.addEventListener('input', () => {
    const { w } = check();
    hint.textContent = '';
    form.classList.toggle('ready', w >= 0);
    sound.wake();
    if (row === 3) aim = w >= 0 ? set.map(v => share(v, w)) : [0, 0, 0];
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const { w, why } = check();
    if (w < 0) { hint.textContent = why; form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); return; }
    ask(w);
  });
  const prompt = label => new Promise(done => {
    ask = w => { form.hidden = true; done(w); };
    input.value = '';
    hint.textContent = '';
    form.classList.remove('ready');
    form.classList.toggle('last', row === 3);
    input.placeholder = label;
    input.setAttribute('aria-label', row === 3 ? 'One word that fits all three' : 'An unrelated word');
    form.hidden = false;
    place();
    input.focus({ preventScroll: true });
  });
  const show = (k, w) => { tags[k].textContent = words.spell(w); tags[k].classList.add('on'); };
  const hit = (bits, at) => {
    const i = strike.length;
    strike.push(bits);
    smoke.push(bits);
    sound.thunder(Math.min(1, bits / 15));
    sound.note(220 * [1, 1.189, 1.335, 1.498, 1.782][i % 5], { loud: 0.4 });
    ledger.strike(i, bits * 0.5, at);
    ledger.slots()[i].bits = bits;
    return i;
  };
  const settle = (i, bits) => { smoke[i] = Math.min(strike[i], bits); ledger.explain(i, strike[i] - smoke[i]); };

  app.draw = (g, t, dt) => {
    for (let k = 0; k < 3; k++) held[k] += (aim[k] - held[k]) * Math.min(1, dt * 5);
    lit += ((set.length ? 1 : 0) - lit) * Math.min(1, dt * 3);
    spotlight *= Math.exp(-dt * 1.4);
    drawOptics(g, geo, { count: set.length, held, lit: lit * (1 - gone), spotlight, t });
    tags.slice(0, 3).forEach((tag, k) => {
      const soft = row === 3 || focus >= 0 ? (1 - held[k]) * 7 + 0.001 : 0;
      tag.style.filter = soft > 0.3 ? `blur(${soft.toFixed(1)}px)` : '';
      tag.style.opacity = tag.classList.contains('on') ? 1 - 0.35 * (soft / 7) : 0;
    });
  };

  let opening = words.find(FIRST), last = -1;
  for (let n = 0; n < LENSES; n++) {
    set = [opening];
    focus = -1;
    aim = [0, 0, 0];
    gone = 0;
    tags.forEach(x => { x.classList.remove('on'); x.textContent = ''; });
    show(0, opening);
    for (row = 1; row < 3; row++) {
      app.say(row === 1 ? 'Type an unrelated word.' : 'And one more.', row === 1 ? `Nothing to do with “${words.spell(opening)}”.` : 'Nothing to do with either of them.');
      const w = await prompt(words.spell(words.guess(set, chain.flatMap(c => [...c.set, c.focus]))));
      hit(words.ahead(w, set), geo.words[row]);
      set.push(w);
      show(row, w);
      await app.wait(420);
    }
    row = 3;
    app.say('One word that fits all three.', n ? '' : 'Like “slipper” for glass, foot and Cinderella.');
    if (n === LENSES - 1) app.aside('Bonus: link back to “glass”, where you began.', 5200);
    focus = await prompt('');
    aim = set.map(v => share(v, focus));
    show(3, focus);
    spotlight = 1;
    const mine = hit(words.ahead(focus, set), geo.focus);
    for (const k of [1, 2]) settle(mine - 3 + k, words.back(set[k], focus));
    if (last >= 0) settle(last, words.back(opening, focus));
    if (n === LENSES - 1) settle(mine, words.back(focus, words.find(FIRST)));
    sound.fuse(2);
    last = mine;
    const other = words.hold(set, 3).find(h => h.word !== focus);
    chain.push({ set, focus, held: aim.slice(), tried: other ? words.spell(other.word) : '' });
    if (other) app.aside(`It tried “${words.spell(other.word)}”.`, 3600);
    await app.wait(3000);
    opening = focus;
    if (n < LENSES - 1) { gone = 1; tags.forEach(x => x.classList.remove('on')); await app.wait(450); }
  }

  form.remove();
  tags.forEach(x => x.remove());
  const piece = chain.map(c => ({ words: c.set.map(words.spell), focus: words.spell(c.focus), held: c.held.map(v => +v.toFixed(2)), tried: c.tried }));
  let shown = 0;
  app.draw = (g, t, dt) => {
    shown = Math.min(1, shown + dt * 0.5);
    const { W, H } = app, wide = geo.wide, far = app.sky.now.far * H;
    drawChain(g, piece, wide ? { x: W * 0.3, y: H * 0.1, w: W * 0.65, h: far - H * 0.16 } : { x: 34, y: 140, w: W - 68, h: far - 190 }, '239,244,244', shown);
  };
  const result = { name: 'Lens', piece, strike, smoke };
  await closing(app, result);
  return result;
}

function drawOptics(g, geo, { count, held, lit, spotlight, t }) {
  const { wide, words, lens } = geo, focus = wide ? { x: geo.focus.x - innerWidth * 0.095, y: geo.focus.y } : { x: geo.focus.x, y: geo.focus.y - 44 };
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < count; k++) {
    const [r, gg, b] = LIGHT[k], h = held[k], from = wide ? { x: lens.x - (lens.x - words[k].x) * 0.42, y: words[k].y } : { x: words[k].x, y: words[k].y + 26 };
    for (let j = -4; j <= 4; j++) {
      const f = j / 4.6, off = f * lens.long / 2, wob = Math.sin(t * 0.8 + j * 1.7 + k * 2) * 3;
      const mid = wide ? { x: lens.x, y: lens.y + off } : { x: lens.x + off, y: lens.y };
      // A held word comes to a point. A loose one scatters.
      const loose = (1 - h) ** 1.5 * (f * lens.long * 1.15 + (k - 1) * -50 + wob * 3);
      const end = wide ? { x: focus.x, y: focus.y + loose } : { x: focus.x + loose, y: focus.y };
      const a = lit * (0.05 + 0.2 * h);
      const s = g.createLinearGradient(from.x, from.y, end.x, end.y);
      s.addColorStop(0, `rgba(${r},${gg},${b},0)`);
      s.addColorStop(0.25, `rgba(${r},${gg},${b},${a})`);
      s.addColorStop(1, `rgba(${r},${gg},${b},${a * (0.35 + 1.4 * h)})`);
      g.strokeStyle = s;
      g.lineWidth = 1.4 + 2.2 * h;
      g.beginPath();
      g.moveTo(from.x, from.y);
      g.lineTo(mid.x, mid.y);
      g.lineTo(end.x, end.y);
      g.stroke();
    }
  }
  const total = (held[0] + held[1] + held[2]) / 3, R = (30 + 190 * total) * (1 + spotlight * 0.8);
  if (count === 3 && total > 0.02) {
    const c = g.createRadialGradient(focus.x, focus.y, 0, focus.x, focus.y, R);
    c.addColorStop(0, `rgba(255,250,235,${lit * Math.min(0.8, 0.5 * total + 0.35 * spotlight)})`);
    c.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = c;
    g.fillRect(focus.x - R, focus.y - R, R * 2, R * 2);
  }
  g.restore();

  // The lens
  const { x, y, long, thick } = lens;
  g.save();
  g.translate(x, y);
  if (!wide) g.rotate(Math.PI / 2);
  g.beginPath();
  g.moveTo(0, -long / 2);
  g.quadraticCurveTo(thick * 1.9, 0, 0, long / 2);
  g.quadraticCurveTo(-thick * 1.9, 0, 0, -long / 2);
  const s = g.createLinearGradient(-thick, 0, thick, 0);
  s.addColorStop(0, 'rgba(210,236,240,.42)');
  s.addColorStop(0.35, 'rgba(180,214,222,.12)');
  s.addColorStop(0.75, 'rgba(160,200,212,.16)');
  s.addColorStop(1, 'rgba(235,248,250,.5)');
  g.fillStyle = s;
  g.fill();
  g.lineWidth = 1.3;
  g.strokeStyle = 'rgba(236,247,250,.8)';
  g.stroke();
  g.beginPath();
  g.moveTo(-thick * 0.34, -long * 0.3);
  g.quadraticCurveTo(-thick * 0.72, -long * 0.06, -thick * 0.62, long * 0.12);
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.stroke();
  g.restore();
}

// All three lenses at once: a constellation, brighter where the link is stronger.
export function drawChain(g, piece, box, ink, shown = 1, { left = 0, right = innerWidth, size = 0 } = {}) {
  const n = piece.length, tall = box.h > box.w * 1.1, at = [];
  const hub = k => (tall ? { x: box.x + box.w * (k % 2 ? 0.7 : 0.3), y: box.y + box.h * k / n } : { x: box.x + box.w * (0.04 + 0.92 * k / n), y: box.y + box.h * (k % 2 ? 0.66 : 0.36) });
  size ||= Math.max(13, Math.min(26, (tall ? box.w * 1.5 : box.w) / 34));
  piece.forEach((c, k) => {
    const a = hub(k), b = hub(k + 1), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const side = tall ? [{ x: box.x + box.w * 0.08, y: m.y + 8 }, { x: box.x + box.w * 0.9, y: m.y - 8 }] : [{ x: m.x + box.w * 0.02, y: box.y + box.h * 0.03 + (k % 2) * box.h * 0.05 }, { x: m.x - box.w * 0.01, y: box.y + box.h * 0.97 }];
    const from = [a, ...side];
    from.forEach((p, j) => {
      const v = Math.max(0, Math.min(1, shown * n - k)), h = c.held[j], [r, gg, bb] = LIGHT[j];
      g.beginPath();
      g.moveTo(b.x, b.y);
      g.lineTo(b.x + (p.x - b.x) * v, b.y + (p.y - b.y) * v);
      g.lineWidth = 0.8 + 4.5 * h * h;
      g.strokeStyle = ink === '239,244,244' ? `rgba(${r},${gg},${bb},${0.16 + 0.7 * h})` : `rgba(${ink},${0.14 + 0.5 * h})`;
      g.stroke();
    });
    at.push([side[0], c.words[1], 0], [side[1], c.words[2], 0], [b, c.focus, 1]);
    if (!k) at.push([a, c.words[0], 1]);
  });
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [p, w, big] of at) {
    g.font = `${big ? 420 : 300} ${size * (big ? 1.22 : 1)}px Geologica, sans-serif`;
    const half = g.measureText(w).width / 2 + 6, x = Math.max(left + half + 2, Math.min(right - half - 2, p.x));
    g.save();
    g.shadowColor = ink === '239,244,244' ? 'rgba(20,32,42,.95)' : 'rgba(240,240,232,.95)';
    g.shadowBlur = 10;
    g.fillStyle = `rgb(${ink})`;
    for (let i = 0; i < 3; i++) g.fillText(w, x, p.y);
    g.restore();
  }
}
