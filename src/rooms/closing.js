// The end of a room: the historian makes its last pass, and one number says what it found.

export const total = a => a.reduce((s, v) => s + v, 0);

export function score(result) {
  const strike = total(result.strike), smoke = total(result.smoke);
  const glass = Math.max(0, strike - smoke);
  return { strike, glass, smoke: strike - glass, share: strike > 0 ? glass / strike : 0 };
}

export async function closing(app, result, replay) {
  const { ledger, sound } = app, { glass, share } = score(result);
  app.aside('');
  replay?.();
  ledger.sweep();
  for (let k = 0; k < 6; k++) setTimeout(() => sound.fuse(1 + glass / 20), 120 + k * 150);
  app.say(`${Math.round(share * 100)}% glass`);
  await app.wait(700);
  app.el.foot.classList.add('up');
  await app.choose('Go on');
  app.el.foot.classList.remove('up');
}
