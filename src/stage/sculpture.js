// The fulgurite itself: one glass body grown from every move in the five rooms, drawn with
// plain WebGL2. Each branch is a move. Its length and thickness are the glass it left, and the
// trunk at any depth is as thick as everything growing below it needs. Above the ground stands
// the smoke nobody could explain.

const TINTS = [[0.66, 0.76, 1], [1, 0.79, 0.42], [1, 0.6, 0.62], [0.5, 0.9, 0.76], [0.93, 0.95, 1]];
const SIDES = 9;

const VERT = `#version 300 es
in vec3 at, out_; in vec4 info; in vec3 tint;   // info: radius, birth, seed, unused
uniform mat4 view, lens; uniform float grown;
out vec3 n, w, c, eye; out float heat, seed;
void main(){
  float alive = smoothstep(0., .05, grown - info.y);
  vec3 p = at + out_ * info.x * alive;
  vec4 v = view * vec4(p, 1.);
  n = mat3(view) * out_; w = p; c = tint; eye = -v.xyz; seed = info.z;
  heat = exp(-max(0., grown - info.y) * 9.) * step(info.y, grown);
  gl_Position = lens * v;
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 n, w, c, eye; in float heat, seed; uniform float side, time; out vec4 o;
float hash(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
// A studio made of nothing: two tall windows, a lamp above, dark below.
vec3 room(vec3 d){
  float a = atan(d.x, d.z);
  float s = smoothstep(.34,.1,abs(a-.9))*smoothstep(-.5,.1,d.y) + .8*smoothstep(.22,.06,abs(a+1.5))*smoothstep(-.6,.2,d.y);
  return vec3(.05,.08,.1) + vec3(.95,1.,1.05)*s*1.5 + vec3(.55,.72,.8)*smoothstep(.2,1.,d.y)*.9 + vec3(.1,.2,.2)*smoothstep(0.,-1.,d.y)*.6;
}
void main(){
  vec3 N = normalize(n)*side, V = normalize(eye);
  float b = .34, k = 9.;
  vec3 g = vec3(noise(w*k), noise(w*k+7.), noise(w*k+13.))-.5;
  N = normalize(N + g*b + (vec3(noise(w*31.),noise(w*31.+5.),noise(w*31.+9.))-.5)*.22);
  float f = pow(1.-max(0.,dot(N,V)), 2.4);
  vec3 deep = mix(vec3(.72,.95,.9), c, .75);
  vec3 through = room(refract(-V, N, .74)), back = room(reflect(-V, N));
  float milk = noise(w*5.)*.6 + noise(w*13.)*.4;
  float thick = max(0., dot(N,V));
  // Light caught inside, brightest along the thin edges, clearer through the middle.
  vec3 col = deep*(.30+.34*milk) + deep*through*.8 + deep*f*.85 + back*(.10+.8*f);
  col += vec3(1.)*pow(max(0.,dot(reflect(-V,N), normalize(vec3(.55,.6,.6)))), 42.)*1.3;
  float a = clamp(.34 + .30*milk + .6*f - .10*thick + dot(back,vec3(.12)), 0., 1.);
  if (side < 0.) { col *= .75; a *= .55; }
  col = mix(col, vec3(1.,.42,.12)*1.5 + vec3(1.,.8,.5)*pow(heat,3.), clamp(heat*1.25,0.,1.)); a = max(a, heat);
  o = vec4(col*a, a);
}`;
const LINE_V = `#version 300 es
in vec4 at; in vec2 rise; uniform mat4 view, lens; uniform float time, grown; out float a;
void main(){ float h = rise.x; vec3 p = at.xyz; p.x += sin(time*.5+rise.y+h*3.)*.10*h; p.z += cos(time*.4+rise.y*2.+h*2.)*.08*h;
  a = (1.-h)*.5*smoothstep(0.,.3,grown-h*.4); gl_Position = lens*view*vec4(p,1.); }`;
const LINE_F = `#version 300 es
precision highp float; in float a; out vec4 o; uniform vec3 ink; void main(){ o = vec4(ink*a, a); }`;

const seeded = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

