// Cuerpos activos para el público: un muñeco articulado con músculos que intenta no caerse.
// Da pasos para recuperar el equilibrio, mete las manos al caer, rueda hecho bolita, se queja, se levanta y vuelve a su puesto.
import * as THREE from 'three';

// 0 cabeza 1 cuello 2 cadera 3-4 hombros 5-6 codos 7-8 manos 9-10 caderas 11-12 rodillas 13-14 pies (izq, der)
export const REST = [[0, 1.56, .01], [0, 1.4, 0], [0, .9, 0], [-.2, 1.34, 0], [.2, 1.34, 0], [-.25, 1.07, -.02], [.25, 1.07, -.02], [-.26, .82, .05], [.26, .82, .05], [-.1, .86, 0], [.1, .86, 0], [-.1, .47, .02], [.1, .47, .02], [-.1, .07, 0], [.1, .07, 0]];
const STICK = [[0, 1], [1, 3], [1, 4], [3, 4], [1, 2], [2, 9], [2, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [3, 5], [4, 6], [5, 7], [6, 8], [9, 11], [10, 12], [11, 13], [12, 14], [0, 3], [0, 4]].map(([a, b]) => [a, b, Math.hypot(...REST[a].map((v, i) => v - REST[b][i]))]);
// Topes de las articulaciones: qué tan cerca pueden quedar dos puntos
const LIMIT = [[3, 7, .16], [4, 8, .16], [9, 13, .3], [10, 14, .3], [0, 2, .42], [11, 12, .14], [13, 14, .13], [5, 6, .3], [0, 11, .3], [0, 12, .3]];
const RAD = [.12, .09, .14, .09, .09, .06, .06, .05, .05, .11, .11, .07, .07, .06, .06], H = 1 / 120, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CROUCH = [[0, .98, .34], [0, .86, .24], [0, .5, -.08], [-.2, .82, .2], [.2, .82, .2], [-.26, .56, .3], [.26, .56, .3], [-.2, .3, .42], [.2, .3, .42], [-.1, .47, -.06], [.1, .47, -.06], [-.14, .42, .3], [.14, .42, .3], [-.12, .07, .02], [.12, .07, .02]], KNEEL = [[0, .66, .52], [0, .6, .38], [0, .42, -.08], [-.2, .57, .34], [.2, .57, .34], [-.24, .32, .4], [.24, .32, .4], [-.22, .06, .46], [.22, .06, .46], [-.1, .4, -.08], [.1, .4, -.08], [-.12, .08, .08], [.12, .08, .08], [-.12, .07, -.34], [.12, .07, -.34]];

export class Body {
  constructor(p, ground, size = 1) { // p: { x, y, z, yaw }
    this.home = { ...p }; this.yaw = p.yaw; this.k = size; this.ground = ground; this.st = 'up'; this.t = 0; this.rest = 0; this.life = 0; this.seed = Math.random(); this.g = p.y; const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    this.X = REST.map(([a, b, d]) => [p.x + c * a + s * d, p.y + b * size, p.z - s * a + c * d]); this.O = this.X.map((v) => [...v]); this.foot = [13, 14].map((i) => ({ x: this.X[i][0], z: this.X[i][2], sw: null })); this.goHome = false; this.done = false;
  }
  push(vx, vy, vz, top = 0) { this.O.forEach((o, i) => { const k = 1 + top * (REST[i][1] - .9); o[0] -= vx * H * k; o[1] -= vy * H; o[2] -= vz * H * k; }); }
  get v() { const X = this.X, O = this.O, m = [2, 1, 9, 10]; return [0, 1, 2].map((k) => m.reduce((a, i) => a + X[i][k] - O[i][k], 0) / m.length / H); }
  at(R, yaw = this.yaw) { const s = Math.sin(yaw), c = Math.cos(yaw), P = this.X[2]; return ([a, b, d]) => [P[0] + (c * a + s * d) * this.k, R + b * this.k, P[2] + (-s * a + c * d) * this.k]; }
  pull(i, T, k) { const x = this.X[i]; for (let q = 0; q < 3; q++) x[q] += (T[q] - x[q]) * k; }
  fall() { if (this.st === 'fall') return; this.st = 'fall'; this.t = 0; this.rest = 0; this.wait = .7 + this.seed * 1.3; }
  // cars: [{ x, y, z, yaw, vx, vz }]
  step(dt, cars, wall) {
    this.life += dt; let n = Math.min(6, Math.max(1, Math.round(dt / H))); const total = n; const P = this.X[2]; this.g = this.ground(P[0], P[2], P[1]);
    while (n--) { this.t += H; if (this.st === 'rise') this.#rise(); else { this.#verlet(); this.st === 'up' ? this.#balance() : this.#tumble(); for (let k = 0; k < 7; k++) this.#solve(cars, n * H, k); } }
    if (wall) { const d = wall(P[0], P[2], P[1] - .8); if (d < .22) { const e = .1, a = wall(P[0] + e, P[2], P[1] - .8) - d, b = wall(P[0], P[2] + e, P[1] - .8) - d, l = Math.hypot(a, b) || 1, m = Math.min(.5, .22 - d); this.X.forEach((x, i) => { x[0] += a / l * m; x[2] += b / l * m; this.O[i][0] += a / l * m * .8; this.O[i][2] += b / l * m * .8; }); } }
    return total;
  }
  #verlet() { this.X.forEach((x, i) => { const o = this.O[i], v = [0, 1, 2].map((q) => (x[q] - o[q]) * .9985), l = Math.hypot(...v), m = l > 15 * H ? 15 * H / l : 1; for (let q = 0; q < 3; q++) { o[q] = x[q]; x[q] += v[q] * m; } x[1] -= 9.81 * H * H; }); }
  // De pie: la cadera se apoya en las piernas y los pies dan pasos hacia donde se va el peso
  #balance() {
    const X = this.X, O = this.O, P = X[2], g = this.g, v = this.v; let wx = 0, wz = 0; const hx = this.home.x - P[0], hz = this.home.z - P[2], hd = Math.hypot(hx, hz), calm = Math.hypot(v[0], v[2]);
    if (this.goHome) { if (hd > .12) { const s = Math.min(1.35, hd * 2); wx = hx / hd * s; wz = hz / hd * s; } const want = hd > .5 ? Math.atan2(hx, hz) : this.home.yaw; this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * H * 5; if (hd < .16 && Math.abs(Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw))) < .12) this.done = true; } else if (calm < .35 && this.t > 1.1) { this.goHome = true; this.t = 0; }
    const ex = v[0] - wx, ez = v[2] - wz, e = Math.hypot(ex, ez), tilt = Math.hypot(X[1][0] - P[0], X[1][2] - P[2]); if (e > 3.3 || tilt > .4 || P[1] - g < .56 * this.k) return this.fall();
    const a = Math.min(e, 5.2 * H) / (e || 1); for (const o of O) { o[0] += ex * a * H; o[2] += ez * a * H; } // el apoyo frena hasta un límite
    const cx = P[0] + v[0] * .2, cz = P[2] + v[2] * .2, s = Math.sin(this.yaw), c = Math.cos(this.yaw), F = this.foot; if (!F[0].sw && !F[1].sw) { const off = F.map((f, i) => { const q = (i ? .1 : -.1); return Math.hypot(f.x - cx - c * q, f.z - cz + s * q); }), i = off[0] > off[1] ? 0 : 1; if (off[i] > (calm > .3 ? .16 : .1)) { const q = i ? .1 : -.1, L = calm > .2 ? .16 : 0; F[i].sw = { t: 0, x0: F[i].x, z0: F[i].z, x1: cx + v[0] * L + c * q, z1: cz + v[2] * L - s * q, d: clamp(.34 - calm * .05, .17, .34) }; } }
    F.forEach((f, i) => { let y = .07; if (f.sw) { const w = f.sw; w.t += H; const k = Math.min(1, w.t / w.d); f.x = w.x0 + (w.x1 - w.x0) * k; f.z = w.z0 + (w.z1 - w.z0) * k; y += Math.sin(k * Math.PI) * .13; if (k >= 1) f.sw = null; } this.pull(13 + i, [f.x, g + y, f.z], .5); });
    const T = this.at(g), hurt = this.fell ? .1 : 0, sw = Math.sin(this.life * 7) * Math.min(1, calm) * .16, wild = clamp((e - .5) * .5, 0, 1), w = this.life * 11 + this.seed * 9, lean = [-ex * .05, 0, -ez * .05]; for (const i of [0, 1, 2, 3, 4, 9, 10]) { const t = T(REST[i]); if (i < 5 && i !== 2) { const h = (REST[i][1] - .9) * 2; t[0] += lean[0] * h; t[2] += lean[2] * h; } const y = X[i][1]; X[i][1] += (t[1] - hurt * .3 - y) * .16; O[i][1] += (X[i][1] - y) * .9; if (i !== 2) { const x = X[i][0], z = X[i][2]; X[i][0] += (t[0] - x) * .05; X[i][2] += (t[2] - z) * .05; } }
    // brazos: aspas al perder el equilibrio, balanceo al caminar; quien se cayó se soba la espalda
    for (const q of [0, 1]) { const m = q ? 1 : -1; let hand = [m * (.26 + wild * .4), .82 + wild * (.5 + .3 * Math.sin(w + q * 3)), .06 + m * sw + wild * .3 * Math.cos(w + q * 3)]; if (this.fell && q === 1 && this.life % 5 < 2.6) hand = [.12, .98, -.16]; this.pull(7 + q, T(hand), .05); this.pull(5 + q, T([m * (.26 + wild * .15), 1.07 + wild * .12, -.03 - m * sw * .3]), .03); this.pull(11 + q, T([m * .1, .5, .16]), .02); }
  }
  // En el aire o en el suelo: protegerse, rodar, quejarse y levantarse
  #tumble() {
    this.fell = true; const X = this.X, P = X[2], v = this.v, sp = Math.hypot(...v), l = Math.hypot(v[0], v[2]) || 1, dx = v[0] / l, dz = v[2] / l, g = this.g, low = P[1] - g < .4;
    if (this.t < .9 && !low && X[0][1] - g > .45) for (const q of [0, 1]) this.pull(7 + q, [X[0][0] + dx * .42 - dz * (q ? .2 : -.2), g + .08, X[0][2] + dz * .42 + dx * (q ? .2 : -.2)], .035); // manos al piso
    else if (sp > 2.2) { for (const q of [0, 1]) { this.pull(7 + q, X[0], .022); this.pull(11 + q, X[1], .014); this.pull(13 + q, P, .012); } this.pull(0, P, .006); } // bolita
    else if (this.rest > .15) { const w = Math.sin(this.life * 5 + this.seed * 9); this.pull(7, X[0], .01); this.pull(11, X[1], .004 + .004 * w); this.pull(8, P, .006); }
    // rodillas y codos doblan hacia su lado natural
    const F = [X[4][0] - X[3][0], X[4][1] - X[3][1], X[4][2] - X[3][2]], U = [X[1][0] - P[0], X[1][1] - P[1], X[1][2] - P[2]], N = [F[1] * U[2] - F[2] * U[1], F[2] * U[0] - F[0] * U[2], F[0] * U[1] - F[1] * U[0]], nl = Math.hypot(...N) || 1; for (let q = 0; q < 3; q++) { const f = N[q] / nl * .0009; X[11][q] += f; X[12][q] += f; X[5][q] -= f; X[6][q] -= f; }
    if (sp < .55 && this.t > .5) this.rest += H; else this.rest = Math.max(0, this.rest - H); if (this.rest > this.wait || this.t > 9 && sp < 2) { this.st = 'rise'; this.t = 0; this.from = X.map((x) => [...x]); const a = Math.atan2(X[1][0] - P[0], X[1][2] - P[2]); this.yaw = a; this.px = [P[0], P[2]]; }
  }
  #rise() {
    const D = 2.1, q = Math.min(1, this.t / D), e = (a, b) => { const k = clamp((q - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, k1 = e(0, .38), k2 = e(.4, .68), k3 = e(.66, 1), s = Math.sin(this.yaw), c = Math.cos(this.yaw), g = this.g; REST.forEach((r, i) => { const mix = [0, 1, 2].map((j) => { let v = KNEEL[i][j]; v += (CROUCH[i][j] - v) * k2; return v + (r[j] - v) * k3; }), w = [this.px[0] + (c * mix[0] + s * mix[2]) * this.k, g + mix[1] * this.k, this.px[1] + (-s * mix[0] + c * mix[2]) * this.k]; for (let j = 0; j < 3; j++) this.X[i][j] = this.from[i][j] + (w[j] - this.from[i][j]) * k1; this.O[i] = [...this.X[i]]; });
    if (q >= 1) { this.st = 'up'; this.t = 0; this.foot = [13, 14].map((i) => ({ x: this.X[i][0], z: this.X[i][2], sw: null })); }
  }
  #solve(cars, back, it) {
    const X = this.X, O = this.O; for (const [a, b, l] of STICK) { const p = X[a], q = X[b], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1e-6, k = (L - l * this.k) / L * .5; for (let i = 0; i < 3; i++) { p[i] += d[i] * k; q[i] -= d[i] * k; } }
    for (const [a, b, m] of LIMIT) { const p = X[a], q = X[b], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1e-6; if (L >= m) continue; const k = (L - m) / L * .5; for (let i = 0; i < 3; i++) { p[i] += d[i] * k; q[i] -= d[i] * k; } }
    for (const C of cars) { if (Math.abs(C.x - X[2][0]) > 5 || Math.abs(C.z - X[2][2]) > 5) continue; const s = Math.sin(C.yaw), c = Math.cos(C.yaw), cx = C.x - C.vx * back, cz = C.z - C.vz * back, cy = C.y ?? this.g; let hit = false;
      X.forEach((p, i) => { const r = RAD[i], dx = p[0] - cx, dz = p[2] - cz, f = dx * s + dz * c, l = dx * c - dz * s, y = p[1] - cy, W = .93 + r, Z = 2.2 + r; if (Math.abs(l) > W || Math.abs(f) > Z || y < -.4) return; const top = (f > .95 ? .82 + (2.2 - f) * .1 : f > .35 ? .95 + (.95 - f) * .75 : f > -1 ? 1.4 : f > -1.5 ? 1.4 - (-1 - f) * .8 : .98) + r; if (y > top) return; hit = true;
        const u = top - y, a = W - Math.abs(l), b = Z - Math.abs(f); if (u < a && u < b + .15 && y > .5) { p[1] += u; const o = O[i]; o[0] += (p[0] - C.vx * H - o[0]) * .012; o[2] += (p[2] - C.vz * H - o[2]) * .012; } else if (a < b) { const m = Math.sign(l) * a; p[0] += c * m; p[2] -= s * m; } else { const m = Math.sign(f) * b; p[0] += s * m; p[2] += c * m; } });
      if (hit) { this.touched = true; if (it === 0 && this.st === 'up' && Math.hypot(C.vx, C.vz) > 5) this.fall(); } }
    X.forEach((p, i) => { const y = this.g + RAD[i]; if (p[1] < y) { const o = O[i], k = this.st === 'fall' ? .1 : .02; if (p[1] - o[1] < 0) o[1] = p[1] + (o[1] - p[1]) * .25; p[1] = y; o[1] = Math.min(o[1], y + .0); o[0] += (p[0] - o[0]) * k; o[2] += (p[2] - o[2]) * k; } });
  }
}

