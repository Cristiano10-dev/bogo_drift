// Personas del público: 12 modelos con un esqueleto común de 17 huesos. Las poses salen de 15 puntos del cuerpo,
// los mismos que usa la física (ragdoll.js): así una misma función sirve para animarlas y para cuando ruedan.
import * as THREE from 'three';
import { REST } from './ragdoll.js';

export const FRAMES = 32, CLIPS = ['quieta', 'cruzada', 'celular', 'aplaude', 'brinca', 'punio', 'camina', 'habla', 'triste'], BODIES = 12; // las últimas filas son para cuerpos con física
const SIZE = .92, V = (a) => new THREE.Vector3(...a), PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
let bind, off, dir;
const q0 = new THREE.Quaternion(), qi = new THREE.Quaternion(), basis = new THREE.Matrix4(), t = new THREE.Vector3(), t2 = new THREE.Vector3();
function frame(up, right) { const r = right.clone(), f = r.clone().cross(up).normalize(); r.crossVectors(up, f).normalize(); return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(r, up, f)); }
// X: 15 puntos en metros. Escribe 17 matrices de 3×4 en `out` desde `row`
export function skeleton(X, out, row, s = SIZE, ox = 0, oz = 0) {
  const P = X.map(V), up = P[1].clone().sub(P[2]).normalize(), Q = frame(up, P[3].clone().sub(P[4]).negate()), H = frame(up.clone().lerp(t.set(0, 1, 0), .0).normalize(), P[9].clone().sub(P[10]).negate()).slerp(Q, .5), R = [], W = [];
  const aim = (d0, d, base) => { qi.copy(base).invert(); return base.clone().multiply(q0.setFromUnitVectors(d0, t.copy(d).normalize().applyQuaternion(qi)).clone()); }, hd = P[0].clone().sub(P[1]).normalize();
  R[0] = H; R[1] = H.clone().slerp(Q, .6); R[2] = Q; R[3] = aim(t2.set(0, 1, 0).clone(), hd, Q).slerp(Q, .5); R[4] = aim(new THREE.Vector3(0, 1, 0), hd, Q);
  // En el modelo la izquierda es +x: puntos 4, 6, 8 y 10, 12, 14
  for (const [u, sh, el, ha] of [[5, 4, 6, 8], [8, 3, 5, 7]]) { R[u] = aim(dir[u], t2.subVectors(P[el], P[sh]).clone(), Q); R[u + 1] = aim(dir[u + 1], t2.subVectors(P[ha], P[el]).clone(), Q); R[u + 2] = R[u + 1]; }
  for (const [u, hi, kn, fo] of [[11, 10, 12, 14], [14, 9, 11, 13]]) { R[u] = aim(dir[u], t2.subVectors(P[kn], P[hi]).clone(), H); R[u + 1] = aim(dir[u + 1], t2.subVectors(P[fo], P[kn]).clone(), H); const sh = t2.subVectors(P[kn], P[fo]).normalize().clone(), flat = new THREE.Vector3(0, 0, 1).applyQuaternion(H); R[u + 2] = Math.abs(sh.y) > .75 ? frame(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0).cross(flat).normalize()) : R[u + 1].clone(); }
  W[0] = P[2].clone().addScaledVector(up, .005); for (let i = 1; i < 17; i++) W[i] = W[PAR[i]].clone().add(t.copy(off[i]).multiplyScalar(s).applyQuaternion(R[PAR[i]]));
  for (let i = 0; i < 17; i++) { basis.makeRotationFromQuaternion(R[i]); const e = basis.elements, b = bind[i], k = (row * 51 + i * 3) * 4, p = [W[i].x - ox, W[i].y, W[i].z - oz]; for (let a = 0; a < 3; a++) { const r0 = e[a] * s, r1 = e[4 + a] * s, r2 = e[8 + a] * s; out[k + a * 4] = r0; out[k + a * 4 + 1] = r1; out[k + a * 4 + 2] = r2; out[k + a * 4 + 3] = p[a] - r0 * b[0] - r1 * b[1] - r2 * b[2]; } }
}
// Ciclos: cada uno mueve los puntos de reposo en función de u (0 a 1)
const TAU = Math.PI * 2, S = Math.sin, CLIP = {
  quieta: (X, u) => { const w = S(u * TAU) * .022; sway(X, w, S(u * TAU * 2) * .006); arm(X, 1, [.27 + w, 1.06, -.03], [.27 + w, .83, .06]); arm(X, -1, [-.27 + w, 1.06, -.03], [-.27 + w, .83, .06]); },
  cruzada: (X, u) => { const w = S(u * TAU) * .016; sway(X, w, S(u * TAU * 2) * .005); arm(X, 1, [.29 + w, 1.12, .1], [-.02 + w, 1.16, .25]); arm(X, -1, [-.29 + w, 1.11, .1], [.04 + w, 1.12, .23]); },
  celular: (X, u) => { const w = S(u * TAU) * .02; sway(X, w, 0); arm(X, 1, [.27 + w, 1.17, .2], [.07 + w, 1.44, .36]); arm(X, -1, [-.27 + w, 1.17, .2], [-.03 + w, 1.42, .37]); },
  aplaude: (X, u) => { const c = .035 + .12 * Math.abs(S(u * TAU * 2)); sway(X, S(u * TAU) * .025, Math.abs(S(u * TAU * 2)) * .012); arm(X, 1, [.27, 1.08, .12], [c, 1.24, .34]); arm(X, -1, [-.27, 1.08, .12], [-c, 1.24, .34]); },
  brinca: (X, u) => { const j = Math.max(0, S(u * TAU * 2)) * .17, c = Math.max(0, -S(u * TAU * 2)) * .09, w = S(u * TAU * 2 + 1) * .09; for (const p of X) p[1] += j; for (let i = 0; i < 11; i++) X[i][1] -= c; for (const i of [11, 12]) { X[i][2] += c * 1.5 + .03; } arm(X, 1, [.36 + w * .4, 1.6 + j - c, .05], [.33 + w, 1.86 + j - c, .08]); arm(X, -1, [-.36 + w * .4, 1.6 + j - c, .05], [-.33 + w, 1.86 + j - c, .08]); },
  punio: (X, u) => { const k = .5 + .5 * S(u * TAU * 2); sway(X, S(u * TAU) * .03, k * .02); arm(X, -1, [-.33, 1.36 + k * .2, .12], [-.27, 1.58 + k * .28, .2]); arm(X, 1, [.29, 1.1, .02], [.2, .98, .2]); },
  habla: (X, u) => { const a = S(u * TAU), b = S(u * TAU * 2 + 1), w = a * .02; sway(X, w, b * .006); X[0][2] += .012 + b * .014; X[0][0] += a * .018; arm(X, 1, [.29 + w, 1.1, .1], [.2 + a * .05, 1.16 + b * .09, .33]); arm(X, -1, [-.29 + w, 1.08, .04], [-.24 - b * .04, .98 + Math.max(0, a) * .16, .26]); },
  triste: (X, u) => { const a = S(u * TAU), w = a * .012; sway(X, w, a * .004); X[0][2] += .075 + a * .01; X[0][1] -= .022; arm(X, 1, [.25 + w, 1.05, .03], [.05 + w, .93, .24]); arm(X, -1, [-.25 + w, 1.05, .03], [-.03 + w, .91, .25]); },
  camina: (X, u) => { for (const [m, k, f, h, e] of [[-1, 11, 13, 7, 5], [1, 12, 14, 8, 6]]) { const a = S(u * TAU + (m > 0 ? Math.PI : 0)); X[f][2] = a * .27; X[f][1] = .07 + Math.max(0, Math.cos(u * TAU + (m > 0 ? Math.PI : 0))) * .11; X[k][2] = a * .13 + .06; X[h][2] = -a * .2 + .06; X[e][2] = -a * .08 - .02; } },
};
const sway = (X, w, y) => { for (let i = 0; i < 11; i++) { const k = Math.min(1, REST[i][1] / 1.3); X[i][0] += w * k; X[i][1] += y * k; } }, arm = (X, m, e, h) => { X[m > 0 ? 6 : 5] = e; X[m > 0 ? 8 : 7] = h; };

