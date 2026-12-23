// A glass brain that glows where people work harder when they invent than when they recall.
// Positions, triangles and one number per point come from data/brain.bin.
const VERT = `#version 300 es
in vec3 at, up; in float heat; uniform mat4 view, lens; out vec3 n, eye, p; out float h;
void main(){ vec4 v = view*vec4(at,1.); n = mat3(view)*up; eye = -v.xyz; p = at; h = heat; gl_Position = lens*v; }`;
const FRAG = `#version 300 es
precision highp float; in vec3 n, eye, p; in float h; uniform float glow, side; out vec4 o;
void main(){
  vec3 N = normalize(n)*side, V = normalize(eye); float f = pow(1.-abs(dot(N,V)), 1.7), l = .5+.5*dot(N, normalize(vec3(-.5,.8,.5)));
  float hot = smoothstep(2.2, 6.2, h*glow), warm = smoothstep(1.2, 4., h*glow);
  vec3 glass = mix(vec3(.30,.44,.47), vec3(.72,.92,.90), l)*(.35+.9*f) + pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.4,.7,.6)))),30.)*.6;
  vec3 fire = mix(vec3(1.,.36,.08), vec3(1.,.84,.5), hot)*(.55+.55*l+.4*f);
  float a = mix(.30+.62*f, .97, warm); if (side < 0.) a *= .5;
  o = vec4(mix(glass, fire, warm)*a, a); }`;

export async function createBrain(canvas, url = 'data/brain.bin') {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const file = await (await fetch(url)).arrayBuffer(), [n, m] = new Uint32Array(file, 0, 2);
  const q = new Int16Array(file, 8, n * 3), tri = new Uint16Array(file, 8 + n * 6, m * 3), value = new Int8Array(file, 8 + n * 6 + m * 6, n);
  // Scanner space is right, front, up. The screen wants right, up, toward you.
  const at = new Float32Array(n * 3), up = new Float32Array(n * 3), heat = Float32Array.from(value, v => v / 12);
  for (let i = 0; i < n; i++) { at[i * 3] = q[i * 3] / 20000; at[i * 3 + 1] = q[i * 3 + 2] / 20000; at[i * 3 + 2] = -q[i * 3 + 1] / 20000; }
  for (let k = 0; k < m; k++) {
    const [a, b, c] = [tri[k * 3] * 3, tri[k * 3 + 1] * 3, tri[k * 3 + 2] * 3], e = [0, 1, 2].map(j => at[b + j] - at[a + j]), f = [0, 1, 2].map(j => at[c + j] - at[a + j]);
    const x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let j = 0; j < 3; j++) up[v + j] += x[j];
  }
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  for (const [name, data, size] of [['at', at, 3], ['up', up, 3], ['heat', heat, 1]]) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri, gl.STATIC_DRAW);
  const u = k => gl.getUniformLocation(prog, k), U = { view: u('view'), lens: u('lens'), glow: u('glow'), side: u('side') };
  return {
    draw(w, h, dpr, yaw, tilt, glow) {
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      const f = 4.1 * Math.min(1, w / h / 1.15), c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(tilt), b = Math.sin(tilt);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(U.lens, false, [f * h / w, 0, 0, 0, 0, f, 0, 0, 0, 0, -1.2, -1, 0, 0, -2.2, 0]);
      gl.uniformMatrix4fv(U.view, false, [c, b * s, -a * s, 0, 0, a, b, 0, s, -b * c, a * c, 0, 0, 0, -4.4, 1]);
      gl.uniform1f(U.glow, glow);
      for (const side of [-1, 1]) { gl.depthMask(side > 0); gl.cullFace(side < 0 ? gl.FRONT : gl.BACK); gl.uniform1f(U.side, side); gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0); }
    },
  };
}
