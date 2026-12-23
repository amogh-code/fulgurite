import { createSky, HOURS } from './stage/sky.js';
import { createLedger } from './stage/ledger.js';
import { createSound } from './stage/sound.js';
import { landing } from './rooms/landing.js';
import { bell } from './rooms/bell.js';
import { glazing } from './rooms/window.js';
import { lens, readyWords } from './rooms/lens.js';
import { sand } from './rooms/sand.js';
import { mirror } from './rooms/mirror.js';
import { keep, result, lastRun } from './rooms/result.js';

const $ = id => document.getElementById(id);
const el = { sky: $('sky'), ground: $('ground'), room: $('room'), bolts: $('bolts'), say: $('say'), aside: $('aside'), stage: $('stage'), foot: $('foot'), where: $('where'), mute: $('mute'), after: $('after') };

const sky = createSky(el.sky);
const ledger = createLedger(el.ground, el.bolts, sky);
const sound = createSound();
const ctx = el.room.getContext('2d');

const app = {
  sky, ledger, sound, el, ctx, W: 0, H: 0, dpr: 1, draw: null, fit: null,
  calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  results: {},

  // Where a room may draw: the middle of the sky, clear of the title.
  region() {
    const { W, H } = app, wide = W > 860 && W > H;
    const bottom = H * sky.now.far, top = wide ? H * 0.075 : 128;
    return wide ? { wide, x: W * 0.27, y: top, w: W * 0.46, h: bottom - top } : { wide, x: 16, y: top, w: W - 32, h: bottom - top };
  },

  async hour(name, seconds = 3) {
    sky.set({ hour: name, seconds });
    const dark = HOURS[name].day < 0.5;
    setTimeout(() => {
      document.body.dataset.tone = dark ? 'dark' : 'light';
      ledger.tone(dark);
      document.querySelector('meta[name=theme-color]').content = HOURS[name].top;
    }, seconds * 350);
  },

  say(title, text = '') {
    const [h, p] = el.say.children;
    if (h.textContent === title && p.textContent === text) return;
    el.say.classList.add('off');
    clearTimeout(app.sayTimer);
    app.sayTimer = setTimeout(() => { h.textContent = title; p.textContent = text; el.say.classList.remove('off'); }, h.textContent ? 360 : 30);
  },

  aside(text = '', hold = 0) {
    clearTimeout(app.asideTimer);
    el.aside.classList.add('off');
    app.asideTimer = setTimeout(() => {
      el.aside.textContent = text;
      if (text) el.aside.classList.remove('off');
      if (hold) app.asideTimer = setTimeout(() => el.aside.classList.add('off'), hold);
    }, el.aside.textContent ? 260 : 20);
  },

  room(n, name) { el.where.textContent = `${name}, ${n} of 5`; },

  // Show buttons on the ground line; resolves with the index of the one pressed.
  choose(...labels) {
    return new Promise(done => {
      el.foot.replaceChildren(...labels.map((label, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = i ? 'quiet' : 'go';
        b.textContent = label;
        b.onclick = () => { sound.wake(); el.foot.replaceChildren(); done(i); };
        return b;
      }));
      if (app.keyed) el.foot.firstChild.focus({ preventScroll: true });
    });
  },

  clear() {
    app.draw = app.fit = null;
    el.stage.replaceChildren();
    el.foot.replaceChildren();
    app.aside('');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, el.room.width, el.room.height);
  },

  wait: ms => new Promise(r => setTimeout(r, ms)),
};

function resize() {
  app.W = innerWidth;
  app.H = innerHeight;
  app.dpr = Math.min(2, devicePixelRatio || 1);
  sky.resize(app.W, app.H);
  ledger.resize(app.W, app.H, app.dpr);
  el.room.width = app.W * app.dpr;
  el.room.height = app.H * app.dpr;
  app.fit?.();
}
addEventListener('keydown', () => { app.keyed = true; }, true);
addEventListener('pointerdown', () => { app.keyed = false; }, true);
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
  last = now;
  sky.draw(t, dt);
  ledger.edge(sky.now.near);
  ledger.draw(t, dt);
  if (app.draw) {
    ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
    ctx.clearRect(0, 0, app.W, app.H);
    app.draw(ctx, t, dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

el.mute.onclick = () => {
  const on = sound.toggle();
  el.mute.textContent = on ? 'Sound on' : 'Sound off';
  el.mute.setAttribute('aria-pressed', String(!on));
};

const ROOMS = { bell, window: glazing, lens, sand, mirror };

async function run() {
  const jump = new URLSearchParams(location.search).get('room'), last = lastRun();
  readyWords();
  if (jump === 'last' && last) { app.results = last.results; return result(app, last.kept); }
  if (!jump) await landing(app);
  for (const [name, room] of Object.entries(ROOMS)) {
    if (jump && name !== jump && !app.results[jump]) continue;
    app.results[name] = await room(app);
    app.clear();
  }
  if (Object.keys(app.results).length < 5) { location.href = './'; return; }
  await result(app, await keep(app));
}
window.fulgurite = app;
run();