const PARTS = [[3, 5, .058, 1], [4, 6, .058, 1], [5, 7, .046, 0], [6, 8, .046, 0], [9, 11, .088, 2], [10, 12, .088, 2], [11, 13, .068, 2], [12, 14, .068, 2]], MAX = 10;
export class Ragdolls {
  constructor(scene, max = MAX) {
    this.max = max; this.L = []; const cap = new THREE.CapsuleGeometry(1, 1, 4, 10), ball = new THREE.SphereGeometry(1, 14, 10), mat = new THREE.MeshStandardMaterial({ roughness: .85 }); const mk = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n * max); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * max * 3), 3); scene.add(m); return m; };
    this.limb = mk(cap, PARTS.length + 1); this.ball = mk(ball, 10); this.m = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.y = new THREE.Vector3(0, 1, 0);
  }
  add(p, ground, colors) { if (this.L.length >= this.max) return null; const b = new Body(p, ground, p.h ?? 1); b.colors = colors; b.p = p; this.L.push(b); return b; }
  clear() { this.L.length = 0; this.limb.count = this.ball.count = 0; }
  update(dt, cars, wall, eye, end) {
    for (const b of this.L) b.step(dt, cars, wall); this.L = this.L.filter((b) => { const P = b.X[2]; if (!b.done && Math.hypot(P[0] - eye.x, P[2] - eye.z) < 130) return true; end(b); return false; });
    let n = 0, k = 0; const D = new THREE.Vector3(), put = (mesh, i, c) => { mesh.setMatrixAt(i, this.m); mesh.setColorAt(i, c); }; const bone = (A, B, r, c, w = 1) => { D.subVectors(B, A); const l = D.length() || 1e-4; this.q.setFromUnitVectors(this.y, D.divideScalar(l)); this.a.addVectors(A, B).multiplyScalar(.5); this.m.compose(this.a, this.q, this.s.set(r * w, (l + r * 1.6) / 3, r)); put(this.limb, n++, c); }, ball = (p, r, c, q) => { this.m.compose(p, q ?? this.q.identity(), r); put(this.ball, k++, c); }, V = (x) => new THREE.Vector3(...x), S = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const b of this.L) { const X = b.X.map(V), [skin, shirt, pant, hair, shoe] = b.colors, z = b.k; for (const [i, j, r, c] of PARTS) bone(X[i], X[j], r * z, c === 0 ? skin : c === 1 ? shirt : pant);
      // torso y cabeza orientados con los hombros y la columna
      const up = X[1].clone().sub(X[2]).normalize(), rt = X[4].clone().sub(X[3]).normalize(), fw = rt.clone().cross(up).normalize(); rt.crossVectors(up, fw); const Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt, up, fw)), mid = X[1].clone().lerp(X[2], .42), hd = X[0].clone().sub(X[1]).normalize(), hf = rt.clone().cross(hd).normalize(), hq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(hd.clone().cross(hf), hd, hf));
      this.m.compose(mid, Q, S(.205 * z, .225 * z, .13 * z)); put(this.limb, n++, shirt); ball(X[2].clone().addScaledVector(up, .02), S(.165 * z, .13 * z, .13 * z), pant, Q); ball(X[0], S(.106 * z, .125 * z, .118 * z), skin, hq); ball(X[0].clone().addScaledVector(hd, .035 * z).addScaledVector(hf, -.022 * z), S(.118 * z, .112 * z, .122 * z), hair, hq); ball(X[1], S(.055, .07, .055), skin, Q);
      for (const [h, e] of [[7, 5], [8, 6]]) ball(X[h].clone().lerp(X[e], -.12), S(.048, .056, .04), skin); for (const [f, kn] of [[13, 11], [14, 12]]) { const d = X[kn].clone().sub(X[f]).normalize(), r = d.clone().cross(fw).normalize(), ff = r.clone().cross(d).normalize().negate(); if (ff.dot(fw) < 0) ff.negate(); const w = r.crossVectors(d, ff); ball(X[f].clone().addScaledVector(ff, .05), S(.055, .05, .125), shoe, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(w, d, ff))); } }
    for (const [m, c] of [[this.limb, n], [this.ball, k]]) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}
