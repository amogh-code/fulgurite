// "The moon is a ..." Three ways to finish it: one anybody would guess, one that means nothing,
// one that surprises and then turns out to fit. The whole test in a sentence.
import { createLedger } from '../stage/ledger.js';

export const ENDS = [
  { word: 'rock', kind: 'Obvious', why: 'The machine guessed that. Nothing happens.', bits: 0.3, glass: 0.2 },
  { word: 'sock', kind: 'Random', why: 'A surprise, but there is no reason for it. It goes up in smoke.', bits: 7, glass: 0 },
  { word: 'coin', kind: 'Creative', why: 'A surprise, and it fits: round, silver, two faces. It turns to glass.', bits: 7, glass: 6.4 },
];
const FROM = 0.22, TO = 0.78, EDGE = 0.64;

export function createMoon(stage, calm) {
  const [scene, ground, bolts] = stage.querySelectorAll('canvas'), g = scene.getContext('2d');
  const light = { level: 0 }, ledger = createLedger(ground, bolts, { flash: (x, y, p) => { light.level = Math.max(light.level, p); } });
  let W = 0, H = 0, dpr = 1, now = 0, next = 0, flip = 1, seen = new Set();
  const fume = [0, 0, 0];
  const restart = () => { seen = new Set(); ledger.open({ count: 3, unit: 28, dark: true, left: FROM, right: TO }); };

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (w === W && h === H && d === dpr) return;
    W = w; H = h; dpr = d;
    scene.width = W * d; scene.height = H * d;
    ledger.resize(W, H, d);
    ledger.edge(EDGE);
  }

  const body = (k, R, t) => {
    if (k === 0) {
      const s = g.createRadialGradient(-R * 0.4, -R * 0.45, R * 0.1, 0, 0, R);
      s.addColorStop(0, '#eceae2'); s.addColorStop(0.65, '#b9bab6'); s.addColorStop(1, '#6f787c');
      g.fillStyle = s; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
      for (const [x, y, r] of [[-0.35, -0.2, 0.2], [0.25, -0.42, 0.13], [0.36, 0.14, 0.24], [-0.2, 0.42, 0.16], [-0.62, 0.2, 0.09], [0.02, 0.04, 0.09], [0.2, 0.66, 0.1], [-0.12, -0.68, 0.08]]) {
        g.fillStyle = 'rgba(82,90,94,.34)'; g.beginPath(); g.arc(x * R, y * R, r * R, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,255,250,.4)'; g.lineWidth = R * 0.022; g.beginPath(); g.arc(x * R, y * R, r * R, 0.2, 2.1); g.stroke();
      }
    } else if (k === 1) {
      g.save();
      g.rotate(calm ? -0.12 : -0.12 + Math.sin(t * 1.6) * 0.07);
      g.translate(R * 0.02, 0);
      const path = new Path2D();
      path.moveTo(-R * 0.42, -R); path.lineTo(R * 0.28, -R); path.lineTo(R * 0.28, R * 0.12);
      path.bezierCurveTo(R * 0.3, R * 0.3, R * 0.5, R * 0.34, R * 0.78, R * 0.46);
      path.bezierCurveTo(R * 1.16, R * 0.64, R * 1.08, R, R * 0.7, R); path.lineTo(R * 0.02, R);
      path.bezierCurveTo(-R * 0.34, R, -R * 0.46, R * 0.7, -R * 0.42, R * 0.4); path.closePath();
      g.fillStyle = '#e8e4d6'; g.fill(path);
      g.save(); g.clip(path);
      g.fillStyle = '#cf4257';
      for (let y = -0.62; y < 0.3; y += 0.32) g.fillRect(-R, y * R, R * 2.4, R * 0.15);
      g.beginPath(); g.arc(-R * 0.36, R * 0.92, R * 0.42, 0, 7); g.fill();
      g.beginPath(); g.arc(R * 1.04, R * 0.8, R * 0.36, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-R, -R, R * 2, R * 0.2);
      const s = g.createLinearGradient(-R * 0.5, 0, R * 0.9, 0); s.addColorStop(0, 'rgba(255,255,255,.22)'); s.addColorStop(0.4, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(20,30,40,.34)');
      g.fillStyle = s; g.fillRect(-R, -R, R * 2.4, R * 2.2);
      g.restore();
      g.restore();
    } else {
      // A coin, turning: heads is the moon's face, tails is a crescent.
      const a = calm ? 0.3 : t * 1.5, c = Math.cos(a), w = Math.max(0.05, Math.abs(c)), edge = Math.sin(a) * R * 0.1;
      g.fillStyle = '#7d868a'; g.beginPath(); g.ellipse(edge, 0, R * w, R, 0, 0, 7); g.fill();
      g.save();
      g.scale(w, 1);
      const s = g.createLinearGradient(-R, -R, R, R);
      s.addColorStop(0, '#fbfbf6'); s.addColorStop(0.35 + 0.2 * c, '#c3cacb'); s.addColorStop(0.55 + 0.2 * c, '#f4f5f1'); s.addColorStop(1, '#8b9599');
      g.fillStyle = s; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
      g.strokeStyle = 'rgba(86,98,104,.75)'; g.lineWidth = R * 0.025; g.beginPath(); g.arc(0, 0, R * 0.86, 0, 7); g.stroke();
      g.lineWidth = R * 0.03;
      for (let i = 0; i < 48; i++) { const q = i / 48 * 6.283; g.beginPath(); g.moveTo(Math.cos(q) * R * 0.92, Math.sin(q) * R * 0.92); g.lineTo(Math.cos(q) * R * 0.98, Math.sin(q) * R * 0.98); g.stroke(); }
      g.lineWidth = R * 0.05; g.lineCap = 'round'; g.strokeStyle = 'rgba(78,90,97,.9)'; g.fillStyle = 'rgba(78,90,97,.9)';
      if (c > 0) {
        for (const x of [-0.3, 0.3]) { g.beginPath(); g.arc(x * R, -R * 0.14, R * 0.12, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        g.beginPath(); g.arc(0, R * 0.08, R * 0.42, 0.45, Math.PI - 0.45); g.stroke();
        g.beginPath(); g.moveTo(0, -R * 0.06); g.quadraticCurveTo(R * 0.12, R * 0.12, 0, R * 0.16); g.stroke();
      } else { g.beginPath(); g.arc(0, 0, R * 0.52, 0.9, 5.4); g.arc(R * 0.24, 0, R * 0.4, 5.1, 1.18, true); g.closePath(); g.fill(); }
      g.restore();
    }
  };

  return {
    fit, restart,
    pick(k) {
      if (seen.has(k) && seen.size === 3) restart();
      next = k;
      flip = now === k ? 1 : 0;
      if (seen.has(k)) return;
      seen.add(k);
      setTimeout(() => ledger.strike(k, ENDS[k].bits, { x: W / 2, y: H * 0.3 }), 420);
      if (ENDS[k].glass > 1) setTimeout(() => ledger.explain(k, ENDS[k].glass), 1500);
    },
    draw(t, dt) {
      fit();
      light.level *= Math.exp(-dt * 6);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const y = H * EDGE, R = Math.min(W * 0.2, H * 0.19), cy = H * 0.29;
      const s = g.createRadialGradient(W / 2, cy, R * 0.4, W / 2, cy, Math.max(cy, R * 1.5));
      s.addColorStop(0, `rgba(206,222,232,${0.3 + 0.4 * light.level})`); s.addColorStop(1, 'rgba(206,222,232,0)');
      g.fillStyle = s; g.fillRect(0, 0, W, y);
      const e = g.createLinearGradient(0, y, 0, H); e.addColorStop(0, 'rgba(128,146,154,.5)'); e.addColorStop(1, 'rgba(128,146,154,0)');
      g.fillStyle = e; g.fillRect(0, y, W, H - y);
      g.fillStyle = 'rgba(238,243,243,.85)'; g.fillRect(0, y - 1, W, 1.6);
      flip = Math.min(1, flip + dt * 2.6);
      if (flip >= 0.5) now = next;
      g.save();
      g.translate(W / 2, cy);
      g.scale(calm ? 1 : Math.max(0.02, Math.abs(Math.cos(Math.PI * flip))), 1);
      body(now, R, t);
      g.restore();
      // Smoke, for a surprise with nothing behind it.
      ENDS.forEach((d, i) => {
        if (!seen.has(i)) { fume[i] = 0; return; }
        fume[i] = Math.min(1, fume[i] + dt * 0.5);
        const up = (d.bits - d.glass) * H * 0.034 * fume[i], x = W * (FROM + (TO - FROM) * i / 2);
        if (up < 40) return;
        const s = g.createLinearGradient(0, y, 0, y - up);
        s.addColorStop(0, 'rgba(230,238,240,.8)'); s.addColorStop(1, 'rgba(230,238,240,0)');
        g.strokeStyle = s; g.lineWidth = 1.5;
        for (let j = -4; j <= 4; j++) {
          const q = Math.sin(t * 0.8 + j * 1.3) * 8;
          g.beginPath(); g.moveTo(x + j * 2, y); g.bezierCurveTo(x + j * 5, y - up * 0.35, x + j * 3 + q, y - up * 0.65, x + j * 9 - q, y - up * (1 - Math.abs(j) * 0.07)); g.stroke();
        }
      });
      g.font = `400 ${W < 500 ? 15 : 18}px Geologica, sans-serif`;
      g.textAlign = 'center';
      ENDS.forEach((d, i) => { g.fillStyle = `rgba(239,244,244,${seen.has(i) ? 1 : 0.35})`; g.fillText(d.word, W * (FROM + (TO - FROM) * i / 2), H - 12); });
      ledger.draw(t, dt);
    },
  };
}
