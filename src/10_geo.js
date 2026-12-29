/* TeppanYaki: Freestyle — procedural geometry. TF.geo.* makes a Geo; methods chain and mutate; Geo is uploaded on first draw. */
(() => {
'use strict';
const TF = window.TF, V = TF.v, TAU = Math.PI * 2;
let GID = 1;
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.id = GID++; }
  get count() { return this.p.length / 3; }
  v(p, n, u = 0, w = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, w); this.c.push(1, 1, 1, 1); return this.count - 1; }
  tri(a, b, c) { this.i.push(a, b, c); return this; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); return this; }
  clone() { const g = new Geo(); g.p = this.p.slice(); g.n = this.n.slice(); g.u = this.u.slice(); g.c = this.c.slice(); g.i = this.i.slice(); return g; }
  each(f) { for (let k = 0; k < this.p.length; k += 3) f(k); return this; }
  move(x, y = 0, z = 0) { return this.each(k => { this.p[k] += x; this.p[k + 1] += y; this.p[k + 2] += z; }); }
  scale(x, y = x, z = x) { const f = x * y * z < 0; this.each(k => { this.p[k] *= x; this.p[k + 1] *= y; this.p[k + 2] *= z; const n = V.norm([this.n[k] / x, this.n[k + 1] / y, this.n[k + 2] / z]); this.n[k] = n[0]; this.n[k + 1] = n[1]; this.n[k + 2] = n[2]; }); if (f) for (let k = 0; k < this.i.length; k += 3) { const t = this.i[k]; this.i[k] = this.i[k + 1]; this.i[k + 1] = t; } return this; }
  _rot(a, b, t) { const c = Math.cos(t), s = Math.sin(t), f = (A, k) => { const x = A[k + a], y = A[k + b]; A[k + a] = x * c - y * s; A[k + b] = x * s + y * c; }; return this.each(k => { f(this.p, k); f(this.n, k); }); }
  rotX(t) { return this._rot(1, 2, t); } rotY(t) { return this._rot(2, 0, t); } rotZ(t) { return this._rot(0, 1, t); }
  /* colour multiplies the material colour. c: hex, [r,g,b] sRGB, or fn([x,y,z],[nx,ny,nz]) -> hex/[r,g,b] */
  color(c) { const fn = typeof c === 'function' ? c : null, col = fn ? null : TF.lin(c); let j = 0; return this.each(k => { const q = fn ? TF.lin(fn([this.p[k], this.p[k + 1], this.p[k + 2]], [this.n[k], this.n[k + 1], this.n[k + 2]])) : col; this.c[j] = q[0]; this.c[j + 1] = q[1]; this.c[j + 2] = q[2]; j += 4; }); }
  /* alpha channel = free per-vertex value 0..1, in GLSL as vC.a (ambient occlusion by default) */
  ao(a) { const fn = typeof a === 'function'; let j = 3; return this.each(k => { this.c[j] = fn ? a([this.p[k], this.p[k + 1], this.p[k + 2]]) : a; j += 4; }); }
  /* fn([x,y,z],[nx,ny,nz]) -> [x,y,z]; normals are recomputed smooth (welded by position) */
  warp(fn) { this.each(k => { const q = fn([this.p[k], this.p[k + 1], this.p[k + 2]], [this.n[k], this.n[k + 1], this.n[k + 2]]); this.p[k] = q[0]; this.p[k + 1] = q[1]; this.p[k + 2] = q[2]; }); return this.smooth(); }
  noise(amp, freq = 3, seed = 0) { return this.warp((p, n) => { const d = amp * TF.noise3(p[0] * freq + seed, p[1] * freq + seed * 1.7, p[2] * freq - seed); return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; }); }
  smooth() { const map = new Map(), key = k => Math.round(this.p[k] * 2e4) + ',' + Math.round(this.p[k + 1] * 2e4) + ',' + Math.round(this.p[k + 2] * 2e4), P = this.p;
    for (let t = 0; t < this.i.length; t += 3) { const a = this.i[t] * 3, b = this.i[t + 1] * 3, c = this.i[t + 2] * 3, n = V.cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]); for (const q of [a, b, c]) { const s = key(q), m = map.get(s); if (m) { m[0] += n[0]; m[1] += n[1]; m[2] += n[2]; } else map.set(s, n.slice()); } }
    return this.each(k => { const n = V.norm(map.get(key(k)) || [0, 1, 0]); this.n[k] = n[0]; this.n[k + 1] = n[1]; this.n[k + 2] = n[2]; }); }
  flat() { const g = new Geo(); for (let t = 0; t < this.i.length; t += 3) { const q = [0, 1, 2].map(j => this.i[t + j]), P = q.map(a => this.p.slice(a * 3, a * 3 + 3)), n = V.norm(V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0]))); q.forEach((a, j) => { const k = g.v(P[j], n, this.u[a * 2], this.u[a * 2 + 1]); for (let c = 0; c < 4; c++) g.c[k * 4 + c] = this.c[a * 4 + c]; g.i.push(k); }); } Object.assign(this, { p: g.p, n: g.n, u: g.u, c: g.c, i: g.i }); return this; }
  add(o) { const b = this.count; for (const k of ['p', 'n', 'u', 'c']) { const A = this[k], B = o[k]; for (let j = 0; j < B.length; j++) A.push(B[j]); } for (let j = 0; j < o.i.length; j++) this.i.push(o.i[j] + b); return this; }
  apply(m) { this.each(k => { const q = TF.m.point(m, [this.p[k], this.p[k + 1], this.p[k + 2]]), a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]], x = V.cross(b, c), y = V.cross(c, a), z = V.cross(a, b), N = [this.n[k], this.n[k + 1], this.n[k + 2]], n = V.norm([x[0] * N[0] + y[0] * N[1] + z[0] * N[2], x[1] * N[0] + y[1] * N[1] + z[1] * N[2], x[2] * N[0] + y[2] * N[1] + z[2] * N[2]]); this.p[k] = q[0]; this.p[k + 1] = q[1]; this.p[k + 2] = q[2]; this.n[k] = n[0]; this.n[k + 1] = n[1]; this.n[k + 2] = n[2]; }); return this; }
  bounds() { if (this._b) return this._b; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; this.each(k => { for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], this.p[k + j]); b[j] = Math.max(b[j], this.p[k + j]); } }); const c = V.mul(V.add(a, b), .5); return this._b = { min: a, max: b, c, r: V.dist(b, c) }; }
}
/* smooth value noise, about -1..1 */
const h3 = (x, y, z) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
TF.noise3 = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), L = TF.lerp; return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), a), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), a), b), L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), a), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), a), b), c); };
const G = TF.geo = {
  Geo, merge: l => l.reduce((a, b) => a.add(b), new Geo()),
  /* rounded box, r = corner radius, s = corner segments */
  box(w = 1, h = 1, d = 1, r = 0, s = 3) { const g = new Geo(), H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H);
    const F = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]], st = r > 0 ? (() => { const o = []; for (let i = 0; i <= s; i++) o.push([0, i / s]); for (let i = 0; i <= s; i++) o.push([1, i / s]); return o; })() : [[0, 0], [1, 1]];
    for (const [a, b, c, sg] of F) { const base = g.count, N = st.length, pos = (e, ax) => { const [side, t] = e; return r > 0 ? (side ? H[ax] - r + Math.tan(t * Math.PI / 4) * r : -H[ax] + r - Math.tan((1 - t) * Math.PI / 4) * r) : (side ? H[ax] : -H[ax]); };
      for (const y of st) for (const x of st) { const q = [0, 0, 0]; q[a] = pos(x, a); q[b] = pos(y, b); q[c] = H[c] * sg; let n = [0, 0, 0]; if (r > 0) { const inn = q.map((v, k) => TF.clamp(v, -H[k] + r, H[k] - r)); n = V.norm(V.sub(q, inn)); const pp = V.add(inn, V.mul(n, r)); g.v(pp, n, (q[a] / H[a] + 1) / 2, (q[b] / H[b] + 1) / 2); } else { n[c] = sg; g.v(q, n, (q[a] / H[a] + 1) / 2, (q[b] / H[b] + 1) / 2); } }
      for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const k = base + y * N + x; sg > 0 ? g.quad(k, k + 1, k + N + 1, k + N) : g.quad(k, k + N, k + N + 1, k + 1); } } return g; },
  sphere(r = 1, ws = 24, hs = 16) { return G.lathe(Array.from({ length: hs + 1 }, (_, i) => { const a = i / hs * Math.PI; return [Math.sin(a) * r, -Math.cos(a) * r]; }), ws, true); },
  /* profile [[radius, y], ...] from bottom to top, turned round Y. smooth=false gives crisp rings */
  lathe(pts, seg = 32, smooth = true, arc = TAU) { const g = new Geo(), n = pts.length, nr = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; };
    const row = (p, N, v) => { const b = g.count; for (let i = 0; i <= seg; i++) { const t = i / seg * arc, c = Math.cos(t), s = Math.sin(t); g.v([p[0] * c, p[1], p[0] * s], V.norm([N[0] * c, N[1], N[0] * s]), i / seg, v); } return b; };
    const join = (a, b) => { for (let i = 0; i < seg; i++) g.quad(a + i, b + i, b + i + 1, a + i + 1); };
    if (smooth) { let last = -1; for (let k = 0; k < n; k++) { const A = k ? nr(pts[k - 1], pts[k]) : nr(pts[0], pts[1]), B = k < n - 1 ? nr(pts[k], pts[k + 1]) : A, N = [A[0] + B[0], A[1] + B[1]]; if (Math.hypot(...N) < 1e-6) N[1] = 1; const r = row(pts[k], N, k / (n - 1)); if (last >= 0) join(last, r); last = r; } }
    else for (let k = 0; k < n - 1; k++) { const N = nr(pts[k], pts[k + 1]); join(row(pts[k], N, k / (n - 1)), row(pts[k + 1], N, (k + 1) / (n - 1))); } return g; },
  /* cylinder/cone centred on origin; b = edge bevel */
  cyl(rt = .5, rb = .5, h = 1, seg = 28, b = 0) { const y = h / 2, p = b ? [[0, -y], [Math.max(0, rb - b), -y], [rb - b * .3, -y + b * .3], [rb, -y + b], [rt, y - b], [rt - b * .3, y - b * .3], [Math.max(0, rt - b), y], [0, y]] : [[0, -y], [rb, -y], [rt, y], [0, y]]; return G.lathe(p, seg, false); },
  capsule(r = .5, h = 1, seg = 16, hs = 6) { const p = []; for (let i = 0; i <= hs; i++) { const a = i / hs * Math.PI / 2; p.push([Math.sin(a) * r, -h / 2 - Math.cos(a) * r]); } for (let i = 0; i <= hs; i++) { const a = i / hs * Math.PI / 2; p.push([Math.cos(a) * r, h / 2 + Math.sin(a) * r]); } return G.lathe(p, seg); },
  torus(R = 1, r = .2, seg = 32, ts = 12, arc = TAU) { const pts = Array.from({ length: seg + 1 }, (_, i) => { const a = i / seg * arc; return [Math.cos(a) * R, 0, Math.sin(a) * R]; }); return G.tube(pts, r, ts, { closed: arc >= TAU - .001 }); },
  /* tube along 3D points; r = number or fn(t 0..1) or fn returning [rx, ry] */
  tube(pts, r = .1, ts = 10, o = {}) { const g = new Geo(), n = pts.length; let up = null;
    for (let k = 0; k < n; k++) { const a = pts[o.closed && k === 0 ? n - 2 : Math.max(0, k - 1)], b = pts[o.closed && k === n - 1 ? 1 : Math.min(n - 1, k + 1)], T = V.norm(V.sub(b, a)); if (!up) up = Math.abs(T[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; const S = V.norm(V.cross(T, up)); up = V.norm(V.cross(S, T)); const R = typeof r === 'function' ? r(k / (n - 1)) : r, rx = R[0] !== undefined ? R[0] : R, ry = R[1] !== undefined ? R[1] : R;
      for (let j = 0; j <= ts; j++) { const t = j / ts * TAU, c = Math.cos(t), s = Math.sin(t); g.v(V.add(pts[k], V.add(V.mul(S, c * rx), V.mul(up, s * ry))), V.norm(V.add(V.mul(S, c * ry), V.mul(up, s * rx))), j / ts, k / (n - 1)); } }
    for (let k = 0; k < n - 1; k++) for (let j = 0; j < ts; j++) { const a = k * (ts + 1) + j; g.quad(a, a + ts + 1, a + ts + 2, a + 1); }
    if (!o.closed && o.caps !== false) for (const e of [0, n - 1]) { const N = V.norm(V.sub(pts[e], pts[e ? n - 2 : 1])), c = g.v(pts[e], N, .5, .5), b = g.count; for (let j = 0; j <= ts; j++) { const k = (e * (ts + 1) + j) * 3; g.v([g.p[k], g.p[k + 1], g.p[k + 2]], N, .5, .5); } for (let j = 0; j < ts; j++) e ? g.tri(c, b + j + 1, b + j) : g.tri(c, b + j, b + j + 1); }
    return g.fixWinding(); },
  /* closed 2D outline [[x,z],...] lifted from y=0 to y=h, with rounded bevel b. Convex or gently concave shapes (fan from centroid). */
  extrude(shape, h = .1, b = 0, dome = 0) { const g = new Geo(), n = shape.length; let ar = 0; shape.forEach((p, i) => { const q = shape[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }); if (ar < 0) shape = shape.slice().reverse(); const c = shape.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
    const nrm = shape.map((p, i) => { const a = shape[(i + n - 1) % n], q = shape[(i + 1) % n], d = [q[0] - a[0], q[1] - a[1]], l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; });
    const prof = b ? [[b, 0, -1], [b * .3, b * .3, -.6], [0, b, 0], [0, h - b, 0], [b * .3, h - b * .3, .6], [b, h, 1]] : null;
    const ring = (ins, y, ny) => { const s = g.count; for (let i = 0; i <= n; i++) { const p = shape[i % n], q = nrm[i % n], m = Math.sqrt(1 - ny * ny); g.v([p[0] - q[0] * ins, y, p[1] - q[1] * ins], [q[0] * m, ny, q[1] * m], i / n, y / h); } return s; };
    const join = (a, d) => { for (let i = 0; i < n; i++) g.quad(a + i, d + i, d + i + 1, a + i + 1); };
    if (prof) { let l = -1; for (const [ins, y, ny] of prof) { const r = ring(ins, y, ny); if (l >= 0) join(l, r); l = r; } } else join(ring(0, 0, 0), ring(0, h, 0));
    for (const top of [0, 1]) { const R = 4; let prev = -1; for (let k = 0; k <= R; k++) { const f = 1 - k / R, s = g.count; for (let i = 0; i <= n; i++) { const p = shape[i % n], q = nrm[i % n], x = p[0] - q[0] * b, z = p[1] - q[1] * b; g.v([c[0] + (x - c[0]) * f, (top ? h + dome * (1 - f * f) : 0), c[1] + (z - c[1]) * f], [0, top ? 1 : -1, 0], .5 + (x - c[0]) * f, .5 + (z - c[1]) * f); } if (prev >= 0) join(prev, s); prev = s; } }
    g.fixWinding(); return dome ? g.smooth() : g; },
  plane(w = 1, d = 1, sx = 1, sz = 1) { const g = new Geo(); for (let z = 0; z <= sz; z++) for (let x = 0; x <= sx; x++) g.v([(x / sx - .5) * w, 0, (z / sz - .5) * d], [0, 1, 0], x / sx, z / sz); for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) { const k = z * (sx + 1) + x; g.quad(k, k + sx + 1, k + sx + 2, k + 1); } return g; },
  disc(r = 1, seg = 32) { return G.lathe([[r, 0], [0, 0]], seg, false).fixWinding(); }
};
/* make triangle winding agree with vertex normals */
Geo.prototype.fixWinding = function () { const P = this.p, N = this.n, I = this.i; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, n = V.cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]); if (n[0] * (N[a] + N[b] + N[c]) + n[1] * (N[a + 1] + N[b + 1] + N[c + 1]) + n[2] * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const q = I[t]; I[t] = I[t + 1]; I[t + 1] = q; } } return this; };
const lathe = G.lathe; G.lathe = (...a) => lathe(...a).fixWinding();
})();

