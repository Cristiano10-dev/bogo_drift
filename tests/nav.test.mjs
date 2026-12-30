import test from 'node:test';
import assert from 'node:assert/strict';
import { CityMap, K, FLOOR } from '../src/city.js';
import { Nav, along, point } from '../src/nav.js';
for (const id of ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai']) {
const map = new CityMap(id), nav = new Nav(map), H = map.hill.path, G = map.garages[0], from = [map.spawns[0], map.nearest(-384, -384), { x: map.places.find((p) => p.y > 5 && p.y < 60).x, z: map.places.find((p) => p.y > 5 && p.y < 60).z, y: map.places.find((p) => p.y > 5 && p.y < 60).y }, H[Math.round(H.length * .6)], { ...map.entry(map.portals[1].link) }].map((p) => ({ y: 0, ...p }));
for (const [i, a] of from.entries()) test(`${id}: desde el punto ${i + 1} hay ruta libre a todos los lugares`, () => {
  for (const b of [...map.places, ...map.goals]) {
    const t = performance.now(), R = nav.route(a, b), ms = performance.now() - t; assert.ok(R, b.n); assert.ok(ms < 900, `${b.n} ${ms}`); const e = R.at(-1); assert.ok(Math.hypot(e.x - b.x, e.z - b.z) < 1 && Math.abs(e.y - b.y) < .1, `${b.n} termina en ${JSON.stringify(e)}`);
    for (let s = 6; s < e.s - 6; s += 2) { const p = point(R, s); assert.ok(map.dist(p.x, p.z, p.y) > .7, `${b.n}: pared en ${p.x / K | 0}, ${p.y.toFixed(1)}, ${p.z / K | 0} (${map.dist(p.x, p.z, p.y).toFixed(2)})`); assert.ok(Math.abs(map.height(p.x, p.z, p.y + .2) - p.y) < 1.7, `${b.n}: altura ${map.height(p.x, p.z, p.y)} / ${p.y} en ${p.x / K | 0}, ${p.z / K | 0}`); }
  }
});
}
test('la ruta prefiere las calles y no da vueltas absurdas', () => { const map = new CityMap('bogo'), nav = new Nav(map), a = map.nearest(-640, -600), b = map.goals[1], R = nav.route(a, b), d = Math.abs(a.x - b.x) + Math.abs(a.z - b.z); assert.ok(R.at(-1).s < d * 1.15, `${R.at(-1).s} / ${d}`); const p = point(R, 100), q = along(R, p.x, p.y, p.z); assert.ok(q.d < .5 && Math.abs(q.s - 100) < 1); });
