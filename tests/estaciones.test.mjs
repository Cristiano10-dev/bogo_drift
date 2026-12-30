import test from 'node:test';
import assert from 'node:assert/strict';
import { CityMap } from '../src/city.js';
import { Nav } from '../src/nav.js';
import { Pump, KOFI, FILL } from '../src/estaciones.js';

for (const id of ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai']) test(`${id}: estaciones fuera de la calle, con puestos libres y con ruta`, () => {
  const m = new CityMap(id), nav = new Nav(m); assert.ok(m.stations.length >= 4); assert.equal(m.places.filter((p) => p.gas).length, m.stations.length);
  for (const s of m.stations) {
    assert.ok(m.vias.edge(s.x, s.z) > 4, s.n); for (const [x, z] of s.bays) { assert.ok(m.dist(x, z, 0) > 1.4, `${s.n} puesto tapado ${m.dist(x, z, 0)}`); assert.equal(m.height(x, z, 0), 0); }
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const u of [-12, 12]) for (let k = 0; k <= 8; k++) { const q = u * (1 - k / 8), v = 4.6; assert.ok(m.dist(s.x + c * q + n * v, s.z - n * q + c * v, 0) > 1, `${s.n} entrada tapada`); }
    const p = m.places.find((q) => q.gas && q.n === s.n && Math.hypot(q.x - s.x, q.z - s.z) < 12), r = nav.route({ x: m.spawns[0].x, y: 0, z: m.spawns[0].z }, p); assert.ok(r?.length > 1, `${s.n} sin ruta`); assert.ok(Math.hypot(r.at(-1).x - p.x, r.at(-1).z - p.z) < 20);
  }
});
test('tanquear: hay que detenerse, sirve una vez y vuelve al minuto', () => {
  const m = new CityMap('bogo'), P = new Pump(), s = m.stations[0], [x, z] = s.bays[0], run = (t, v = 0, q = [x, z]) => { const e = []; for (let i = 0; i < t * 60; i++) { const r = P.step(1 / 60, m.stations, q[0], 0, q[1], v); if (r) e.push(r); } return e; };
  assert.deepEqual(run(4, 12), ['llega']); assert.equal(P.ratio, 0); assert.deepEqual(run(FILL + .2), ['lleno']); assert.deepEqual(run(5), []); assert.deepEqual(run(1, 0, [x + 60, z]), ['sale']); assert.deepEqual(run(4), ['llega']); run(61, 0, [x + 60, z]); assert.deepEqual(run(FILL + .2), ['llega', 'lleno']); assert.deepEqual(new Pump().step(1, undefined, 0, 0, 0, 0), null); assert.equal(KOFI, 'https://ko-fi.com/bogodrift');
});
