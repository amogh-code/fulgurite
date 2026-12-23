// The start page. First a storm that follows your finger, then, below ground, what this is:
// what creative means, what we do differently, what you will do, and what you leave with.
import { GUIDE } from './guide.js';
import { play } from './shows.js';
import { createMoon, ENDS } from './moon.js';
import { SCALE } from '../engine/scale.js';

const anchor = k => Math.round(Object.values(SCALE).reduce((s, r) => s + Math.max(0, 100 * r[k][1] / r.ceiling), 0) / 5);

const PAGE = `
  <section class="s-moon" id="what">
    <h2>Creative means surprising, and it fits.</h2>
    <div class="moon">
      <div class="scene" role="img" aria-label="The moon, turning into whatever you call it"><canvas></canvas><canvas></canvas><canvas></canvas></div>
      <div class="ask">
        <p>The moon is a</p>
        <div role="group" aria-label="Finish the sentence">${ENDS.map((e, i) => `<button type="button" aria-pressed="false" data-i="${i}">${e.word}</button>`).join('')}</div>
        <p class="kind" aria-live="polite"><b></b><span></span></p>
      </div>
    </div>
  </section>

  <section class="s-take">
    <h2>Other tests have a right answer. This one doesn’t.</h2>
    <div class="two">
      <figure><canvas data-show="quiz" aria-hidden="true"></canvas><figcaption><b>IQ test</b>It hides a pattern. You find it.</figcaption></figure>
      <figure><canvas data-show="window" aria-hidden="true"></canvas><figcaption><b>Fulgurite</b>You make something. A machine tries to guess it.</figcaption></figure>
    </div>
    <p class="line">No judges, and nobody to be compared with. Only you against its guesses.</p>
  </section>

  <section class="s-rooms">
    <h2>What you do: five rooms, about ten minutes.</h2>
    <ol tabindex="0" aria-label="The five rooms">${Object.entries(GUIDE).map(([k, r]) => `<li><canvas data-show="${k}" aria-hidden="true"></canvas><h3>${r.name}</h3><p>${r.short}</p></li>`).join('')}</ol>
    <p class="line">Each room shows you how to play before it starts.</p>
  </section>

  <section class="s-end">
    <div class="shot"><img src="shots/result.jpg" alt="A tall glass sculpture grown under the sand, beside a mark out of 100" loading="lazy" width="1440" height="900"></div>
    <div>
      <h2>Your moves become glass.</h2>
      <p>You leave with a sculpture nobody else has, and a mark out of 100.</p>
      <dl class="scale">
        <div style="--v:${anchor('coin')}"><dt>${anchor('coin')}</dt><dd>A coin, all surprise and no reason</dd></div>
        <div style="--v:${anchor('metronome')}"><dt>${anchor('metronome')}</dt><dd>A metronome, all habit</dd></div>
        <div style="--v:100"><dt>100</dt><dd>The best a computer search could find</dd></div>
      </dl>
    </div>
  </section>

  <section class="s-go">
    <h2>Be hard to guess. Make sense anyway.</h2>
    <button type="button" class="go">Start</button>
    <p>This is a new idea, not a medical or hiring test. It can’t rank you against people yet. <a href="how.html">See the brain scans and the science</a></p>
  </section>`;

