import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Car, STEP, ASSIST } from '../src/physics.js';
import { Bot, Progress } from '../src/race.js';
import { DriftScore } from '../src/score.js';
import { TrackMap, ROAD } from '../src/map.js';
import { CARS, TRACKS } from '../src/data.js';
import { pack, unpack, Remote, cleanName } from '../src/net.js';

const flat = { height: () => 0, dist: () => 99, surface: () => ROAD }, DEG = 180 / Math.PI;
const run = (c, s, i) => { for (let k = 0; k < s / STEP; k++) c.step({ steer: 0, throttle: 0, brake: 0, hand: 0, ...i }); };
const drift = (sc, s, o = {}) => { const ev = []; for (let k = 0; k < Math.round(s / STEP); k++) { const e = sc.update(STEP, { speed: 18, beta: .6, road: true, hit: 0, wall: 9, ...o }); if (e) ev.push(e); } return ev; };

for (const spec of CARS) test(`${spec.id}: sostiene, cambia de lado y endereza sin trompo`, () => {
  const c = new Car(spec, flat); run(c, 2.6, { throttle: 1 }); assert.ok(c.speed > 17);
  run(c, .4, { steer: 1, throttle: .6, hand: 1 }); run(c, 4, { steer: 1, throttle: 1 });
  assert.ok(c.beta * DEG < -28 && c.beta * DEG > -65, `ángulo ${c.beta * DEG}`); assert.ok(c.speed > 14);
  run(c, 1.6, { steer: -1, throttle: 1 }); assert.ok(c.beta * DEG > 25, `cambio ${c.beta * DEG}`);
  run(c, 2, {}); assert.ok(Math.abs(c.beta) * DEG < 4); assert.ok(Math.abs(c.r) < .1);
});

test('el contador se corta, entrega puntos y arranca de cero con el siguiente drift', () => {
  const sc = new DriftScore(); drift(sc, 3); const live = sc.points; assert.ok(live > 0 && sc.total === 0);
  const [e] = drift(sc, 1, { beta: 0 }); assert.equal(e.type, 'end'); assert.equal(e.points, Math.round(live)); assert.equal(sc.total, e.points);
  assert.equal(sc.points, 0); drift(sc, 1, { beta: 0 }); assert.equal(sc.total, e.points);
  assert.equal(drift(sc, 1)[0].type, 'start'); assert.ok(sc.points < live); assert.equal(sc.mult < 1.4, true);
});
test('un drift largo vale más que varios cortos con el mismo tiempo', () => {
  const a = new DriftScore(), b = new DriftScore(); drift(a, 6); a.finish(); for (let i = 0; i < 3; i++) { drift(b, 2); b.finish(); } assert.ok(a.total > b.total * 1.4);
});
test('cambiar de lado enlaza; chocar o salir de la pista corta', () => {
  const sc = new DriftScore(); drift(sc, 1); drift(sc, .4, { beta: 0 }); const ev = drift(sc, 1, { beta: -.6 }); assert.equal(ev[0].type, 'link'); assert.equal(sc.count, 0);
  assert.equal(drift(sc, STEP, { hit: 8 })[0].reason, 'choque'); drift(sc, 1); assert.equal(drift(sc, 1, { road: false })[0].type, 'end');
});
for (const T of TRACKS) test(`${T.id}: mapa válido y los muros no se atraviesan`, () => {
  const b = zlib.gunzipSync(fs.readFileSync(new URL(`../public/tracks/${T.id}.map.bin`, import.meta.url))), map = new TrackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), T.line);
  for (const p of map.line) assert.ok(map.dist(...p) > 1.5);
  for (let a = 0; a < 12; a++) { // embestidas a fondo en todas direcciones
    const c = new Car(CARS[5], map), n = map.nearest(...map.line[a * 40]); c.reset(n.x, n.z, a * .52); c.vx = Math.sin(c.yaw) * 45; c.vz = Math.cos(c.yaw) * 45;
    for (let k = 0; k < 1200; k++) { c.step({ steer: Math.sin(k / 90 + a), throttle: 1, brake: 0, hand: 0 }); assert.ok(Number.isFinite(c.x + c.z + c.yaw)); assert.ok(map.dist(c.x, c.z) > .1, `dentro del muro ${a} ${k}`); }
  }
});