export function createSculpture(canvas, rooms) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  const body = grow(rooms);
  if (!gl) return { body, resize() {}, draw() {}, near: () => 0.24, project: () => null };
  const glass = program(gl, VERT, FRAG), wisp = program(gl, LINE_V, LINE_F);
  const mesh = upload(gl, glass, body.vertices, [['at', 3], ['out_', 3], ['info', 4], ['tint', 3]], body.index);
  const lines = upload(gl, wisp, body.wisps, [['at', 4], ['rise', 2]]);
  let lens, view, tall = 8, top = 0.26, aspect = 1, shift = 0;

  return {
    body,
    // `near` is where the ground line sits, as a share of the height. `x` moves the glass sideways.
    resize(w, h, dpr, { near = 0.26, x = 0 } = {}) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      aspect = w / h;
      top = near;
      shift = x;
      tall = Math.max(5.2, body.depth / (0.94 - near) * 1.04, aspect < 0.8 ? body.wide / aspect * 1.2 : 0);
    },
    draw(time, yaw, grown) {
      const far = 16, f = 2 * far / tall, near = 1, back = 60;
      // An off-centre lens keeps the ground line level however the glass is turned.
      lens = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -shift, 2 * top - 1, -(back + near) / (back - near), -1, 0, 0, -2 * back * near / (back - near), 0]);
      const c = Math.cos(yaw), s = Math.sin(yaw);
      view = new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, -far, 1]);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(wisp.id);
      gl.uniformMatrix4fv(wisp.u('view'), false, view);
      gl.uniformMatrix4fv(wisp.u('lens'), false, lens);
      gl.uniform1f(wisp.u('time'), time);
      gl.uniform1f(wisp.u('grown'), grown);
      gl.uniform3f(wisp.u('ink'), 0.2, 0.29, 0.35);
      gl.bindVertexArray(lines.vao);
      gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.LINES, 0, lines.count);
      gl.useProgram(glass.id);
      gl.uniformMatrix4fv(glass.u('view'), false, view);
      gl.uniformMatrix4fv(glass.u('lens'), false, lens);
      gl.uniform1f(glass.u('grown'), grown);
      gl.bindVertexArray(mesh.vao);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      // Far walls first, seen through the near ones.
      gl.depthMask(false);
      gl.cullFace(gl.FRONT);
      gl.uniform1f(glass.u('side'), -1);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
      gl.depthMask(true);
      gl.cullFace(gl.BACK);
      gl.uniform1f(glass.u('side'), 1);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    },
    // Where a point of the glass is on screen, as shares of the canvas.
    project(p) {
      const m = (a, v) => [0, 1, 2, 3].map(i => a[i] * v[0] + a[4 + i] * v[1] + a[8 + i] * v[2] + a[12 + i] * v[3]);
      const q = m(lens, m(view, [...p, 1]));
      return [q[0] / q[3] / 2 + 0.5, 0.5 - q[1] / q[3] / 2];
    },
  };
}

