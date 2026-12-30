// Descarte de lo que no se ve, antes de mandarlo a la tarjeta gráfica:
// 1. Por visión (frustum): la ciudad va en zonas de unos 130 m; cada una se dibuja sólo si entra en la cámara.
// 2. Por oclusión: desde la cámara se arma un «horizonte» con los edificios; lo que queda detrás y por debajo no se dibuja.
// 3. Por cara (backface): los materiales cerrados sólo dibujan el lado de afuera (ver paint.js y crowd.js).
import * as THREE from 'three';
import { deinterleaveGeometry } from 'three/addons/utils/BufferGeometryUtils.js';

const BINS = 720, TAU = Math.PI * 2, STEP = TAU / BINS, SOLID = /^f_|^(casa|villa|colpatria|cultura|coltejer|capitolio|justicia|lievano|catedral)$/;
// Cajas que tapan de verdad. Las torres altas se retiran hacia adentro al subir: se cuentan entera la base y más angosta la punta
export function occluders(map) {
  const out = []; for (const s of map.solids ?? []) { if (s.t !== 'box' || s.y0 > 0 || s.y1 < 5 || !SOLID.test(s.k ?? '') || Math.min(s.hx, s.hz) < 3) continue; const add = (hx, hz, y) => { if (hx > 2 && hz > 2) out.push({ x: s.x, z: s.z, hx, hz, y, c: Math.cos(s.a ?? 0), n: Math.sin(s.a ?? 0), r: Math.hypot(hx, hz) }); }, y = s.k === 'coltejer' ? s.y1 - 40 : s.k === 'catedral' ? 14 : s.y1 - .2; if (/^f_/.test(s.k) && s.y1 > 40) { add(s.hx, s.hz, 23.5); add(s.hx - 3.7, s.hz - 3.7, y); } else add(s.hx, s.hz, y); } return out;
}
export class Horizon {
  constructor(boxes) { this.boxes = boxes; this.bins = Array.from({ length: BINS }, () => []); this.at = null; }
  // Rehace el horizonte desde un punto; cada dirección guarda [distancia, tangente de lo tapado hasta ahí]
  build(x, y, z, reach = 420) {
    this.x = x; this.y = y; this.z = z; for (const b of this.bins) b.length = 0; const L = []; for (const b of this.boxes) { const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d - b.r > reach || d < b.r + .5) continue; L.push([d + b.r, b, dx, dz, d]); } L.sort((p, q) => p[0] - q[0]);
    for (const [, b, dx, dz, d] of L) {
      const mid = Math.atan2(dx, dz); let lo = 9, hi = -9, far = 0; for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i * b.hx, v = j * b.hz, X = dx + b.c * u + b.n * v, Z = dz - b.n * u + b.c * v; let a = Math.atan2(X, Z) - mid; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; if (a < lo) lo = a; if (a > hi) hi = a; const f = X * X + Z * Z; if (f > far) far = f; } far = Math.sqrt(far);
      // origen de la cámara en el sistema del edificio, para saber dónde entra cada rayo
      const ox = -(dx * b.c - dz * b.n), oz = -(dx * b.n + dz * b.c), entry = (a) => { const s = Math.sin(a), c = Math.cos(a), u = s * b.c - c * b.n, v = s * b.n + c * b.c, t = (o, w, h) => Math.abs(w) < 1e-6 ? Math.abs(o) < h ? -1e9 : 1e9 : (-Math.sign(w) * h - o) / w; return Math.max(t(ox, u, b.hx), t(oz, v, b.hz)); };
      const i0 = Math.ceil((mid + lo) / STEP), i1 = Math.floor((mid + hi) / STEP); if (i1 <= i0) continue; let e = entry(i0 * STEP + 1e-4); for (let i = i0; i < i1; i++) { const g = entry((i + 1) * STEP - (i + 1 === i1 ? 1e-4 : 0)), near = Math.max(e, g); e = g; if (!(near > 0) || near > d + b.r) continue; const t = (b.y - y) / near, B = this.bins[(i % BINS + BINS) % BINS], last = B.length ? B[B.length - 1][1] : -1e9; if (t > last) B.push([far, t]); }
    }
  }
  // ¿Está tapada una caja? Con margen a favor de dibujar
  hides(x0, y1, z0, x1, z1) {
    if (this.x === undefined) return false; const { x, y, z } = this, nx = Math.max(x0 - x, 0, x - x1), nz = Math.max(z0 - z, 0, z - z1), near = Math.hypot(nx, nz) - 2.2; if (near < 14) return false; const cx = (x0 + x1) / 2 - x, cz = (z0 + z1) / 2 - z, mid = Math.atan2(cx, cz); let lo = 0, hi = 0, far = 0; for (const X of [x0 - x, x1 - x]) for (const Z of [z0 - z, z1 - z]) { let a = Math.atan2(X, Z) - mid; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; if (a < lo) lo = a; if (a > hi) hi = a; far = Math.max(far, X * X + Z * Z); }
    const h = y1 + .6 - y, t = h > 0 ? h / near : h / (Math.sqrt(far) + 2.2), m = 2.2 / near, i0 = Math.floor((mid + lo - m) / STEP), i1 = Math.floor((mid + hi + m) / STEP); if (i1 - i0 > BINS / 2) return false;
    for (let i = i0; i <= i1; i++) { const B = this.bins[(i % BINS + BINS) % BINS]; let k = B.length - 1; while (k >= 0 && B[k][0] > near) k--; if (k < 0 || B[k][1] < t) return false; } return true;
  }
}
// Parte una malla grande en zonas cuadradas según dónde cae cada triángulo (al cargar, para no engordar la descarga)
// Zonas chicas ocultan mejor, pero cada una es un dibujo aparte: donde hay pocos triángulos conviene que sean grandes
const ZONES = [144, 208, 288, 416], zoneOf = (tris) => ZONES.find((z) => tris / (1500 / z) ** 2 >= 800) ?? ZONES.at(-1);
export function split(m, zone) { return drain(splitting(m, zone)); }
const drain = (g) => { let r; while (!(r = g.next()).done); return r.value; };
// Lo mismo por partes: cede el paso cada pocos milisegundos para no trabar el juego mientras se maneja
export async function calmly(g, hurry, budget = 3.5) { let t = performance.now(), r; while (!(r = g.next()).done) if (performance.now() - t > budget && !hurry()) { await new Promise((k) => requestAnimationFrame(() => setTimeout(k))); t = performance.now(); } return r.value; }
function* splitting(m, ZONE = 144) {
  if (Object.values(m.geometry.attributes).some((a) => a.isInterleavedBufferAttribute)) deinterleaveGeometry(m.geometry); const g = m.geometry, I = g.index.array, P = g.attributes.position, e = m.matrix.elements, n = I.length / 3, cells = new Map(), cell = (t) => { let x = 0, z = 0; for (let k = 0; k < 3; k++) { const i = I[t * 3 + k]; x += P.getX(i); z += P.getZ(i); } return (Math.floor((x / 3 * e[0] + e[12]) / ZONE) + 500) * 1000 + Math.floor((z / 3 * e[10] + e[14]) / ZONE) + 500; };
  for (let t = 0; t < n; t++) { if (t % 3000 === 2999) yield; const c = cell(t); let L = cells.get(c); if (!L) cells.set(c, L = []); L.push(t); } if (cells.size === 1) return [g];
  const map = new Int32Array(P.count), out = []; for (const L of cells.values()) { yield; map.fill(-1); const from = [], idx = P.count > 65535 ? new Uint32Array(L.length * 3) : new Uint16Array(L.length * 3); let k = 0; for (const t of L) for (let q = 0; q < 3; q++) { const i = I[t * 3 + q]; if (map[i] < 0) { map[i] = from.length; from.push(i); } idx[k++] = map[i]; } const s = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) { const w = a.itemSize, A = new a.array.constructor(from.length * w); for (let i = 0; i < from.length; i++) for (let q = 0; q < w; q++) A[i * w + q] = a.array[from[i] * w + q]; s.setAttribute(name, new THREE.BufferAttribute(A, w, a.normalized)); } s.setIndex(new THREE.BufferAttribute(idx, 1)); out.push(s); } g.dispose(); return out;
}
// Une las zonas que comparten material en un solo objeto que descarta cada zona por separado
export const batch = (meshes) => drain(batching(meshes));
export function* batching(meshes) {
  const by = new Map(); for (const m of meshes) { const k = m.material; by.has(k) ? by.get(k).push(m) : by.set(k, [m]); } const out = [];
  for (const [mat, src] of by) { const L = [], zone = zoneOf(src.reduce((a, m) => a + m.geometry.index.count / 3, 0)); for (const m of src) { m.updateMatrix(); for (const g of yield* splitting(m, zone)) L.push([g, m.matrix]); } let nv = 0, ni = 0; for (const [g] of L) { nv += g.attributes.position.count; ni += g.index.count; } const B = new THREE.BatchedMesh(L.length, nv, ni, mat); B.name = mat.name; B.castShadow = src[0].castShadow; B.receiveShadow = true; B.matrixAutoUpdate = false; B.sortObjects = !mat.transparent; B.userData.box = []; for (const [g, M] of L) { yield; const id = B.addInstance(B.addGeometry(g)); B.setMatrixAt(id, M); g.computeBoundingBox(); B.userData.box[id] = g.boundingBox.clone().applyMatrix4(M); g.dispose(); } B.boundingBox = new THREE.Box3(); for (const b of B.userData.box) B.boundingBox.union(b); B.boundingSphere = B.boundingBox.getBoundingSphere(new THREE.Sphere()); out.push(B); yield; }
  return out;
}
export class Culler {
  constructor(map, batches) { this.H = new Horizon(occluders(map)); this.B = batches; this.on = true; this.hid = 0; this.f = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.s = new THREE.Sphere(); this.ready = false; }
  // `keep`: radio en el que nada se oculta, porque todavía puede dar sombra
  update(camera, keep) {
    const c = camera.position; if (this.ready && this.at && Math.abs(c.x - this.at.x) + Math.abs(c.y - this.at.y) + Math.abs(c.z - this.at.z) < 2) return; // el margen de `hides` cubre ese paso
    this.at = c.clone(); this.H.build(c.x, c.y, c.z); this.ready = true; this.hid = 0;
    for (const B of this.B) { const L = B.userData.box; for (let i = 0; i < L.length; i++) { const b = L[i], nx = Math.max(b.min.x - c.x, 0, c.x - b.max.x), nz = Math.max(b.min.z - c.z, 0, c.z - b.max.z), h = this.on && nx * nx + nz * nz > keep * keep && this.H.hides(b.min.x, b.max.y, b.min.z, b.max.x, b.max.z); if (h) this.hid++; if (B.getVisibleAt(i) === h) B.setVisibleAt(i, !h); } }
  }
  // Los reflejos de la carrocería miran hacia todos lados: por un momento se muestra todo
  all(f) { for (const B of this.B) { const v = B.userData.vis = B.userData.box.map((_, i) => B.getVisibleAt(i)); v.forEach((q, i) => { if (!q) B.setVisibleAt(i, true); }); } f(); for (const B of this.B) B.userData.vis.forEach((q, i) => { if (!q) B.setVisibleAt(i, false); }); }
  view(camera, wide = 1.12) { camera.updateMatrixWorld(); this.M.copy(camera.projectionMatrix); this.M.elements[0] /= wide; this.M.elements[5] /= wide; this.f.setFromProjectionMatrix(this.M.multiply(camera.matrixWorldInverse)); }
  // Persona, árbol o auto: ¿vale la pena dibujarlo? (llamar antes a `view`)
  sees(x, y, z, r, top) { this.s.center.set(x, y + top / 2, z); this.s.radius = r + top / 2; return this.f.intersectsSphere(this.s) && !(this.on && this.ready && this.H.hides(x - r, y + top, z - r, x + r, z + r)); }
}
