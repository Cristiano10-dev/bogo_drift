// Genera pistas originales: GLB visual + mapa físico + eje. Uso: node tools/make-tracks.mjs [sakura|puerto]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const CELL = 0.5, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
let seed = 1; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const v = seed / 2147483647; return b === undefined ? v * a : a + v * (b - a); }, pick = (l) => l[Math.floor(rnd(l.length))];
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = ss(0, 1, x - i), v = ss(0, 1, z - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; };
const fbm = (x, z) => noise(x, z) * .6 + noise(x * 2.1 + 9, z * 2.1) * .28 + noise(x * 4.3, z * 4.3 + 5) * .12;
const lin = (c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const hex = (h, k = 1) => [1, 3, 5].map((i) => lin(clamp(parseInt(h.slice(i, i + 2), 16) / 255 * k, 0, 1)));

const flip = (x) => 90 - x; // el puerto va espejado
const TRACKS = {
  sakura: { hw: 7.6, rail: 2.1, pad: 85, far: 420,
    pts: [[0, 0, 0], [120, 0, 2], [190, 20, 6], [205, 75, 10], [150, 105, 14], [60, 92, 18], [5, 112, 21], [2, 165, 25], [55, 190, 28], [140, 178, 32], [215, 192, 36], [235, 245, 39], [180, 285, 40], [90, 270, 38], [0, 285, 35], [-70, 262, 31], [-98, 200, 25], [-75, 140, 19], [-112, 85, 12], [-130, 30, 5], [-85, -4, 1]] },
  puerto: { hw: 9, rail: 3.4, pad: 80, far: 330,
    pts: [[0, 0, 0], [120, 0, 0], [175, 25, 0], [180, 85, 0], [130, 110, 0], [75, 85, 0], [28, 95, 0], [14, 145, 0], [60, 180, 0], [140, 175, 0], [205, 190, 0], [215, 250, 0], [160, 280, 0], [70, 265, 0], [-20, 280, 0], [-90, 260, 0], [-105, 200, 0], [-60, 165, 0], [-55, 115, 0], [-100, 80, 0], [-115, 30, 0], [-75, 0, 0]].map(([x, z, y]) => [flip(x), z, y]) },
};

// ---------- Geometría por material ----------
class Geo {
  constructor() { this.g = {}; }
  tri(m, a, b, c, col, uv = [0, 0, 0, 0, 0, 0], n) {
    const G = this.g[m] ??= { P: [], N: [], U: [], C: [] };
    if (!n) { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...q) || 1; n = [q, q, q].map((v) => v.map((t) => t / l)); }
    const cs = Array.isArray(col[0]) ? col : [col, col, col];
    [a, b, c].forEach((p, i) => { G.P.push(p[0], p[1], p[2]); G.N.push(...n[i]); G.C.push(...cs[i], 1); G.U.push(uv[i * 2], uv[i * 2 + 1]); });
  }
  quad(m, a, b, c, d, col, uv = [0, 0, 1, 0, 1, 1, 0, 1]) { this.tri(m, a, b, c, col, uv.slice(0, 6)); this.tri(m, a, c, d, col, [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]); }
  box(m, [x, y, z], [w, h, l], r, col, uvk = 0) { // y = base
    const s = Math.sin(r), k = Math.cos(r), p = (a, b, c) => [x + a * k + c * s, y + b, z - a * s + c * k], W = w / 2, L = l / 2, u = (a, b) => uvk ? [0, 0, a * uvk, 0, a * uvk, b * uvk, 0, b * uvk] : undefined;
    this.quad(m, p(-W, 0, L), p(W, 0, L), p(W, h, L), p(-W, h, L), col, u(w, h)); this.quad(m, p(W, 0, -L), p(-W, 0, -L), p(-W, h, -L), p(W, h, -L), col, u(w, h));
    this.quad(m, p(W, 0, L), p(W, 0, -L), p(W, h, -L), p(W, h, L), col, u(l, h)); this.quad(m, p(-W, 0, -L), p(-W, 0, L), p(-W, h, L), p(-W, h, -L), col, u(l, h));
    this.quad(m, p(-W, h, L), p(W, h, L), p(W, h, -L), p(-W, h, -L), col.map((v) => v * .92), u(w, l));
  }
  cone(m, a, b, r0, r1, n, col) { // tronco de cono entre dos puntos
    const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), f = d.map((v) => v / l), t = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], nz = (v) => { const L = Math.hypot(...v); return v.map((x) => x / L); }, u = nz(c(t, f)), w = c(f, u);
    const ring = (o, r, i) => { const an = i / n * Math.PI * 2; return o.map((v, k) => v + (u[k] * Math.cos(an) + w[k] * Math.sin(an)) * r); };
    for (let i = 0; i < n; i++) { const A = ring(a, r0, i), B = ring(a, r0, i + 1), C = ring(b, r1, i + 1), D = ring(b, r1, i); if (r1 > .001) this.quad(m, A, B, C, D, col); else this.tri(m, A, B, b, col); }
  }
  blob(m, [x, y, z], r, col, jit = .22) { // copa o roca: icosaedro subdividido e irregular
    const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], s = rnd(99), R = Array.isArray(r) ? r : [r, r * .8, r];
    const nz = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, put = (v) => { const k = 1 + jit * (hash(v[0] * 3.1 + s, v[1] * 5.7 + v[2] * 9.3) - .5) * 2; return [x + v[0] * R[0] * k, y + v[1] * R[1] * k, z + v[2] * R[2] * k]; };
    for (const f of F) { const [a, b, c] = f.map((i) => nz(V[i])), ab = nz(a.map((q, i) => q + b[i])), bc = nz(b.map((q, i) => q + c[i])), ca = nz(c.map((q, i) => q + a[i])); for (const T of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) this.tri(m, ...T.map(put), T.map((v) => { const k = .72 + .3 * (v[1] * .5 + .5) + .1 * hash(v[0] * 9, v[2] * 7 + s); return col.map((q) => q * k); }), undefined, T); }
  }
}

