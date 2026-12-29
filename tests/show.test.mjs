import test from 'node:test';
import assert from 'node:assert/strict';
import { Replay } from '../src/replay.js';
import { people } from '../src/crowd.js';
import { CityMap, DEFS } from '../src/city.js';
test('la repetición vuelve a pasar lo ocurrido, con cámara lenta en el golpe', () => {
  const r = new Replay(); for (let t = 0; t < 14; t += 1 / 60) r.record(1 / 60, { x: t * 10, y: 0, z: 0, yaw: 3.1 + t * .1 }, t > 10 ? { a: { x: t, y: 0, z: 1, yaw: 0 } } : {}); assert.ok(r.f.length < 300); assert.ok(r.start(5, 1.5, .25)); let time = 0, s, last = 0, slow = 0; do { s = r.step(1 / 60); time += 1 / 60; assert.ok(s.me.x >= last - 1e-6); last = s.me.x; if (s.rate < .5) slow += 1 / 60; assert.ok(Number.isFinite(s.me.yaw)); } while (!s.done && time < 20);
  assert.ok(Math.abs(last - 140) < 1.2, `${last}`); assert.ok(time > 6 && time < 11, `dura ${time}`); assert.ok(slow > 1.5); assert.ok(s.others.a); r.stop(); assert.equal(r.start(5, 1, .3), false);
});
for (const id in DEFS) test(`${id}: hay público bien ubicado`, () => {
  const m = new CityMap(id), P = people(m), st = P.filter((p) => !p.w), wi = P.filter((p) => p.w); assert.ok(P.every((p) => [p.x, p.y, p.z, p.yaw].every(Number.isFinite))); if (m.hill.sheer) return; assert.ok(st.length > (m.link ? 90 : 600), `calle ${st.length}`); if (m.link) return; assert.ok(wi.length > 700, `ventanas ${wi.length}`);
  for (const p of wi) { const x = p.x + Math.sin(p.yaw) * 0, d = m.dist(p.x, p.z, p.y); assert.ok(d > -.1 && d < 1.2, `ventana lejos del muro ${d}`); } for (const s of m.spawns) assert.ok(!st.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 2.5), 'gente sobre la aparición');
});
