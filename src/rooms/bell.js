import { createLineReader, bits } from '../engine/line.js';
import { closing } from './closing.js';

const NOTES = 64, K = 8;
// How the disc moves for each note: [lines through the middle, circles, first zeros of the Bessel function].
const MODES = [[2, 1, 5.136], [0, 2, 5.52], [3, 1, 6.38], [1, 2, 7.016], [4, 1, 7.588], [2, 2, 8.417], [3, 2, 9.761], [5, 2, 12.339]];

// What the ghost hand plays before you start: a climb it can see coming, a leap it can't, then
// the same leap again, which is the moment the first one stops being an accident.
const DEMO = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [7, 1], [2, 1], [6, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [7, 2], [2, 2], [6, 2]];
const CAPTION = ['It guesses your next move.', 'Surprise it.', 'Then make it make sense.'];

export async function bell(app) {
  const { ledger, sound, el } = app;
  const tunes = await (await fetch('data/tunes.json')).json();
  const reader = createLineReader(tunes, K);
  app.hour('storm', 1.5);
  sound.drone(1);
  app.room(1, 'Bell');

  let line = [], strike = [], glass = [], guess = reader.ahead(line), queue = [];
  const told = new Set(), plate = createPlate(), hand = { x: 0, y: 0, tx: 0, ty: 0, a: 0, press: 0 };
  const beads = Array.from({ length: K }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bead';
    b.setAttribute('aria-label', `Bell ${i + 1}`);
    el.stage.append(b);
    return { b, x: 0, y: 0, hit: 0, glow: 0 };
  });

  let cx, cy, R, r;
  app.fit = () => {
    const a = app.region();
    R = Math.min(a.w * 0.36, a.h * 0.37);
    r = Math.max(17, R * 0.14);
    cx = a.x + a.w / 2;
    cy = a.y + a.h * 0.52;
    beads.forEach((d, i) => {
      const t = Math.PI * (0.75 + 1.5 * i / (K - 1));
      d.x = cx + Math.cos(t) * R * 1.28;
      d.y = cy + Math.sin(t) * R * 1.28;
      Object.assign(d.b.style, { left: d.x + 'px', top: d.y + 'px', width: r * 2.7 + 'px', height: r * 2.7 + 'px' });
    });
    plate.fit(R * app.dpr);
  };
  app.fit();

  const reset = count => {
    line = []; strike = []; glass = []; queue = [];
    guess = reader.ahead(line);
    ledger.open({ count, unit: 38, dark: true, left: count > 20 ? 0.05 : 0.3, right: count > 20 ? 0.95 : 0.7 });
  };
  const ring = (i, loud = 0.55) => { beads[i].hit = 1; sound.bell(i, { loud }); plate.play(i); };
  const land = (i, loud) => {
    const t = line.length, s = bits(guess[i]), d = beads[i];
    line.push(i);
    strike.push(s);
    glass.push(0);
    ring(i, loud);
    sound.thunder(Math.max(0, (s - 1.8) / 4));
    ledger.strike(t, s, { x: d.x, y: d.y });
    guess = reader.ahead(line);
    queue = [...Array(line.length).keys()].reverse();
    return s;
  };
  const once = (key, text, hold = 4200) => { if (told.has(key) || !playing) return; told.add(key); app.aside(text, hold); };
  let playing = false, limit = DEMO.length;

  app.draw = (g, t, dt) => {
    // Let the historian catch up a little every frame.
    const until = performance.now() + 5;
    while (queue.length && performance.now() < until) {
      const i = queue.shift(), before = glass[i] || 0;
      glass[i] = strike[i] - bits(reader.back(line, i)[line[i]]);
      ledger.explain(i, glass[i]);
      if (glass[i] - before > 0.9 && strike[i] > 1.4 && line.length > 5) {
        sound.fuse(glass[i] - before);
        once('glass', 'That turned to glass.');
      }
    }
    plate.step(dt);
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, 7);
    const body = g.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
    body.addColorStop(0, 'rgba(22,36,48,.7)');
    body.addColorStop(1, 'rgba(9,18,26,.86)');
    g.fillStyle = body;
    g.fill();
    g.clip();
    g.drawImage(plate.canvas, cx - R, cy - R, R * 2, R * 2);
    g.restore();
    g.lineWidth = 1.4;
    g.strokeStyle = 'rgba(226,238,240,.55)';
    g.beginPath();
    g.arc(cx, cy, R + 0.7, 0, 7);
    g.stroke();
    beads.forEach((d, i) => {
      d.hit *= Math.exp(-dt * 4);
      d.glow += ((line.length < limit ? guess[i] : 0) - d.glow) * Math.min(1, dt * 7);
      drawBead(g, d.x + Math.sin(t * 60) * d.hit * 1.6, d.y, r * (1 + d.hit * 0.07), Math.min(1, d.glow * 1.7), d.hit);
    });
    drawHand(g, hand, r, dt);
  };

  // The ghost shows the whole idea, over and over, until you take over.
  if (!app.shown) {
    await new Promise(done => {
      let over = false;
      const stop = () => { over = true; hand.a = 0; removeEventListener('pointerdown', touch, true); done(); };
      const touch = e => { if (e.target.closest('.bead')) stop(); };
      addEventListener('pointerdown', touch, true);
      app.choose('Your turn').then(() => { if (!over) stop(); });
      (async () => {
        hand.x = cx; hand.y = cy + R * 0.4;
        while (!over) {
          reset(DEMO.length);
          let part = -1;
          for (const [i, step] of DEMO) {
            if (step !== part) { part = step; app.say(CAPTION[part]); await app.wait(part ? 900 : 1300); if (over) return; }
            hand.a = 1; hand.tx = beads[i].x; hand.ty = beads[i].y;
            await app.wait(step === 1 ? 620 : 330);
            if (over) return;
            hand.press = 1;
            land(i, 0.4);
            await app.wait(step === 1 ? 900 : 210);
            if (over) return;
          }
          hand.a = 0;
          await app.wait(3200);
        }
      })();
    });
    app.shown = true;
    el.foot.replaceChildren();
  }

  playing = true;
  limit = NOTES;
  reset(NOTES);
  app.say('Play 64 notes.', 'The glowing bell is its guess.');

  await new Promise(done => {
    const play = i => {
      if (line.length >= NOTES) return;
      sound.wake();
      sound.drone(1);
      const t = line.length, s = land(i);
      if (s > 2.6 && t > 2) once('strike', 'It didn’t see that coming.');
      const lately = strike.slice(-10).reduce((a, b) => a + b, 0) / 10;
      if (t > 14 && lately < 0.8) once('flat', 'It knows what you’ll do.');
      const smoke = strike.reduce((a, b, k) => a + b - Math.max(0, glass[k] || 0), 0), total = strike.reduce((a, b) => a + b, 0);
      if (t === 27 && smoke / total > 0.8 && lately > 1.8) once('smoke', 'All smoke. Come back to something.', 6000);
      if (line.length === NOTES) setTimeout(done, 900);
    };
    beads.forEach((d, i) => {
      d.b.addEventListener('pointerdown', e => { e.preventDefault(); play(i); });
      d.b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); play(i); } });
    });
    const keys = e => { const i = '12345678'.indexOf(e.key); if (e.key && i >= 0 && !e.repeat && !e.metaKey && !e.ctrlKey) play(i); };
    addEventListener('keydown', keys);
    app.leave = () => removeEventListener('keydown', keys);
  });
  app.leave();

  const read = reader.read(line);
  read.smoke.forEach((v, i) => ledger.explain(i, strike[i] - v));
  const result = { name: 'Bell', piece: line, strike, smoke: read.smoke };
  await closing(app, result, () => line.forEach((v, i) => setTimeout(() => app.draw && ring(v, 0.5), i * 170)));
  return result;
}

