// Struck glass, distant thunder and a low drone, all synthesised here.

// Partials of a struck glass vessel, as multiples of the lowest: [ratio, loudness, seconds].
const GLASS = [[1, 1, 2.6], [2.02, 0.24, 1.7], [2.76, 0.32, 1.1], [4.15, 0.13, 0.6], [5.43, 0.12, 0.42], [8.2, 0.05, 0.2]];
export const BELLS = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 783.99];

export function createSound() {
  let ac = null, out, wet, dry, hush, drone, on = true;

  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = on ? 0.9 : 0;
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.ratio.value = 5;
    out.connect(limit).connect(ac.destination);
    dry = ac.createGain();
    dry.connect(out);
    wet = ac.createConvolver();
    const n = Math.floor(ac.sampleRate * 3.4), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let s = 0;
      for (let i = 0; i < n; i++) { const t = i / n; s += ((Math.random() * 2 - 1) - s) * (0.85 - 0.6 * t); d[i] = s * (1 - t) ** 3.2 * (i < 900 ? i / 900 : 1); }
    }
    wet.buffer = ir;
    const send = ac.createGain();
    send.gain.value = 0.55;
    wet.connect(send).connect(out);
    hush = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = hush.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function strike(freq, { loud = 0.5, when = 0, bright = 1 } = {}) {
    if (!ac) return;
    const t = ac.currentTime + when;
    for (const [ratio, level, long] of GLASS) {
      const f = freq * ratio;
      if (f > 9000) continue;
      const o = ac.createOscillator(), a = ac.createGain();
      o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.0012);
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(level * loud * 0.22 * (ratio > 1 ? bright : 1), t + 0.003 + 0.004 / ratio);
      a.gain.exponentialRampToValueAtTime(0.0001, t + long * Math.min(1.5, 420 / freq + 0.45));
      o.connect(a);
      a.connect(dry);
      a.connect(wet);
      o.start(t);
      o.stop(t + long * 1.6);
    }
  }

  function noise({ low = 100, high = 800, loud = 0.2, rise = 0.01, fall = 0.6, when = 0, echo = 0.5 }) {
    if (!ac) return;
    const t = ac.currentTime + when, s = ac.createBufferSource(), lp = ac.createBiquadFilter(), hp = ac.createBiquadFilter(), a = ac.createGain(), e = ac.createGain();
    s.buffer = hush;
    s.loop = true;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(high, t); lp.frequency.exponentialRampToValueAtTime(Math.max(40, high * 0.3), t + fall);
    hp.type = 'highpass'; hp.frequency.value = low;
    a.gain.setValueAtTime(0.0001, t);
    a.gain.linearRampToValueAtTime(loud, t + rise);
    a.gain.exponentialRampToValueAtTime(0.0001, t + rise + fall);
    e.gain.value = echo;
    s.connect(lp).connect(hp).connect(a);
    a.connect(dry);
    a.connect(e).connect(wet);
    s.start(t, Math.random());
    s.stop(t + rise + fall + 0.05);
  }

  return {
    wake,
    get on() { return on; },
    toggle() { on = !on; wake(); if (ac) out.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.05); return on; },
    bell: (i, opts) => strike(BELLS[i], opts),
    note: strike,
    // Thunder arrives a little after the light, softer and lower than you expect.
    thunder(power) {
      if (power < 0.15) return;
      noise({ low: 1800, high: 7000, loud: 0.05 * power, rise: 0.001, fall: 0.09, echo: 0.2 });
      noise({ low: 28, high: 240 + 200 * power, loud: 0.5 * power, rise: 0.05, fall: 1.1 + power, when: 0.05, echo: 0.6 });
    },
    // Glass forming underground.
    fuse(amount) { strike(1174.66 * (1 + 0.5 * Math.floor(Math.random() * 3)) / 1.5, { loud: 0.05 + 0.04 * Math.min(1, amount / 3), bright: 0.4, when: 0.12 }); },
    sand(loud = 0.03) { noise({ low: 2500, high: 9000, loud, rise: 0.02, fall: 0.16, echo: 0.1 }); },
    tick() { strike(1567.98, { loud: 0.12, bright: 0.3 }); },
    drone(level) {
      if (!ac) return;
      if (!drone) {
        drone = ac.createGain();
        drone.gain.value = 0;
        const f = ac.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 260;
        for (const [hz, a] of [[73.42, 0.5], [73.7, 0.4], [110, 0.22], [146.83, 0.12]]) { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = hz; v.gain.value = a; o.connect(v).connect(f); o.start(); }
        f.connect(drone).connect(out);
      }
      drone.gain.setTargetAtTime(level * 0.16, ac.currentTime, 1.5);
    },
  };
}