function build(id) {
  const T = TRACKS[id], G = new Geo(), P = T.pts, N = P.length; seed = id === 'sakura' ? 77 : 1234;
  // Eje: Catmull-Rom remuestreada a 2 m
  let raw = []; for (let i = 0; i < N; i++) { const [a, b, c, d] = [P[(i + N - 1) % N], P[i], P[(i + 1) % N], P[(i + 2) % N]]; for (let k = 0; k < 60; k++) { const t = k / 60; raw.push([0, 1, 2].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } }
  let len = 0; const cum = raw.map((p, i) => { const q = raw[(i + 1) % raw.length], l = len; len += Math.hypot(q[0] - p[0], q[1] - p[1]); return l; }), n = Math.round(len / 2), L = [];
  for (let i = 0, j = 0; i < n; i++) { const s = i * len / n; while (j < raw.length - 1 && cum[j + 1] <= s) j++; const a = raw[j], b = raw[(j + 1) % raw.length], t = (s - cum[j]) / ((cum[j + 1] ?? len) - cum[j]); L.push(a.map((v, q) => mix(v, b[q], t))); }
  const at = (i) => L[(i + n * 4) % n], yaw = L.map((_, i) => { const a = at(i - 1), b = at(i + 1); return Math.atan2(b[0] - a[0], b[1] - a[1]); }), curv = L.map((_, i) => { let s = 0; for (let k = -3; k < 3; k++) { const d = yaw[(i + k + 1 + n) % n] - yaw[(i + k + n) % n]; s += Math.atan2(Math.sin(d), Math.cos(d)); } return s / 12; });
  const side = (i, o, y = 0) => { const p = at(i), a = yaw[(i + n * 4) % n]; return [p[0] + Math.cos(a) * o, p[2] + y, p[1] - Math.sin(a) * o]; }; // o>0 = izquierda
  const near = (x, z) => { let d = 1e9, b = 0; for (let i = 0; i < n; i += 4) { const e = (L[i][0] - x) ** 2 + (L[i][1] - z) ** 2; if (e < d) { d = e; b = i; } } let k = b; for (let i = b - 4; i <= b + 4; i++) { const p = at(i), e = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (e < d) { d = e; k = i; } }
    const p = at(k), a = yaw[(k + n) % n], f = (x - p[0]) * Math.sin(a) + (z - p[1]) * Math.cos(a), q = at(k + Math.sign(f) || k), t = clamp(Math.abs(f) / 2, 0, 1); return { i: (k + n) % n, y: mix(p[2], q[2], t), d: Math.hypot(x - mix(p[0], q[0], t), z - mix(p[1], q[1], t)) }; };
  const xs = L.map((p) => p[0]), zs = L.map((p) => p[1]), bx = [Math.min(...xs) - T.pad, Math.min(...zs) - T.pad, Math.max(...xs) + T.pad, Math.max(...zs) + T.pad], mid = [(bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2];
  // Terreno
  const idw = (x, z) => { let s = 0, w = 0; for (let i = 0; i < n; i += 6) { const e = 1 / ((L[i][0] - x) ** 2 + (L[i][1] - z) ** 2 + 30) ** 2; s += L[i][2] * e; w += e; } return s / w; };
  const quay = (x, z) => id === 'puerto' && z < bx[1] + 38; // borde del muelle
  const ground = (x, z, q = near(x, z)) => {
    const o = q.d - T.hw; if (id === 'puerto') return 0;
    const out = Math.max(0, bx[0] - x, x - bx[2], bx[1] - z, z - bx[3]), hill = fbm(x / 60, z / 60) * 9 + 2.5, mount = ss(0, 260, out) * (95 + 70 * fbm(x / 130 + 4, z / 130));
    return mix(q.y, idw(x, z) + hill, ss(3, 34, o)) + mount;
  };
  const S = id === 'sakura' ? 6 : 12, F = T.far, gx = Math.ceil((bx[2] - bx[0] + 2 * F) / S), gz = Math.ceil((bx[3] - bx[1] + 2 * F) / S), H = [];
  for (let j = 0; j <= gz; j++) for (let i = 0; i <= gx; i++) { const x = bx[0] - F + i * S, z = bx[1] - F + j * S, q = near(x, z); H.push([x, ground(x, z, q) - (q.d < T.hw + 7 ? .5 : 0), z, q.d]); }
  const tint = (x, y, z, d, s) => {
    const v = fbm(x / 14, z / 14) * .12 + 1; if (id === 'puerto') return hex('#8d8f8c', v);
    const snow = ss(92, 118, y + fbm(x / 20, z / 20) * 14), rock = ss(.75, 1.15, s), petals = ss(.1, .5, fbm(x / 9 + 3, z / 9)) * ss(45, 12, d) * .75, g = hex(y > 60 ? '#5d7a4a' : '#7f9c4f', v), r = hex('#80786f', v), p = hex('#f0b9c8', v), w = hex('#f3f6fa'); return g.map((c, i) => mix(mix(mix(c, p[i], petals), r[i], rock), w[i], snow));
  };
  for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) {
    const a = H[j * (gx + 1) + i], b = H[j * (gx + 1) + i + 1], c = H[(j + 1) * (gx + 1) + i + 1], d = H[(j + 1) * (gx + 1) + i]; if (id === 'puerto' && (quay(a[0], c[2]) || a[0] < bx[0] - 130 || b[0] > bx[2] + 200 || c[2] > bx[3] + 200)) continue;
    const nor = (p) => { const e = 3, q = [ground(p[0] - e, p[2]) - ground(p[0] + e, p[2]), 2 * e, ground(p[0], p[2] - e) - ground(p[0], p[2] + e)], l = Math.hypot(...q); return q.map((v) => v / l); }, sl = (p) => Math.hypot(b[1] - a[1], d[1] - a[1]) / S, col = (p) => tint(p[0], p[1], p[2], p[3], sl(p)), uv = (...q) => q.flatMap((p) => [p[0] / 14, p[2] / 14]), m = id === 'puerto' ? 'ground_concrete' : 'ground';
    const v = id === 'puerto' ? [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]] : [a, b, c, d].map(nor); G.tri(m, a, d, c, [a, d, c].map(col), uv(a, d, c), [v[0], v[3], v[2]].map((q) => q)); G.tri(m, a, c, b, [a, c, b].map(col), uv(a, c, b), [v[0], v[2], v[1]]);
  }
  // Calzada, bermas y pianos
  const shoulder = id === 'puerto' ? hex('#7d7f7c') : hex('#8b8a60'), up = [[0, 1, 0], [0, 1, 0], [0, 1, 0]], strip = (m, i, o0, o1, y0, y1, c, uv) => { const a = side(i, o0, y0), b = side(i, o1, y1), d = side(i + 1, o0, y0), e = side(i + 1, o1, y1); G.tri(m, a, b, e, c, uv ? [uv[0], uv[2], uv[1], uv[2], uv[1], uv[3]] : undefined, up); G.tri(m, a, e, d, c, uv ? [uv[0], uv[2], uv[1], uv[3], uv[0], uv[3]] : undefined, up); };
  const kerb = curv.map((c, i) => { let m = 0; for (let k = -5; k <= 5; k++) m = Math.max(m, Math.abs(curv[(i + k + n) % n])); return m > 1 / 42; });
  for (let i = 0; i < n; i++) {
    strip('road', i, T.hw, -T.hw, 0, 0, [1, 1, 1], [0, 1, i / 6, (i + 1) / 6]);
    strip('ground', i, T.hw + 8, T.hw, -.42, 0, shoulder.map((v) => v * (.9 + .2 * hash(i, 1)))); strip('ground', i, -T.hw, -T.hw - 8, 0, -.42, shoulder.map((v) => v * (.9 + .2 * hash(i, 2))));
    if (kerb[i]) for (const s of [1, -1]) { const c = (i >> 1) % 2 ? hex('#d6321f') : hex('#f2efe8'); s > 0 ? strip('kerb', i, T.hw + .95, T.hw - .1, .05, .05, c) : strip('kerb', i, -T.hw + .1, -T.hw - .95, .05, .05, c); }
  }
  // ---------- Decorado ----------
  const solids = [], solid = (x, z, r) => solids.push([x, z, r]), box = (x, z, w, l, r) => { for (let a = -w / 2; a <= w / 2; a += .4) for (let b = -l / 2; b <= l / 2; b += .4) if (Math.abs(a) > w / 2 - .5 || Math.abs(b) > l / 2 - .5) solid(x + a * Math.cos(r) + b * Math.sin(r), z - a * Math.sin(r) + b * Math.cos(r), .3); };
  const free = (x, z, m) => near(x, z).d > T.hw + m, y0 = (x, z) => ground(x, z), R = T.hw + T.rail, steel = hex('#c4c9cd'), dark = hex('#3b4046');
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const a = side(i, R * s), b = side(i + 1, R * s); for (let k = 0; k < 8; k++) solid(mix(a[0], b[0], k / 8), mix(a[2], b[2], k / 8), .3);
    if (id === 'sakura') { const A = side(i, R * s, .42), B = side(i + 1, R * s, .42), h = (p, y) => [p[0], p[1] + y, p[2]]; G.quad('props', A, B, h(B, .32), h(A, .32), steel); G.quad('props', B, A, h(A, .32), h(B, .32), steel.map((v) => v * .7)); if (i % 2 === 0) G.box('props', side(i, (R + .12) * s, -.1), [.12, .85, .12], yaw[i], dark); } else { // muro de concreto con franjas en las curvas
      const j = (i >> 1) % 2, c = kerb[i] ? j ? hex('#e8b21e') : hex('#24272b') : hex('#c9c8c2', .92 + .1 * hash(i, 5)), w = .28, q = (o, y, k) => side(i + k, (R + o) * s, y); const f = [q(0, -.1, 0), q(0, -.1, 1), q(w * .5, .95, 1), q(w * .5, .95, 0)], g = [q(w * 2, -.1, 1), q(w * 2, -.1, 0), q(w * 1.5, .95, 0), q(w * 1.5, .95, 1)], t = [f[3], f[2], g[3], g[2]]; for (const Q of [f, g, t]) { G.quad('props', ...Q, c); G.quad('props', Q[3], Q[2], Q[1], Q[0], c); }
    }
  }
  const lamp = (i, s) => { const o = (R + 1) * s, b = side(i, o, -.2), t = side(i, o, 7.4), e = side(i, o - 3 * s, 7.9); G.cone('props', b, t, .11, .07, 6, dark); G.cone('props', t, e, .07, .05, 5, dark); G.box('props', [e[0], e[1] - .08, e[2]], [.5, .16, 1.1], yaw[i], dark); G.box('glow', [e[0], e[1] - .17, e[2]], [.4, .09, .95], yaw[i], [1, .86, .6]); };
  for (let i = 8; i < n; i += id === 'puerto' ? 17 : 23) lamp(i, (i / 17 | 0) % 2 ? 1 : -1);
  if (id === 'sakura') {
    const red = hex('#c8321e'), blk = hex('#26211f'), wood = hex('#5b4138'), pinks = ['#f6bccd', '#f3a6bd', '#fbd3de', '#eb93ae'].map((h) => hex(h));
    const torii = (i, w, h) => { const l = side(i, w, 0), r = side(i, -w, 0), a = yaw[i]; for (const p of [l, r]) { G.cone('props', [p[0], p[1] - .5, p[2]], [p[0], p[1] + h, p[2]], .42, .34, 10, red); G.cone('props', [p[0], p[1] - .5, p[2]], [p[0], p[1] + .7, p[2]], .55, .5, 10, blk); solid(p[0], p[2], .6); } const c = side(i, 0, 0); G.box('props', [c[0], c[1] + h, c[2]], [w * 2 + 3.4, .55, .9], a, red); G.box('props', [c[0], c[1] + h + .55, c[2]], [w * 2 + 4.4, .3, 1.2], a, blk); G.box('props', [c[0], c[1] + h - 1.7, c[2]], [w * 2 + .8, .45, .5], a, red); G.box('props', [c[0], c[1] + h - 1.25, c[2]], [1.1, 1.3, .3], a, blk); };
    torii(18, R + .9, 7.6); for (const i of [Math.round(n * .31), Math.round(n * .64)]) torii(i, R + .9, 7);
    const cherry = (x, z, k) => { const y = y0(x, z), h = rnd(2.4, 3.4) * k, t = [x + rnd(-.4, .4), y + h, z + rnd(-.4, .4)]; G.cone('props', [x, y - .4, z], t, .32 * k, .2 * k, 6, wood); const m = 4 + rnd(2) | 0; for (let q = 0; q < m; q++) { const a = q / m * 6.28 + rnd(1), r = rnd(1.1, 1.9) * k, e = [t[0] + Math.cos(a) * r, t[1] + rnd(.5, 1.5) * k, t[2] + Math.sin(a) * r]; G.cone('props', t, e, .13 * k, .06 * k, 4, wood); G.blob('props', e, rnd(1.25, 1.8) * k, pick(pinks)); } G.blob('props', [t[0], t[1] + 1.7 * k, t[2]], 1.6 * k, pick(pinks)); };
    for (let i = 4; i < n; i += 5) for (const s of [1, -1]) if (hash(i, s) > .22) { const p = side(i, (R + rnd(3, 6)) * s); if (free(p[0], p[2], T.rail + 2)) cherry(p[0], p[2], rnd(.85, 1.35)); }
    for (let q = 0; q < 1500; q++) { const x = rnd(bx[0] - 130, bx[2] + 130), z = rnd(bx[1] - 130, bx[3] + 130), y = y0(x, z); if (!free(x, z, 17) || y > 95) continue; if (q % 7 === 0) { G.blob('props', [x, y + .1, z], [rnd(.8, 2.6), rnd(.6, 1.7), rnd(.8, 2.4)], hex('#837d75'), .4); continue; } if (q % 6 === 0) { cherry(x, z, rnd(.9, 1.5)); continue; } const h = rnd(5, 10), c = hex(pick(['#35553a', '#2d4c36', '#446341'])); G.cone('props', [x, y - .5, z], [x, y + h * .3, z], .22, .16, 5, wood); for (let k = 0; k < 3; k++) G.cone('props', [x, y + h * (.2 + k * .24), z], [x, y + h * (.55 + k * .24), z], h * (.24 - k * .055), 0, 7, c.map((v) => v * (.85 + k * .13))); }
    // Pagoda en el interior del circuito
    const px = 70, pz = 232, py = y0(px, pz); for (let k = 0; k < 4; k++) { const w = 9 - k * 1.5, y = py - .6 + k * 3.6; G.box('props', [px, y, pz], [w * .72, 3, w * .72], .3, hex('#efe6d6')); for (const a of [0, 1, 2, 3]) { const q = .3 + a * Math.PI / 2; G.box('glow', [px + Math.sin(q) * w * .362, y + 1, pz + Math.cos(q) * w * .362], [w * .34, 1.1, .08], q, [1, .72, .38]); } G.box('props', [px, y + 2.9, pz], [w * 1.22, .22, w * 1.22], .3, red); const c = (a, r, h) => [px + Math.cos(.3 * -1 + a * Math.PI / 2 + Math.PI / 4) * r, y + h, pz + Math.sin(.3 * -1 + a * Math.PI / 2 + Math.PI / 4) * r]; for (let a = 0; a < 4; a++) G.quad('props', c(a + 1, w * .86, 3.1), c(a, w * .86, 3.1), c(a, w * .4, 4.3), c(a + 1, w * .4, 4.3), hex('#3a4650')); } G.cone('props', [px, py + 13, pz], [px, py + 18, pz], .2, .05, 6, hex('#c79a3a'));
  } else {
    const cols = ['#b5472f', '#2f5f8f', '#3c7a5a', '#c78a2c', '#6f7479', '#8f2f3a', '#dcd8cc', '#28506e'].map((h) => hex(h)), cont = (x, z, r, lv, l = 12.2) => { for (let k = 0; k < lv; k++) G.box('box_corrugated', [x, k * 2.62, z], [2.44, 2.6, l], r + (k ? rnd(-.012, .012) : 0), pick(cols), .42); box(x, z, 2.44, l, r); };
    for (let i = 2; i < n; i += 7) for (const s of [1, -1]) { const o = (R + 3.2 + rnd(1.5)) * s, p = side(i, o), a = yaw[i]; if (hash(i, s + 3) < .3 || !free(p[0], p[2], T.rail + 2.4) || quay(p[0], p[2] - 9)) continue; const e = [6, -6].map((k) => [p[0] + Math.sin(a) * k, p[2] + Math.cos(a) * k]); if (e.every((q) => free(...q, T.rail + 1.6))) cont(p[0], p[2], a, 1 + rnd(3.4) | 0); }
    for (let gzz = bx[1] + 60; gzz < bx[3] + 90; gzz += 15) for (let gxx = bx[0] - 30; gxx < bx[2] + 60; gxx += 2.62) { if (hash(gxx >> 4, gzz) < .42 || hash(gxx, gzz + 2) < .12) continue; if ([-6.5, 0, 6.5].every((k) => free(gxx, gzz + k, 15))) cont(gxx, gzz, 0, 1 + hash(gxx >> 3, gzz) * 4.2 | 0); }
    const crane = (x, z) => { const y = hex('#d6452a'), w = hex('#e9e6de'); for (const a of [-9, 9]) for (const b of [-7, 9]) { G.cone('props', [x + a, 0, z + b], [x + a * .92, 30, z + b * .7], .75, .6, 6, y); box(x + a, z + b, 1.6, 1.6, 0); } for (const a of [-9, 9]) { G.box('props', [x + a * .94, 14, z + 1], [1, 1.2, 15], 0, y); G.box('props', [x + a * .6, 30, z - 14], [1.4, 1.8, 78], 0, w); } G.box('props', [x, 29, z + 5], [19, 1.6, 1.4], 0, y); G.box('props', [x, 32, z + 10], [9, 4, 7], 0, w); G.cone('props', [x, 30, z + 4], [x, 46, z + 2], .8, .4, 6, y); G.cone('props', [x, 45, z + 2], [x, 32, z - 48], .14, .14, 4, dark); G.cone('props', [x, 45, z + 2], [x, 32, z + 22], .14, .14, 4, dark); G.box('props', [x, 27.5, z - 24], [5, 1.4, 3], 0, y); G.box('glow', [x, 31.9, z - 30], [1.2, .5, 1.2], 0, [1, .2, .12]); };
    for (const x of [-70, 30, 130]) crane(x, bx[1] + 50);
    // Barco atracado
    const sx = 40, sz = bx[1] + 8, hull = hex('#1f3e5a'), w = 15, l = 92; for (const s of [1, -1]) { G.quad('props', [sx - l, -5, sz + s * w * .8], [sx + l, -5, sz + s * w * .8], [sx + l, 9, sz + s * w], [sx - l, 9, sz + s * w], hull); G.quad('props', [sx + l, -5, sz + s * w * .8], [sx - l, -5, sz + s * w * .8], [sx - l, 9, sz + s * w], [sx + l, 9, sz + s * w], hull); G.quad('props', [sx + l, -5, sz + s * w * .8], [sx + l + 14, -5, sz], [sx + l + 24, 11, sz], [sx + l, 9, sz + s * w], hull); G.quad('props', [sx + l + 14, -5, sz], [sx + l, -5, sz + s * w * .8], [sx + l, 9, sz + s * w], [sx + l + 24, 11, sz], hull); } G.box('props', [sx, 8, sz], [l * 2, .8, w * 2], 0, hex('#7b3a2c')); G.quad('props', [sx - l, -5, sz - w], [sx - l, -5, sz + w], [sx - l, 9, sz + w], [sx - l, 9, sz - w], hull); G.box('props', [sx - l + 14, 9, sz], [14, 16, 24], 0, hex('#ece9e1')); G.box('glow', [sx - l + 21.1, 20, sz], [.2, 1.6, 21], 0, [1, .85, .55]);
    for (let a = -l + 30; a < l - 8; a += 13) for (let b = -11; b < 12; b += 2.6) { const h = 1 + hash(a, 7) * 4 | 0; for (let k = 0; k < h; k++) G.box('box_corrugated', [sx + a, 8.8 + k * 2.62, sz + b], [2.44, 2.6, 12.2], Math.PI / 2, pick(cols), .42); }
    G.quad('water', [bx[0] - 700, -3.2, bx[1] - 900], [bx[0] - 700, -3.2, bx[1] + 60], [bx[2] + 800, -3.2, bx[1] + 60], [bx[2] + 800, -3.2, bx[1] - 900], hex('#2d5f73')); const qx = bx[0] - 130, qw = bx[2] + 200, qz = Math.ceil((38 + F) / S) * S - F + bx[1]; G.quad('props', [qw, -4, qz], [qx, -4, qz], [qx, 0, qz], [qw, 0, qz], hex('#6d6e6a')); for (let x = qx; x < qw; x += 24) G.box('props', [x, -3, qz - .4], [1.2, 2.6, .8], 0, hex('#1b1d20'));
    // Bodegas con ventanas
    for (const [x0, z, w, l, r, c] of [[-60, 330, 60, 34, 0, '#8e9aa3'], [70, 332, 80, 36, 0, '#a5553f'], [265, 90, 34, 70, 0, '#8e9aa3'], [268, 200, 34, 60, 0, '#7d8b6c'], [-165, 150, 34, 80, 0, '#a5553f'], [170, 340, 60, 40, 0, '#7d8b6c']]) { const x = flip(x0), q = hex(c); if (!free(x, z, Math.max(w, l) / 2 - 6)) continue; G.box('box_corrugated', [x, 0, z], [w, 11, l], r, q, .3); G.box('props', [x, 11, z], [w + 1, .5, l + 1], r, dark); for (let a = -w / 2 + 6; a < w / 2 - 3; a += 9) for (const s of [1, -1]) G.box('glow', [x + a, 6.6, z + s * l / 2], [4.6, 1.7, .16], 0, [1, .82, .5]); for (let a = -l / 2 + 6; a < l / 2 - 3; a += 9) for (const s of [1, -1]) G.box('glow', [x + s * w / 2, 6.6, z + a], [.16, 1.7, 4.6], 0, [1, .82, .5]); box(x, z, w, l, r); }
    // Pórtico de salida
    const l0 = side(18, R + .8), r0 = side(18, -R - .8), c0 = side(18, 0); for (const p of [l0, r0]) { G.box('props', [p[0], 0, p[2]], [.7, 7.6, .7], yaw[18], hex('#d6452a')); solid(p[0], p[2], .6); } G.box('props', [c0[0], 6.4, c0[2]], [R * 2 + 2.4, 1.5, .8], yaw[18], hex('#24272b')); for (let k = -4; k <= 4; k++) { const p = side(18, k * 2.4, 6.75); G.box('glow', [p[0] - Math.sin(yaw[18]) * .42, p[1], p[2] - Math.cos(yaw[18]) * .42], [1.5, .8, .05], yaw[18], k % 2 ? [1, .25, .12] : [1, .95, .85]); }
  }
  // Línea de salida a cuadros
  for (let a = 0; a < 2; a++) for (let k = 0; k < 14; k++) { const w = T.hw * 2 / 14, o = T.hw - k * w, i0 = side(6, o, .02), i1 = side(6, o - w, .02), f = (p, d) => [p[0] + Math.sin(yaw[6]) * d, p[1], p[2] + Math.cos(yaw[6]) * d]; G.quad('paint', f(i1, a), f(i1, a + 1), f(i0, a + 1), f(i0, a), (a + k) % 2 ? hex('#f4f1ea') : hex('#1b1d20')); }

  // ---------- Mapa físico ----------
  const [X0, Z0, X1, Z1] = bx, W = Math.round((X1 - X0) / CELL) + 1, Hh = Math.round((Z1 - Z0) / CELL) + 1, hg = new Float32Array(W * Hh), sf = new Uint8Array(W * Hh), so = new Uint8Array(W * Hh); let mn = 1e9;
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, q = near(x, z), k = j * W + i, o = q.d - T.hw; hg[k] = o < 0 ? q.y : o < 3 ? q.y - .05 * o : ground(x, z, q); sf[k] = o < 0 ? 1 : o < .95 && kerb[q.i] ? 2 : 3; if (id === 'puerto' && o > 3) sf[k] = 1; if (hg[k] < mn) mn = hg[k]; if (i < 3 || j < 3 || i > W - 4 || j > Hh - 4 || quay(x, z - 2)) so[k] = 1; }
  for (const [x, z, r] of solids) { const c = Math.round((x - X0) / CELL), d = Math.round((z - Z0) / CELL), e = Math.ceil(r / CELL); for (let b = -e; b <= e; b++) for (let a = -e; a <= e; a++) if (Math.hypot(a, b) * CELL <= r && c + a >= 0 && d + b >= 0 && c + a < W && d + b < Hh) so[(d + b) * W + c + a] = 1; }
  const D = Float32Array.from(so, (v) => v ? 0 : 1e10), edt = (N, get, set) => { const f = Float64Array.from({ length: N }, (_, i) => get(i)), v = new Int32Array(N), z = new Float64Array(N + 1); let k = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < N; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); } };
  for (let x = 0; x < W; x++) edt(Hh, (i) => D[i * W + x], (i, v) => { D[i * W + x] = v; }); for (let z = 0; z < Hh; z++) edt(W, (i) => D[z * W + i], (i, v) => { D[z * W + i] = v; });
  const raw2 = Buffer.concat([new Float32Array([W, Hh, CELL, X0, Z0, mn, 0]), Uint16Array.from(hg, (h) => clamp((h - mn) * 200, 0, 65535)), sf, Uint8Array.from(D, (d) => Math.min(255, Math.sqrt(d) * CELL / .04))].map((a) => Buffer.from(a.buffer)));
  fs.writeFileSync(`public/tracks/${id}.map.bin`, zlib.gzipSync(raw2, { level: 9 }));
  const line = L.filter((_, i) => i % 5 === 0).map((p) => [Math.round((p[0] - X0) / CELL * 10) / 10, Math.round((p[1] - Z0) / CELL * 10) / 10]);
  return { G, line, n, id };
}

