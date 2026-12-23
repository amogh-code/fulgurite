import { GUIDE } from './guide.js';
import { play } from './shows.js';

// One card before each room: watch it played, read two lines, begin. The help button brings it back.
export function brief(app, key, { help = false } = {}) {
  const { sound } = app, room = GUIDE[key], n = Object.keys(GUIDE).indexOf(key) + 1;
  document.querySelector('.brief')?.remove();
  const card = document.createElement('section');
  card.className = 'brief';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', `How to play ${room.name}`);
  card.innerHTML = `
    <canvas class="show" aria-hidden="true"></canvas>
    <div class="tell">
      <p class="count">${room.name}, ${n} of 5</p>
      <h2>${room.title}</h2>
      <p>${room.act}</p>
      <p class="win">${room.win}</p>
      <div class="acts3"><button type="button" class="go">${help ? 'Keep playing' : 'Start'}</button>${key === 'bell' && !help ? '<button type="button" class="quiet">Show me first</button>' : ''}</div>
      <p class="keys">${room.keys}</p>
    </div>`;
  document.body.append(card);
  const stop = play(card.querySelector('canvas'), key);
  requestAnimationFrame(() => card.classList.add('on'));
  const [go, watch] = card.querySelectorAll('button');
  go.focus({ preventScroll: true });
  return new Promise(done => {
    const leave = which => {
      sound.wake();
      removeEventListener('keydown', keys, true);
      card.classList.remove('on');
      stop();
      setTimeout(() => card.remove(), 320);
      done(which);
    };
    // Keys belong to the card while it is open, not to the room behind it.
    const keys = e => { if (e.key === 'Escape') { e.preventDefault(); leave('start'); } if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopPropagation(); };
    addEventListener('keydown', keys, true);
    go.onclick = () => leave('start');
    if (watch) watch.onclick = () => leave('watch');
  });
}
