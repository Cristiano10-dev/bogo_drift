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
const { Body, REST } = await import('../src/ragdoll.js');
const run = (b, T, cars = () => []) => { const log = new Set(); let max = 0, low = 9; for (let t = 0; t < T; t += 1 / 60) { b.step(1 / 60, cars(t)); log.add(b.st); for (const x of b.X) { assert.ok(x.every(Number.isFinite)); max = Math.max(max, x[1]); low = Math.min(low, x[1]); } if (b.done) break; } return { log, max, low }; };
const flat = () => 0, me = () => new Body({ x: 0, y: 0, z: 0, yaw: 0 }, flat);
const bones = (b) => { for (const [i, j] of [[1, 2], [3, 5], [5, 7], [9, 11], [11, 13], [0, 1]]) { const d = (p, q) => Math.hypot(...p.map((v, k) => v - q[k])); assert.ok(Math.abs(d(b.X[i], b.X[j]) / d(REST[i], REST[j]) - 1) < .25, `hueso ${i}-${j}: ${d(b.X[i], b.X[j])} de ${d(REST[i], REST[j])}`); } };
test('cuerpo activo: quieto se queda de pie', () => { const b = me(); b.step(1 / 60, []); const r = run(b, .9); assert.deepEqual([...r.log], ['up']); assert.ok(b.X[0][1] > 1.45, `${b.X[0][1]}`); bones(b); });
test('cuerpo activo: un empujón lo hace dar pasos sin caerse y vuelve a su puesto', () => { const b = me(); b.push(1.7, 0, .6); const r = run(b, 12); assert.ok(!r.log.has('fall')); assert.ok(b.done); assert.ok(Math.hypot(b.X[2][0], b.X[2][2]) < .25); });
test('cuerpo activo: atropellado cae, rueda, se levanta y vuelve', () => { for (const v of [7, 14, 28]) { const b = me(); let at; const r = run(b, 40, (t) => { const z = Math.min(-4 + v * t, 14); return [{ x: .2, y: 0, z, yaw: 0, vx: 0, vz: z < 14 ? v : 0 }]; }); assert.ok(r.log.has('fall') && r.log.has('rise'), [...r.log].join()); assert.ok(r.max < 6, `voló ${r.max}`); assert.ok(r.low > -.01); assert.ok(b.X[0][1] > 1.3 || !b.done, `${b.X[0][1]}`); bones(b); } });
