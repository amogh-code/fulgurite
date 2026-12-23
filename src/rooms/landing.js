// The opening: a storm that follows your finger.

export async function landing(app) {
  const { ledger, sound, el } = app;
  document.body.classList.add('landing');
  app.hour('storm', 0);
  app.say('Strike the sand.', 'An IQ test hides a pattern and asks you to find it. This one asks you to hide one.');

  const link = document.createElement('a');
  link.className = 'how-link';
  link.href = 'how.html';
  link.textContent = 'How it works';
  el.stage.append(link);

  // Storm on its own until someone touches the sky, then the storm follows them.
  const n = app.W < 700 ? 26 : 56;
  ledger.open({ count: n, unit: 30, dark: true, left: 0.04, right: 0.96 });
  const hit = new Map();
  const land = (i, x, y) => {
    const bits = 2.4 + Math.random() * 3.4;
    ledger.strike(i, bits, { x, y });
    hit.set(i, bits);
    setTimeout(() => ledger.explain(i, bits * (0.35 + Math.random() * 0.6)), 520 + Math.random() * 1500);
    sound.thunder(bits / 7);
  };
  const free = near => {
    const open = [...Array(n).keys()].filter(i => !hit.has(i));
    if (!open.length) { hit.clear(); ledger.open({ count: n, unit: 30, dark: true, left: 0.04, right: 0.96 }); return Math.floor(Math.random() * n); }
    return open.sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0];
  };
  const auto = setInterval(() => {
    if (document.hidden || hit.size > n * 0.6) return;
    const i = free(Math.random() * n);
    land(i, app.W * (0.04 + 0.92 * i / (n - 1)), app.H * (0.24 + Math.random() * 0.2));
  }, app.calm ? 6000 : 2300);
  const press = e => {
    if (e.target.closest('a, button')) return;
    sound.wake();
    land(free((e.clientX / app.W - 0.04) / 0.92 * (n - 1)), e.clientX, Math.min(e.clientY, app.H * 0.55));
  };
  addEventListener('pointerdown', press);
  for (let k = 0; k < 5; k++) setTimeout(() => { const i = free(n * (0.32 + 0.14 * k)); land(i, app.W * (0.04 + 0.92 * i / (n - 1)), app.H * 0.3); }, 500 + k * 260);

  await app.choose('Begin');
  clearInterval(auto);
  removeEventListener('pointerdown', press);
  link.remove();
  window.Amogh?.tuck();
  document.body.classList.remove('landing');
}