export async function landing(app) {
  const { ledger, sound, el } = app, body = document.body;
  body.classList.add('landing', 'scrolls');
  app.hour('storm', 0);
  app.say('Surprise a machine.', 'A ten-minute test of creative intelligence. You make five things while it guesses every move. Win by being hard to guess and still making sense.');

  el.after.hidden = false;
  el.after.innerHTML = `<div class="start">${PAGE}</div>`;
  const $ = s => el.after.querySelector(s), stops = [...el.after.querySelectorAll('[data-show]')].map(c => play(c, c.dataset.show));
  const float = document.createElement('button');
  Object.assign(float, { type: 'button', className: 'go float', textContent: 'Start' });
  body.append(float);

  // Storm on its own until someone touches the sky, then the storm follows them.
  const n = app.W < 700 ? 26 : 56, open = () => ledger.open({ count: n, unit: 30, dark: true, left: 0.04, right: 0.96 });
  open();
  const hit = new Map();
  const land = (i, x, y) => {
    const bits = 2.4 + Math.random() * 3.4;
    ledger.strike(i, bits, { x, y });
    hit.set(i, bits);
    setTimeout(() => ledger.explain(i, bits * (0.35 + Math.random() * 0.6)), 520 + Math.random() * 1500);
    sound.thunder(bits / 7);
  };
  const free = near => {
    const left = [...Array(n).keys()].filter(i => !hit.has(i));
    if (!left.length) { hit.clear(); open(); return Math.floor(Math.random() * n); }
    return left.sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0];
  };
  const auto = setInterval(() => {
    if (document.hidden || app.away || hit.size > n * 0.6) return;
    const i = free(Math.random() * n);
    land(i, app.W * (0.04 + 0.92 * i / (n - 1)), app.H * (0.24 + Math.random() * 0.2));
  }, app.calm ? 6000 : 2300);
  // A click, not a touch: on a phone the first finger down is usually the start of a scroll.
  const press = e => {
    if (e.target.closest('a, button, .start')) return;
    sound.wake();
    land(free((e.clientX / app.W - 0.04) / 0.92 * (n - 1)), e.clientX, Math.min(e.clientY + scrollY, app.H * 0.55));
  };
  addEventListener('click', press);
  for (let k = 0; k < 5; k++) setTimeout(() => { const i = free(n * (0.32 + 0.14 * k)); land(i, app.W * (0.04 + 0.92 * i / (n - 1)), app.H * 0.3); }, 500 + k * 260);

  // The moon plays itself through once, then waits for you.
  const scene = $('.scene'), moon = createMoon(scene, app.calm), ends = [...el.after.querySelectorAll('.ask button')];
  let auto2 = 0, watched = false, near = false;
  const finish = k => {
    moon.pick(k);
    ends.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
    $('.kind b').textContent = ENDS[k].kind;
    $('.kind span').textContent = ENDS[k].why;
    $('.kind').dataset.k = k;
  };
  ends.forEach((b, i) => { b.onclick = () => { clearTimeout(auto2); sound.wake(); if (i) sound.thunder(0.7); if (i === 2) setTimeout(() => sound.fuse(3), 1500); finish(i); }; });
  moon.fit();
  moon.restart();
  const eye = new IntersectionObserver(e => {
    near = e[0].isIntersecting;
    if (!near || watched) return;
    watched = true;
    const step = k => { finish(k); if (k < 2) auto2 = setTimeout(step, 3600, k + 1); };
    step(0);
  }, { threshold: 0.35 });
  eye.observe(scene);

  const scroll = () => {
    app.away = scrollY > app.H * 1.02;
    const end = $('.s-go').getBoundingClientRect().top < app.H * 0.8;
    float.classList.toggle('on', scrollY > app.H * 0.55 && !end);
  };
  addEventListener('scroll', scroll, { passive: true });
  app.draw = (g, t, dt) => { if (near) moon.draw(t, dt); };

  const start = document.createElement('button'), more = document.createElement('button');
  Object.assign(start, { type: 'button', className: 'go', textContent: 'Start' });
  Object.assign(more, { type: 'button', className: 'quiet', textContent: 'What is this?' });
  el.foot.replaceChildren(start, more);
  more.onclick = () => $('#what').scrollIntoView({ behavior: app.calm ? 'auto' : 'smooth' });
  let keys;
  await new Promise(done => {
    for (const b of [start, float, $('.s-go .go')]) b.onclick = done;
    keys = e => { if (e.key === 'Enter' && document.activeElement === body) done(); };
    addEventListener('keydown', keys);
  });
  removeEventListener('keydown', keys);

  sound.wake();
  clearInterval(auto);
  clearTimeout(auto2);
  removeEventListener('click', press);
  removeEventListener('scroll', scroll);
  eye.disconnect();
  stops.forEach(f => f());
  float.remove();
  app.away = false;
  app.draw = null;
  el.foot.replaceChildren();
  el.after.hidden = true;
  el.after.replaceChildren();
  body.classList.remove('landing', 'scrolls');
  scrollTo(0, 0);
  window.Amogh?.tuck();
}
