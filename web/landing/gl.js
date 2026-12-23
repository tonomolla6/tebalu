// A very small WebGL2 renderer: rounded toy-like shapes, one shadow-casting light, soft contact shade.
// Everything on the landing that looks three-dimensional is modelled with these few shapes.

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export function compose([x, y, z], [rx, ry, rz], s) {
  const [sx, sy, sz] = typeof s === "number" ? [s, s, s] : s;
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return new Float32Array([
    (c * e + d * b * f) * sx, a * f * sx, (c * b * f - d * e) * sx, 0,
    (d * b * e - c * f) * sy, a * e * sy, (d * f + c * b * e) * sy, 0,
    d * a * sz, -b * sz, c * a * sz, 0, x, y, z, 1,
  ]);
}
export const apply = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
export function lookAt(eye, at, up = [0, 1, 0]) {
  const z = norm(eye.map((v, i) => v - at[i])), x = norm(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
/** Lens with shift: the target can sit anywhere on the canvas while the room keeps filling all of it. */
export const lens = (fx, fy, ox, oy, near, far) => new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, -ox, -oy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
export const ortho = (s, near, far) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);

// Shapes. Each returns { v: [x y z nx ny nz u v ...], i: [...] }.
function grid(cols, rows, at) {
  const v = [], i = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) v.push(...at(c, r));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; i.push(a, b, a + 1, a + 1, b, b + 1); }
  return { v, i };
}
/** Rounded box; with x = y = z = r it is a sphere, with x = z = r a capsule. */
export function box(x, y, z, r, n = 5) {
  const turn = [], fall = [];
  for (let q = 0; q < 4; q++) for (let k = 0; k <= n; k++) turn.push([(q + k / n) * Math.PI / 2, [1, -1, -1, 1][q], [1, 1, -1, -1][q]]);
  turn.push(turn[0]);
  for (let q = 0; q < 2; q++) for (let k = 0; k <= n; k++) fall.push([(q + k / n) * Math.PI / 2, 1 - 2 * q]);
  return grid(turn.length - 1, fall.length + 1, (c, w) => {
    if (!w || w > fall.length) return [0, w ? -y : y, 0, 0, w ? -1 : 1, 0, 0, 0]; // Flat caps.
    const [a, sx, sz] = turn[c], [b, sy] = fall[w - 1];
    const nx = Math.sin(b) * Math.cos(a), ny = Math.cos(b), nz = Math.sin(b) * Math.sin(a);
    return [nx * r + sx * (x - r), ny * r + sy * (y - r), nz * r + sz * (z - r), nx, ny, nz, 0, 0];
  });
}
export const ball = (r = 1, n = 6) => box(r, r, r, r, n);
/** A profile of [radius, height] points turned around the vertical axis. */
export function lathe(points, n = 36) {
  const slope = points.map((_, k) => { const a = points[Math.max(0, k - 1)], b = points[Math.min(points.length - 1, k + 1)]; return norm([b[1] - a[1], a[0] - b[0]]); });
  return grid(n, points.length - 1, (c, r) => {
    const a = -c / n * Math.PI * 2, [R, y] = points[r], [nr, ny] = slope[r];
    return [Math.cos(a) * R, y, Math.sin(a) * R, Math.cos(a) * nr, ny, Math.sin(a) * nr, c / n, r / points.length];
  });
}
/** Smooth profile through control points. */
export function curve(points, steps = 7) {
  const out = [];
  for (let k = 0; k < points.length - 1; k++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, k - 1)], points[k], points[k + 1], points[Math.min(points.length - 1, k + 2)]];
    for (let s = 0; s < steps; s++) { const t = s / steps; out.push([0, 1].map((j) => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3))); }
  }
  out.push(points.at(-1));
  return out.map(([r, y]) => [Math.max(0, r), y]);
}
/** Flat slab with round corners in plan (R) and a soft edge (r). A disc when x = z = R. */
export function slab(x, y, z, R, r = .05, n = 10) {
  const ring = [], side = [[-1, -1, 0, -1]];
  for (let q = 0; q < 4; q++) for (let k = 0; k <= n; k++) { const a = (q + k / n) * Math.PI / 2; ring.push([[1, -1, -1, 1][q] * (x - R), [1, 1, -1, -1][q] * (z - R), Math.cos(a), Math.sin(a)]); }
  ring.push(ring[0]);
  for (let k = 0; k <= 4; k++) { const a = -Math.PI / 2 + k * Math.PI / 8; side.push([R - r + Math.cos(a) * r, -y + r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  for (let k = 0; k <= 4; k++) { const a = k * Math.PI / 8; side.push([R - r + Math.cos(a) * r, y - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  side.push([-1, 1, 0, 1]);
  return grid(ring.length - 1, side.length - 1, (c, w) => {
    const [cx, cz, nx, nz] = ring[c]; let [o, h, no, ny] = side[side.length - 1 - w];
    if (o < 0) return [0, h * y, 0, 0, h, 0, .5, .5];
    return [cx + nx * o, h, cz + nz * o, nx * no, ny, nz * no, 0, 0];
  });
}
export function torus(R, r, arc = Math.PI * 2, n = 32, m = 12) {
  return grid(n, m, (c, w) => { const a = c / n * arc, b = -w / m * Math.PI * 2, k = R + Math.cos(b) * r; return [Math.cos(a) * k, Math.sin(a) * k, Math.sin(b) * r, Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b), 0, 0]; });
}
/** Unit tube along Y; the vertex shader bends it along a curve, for arms and cords. */
export const tube = () => grid(12, 16, (c, r) => { const a = c / 12 * Math.PI * 2; return [Math.cos(a), r / 16, Math.sin(a), Math.cos(a), 0, Math.sin(a), 0, 0]; });
export const sheet = (w, h, n = 12) => grid(n, n, (c, r) => [(c / n - .5) * w, (.5 - r / n) * h, 0, 0, 0, 1, c / n, r / n]);
/** Studio backdrop: floor, a curved corner and the wall in one surface. */
export function backdrop(floor, wall, r, w = 80, h = 40) {
  const path = [[30, floor, 0, 1], [wall + r, floor, 0, 1]];
  for (let k = 1; k <= 14; k++) { const a = k / 14 * Math.PI / 2; path.push([wall + r - Math.sin(a) * r, floor + r - Math.cos(a) * r, Math.sin(a), Math.cos(a)]); }
  path.push([wall, h, 1, 0]);
  return grid(1, path.length - 1, (c, k) => { const [z, y, nz, ny] = path[path.length - 1 - k]; return [(c - .5) * w, y, z, 0, ny, nz, 0, 0]; });
}

/** "#rrggbb" to the linear light values the shader works in. */
export const hex = (s) => [1, 3, 5].map((i) => { const c = parseInt(s.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });

export const node = (props = {}, ...kids) => ({ p: [0, 0, 0], r: [0, 0, 0], s: 1, on: true, ...props, kids });

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 T;
uniform mat4 M, V, L; uniform vec4 B[3]; uniform float bend;
out vec3 wp, wn; out vec2 uv; out vec4 lp;
void main() {
  vec3 p = P, n = N;
  if (B[0].w > 0.) {
    float t = P.y;
    vec3 d = normalize(mix(B[1].xyz - B[0].xyz, B[2].xyz - B[1].xyz, t)), s = normalize(cross(d, vec3(.12, .21, 1.)));
    n = s * P.x + cross(d, s) * P.z;
    p = mix(mix(B[0].xyz, B[1].xyz, t), mix(B[1].xyz, B[2].xyz, t), t) + n * mix(B[0].w, B[2].w, t);
  } else {
    p.z += bend * P.x * P.x; n.x -= 2. * bend * P.x;
    p = (M * vec4(p, 1.)).xyz; n = normalize(transpose(inverse(mat3(M))) * n);
  }
  wp = p; wn = n; uv = T; lp = L * vec4(p, 1.); gl_Position = V * vec4(p, 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 wp, wn; in vec2 uv; in vec4 lp; out vec4 o;
uniform vec3 color, eye, key, sky, ground; uniform vec4 lamp, mtl, wash; uniform vec4 balls[10]; uniform int self, wall; uniform float alpha, spread, dim;
uniform sampler2DShadow sm; uniform sampler2D tex;
const vec2 D[12] = vec2[](vec2(-.33,-.94),vec2(.29,-.83),vec2(.89,-.41),vec2(-.82,-.42),vec2(.02,-.33),vec2(.46,-.12),vec2(-.44,.03),vec2(.95,.25),vec2(.17,.35),vec2(-.92,.36),vec2(-.33,.63),vec2(.4,.86));
float pane(vec2 p, vec2 a, vec2 b, float s) { vec2 k = smoothstep(a - s, a + s, p) * (1. - smoothstep(b - s, b + s, p)); return k.x * k.y; }
void main() {
  vec3 n = normalize(wn), v = normalize(eye - wp), base = color; float a = alpha;
  if (!gl_FrontFacing && mtl.z > 0.) n = -n;
  if (mtl.z > 0.) { vec4 t = texture(tex, uv); if (mtl.z > 1.5) { a *= t.a; if (a < .01) discard; base = pow(t.rgb / max(t.a, .001), vec3(2.2)); } else if (gl_FrontFacing) base = pow(t.rgb, vec3(2.2)); }
  vec3 l = lamp.w > .5 ? lamp.xyz - wp : lamp.xyz; float far = length(l); l /= far;
  float nl = max(dot(n, l), 0.);
  vec3 s = lp.xyz / lp.w * .5 + .5; float lit = 1.;
  if (all(greaterThan(s, vec3(0.))) && all(lessThan(s, vec3(1.)))) {
    s.z -= .0016 + .004 * (1. - nl);
    lit = 0.; float k = 6.283 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); mat2 turn = mat2(cos(k), sin(k), -sin(k), cos(k)); for (int i = 0; i < 12; i++) lit += texture(sm, vec3(s.xy + turn * D[i] * spread, s.z)); lit /= 12.;
  }
  if (wall == 2) { o = vec4(color, 1.) * (1. - lit) * a * smoothstep(dim, dim * .55, length(wp.xz * vec2(1., n.y))); return; }
  if (lamp.w > .5) lit *= smoothstep(.0, .16, nl) * smoothstep(.42, .95, l.y) * 120. / (far * far + 20.);
  if (wall == 1 && lamp.w < .5) {
    vec2 q = vec2(dot(wp, normalize(cross(vec3(0, 1, 0), lamp.xyz))), dot(wp, vec3(0, 1, 0)) + wp.z * .55);
    q.x += q.y * .28;
    float w = 0.; for (int i = 0; i < 4; i++) { float x = wash.x + float(i) * 3.3; w += pane(q, vec2(x, wash.y), vec2(x + 2.95, wash.y + 3.7), .16) + pane(q, vec2(x, wash.y + 4.05), vec2(x + 2.95, wash.y + 7.6), .16); }
    lit *= mix(wash.z, wash.w, clamp(w, 0., 1.));
  }
  float shade = 1.;
  for (int i = 0; i < 10; i++) if (i / 2 != self && balls[i].w > 0.) { vec3 r = balls[i].xyz - wp; float d = length(r), w = balls[i].w; shade *= 1. - .62 * clamp(dot(n, r) * w * w / (d * d * d), 0., 1.); }
  float facing = max(dot(n, v), 0.);
  vec3 amb = mix(ground, sky, n.y * .5 + .5) * shade * dim;
  vec3 c = base * (amb + key * nl * lit);
  vec3 h = normalize(l + v);
  c += mtl.x * (key * lit * nl * pow(max(dot(n, h), 0.), mtl.y) + sky * .35 * pow(1. - facing, 3.) * shade);
  if (wall == 1 && lamp.w < .5) c += lit * nl * vec3(.02, .13, .035);
  c = mix(c, base, mtl.w);
  c = c / (1. + max(max(c.r, max(c.g, c.b)) - 1., 0.));
  o = vec4(mix(12.92 * c, 1.055 * pow(max(c, .0001), vec3(1. / 2.4)) - .055, step(.0031308, c)) * a, a);
}`;
const DEPTH = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; void main() { o = vec4(1.); }`;

export class Stage {
  constructor(canvas, { shadow = 1024, ...options } = {}) {
    const gl = this.gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power", ...options });
    if (!gl) throw new Error("no webgl2");
    this.canvas = canvas; this.meshes = new Map();
    this.main = this.program(VERTEX, FRAGMENT); this.depth = this.program(VERTEX, DEPTH);
    this.map = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadow, shadow);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowSize = shadow; this.shadowBuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    return { p, u: null };
  }
  /** Lets the graphics driver compile in the background, so the page never freezes. */
  async ready() {
    const gl = this.gl, later = gl.getExtension("KHR_parallel_shader_compile");
    while (later && ![this.main, this.depth].every(({ p }) => gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) await new Promise((go) => setTimeout(go, 16));
  }
  /** Reading uniforms waits for the compiler, so it happens at the first frame and not while the page loads. */
  uniforms(program) {
    if (program.u) return program.u;
    const gl = this.gl;
    if (!gl.getProgramParameter(program.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program.p) || gl.getAttachedShaders(program.p).map((s) => gl.getShaderInfoLog(s)).join("\n"));
    program.u = {};
    for (let i = gl.getProgramParameter(program.p, gl.ACTIVE_UNIFORMS); i--;) { const name = gl.getActiveUniform(program.p, i).name; program.u[name.replace("[0]", "")] = gl.getUniformLocation(program.p, name); }
    return program.u;
  }
  mesh(shape) {
    let m = this.meshes.get(shape);
    if (m) return m;
    const gl = this.gl; m = { a: gl.createVertexArray(), n: shape.i.length };
    gl.bindVertexArray(m.a);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(shape.i), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([k, size, at]) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, gl.FLOAT, false, 32, at); });
    this.meshes.set(shape, m);
    return m;
  }
  texture(source, old) {
    const gl = this.gl, t = old ?? gl.createTexture();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  collect(root) {
    const solid = [], clear = [];
    const walk = (n, m, self) => {
      if (!n.on) return;
      const w = n.world = mul(m, compose(n.p, n.r, n.s)); self = n.self ?? self;
      if (n.mesh) (n.alpha !== undefined || n.tex === 2 ? clear : solid).push([n, w, self]);
      for (const k of n.kids) walk(k, w, self);
    };
    walk(root, compose([0, 0, 0], [0, 0, 0], 1), -1);
    return { solid, clear };
  }
  draw({ solid, clear }, { view, eye, light, balls = [], clearColor = [0, 0, 0, 0], target = null, width = this.canvas.width, height = this.canvas.height }) {
    const gl = this.gl;
    const paint = (list, u, main) => {
      for (const [n, m, self] of list) {
        if (!main && n.ghost) continue;
        const mesh = this.mesh(n.mesh); gl.bindVertexArray(mesh.a);
        gl.uniformMatrix4fv(u.M, false, m); gl.uniform1f(u.bend, n.bend ?? 0);
        gl.uniform4fv(u.B, n.arm ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        if (main) {
          gl.uniform3fv(u.color, n.color); gl.uniform4f(u.mtl, n.gloss ?? .12, n.sharp ?? 24, n.tex ?? 0, n.glow ?? 0);
          gl.uniform1i(u.self, self); gl.uniform1i(u.wall, n.wall ? 1 : n.catch ? 2 : 0); gl.uniform1f(u.alpha, n.alpha ?? 1); gl.uniform1f(u.dim, n.dim ?? 1);
          if (n.map) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, n.map); }
        }
        gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0);
      }
    };
    gl.disable(gl.BLEND); gl.depthMask(true);
    let u = this.uniforms(this.depth); gl.useProgram(this.depth.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.uniformMatrix4fv(u.V, false, light.matrix); gl.uniformMatrix4fv(u.L, false, light.matrix);
    paint(solid, u, false); gl.disable(gl.POLYGON_OFFSET_FILL);

    u = this.uniforms(this.main); gl.useProgram(this.main.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, width, height);
    gl.clearColor(...clearColor); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.uniform1i(u.sm, 0); gl.uniform1i(u.tex, 1);
    gl.uniformMatrix4fv(u.V, false, view); gl.uniformMatrix4fv(u.L, false, light.matrix); gl.uniform3fv(u.eye, eye);
    gl.uniform4fv(u.lamp, light.at); gl.uniform3fv(u.key, light.key); gl.uniform3fv(u.sky, light.sky); gl.uniform3fv(u.ground, light.ground);
    gl.uniform4fv(u.wash, light.wash ?? [0, 0, 1, 1]); gl.uniform1f(u.spread, light.spread ?? .006);
    const b = new Float32Array(40); balls.flat().forEach((x, k) => (b[k] = x)); gl.uniform4fv(u.balls, b);
    paint(solid, u, true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    paint(clear, u, true); gl.depthMask(true);
  }
}
