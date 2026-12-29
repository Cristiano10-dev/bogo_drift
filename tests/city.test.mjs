import test from 'node:test';
import assert from 'node:assert/strict';
import { CityMap, FLOOR, LIM } from '../src/city.js';
import { Car, STEP } from '../src/physics.js';
import { CARS } from '../src/data.js';

const map = new CityMap(), spec = CARS.find((c) => c.id === 'r34v'), IDLE = { steer: 0, throttle: 0, brake: 0, hand: 0 };
const local = (g, lx, lz) => g.swap ? [g.x + lz, g.z + lx] : [g.x + lx, g.z + lz];
// Conductor simple: persigue puntos a velocidad moderada
function follow(car, pts, v = 9, max = 60) {
  let i = 0, top = 0; for (let t = 0; t < max && i < pts.length; t += STEP) {
    const [x, z] = pts[i]; if (Math.hypot(x - car.x, z - car.z) < 3) { i++; continue; }
    const e = Math.atan2(Math.sin(Math.atan2(x - car.x, z - car.z) - car.yaw), Math.cos(Math.atan2(x - car.x, z - car.z) - car.yaw)), w = Math.abs(e) > .5 ? 4.5 : v;
    car.step({ ...IDLE, steer: Math.max(-1, Math.min(1, e * 2.2)), throttle: car.speed < w ? .7 : 0, brake: car.speed > w + 1.5 ? .5 : 0 }); top = Math.max(top, car.hit); car.hit = 0;
  }
  return { done: i === pts.length, i, top };
}

for (const g of map.garages) test(`${g.name}: se sube por rampas hasta la azotea y se vuelve a bajar`, () => {
  const H = g.d / 2, car = new Car(spec, map), W = g.w / 2, route = [];
  for (let k = 0; k < g.n; k++) { const s = k % 2 ? 1 : -1, up = k % 2 ? -1 : 1, c = s * (H - 5.1); route.push([k, [[-up * 23, c], [-up * 15, c], [0, c], [up * 15, c], [up * 23, c], [up * (W - 5.5), c * .8], [up * (W - 5.5), 0]]]); }
  const s0 = local(g, -23, -4); car.reset(...s0, g.swap ? Math.PI / 2 * -1 : Math.PI);
  for (const [k, p] of route) { const r = follow(car, p.map((q) => local(g, ...q))); assert.ok(r.done, `piso ${k}: quedó en el punto ${r.i} (${car.x.toFixed(1)}, ${car.y.toFixed(2)}, ${car.z.toFixed(1)})`); assert.ok(Math.abs(car.y - (k + 1) * FLOOR) < (g.look === 'obra' && k === g.n - 1 ? .85 : .05), `altura ${car.y}`); assert.ok(r.top < 4, `golpe ${r.top}`); }
  for (const [k, p] of route.reverse()) { const r = follow(car, [...p].reverse().map((q) => local(g, ...q))); assert.ok(r.done, `bajando ${k}`); assert.ok(Math.abs(car.y - k * FLOOR) < .05, `altura ${car.y}`); }
  assert.ok(W > 20 && !car.air);
});
test('las columnas frenan en su piso y las paredes no dejan caer', () => {
  const g = map.garages[0], car = new Car(spec, map); car.reset(...local(g, 45, 24), Math.PI / 2, FLOOR * 2); assert.ok(Math.abs(car.y - FLOOR * 2) < .01);
  let hit = 0; for (let t = 0; t < 4; t += STEP) { car.step({ ...IDLE, throttle: 1 }); hit = Math.max(hit, car.hit); car.hit = 0; } assert.ok(hit > 1); assert.ok(Math.abs(car.y - FLOOR * 2) < .05); assert.ok(Math.abs(car.x - g.x) < g.hx);
});
test('desde la azotea de la obra se salta y se aterriza en el lote', () => {
  const g = map.garages.find((q) => q.look === 'obra'), car = new Car(spec, map); car.reset(g.x - 26, g.z, Math.PI / 2, g.n * FLOOR); let air = 0, land = 0;
  for (let t = 0; t < 7; t += STEP) { car.step({ ...IDLE, throttle: car.air ? 0 : 1 }); if (car.air) air += STEP; land = Math.max(land, car.land); if (land && car.x > g.x + g.hx + 4) break; }
  assert.ok(air > 1, `aire ${air}`); assert.ok(car.y < .01, `y ${car.y}`); assert.ok(car.x > g.x + g.hx + 8 && car.x < -96, `x ${car.x}`);
});
test('reapariciones y puntos de encuentro están libres', () => {
  for (const s of map.spawns) assert.ok(map.dist(s.x, s.z) > 2.5, JSON.stringify(s));
  for (let i = 0; i < 300; i++) { const x = LIM.x0 + Math.random() * 480, z = LIM.z0 + Math.random() * 490, n = map.nearest(x, z); assert.ok(n && map.dist(n.x, n.z) > 2.4); }
});
test('todo auto derrapa en la plaza y el parque sin salirse de la ciudad', () => {
  for (const id of ['r34v', 'mx5', 'camaro']) { const car = new Car(CARS.find((c) => c.id === id), map); car.reset(-200, 0, Math.PI / 2); for (let t = 0; t < 25; t += STEP) car.step({ ...IDLE, throttle: 1, steer: Math.sin(t * .8), hand: t % 3 < .3 ? 1 : 0 }); assert.ok(car.x > LIM.x0 && car.x < LIM.x1 && car.z > LIM.z0 && car.z < LIM.z1); assert.ok(Number.isFinite(car.x + car.y)); }
});
test('la distancia a obstáculos responde rápido', () => { const t = performance.now(); let s = 0; for (let i = 0; i < 2e5; i++) s += map.dist(-250 + i % 480, -250 + i * 7 % 480, 0) + map.height(-250 + i % 480, i % 200, 9); assert.ok(performance.now() - t < 1500, `${performance.now() - t}`); assert.ok(s); });
