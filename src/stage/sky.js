// The place everything happens in: a storm sky over white gypsum dunes, cut open at the front
// so you can see underground. One fragment shader. The time of day follows the test, from
// storm at night to a clear morning.

export const HOURS = {
  storm:   { top: '#1b2732', mid: '#33444f', low: '#9aa8ad', lit: '#b4bdc0', shade: '#7f8b92', deep: '#5d6a72', cloud: 1.0, day: 0.0, ink: '#eff4f4', earth: '#0f1a21' },
  night:   { top: '#1c2f42', mid: '#36536a', low: '#a5b9c1', lit: '#bcc7cb', shade: '#8494a0', deep: '#617482', cloud: 0.75, day: 0.1, ink: '#eff5f6', earth: '#0f1a21' },
  dawn:    { top: '#33424d', mid: '#52636d', low: '#c4cbc9', lit: '#cfd4d2', shade: '#96a1a5', deep: '#748188', cloud: 0.85, day: 0.3, ink: '#f4f7f6', earth: '#111b21' },
  morning: { top: '#cbd8dd', mid: '#dde5e6', low: '#f1f0e9', lit: '#eeeeea', shade: '#c3cbcd', deep: '#a5b1b5', cloud: 0.45, day: 0.75, ink: '#15242d', earth: '#15242d' },
  still:   { top: '#cfe0e6', mid: '#e3ecec', low: '#f7f4ea', lit: '#f1f0eb', shade: '#cbd3d4', deep: '#aebabd', cloud: 0.25, day: 0.9, ink: '#15242d', earth: '#15242d' },
  clear:   { top: '#c3dae5', mid: '#dfeaec', low: '#f8f5ec', lit: '#f6f4ee', shade: '#d2d8d8', deep: '#b7c1c3', cloud: 0.15, day: 1.0, ink: '#15242d', earth: '#15242d' },
  dug:     { top: '#c3dae5', mid: '#dfeaec', low: '#f8f5ec', lit: '#dfe4e2', shade: '#5b6d76', deep: '#101c23', cloud: 0.15, day: 1.0, ink: '#15242d', earth: '#15242d' },
};

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 size; uniform float time, cloud, day, far, near, wet, flash; uniform vec2 bolt;
uniform vec3 top, mid, low, lit, shade, deep;

float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }

// Dune silhouettes: each layer is a slow line across the ground.
float dune(float x, float k){ return .55*sin(x*1.7+k)+.3*sin(x*3.9+k*2.3)+.15*sin(x*8.3-k); }