// ---------- Texturas ----------
const px = (w, h, f) => { const b = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x / w, y / h, x, y); for (let k = 0; k < 3; k++) b[(y * w + x) * 3 + k] = clamp(c[k], 0, 255); } return sharp(b, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 82 }).toBuffer(); };
const TEX = {
  road: () => px(1024, 1024, (u, v, x, y) => { // líneas de borde, eje discontinuo y goma en las trazadas
    const g = (hash(x, y) - .5) * 26 + (hash(x >> 2, y >> 2) - .5) * 12, rub = [.3, .42, .58, .7].reduce((a, c) => a + Math.exp(-(((u - c) / .035) ** 2)), 0) * 15 * (.7 + .3 * Math.sin(v * 12.566)); let c = [78 + g - rub, 79 + g - rub, 83 + g - rub];
    const e = Math.min(Math.abs(u - .035), Math.abs(u - .965)) < .0055, m = Math.abs(u - .5) < .005 && v < .42; if (e || m) { const k = hash(x >> 1, y >> 1) > .1 ? 1 : .55; c = m ? [225 * k, 178 * k, 60 * k] : [226 * k, 224 * k, 216 * k]; } return c; }),
  box_corrugated: () => px(128, 64, (u, v, x, y) => { const s = Math.sin(u * Math.PI * 16), k = 205 + s * 32 + (hash(x, y) - .5) * 14 - (y < 3 || y > 60 ? 34 : 0); return [k, k, k]; }),
  ground_concrete: () => px(512, 512, (u, v, x, y) => { const j = x % 256 < 3 || y % 256 < 3 ? -46 : 0, k = 205 + (hash(x, y) - .5) * 30 + (hash(x >> 4, y >> 4) - .5) * 18 + j; return [k, k, k * .985]; }),
};

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), lines = {};
for (const id of process.argv[2] ? [process.argv[2]] : Object.keys(TRACKS)) {
  const { G, line, n } = build(id), doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(); let tris = 0;
  for (const [name, g] of Object.entries(G.g)) {
    const mat = doc.createMaterial(name).setRoughnessFactor(1).setMetallicFactor(0); if (TEX[name]) mat.setBaseColorTexture(doc.createTexture(name).setImage(await TEX[name]()).setMimeType('image/webp'));
    // Por trozos de 120 m: la cámara descarta lo que no ve
    const chunks = new Map(); for (let t = 0; t < g.P.length / 9; t++) { const k = name === 'water' ? 0 : `${Math.floor(g.P[t * 9] / 120)},${Math.floor(g.P[t * 9 + 2] / 120)}`; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(t); }
    for (const ts of chunks.values()) {
      const take = (a, w) => { const o = new Float32Array(ts.length * 3 * w); ts.forEach((t, i) => { for (let k = 0; k < 3 * w; k++) o[i * 3 * w + k] = a[t * 3 * w + k]; }); return o; }, acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), p = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', acc('VEC3', take(g.P, 3))).setAttribute('NORMAL', acc('VEC3', take(g.N, 3))).setAttribute('COLOR_0', acc('VEC4', take(g.C, 4)));
      if (TEX[name]) p.setAttribute('TEXCOORD_0', acc('VEC2', take(g.U, 2))); scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p))); tris += ts.length;
    }
  }
  if (Object.keys(G.g).some((k) => TEX[k])) { const { EXTTextureWebP } = await import('@gltf-transform/extensions'); doc.createExtension(EXTTextureWebP).setRequired(true); }
  if (process.env.RAW) await io.write(process.env.RAW + id + '.glb', doc);
  await doc.transform(weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write(`public/tracks/${id}.glb`, doc); lines[id] = line;
  console.log(id, 'largo', n * 2, 'm, tris', tris, 'MB', (fs.statSync(`public/tracks/${id}.glb`).size / 1e6).toFixed(2));
}
const out = 'src/lines.js', prev = fs.existsSync(out) ? (await import('../src/lines.js')).default : {};
fs.writeFileSync(out, `// Generado por tools/make-tracks.mjs\nexport default ${JSON.stringify({ ...prev, ...lines })};\n`);