test('freno: detiene rápido, no salta a reversa y también frena rodando hacia atrás', () => {
  const c = new Car(CARS[0], flat); run(c, 3.5, { throttle: 1 }); let d = 0, t = 0; const v = c.speed;
  while (c.speed > .3 && t < 6) { c.step({ steer: 0, throttle: 0, brake: 1, hand: 0 }); d += c.speed * STEP; t += STEP; }
  assert.ok(d < v * v / 20 + 6, `distancia ${d}`); run(c, .15, { brake: 1 }); assert.equal(c.reverse, false); run(c, .8, { brake: 1 }); assert.equal(c.reverse, true); assert.ok(c.vf < -1);
  c.reset(0, 0, 0); c.vz = -10; run(c, 1, { brake: 1 }); assert.ok(c.speed < 1, `hacia atrás ${c.speed}`);
});
test('red: valida paquetes e interpola a los rivales', () => {
  const car = { x: 0, z: 0, yaw: 0, vx: 20, vz: 0, steer: 0, slide: 0, spin: 0, hand: 0, brake: 0, offroad: 0 };
  assert.equal(unpack(null), null); assert.equal(unpack([1, 2]), null); assert.equal(unpack(pack(1, 0, car, 0, 0).fill('x', 2, 3)), null); assert.equal(cleanName('<b>Ana</b>'), 'bAnab');
  const r = new Remote({ id: 'a', name: 'a', car: 'ae86' }); let prev = null;
  for (let k = 0; k < 40; k++) { r.push(unpack(pack(k + 1, k * 50, { ...car, x: k }, k, k)), 9000 + k * 50 + (k * 37 % 20)); if (k > 5) { const s = r.sample(9000 + k * 50 + 21); if (prev !== null) assert.ok(Math.abs(s.x - prev - 1) < .35, `salto ${s.x - prev}`); prev = s.x; } }
  r.push(unpack(pack(3, 100, car, 0, 0)), 11000); assert.equal(r.total, 39); // paquete atrasado: se ignora
});

for (const spec of CARS) test(`${spec.id}: en manual se sostiene contravolanteando y trompea si no corriges`, () => {
  const c = new Car(spec, flat, ASSIST.manual), q = []; let s = 0; run(c, 2.6, { throttle: 1 });
  for (let k = 0; k < 7 * 120; k++) { const b = -c.beta * DEG; q.push([b, c.r]); const [bd, r] = q[Math.max(0, q.length - 15)]; c.step(k < 54 ? { steer: 1, throttle: .5, brake: 0, hand: 1 } : { steer: Math.max(-1, Math.min(1, (30 - bd) / 22 - r * .55 + .1)), throttle: bd < 38 ? .85 : .35, brake: 0, hand: 0 }); if (k > 120 && b > 15 && b < 75) s += STEP; }
  assert.ok(s > 5, `sostuvo ${s}`); c.reset(0, 0, 0); run(c, 2.6, { throttle: 1 }); run(c, .42, { steer: 1, throttle: 1, hand: 1 }); let mx = 0; for (let k = 0; k < 200; k++) { run(c, STEP, { steer: 1, throttle: 1 }); mx = Math.max(mx, Math.abs(c.beta) * DEG); } assert.ok(mx > 60, `máx ${mx}`);
});
test('carrera: los rivales completan vueltas y los atajos no cuentan', () => {
  for (const T of TRACKS) {
    const b = zlib.gunzipSync(fs.readFileSync(new URL(`../public/tracks/${T.id}.map.bin`, import.meta.url))), map = new TrackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), T.line), n = map.nearest(...map.line[0]), bot = new Bot(CARS[2], map, 1, 1, 'x'); bot.place(n, 0);
    let t = 0; while (!bot.finish && t < 110) { bot.step(true, t, 0); t += STEP; } assert.ok(bot.finish > 30, `${T.id} ${t}`);
    const p = new Progress(map, 3); p.reset(...map.line[0]); p.update(...map.line[300]); assert.ok(p.dist < 40);
  }
});
