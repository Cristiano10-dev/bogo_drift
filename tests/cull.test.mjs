import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CityMap } from '../src/city.js';
import { Horizon, occluders, split, batch, Culler } from '../src/cull.js';

// ¿Un edificio corta la línea entre la cámara y un punto? Se comprueba caminando sobre la recta
const cut = (B, a, b) => { const d = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(d / .35); for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; if (y < 0) return true; for (const s of B) { const X = x - s.x, Z = z - s.z; if (y <= s.y + .05 && Math.abs(X * s.c - Z * s.n) <= s.hx + .05 && Math.abs(X * s.n + Z * s.c) <= s.hz + .05) return true; } } return false; };
for (const id of ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai']) test(`${id}: lo que se oculta está tapado de verdad`, () => {
  const m = new CityMap(id), B = occluders(m), H = new Horizon(B); assert.ok(B.length > 100); let seed = 5, hid = 0, all = 0; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 14; k++) { const n = m.nearest(m.lim.x0 + R() * (m.lim.x1 - m.lim.x0), m.lim.z0 + R() * (m.lim.z1 - m.lim.z0)), eye = [n.x, 1.4 + R() * (k % 3 === 0 ? 9 : 3), n.z]; H.build(...eye);
    for (let q = 0; q < 160; q++) { const a = R() * 6.283, d = 30 + R() * 330, w = 1 + R() * (q % 2 ? 50 : 3), h = 1 + R() * 34, x = eye[0] + Math.sin(a) * d, z = eye[2] + Math.cos(a) * d; all++; if (!H.hides(x - w, h, z - w, x + w, z + w)) continue; hid++; const near = B.filter((s) => Math.hypot(s.x - eye[0], s.z - eye[2]) < d + s.r + 80); for (let r = 0; r < 5; r++) { const p = [x + (R() * 2 - 1) * w, r ? R() * h : h, z + (R() * 2 - 1) * w]; assert.ok(cut(near, eye, p), `se ve (${p.map((v) => v.toFixed(1))}) desde (${eye.map((v) => v.toFixed(1))})`); } } }
  assert.ok(hid > all * .2, `oculta ${hid} de ${all}`);
});
test('partir una malla conserva todos sus triángulos', () => {
  const g = new THREE.PlaneGeometry(900, 900, 40, 40).rotateX(-Math.PI / 2), area = (G) => { const p = G.attributes.position, i = G.index.array; let s = 0; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let k = 0; k < i.length; k += 3) { A.fromBufferAttribute(p, i[k]); B.fromBufferAttribute(p, i[k + 1]); C.fromBufferAttribute(p, i[k + 2]); s += B.sub(A).cross(C.sub(A)).length() / 2; } return s; }, n = g.index.count, a = area(g), m = new THREE.Mesh(g), L = split(m);
  assert.ok(L.length > 30); assert.equal(L.reduce((s, q) => s + q.index.count, 0), n); assert.ok(Math.abs(L.reduce((s, q) => s + area(q), 0) - a) < 1);
});
test('el descarte sigue a la cámara y nunca oculta lo cercano', () => {
  const m = new CityMap('bogo'), mat = new THREE.MeshBasicMaterial(), g = new THREE.PlaneGeometry(m.lim.x1 - m.lim.x0, m.lim.z1 - m.lim.z0, 60, 60).rotateX(-Math.PI / 2), mesh = new THREE.Mesh(g, mat); mesh.position.set((m.lim.x0 + m.lim.x1) / 2, 0, (m.lim.z0 + m.lim.z1) / 2);
  const B = batch([mesh]), c = new Culler(m, B), cam = new THREE.PerspectiveCamera(), seen = () => B[0].userData.box.map((_, i) => B[0].getVisibleAt(i)), n = B[0].userData.box.length; assert.ok(!new Horizon([]).hides(50, 5, 50, 60, 60), 'sin horizonte no se oculta nada');
  let last = ''; for (const [x, z] of [[262, 224], [-165, -90], [80, 120]]) { const q = m.nearest(x * 1.6, z * 1.6); cam.position.set(q.x, 2.5, q.z); c.update(cam, 40); const v = seen(), hid = v.filter((s) => !s).length; assert.equal(c.hid, hid); assert.ok(hid > 0 && hid < n * .97, `oculta ${hid} de ${n}`); assert.notEqual(v.join(), last); last = v.join(); B[0].userData.box.forEach((b, i) => { if (b.distanceToPoint(cam.position) < 40) assert.ok(v[i]); }); }
});