let ready;
export function loadPeople(base) {
  const img = (u) => new THREE.ImageLoader().loadAsync(base + u), stack = (im, h) => { const n = im.height / h, c = document.createElement('canvas'); c.width = im.width; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(im.width * h * n * 4); for (let i = 0; i < n; i++) { x.drawImage(im, 0, -i * h); d.set(x.getImageData(0, 0, im.width, h).data, i * im.width * h * 4); } const T = new THREE.DataArrayTexture(d, im.width, h, n); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; return T; };
  return ready ??= Promise.all([fetch(base + 'gente/gente.bin').then((r) => { if (!r.ok) throw new Error('gente'); return r.arrayBuffer(); }), img('gente/ropa.webp'), img('gente/cara.webp')]).then(([B, ropa, cara]) => {
    const n = new DataView(B).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(B, 4, n))), at = 4 + n; setup(J.bind);
    const mesh = ([o, nv, nt]) => { let p = at + o; const g = { nt }, take = (T, k, w, norm) => { const a = new THREE.BufferAttribute(new T(B, p, nv * k), w ?? k, norm); p += nv * k * T.BYTES_PER_ELEMENT; return a; }; g.position = take(Int16Array, 3); p += (4 - nv * 6 % 4) % 4; g.normal = take(Int8Array, 4, 4, true); g.uv = take(Float32Array, 2); g.hue = take(Uint8Array, 4); g.color = take(Uint8Array, 4, 4, true); g.index = new THREE.BufferAttribute(new Uint16Array(B, p, nt * 3), 1); return g; };
    const rows = CLIPS.length * FRAMES + BODIES, data = new Float32Array(rows * 51 * 4); CLIPS.forEach((c, k) => { for (let f = 0; f < FRAMES; f++) { const X = REST.map((v) => [...v]); CLIP[c](X, f / FRAMES); skeleton(X, data, k * FRAMES + f); } });
    const bones = new THREE.DataTexture(data, 51, rows, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true; return { gente: J.gente.map((L) => L.map(mesh)), ropa: stack(ropa, 256), cara: stack(cara, 256), bones, data };
  }).catch((e) => { ready = null; throw e; });
}
export function setup(b) { bind = b; off = b.map((v, i) => i ? V(v).sub(V(b[PAR[i]])) : V(v)); dir = off.map((_, i) => { const c = { 5: 6, 6: 7, 8: 9, 9: 10, 11: 12, 12: 13, 14: 15, 15: 16 }[i]; return c ? off[c].clone().normalize() : null; }); }