// A soft ring that moves and presses the way a fingertip would.
export function drawHand(g, h, r, dt) {
  h.x += (h.tx - h.x) * Math.min(1, dt * 11);
  h.y += (h.ty - h.y) * Math.min(1, dt * 11);
  h.show = (h.show || 0) + (h.a - (h.show || 0)) * Math.min(1, dt * 6);
  h.press *= Math.exp(-dt * 6);
  if (h.show < 0.02) return;
  const size = r * (1.5 - 0.4 * h.press);
  g.beginPath();
  g.arc(h.x, h.y, size, 0, 7);
  g.fillStyle = `rgba(255,255,255,${(0.1 + 0.3 * h.press) * h.show})`;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = `rgba(255,255,255,${0.85 * h.show})`;
  g.stroke();
}

export function drawBead(g, x, y, r, glow, hit = 0) {
  if (glow > 0.02) {
    const h = g.createRadialGradient(x, y, r * 0.4, x, y, r * 2.9);
    h.addColorStop(0, `rgba(214,226,255,${0.62 * glow})`);
    h.addColorStop(1, 'rgba(214,226,255,0)');
    g.fillStyle = h;
    g.beginPath();
    g.arc(x, y, r * 2.9, 0, 7);
    g.fill();
  }
  const b = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
  b.addColorStop(0, `rgba(235,250,246,${0.6 + 0.35 * glow})`);
  b.addColorStop(0.55, `rgba(${150 + 80 * glow | 0},${206 + 30 * glow | 0},${200 + 50 * glow | 0},${0.34 + 0.5 * glow})`);
  b.addColorStop(1, 'rgba(70,122,124,.72)');
  g.fillStyle = b;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.strokeStyle = `rgba(240,250,250,${0.7 + 0.3 * glow})`;
  g.lineWidth = 1.1;
  g.stroke();
  if (hit > 0.03) {
    g.strokeStyle = `rgba(240,248,255,${hit * 0.8})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x, y, r * (1.2 + (1 - hit) * 1.9), 0, 7);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.beginPath();
  g.ellipse(x - r * 0.34, y - r * 0.42, r * 0.2, r * 0.12, -0.7, 0, 7);
  g.fill();
}

// Sand on a shaken disc walks away from where the disc moves and gathers where it is still.
function createPlate() {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const N = 9000, x = new Float32Array(N), y = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 0.97; x[i] = Math.cos(a) * d; y[i] = Math.sin(a) * d; }
  const G = 160, field = new Float32Array(G * G);
  let shake = 0, S = 0, image, sum;

  function bessel(m, z) {   // power series, enough for the range used here
    let term = 1;
    for (let k = 1; k <= m; k++) term *= z / 2 / k;
    let s = term;
    for (let k = 1; k < 34; k++) { term *= -(z * z / 4) / (k * (k + m)); s += term; }
    return s;
  }

  return {
    canvas,
    fit(radius) {
      S = canvas.width = canvas.height = Math.max(120, Math.min(900, Math.round(radius * 2)));
      image = g.createImageData(S, S);
      sum = new Float32Array(S * S);
    },
    play(i) {
      const [m, , z] = MODES[i];
      let top = 0;
      for (let b = 0; b < G; b++) for (let a = 0; a < G; a++) {
        const u = (a + 0.5) / G * 2 - 1, v = (b + 0.5) / G * 2 - 1, d = Math.hypot(u, v);
        const f = Math.abs(bessel(m, z * d) * Math.cos(m * Math.atan2(v, u) + (m % 2 ? Math.PI / 2 : 0)));
        field[b * G + a] = f;
        if (d < 1 && f > top) top = f;
      }
      for (let k = 0; k < field.length; k++) field[k] = Math.min(1, field[k] / top * 1.5);
      shake = 1;
    },
    step(dt) {
      shake *= Math.exp(-dt * 1.25);
      sum.fill(0);
      const amp = 0.075 * Math.min(1, shake * 1.6), h = S / 2;
      for (let i = 0; i < N; i++) {
        if (shake > 0.02) {
          const f = field[Math.min(G - 1, ((y[i] + 1) / 2 * G) | 0) * G + Math.min(G - 1, ((x[i] + 1) / 2 * G) | 0)];
          const s = amp * f;
          let u = x[i] + (Math.random() - 0.5) * s * 2, v = y[i] + (Math.random() - 0.5) * s * 2;
          if (u * u + v * v > 0.955) { u *= 0.9; v *= 0.9; }
          x[i] = u;
          y[i] = v;
        }
        sum[((y[i] * 0.985 + 1) * h | 0) * S + ((x[i] * 0.985 + 1) * h | 0)] += 1;
      }
      const p = image.data;
      for (let k = 0; k < sum.length; k++) {
        const v = sum[k];
        const o = k * 4;
        p[o] = 236; p[o + 1] = 238; p[o + 2] = 234;
        p[o + 3] = v ? Math.min(255, 150 + v * 60) : 0;
      }
      g.putImageData(image, 0, 0);
    },
  };
}
