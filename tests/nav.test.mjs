import test from 'node:test';
import assert from 'node:assert/strict';
import { CityMap, GOALS, K, FLOOR } from '../src/city.js';
import { Nav, PLACES, along, point } from '../src/nav.js';
const map = new CityMap(), nav = new Nav(map), from = [{ x: 243, y: 0, z: 320 }, { x: -384, y: 0, z: -384 }, { x: -304, y: FLOOR * 4, z: 102 }, { x: 604, y: 0, z: -330 }, { x: 61, y: FLOOR, z: -250 }]; from[3].y = map.height(604, -330);
for (const [i, a] of from.entries()) test(`desde el punto ${i + 1} hay ruta libre a todos los lugares`, () => {
  for (const b of [...PLACES, ...GOALS]) {
    const t = performance.now(), R = nav.route(a, b), ms = performance.now() - t; assert.ok(R, b.n); assert.ok(ms < 900, `${b.n} ${ms}`); const e = R.at(-1); assert.ok(Math.hypot(e.x - b.x, e.z - b.z) < 1 && Math.abs(e.y - b.y) < .1, `${b.n} termina en ${JSON.stringify(e)}`);
    for (let s = 6; s < e.s - 6; s += 2) { const p = point(R, s); assert.ok(map.dist(p.x, p.z, p.y) > .7, `${b.n}: pared en ${p.x / K | 0}, ${p.y.toFixed(1)}, ${p.z / K | 0} (${map.dist(p.x, p.z, p.y).toFixed(2)})`); assert.ok(Math.abs(map.height(p.x, p.z, p.y + .2) - p.y) < 1.7, `${b.n}: altura ${map.height(p.x, p.z, p.y)} / ${p.y} en ${p.x / K | 0}, ${p.z / K | 0}`); }
  }
});
test('la ruta prefiere las calles y no da vueltas absurdas', () => { const a = { x: -384, y: 0, z: -384 }, b = GOALS[1], R = nav.route(a, b), d = Math.abs(a.x - b.x) + Math.abs(a.z - b.z); assert.ok(R.at(-1).s < d * 1.12, `${R.at(-1).s} / ${d}`); const p = point(R, 100), q = along(R, p.x, p.y, p.z); assert.ok(q.d < .5 && Math.abs(q.s - 100) < 1); });