void main(){
  vec2 p = vec2(uv.x*size.x/size.y, 1.-uv.y);   // y grows downward, 0 at the top
  vec3 c;
  float y = 1.-uv.y;
  if (y < far) {
    float h = y/far;
    c = mix(top, mid, smoothstep(0.,.72,h));
    c = mix(c, low, pow(h, 5.)*.95);
    // Cloud deck, drawn as if seen from below: it flattens toward the horizon.
    float d = 1.12-h;
    vec2 q = vec2((p.x-.5*size.x/size.y)/d, 1./d)*1.25 + vec2(time*.012, time*.004);
    float f = fbm(q*1.6 + .8*fbm(q*2.3 - time*.008));
    float m = smoothstep(.38,.86,f)*cloud*(1.-pow(h,6.));
    c = mix(c, mix(top*.62, mid*1.04, smoothstep(.45,.95,f)), m*.78);
    c += (low-c)*day*.18*smoothstep(.6,.2,f)*(1.-h);
    // Lightning lights the cloud from inside.
    float r = distance(p, vec2(bolt.x*size.x/size.y, bolt.y));
    c += vec3(.80,.83,1.)*flash*(.55*exp(-r*2.6)*(.35+f)+.07);
  } else if (y < near) {
    float h = (y-far)/(near-far);
    float x = (p.x-.5*size.x/size.y)/(.25+h*.9);
    float k = dune(x*1.3, 1.)*.5+.5, s = smoothstep(-.1,.7, dune(x*1.3+.12,1.)-dune(x*1.3,1.)+.2);
    c = mix(shade, lit, .35+.45*k*(1.-h*.4)+.2*s);
    float rip = sin((p.y*size.y*.55/(.35+h) + 3.*fbm(vec2(x*5.,h*9.))*6.));
    c += .018*rip*(1.-h*.3);
    c = mix(c, low, .55*exp(-h*7.));
    c += (hash(floor(uv*size))-.5)*.035;
    c += vec3(.75,.8,1.)*flash*.20*exp(-pow((uv.x-bolt.x)*size.x/size.y*3.,2.));
  } else {
    float h = (y-near)/(1.-near);
    vec2 q = vec2(p.x, y);
    float layer = fbm(vec2(q.x*1.3, q.y*20.+fbm(q*vec2(1.5,3.))*3.));
    c = mix(shade, deep, smoothstep(0.,1.,h)*.9);
    c = mix(c, lit, .20*smoothstep(.45,.75,layer)*(1.-h*.6));
    c = mix(c, deep*.86, .22*smoothstep(.52,.70,fbm(vec2(q.x*.8+7., q.y*11.))));
    float g = hash(floor(uv*size)+3.); c += (g-.5)*.055;
    c += .16*smoothstep(.9955,1.,hash(floor(uv*size*.5)))*(1.-h*.5);   // quartz catching light
    c *= 1.-.16*exp(-h*22.);                                          // shadow under the lip
    c += vec3(.75,.8,1.)*flash*.12*exp(-pow((uv.x-bolt.x)*size.x/size.y*4.,2.))*exp(-h*3.);
  }
  // The bright cut edge.
  float px = 1.4/size.y;
  c = mix(c, lit*1.06, smoothstep(px*1.6,0.,abs(y-near))*(1.-wet)*.9);
  // Standing water: the sky again, upside down, for the last room.
  if (wet > 0. && y > far && y < near) {
    float d = (y-far), w = sin(d*size.y*.10-time*1.1+2.*sin(p.x*7.+time*.4))*.0035*(.2+d*3.);
    float sy = clamp(far-d*1.02+w, 0., 1.), h = sy/far;
    vec3 s = mix(top, mid, smoothstep(0.,.72,h)); s = mix(s, low, pow(h,5.)*.95);
    s = mix(s, mid*.93, .16*smoothstep(.0,.6,d)); s += .02*sin(d*size.y*.22-time*1.4+p.x*9.)*smoothstep(0.,.2,d);
    float edge = smoothstep(0.,1.,wet*1.25-abs(uv.x-.5)*.5);
    c = mix(c, s, edge*.97);
  }
  o = vec4(c,1.);
}`;

export function createSky(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  const now = { ...parse(HOURS.storm), far: 0.62, near: 0.72, wet: 0 };
  let goal = { ...now }, start = { ...now }, t0 = 0, span = 1;
  const strike = { x: 0.5, y: 0.2, level: 0 };
  if (!gl) {
    const paint = h => { canvas.style.background = `linear-gradient(${h.top}, ${h.mid} 45%, ${h.low} 62%, ${h.lit} 62%, ${h.shade} 72%, ${h.deep})`; };
    paint(HOURS.storm);
    return { resize() {}, draw() {}, flash() {}, set: ({ hour }) => hour && paint(HOURS[hour]), now };
  }
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(prog, 'p'));
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(prog, name);
  const at = Object.fromEntries(['size', 'time', 'cloud', 'day', 'far', 'near', 'wet', 'flash', 'bolt', 'top', 'mid', 'low', 'lit', 'shade', 'deep'].map(k => [k, u(k)]));

  const api = {
    now,
    scroll: 0,   // how far below the first view we have gone, in screen heights
    quality: 1,
    resize(w, h) {
      const s = Math.min(1, 1500 / Math.max(w, h)) * api.quality;
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    set({ hour, seconds = 3, ...rest }) {
      start = { ...now };
      goal = { ...goal, ...(hour ? parse(HOURS[hour]) : {}), ...rest };
      t0 = performance.now();
      span = Math.max(1, seconds * 1000);
    },
    flash(x, y, power) { strike.x = x; strike.y = y; strike.level = Math.max(strike.level, power); },
    draw(time, dt) {
      const k = Math.min(1, (performance.now() - t0) / span), e = k * k * (3 - 2 * k);
      for (const key in goal) now[key] = Array.isArray(goal[key]) ? goal[key].map((v, i) => start[key][i] + (v - start[key][i]) * e) : start[key] + (goal[key] - start[key]) * e;
      now.far -= api.scroll;
      now.near -= api.scroll;
      strike.level *= Math.exp(-dt * 7);
      const flicker = strike.level * (0.75 + 0.25 * Math.sin(time * 90));
      gl.uniform2f(at.size, canvas.width, canvas.height);
      gl.uniform1f(at.time, time);
      for (const key of ['cloud', 'day', 'far', 'near', 'wet']) gl.uniform1f(at[key], now[key]);
      gl.uniform1f(at.flash, flicker);
      gl.uniform2f(at.bolt, strike.x, strike.y);
      for (const key of ['top', 'mid', 'low', 'lit', 'shade', 'deep']) gl.uniform3fv(at[key], now[key]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return api;
}

function parse(h) {
  const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  return { top: rgb(h.top), mid: rgb(h.mid), low: rgb(h.low), lit: rgb(h.lit), shade: rgb(h.shade), deep: rgb(h.deep), cloud: h.cloud, day: h.day };
}
