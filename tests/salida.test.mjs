import test from 'node:test';
import assert from 'node:assert/strict';
import { CityMap } from '../src/city.js';
import { Nav, salida, point } from '../src/nav.js';
for (const id of ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai']) test(`${id}: en un duelo se sale de frente a la ruta`, () => {
  const m = new CityMap(id), t0 = performance.now(), nav = new Nav(m).ready(), t1 = performance.now(); let seed = 11, n = 0, late = 0; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, L = m.lim;
  for (let i = 0; i < 40; i++) { const a = m.nearest(L.x0 + R() * (L.x1 - L.x0), L.z0 + R() * (L.z1 - L.z0)), far = m.goals.filter((g) => { const d = Math.hypot(g.x - a.x, g.z - a.z); return d > 260 && d < 1300; }); if (!far.length) continue; const g = far[Math.floor(R() * far.length)], q = salida(m, nav, a, g); assert.ok(q, `${g.n}`); n++;
    for (const l of [-2.6, 2.6]) assert.ok(m.dist(q.x + Math.cos(q.yaw) * l, q.z - Math.sin(q.yaw) * l, 0) > 1.2, `${q.x | 0} ${q.z | 0} sin lugar`); assert.ok(Math.hypot(q.x - a.x, q.z - a.z) < 150);
    const W = nav.route({ x: q.x, y: 0, z: q.z }, g), e = point(W, 25), d = Math.atan2(e.x - q.x, e.z - q.z), off = Math.abs(Math.atan2(Math.sin(d - q.yaw), Math.cos(d - q.yaw))); if (off > .8) late++; assert.ok(off < 1.4, `hacia ${g.n} desde ${q.x | 0}, ${q.z | 0}: desviado ${off.toFixed(2)}`); }
  assert.ok(n > 25 && late <= 2, `${n} ${late}`); assert.ok(t1 - t0 < 1500, `${t1 - t0}`);
});