function grow(rooms) {
  const V = [], I = [], wisps = [];
  const moves = rooms.map(r => r.strike.map((s, i) => Math.max(0, s - r.smoke[i])));
  const sums = moves.map(m => m.reduce((a, b) => a + b, 0)), all = sums.reduce((a, b) => a + b, 0);
  const depth = 1.3 + Math.sqrt(all) * 0.33, r = seeded(Math.round(all * 1000) + 7);
  // The trunk: a bolt's path through sand.
  const steps = 64, trunk = [[0, 0.02, 0]];
  let dx = 0, dz = 0;
  for (let k = 1; k <= steps; k++) {
    dx = dx * 0.78 + (r() - 0.5) * 0.085; dz = dz * 0.78 + (r() - 0.5) * 0.085;
    const p = trunk[k - 1];
    trunk.push([p[0] * 0.985 + dx, -depth * k / steps, p[2] * 0.985 + dz]);
  }
  const share = sums.map(s => 0.4 * all / 5 + s), whole = share.reduce((a, b) => a + b, 0) || 1;
  const starts = []; let acc = 0;
  for (const s of share) { starts.push(acc / whole); acc += s; }
  const hang = new Float32Array(steps + 2);
  const spots = moves.map((m, k) => m.map((g, i) => (starts[k] + (i + 0.5) / m.length * share[k] / whole) * 0.96 + 0.02));
  moves.forEach((m, k) => m.forEach((g, i) => { hang[Math.min(steps, Math.floor(spots[k][i] * steps))] += g; }));
  for (let k = steps - 1; k >= 0; k--) hang[k] += hang[k + 1];
  const mix = k => { let j = 0; while (j < 4 && starts[j + 1] <= k / steps) j++; return TINTS[j]; };
  tube(trunk, k => 0.022 + 0.0098 * Math.sqrt(hang[Math.min(steps, k)]) * (1 + 0.1 * Math.sin(k * 1.1)) * (k < 2 ? 1.15 : 1), k => k / steps * 0.72, mix, 1);

  let turn = 0.7, wide = 0.5;
  moves.forEach((m, k) => m.forEach((g, i) => {
    turn += 2.39996;
    if (g < 0.12) return;
    const t = spots[k][i] * steps, a = trunk[Math.floor(t)], long = 0.46 * g ** 0.72 + 0.06, n = Math.max(4, Math.round(long * 12));
    const path = branch(a, turn, long, n, 0.35 + r() * 0.5), birth = t / steps * 0.72, wideAt = 0.014 + 0.0165 * Math.sqrt(g);
    tube(path, j => wideAt * (1 - 0.86 * j / n), j => birth + 0.26 * j / n, () => TINTS[k], i + k * 100);
    const tip = path[n];
    wide = Math.max(wide, Math.hypot(tip[0], tip[2]) * 2);
    if (g > 1.6) for (let q = 0; q < Math.min(3, g / 2); q++) {
      const from = Math.floor(n * (0.35 + 0.4 * r())), n2 = Math.max(3, Math.round(n * 0.5));
      tube(branch(path[from], turn + (r() - 0.5) * 2.4, long * 0.42, n2, 0.6), j => wideAt * 0.5 * (1 - 0.85 * j / n2), j => birth + 0.26 * from / n + 0.12 * j / n2, () => TINTS[k], q + 55);
    }
  }));
  rooms.forEach((room, k) => room.smoke.forEach((s, i) => {
    const h = Math.min(1.5, 0.16 * s), a = r() * 6.283, d = Math.sqrt(r()) * 1.1 * (0.4 + h), q = r() * 6.283;
    for (let j = 0; j < 7; j++) for (const e of [j, j + 1]) { const f = e / 7; wisps.push(Math.cos(a) * d * f * 1.2, 0.02 + h * f, Math.sin(a) * d * f * 1.2, 1, f, q + k); }
  }));
  return { vertices: new Float32Array(V), index: new Uint32Array(I), wisps: new Float32Array(wisps), depth, wide, all, middles: starts.map((v, k) => trunk[Math.min(steps, Math.round((v + share[k] / whole / 2) * steps))]) };

  function branch(from, turn, long, n, drop) {
    const path = [from];
    let d = unit([Math.cos(turn), -drop, Math.sin(turn)]);
    for (let j = 1; j <= n; j++) {
      d = unit([d[0] + (r() - 0.5) * 0.7, d[1] - 0.05 + (r() - 0.5) * 0.4, d[2] + (r() - 0.5) * 0.7]);
      path.push(add(path[j - 1], d, long / n));
    }
    return path;
  }
  function tube(path, radius, birth, tint, seed) {
    const base = V.length / 13;
    let side = [1, 0, 0.01];
    path.forEach((p, k) => {
      const d = unit(add(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)], -1)), up = unit(cross(d, side));
      side = unit(cross(up, d));
      const R = k === path.length - 1 ? 0.001 : radius(k), c = tint(k);
      for (let s = 0; s < SIDES; s++) {
        const a = s / SIDES * 6.28319, n = add(side.map(v => v * Math.cos(a)), up, Math.sin(a));
        V.push(...p, ...n, R, birth(k), seed, 0, ...c);
      }
      if (k) for (let s = 0; s < SIDES; s++) { const a = base + (k - 1) * SIDES + s, b = base + (k - 1) * SIDES + (s + 1) % SIDES, c2 = a + SIDES, d2 = b + SIDES; I.push(a, b, c2, b, d2, c2); }
    });
  }
}

function program(gl, v, f) {
  const id = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(id, s);
  }
  gl.linkProgram(id);
  const seen = {};
  return { id, u: name => (seen[name] ??= gl.getUniformLocation(id, name)) };
}

function upload(gl, prog, data, layout, index) {
  const vao = gl.createVertexArray(), size = layout.reduce((s, [, n]) => s + n, 0);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  let at = 0;
  for (const [name, n] of layout) {
    const loc = gl.getAttribLocation(prog.id, name);
    if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, size * 4, at * 4); }
    at += n;
  }
  if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
  gl.bindVertexArray(null);
  return { vao, count: index ? index.length : data.length / size };
}
