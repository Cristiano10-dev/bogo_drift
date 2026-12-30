import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Car, STEP, ASSIST } from '../src/physics.js';
import { Bot, Progress, touch } from '../src/race.js';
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
    let t = 0; while (!bot.finish && t < 260) { bot.step(true, t, 0); t += STEP; } assert.ok(bot.finish > 30, `${T.id} ${t}`);
    const p = new Progress(map, 3); p.reset(...map.line[0]); p.update(...map.line[300]); assert.ok(p.dist < 40);
  }
});

test('choque en línea: cada equipo mueve lo suyo, el golpe se reparte y el recién llegado se atraviesa', () => {
  const mk = (z, vz, m = { ghost: 0 }) => ({ x: 0, y: 0, z, yaw: 0, vx: 0, vz, r: 0, m });
  // Dos equipos con 200 ms de retraso: uno embiste por detrás al que está quieto
  const A = mk(0, 12), B = mk(9, 0), seen = { A: [], B: [] }; let hits = 0;
  for (let k = 0; k < 240; k++) {
    seen.A.push({ ...A }); seen.B.push({ ...B }); const a = { ...(seen.A[k - 24] ?? seen.A[0]) }, b = { ...(seen.B[k - 24] ?? seen.B[0]) };
    for (const c of [A, B]) c.z += c.vz * STEP; if (touch(A, b, A.m, STEP) > 1) hits++; if (touch(B, a, B.m, STEP) > 1) hits++;
  }
  assert.ok(A.vz < 9 && A.vz > -3, `embestidor ${A.vz}`); assert.ok(B.vz > 3 && B.vz < 13, `embestido ${B.vz}`); assert.ok(B.z - A.z > 2.5, `separación ${B.z - A.z}`); assert.ok(hits >= 2 && hits <= 6, `golpes ${hits}`);
  const up = mk(0, 5), roof = { ...mk(1, 0), y: 4.4 }; assert.equal(touch(up, roof, up.m, STEP), 0); assert.equal(up.vz, 5); // otro piso
  const nu = mk(0, 5, {}), o = mk(1, 0); for (let t = 0; t < 4; t += STEP) assert.equal(touch(nu, o, nu.m, STEP), 0); // encima al aparecer: no salta
  o.z = 40; for (let t = 0; t < .2; t += STEP) touch(nu, o, nu.m, STEP); o.z = 4.2; assert.ok(touch(nu, o, nu.m, STEP) > 1);
});

test('contra una pared o dentro de un túnel, el auto y la cámara no saltan al techo', () => {
  for (const id of ['nevado', 'ciudad', 'canon', 'bosque']) {
    const T = TRACKS.find((t) => t.id === id), b = zlib.gunzipSync(fs.readFileSync(new URL(`../public/tracks/${id}.map.bin`, import.meta.url))), m = new TrackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), T.line), L = m.line, n = L.length;
    for (let i = 0; i < n; i += 24) for (const s of [-1, 1]) {
      const p = L[i], q = L[(i + 1) % n], y = Math.atan2(q[0] - p[0], q[1] - p[1]) + s * .8, c = new Car(CARS[2], m); c.reset(p[0], p[1], y); c.vx = Math.sin(y) * 26; c.vz = Math.cos(y) * 26;
      for (let k = 0, h = c.y; k < 200; k++) {
        const x0 = c.x, z0 = c.z; c.step({ steer: 0, throttle: 1, brake: 0, hand: 0 }, STEP); const d = Math.hypot(c.x - x0, c.z - z0); assert.ok(c.y - h < .5 + d * 1.6, `${id} ${i}: subió ${(c.y - h).toFixed(1)} m`); h = c.y; if (k % 8) continue;
        const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw); for (const [f, o] of [[1.3, .75], [1.3, -.75], [-1.3, .75], [-1.3, -.75]]) assert.ok(Math.abs(m.floor(c.x + sy * f + cy * o, c.z + cy * f - sy * o, c.y) - c.y) <= .9);
        const r = m.reach(c.x, c.y + 1.2, c.z, c.x - sy * 6, c.y + 2, c.z - cy * 6); if (r > .3) assert.ok(m.height(c.x - sy * 6 * r, c.z - cy * 6 * r) < c.y + 2.2, `${id} ${i}: cámara en el techo`);
      }
    }
  }
});

test('red con cortes: el rival no salta y el retraso se adapta', () => {
  const r = new Remote({ id: 'a', name: 'a', car: 'ae86' }); r.slow = true; const V = 20, q = []; let seed = 5; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) { if (k > 60 && k < 64) continue; q.push([1000 + k * 100 + 60 + R() * R() * 180, k]); } q.sort((a, b) => a[0] - b[0]);
  let prev = null, worst = 0; for (let now = 1300; now < 20500; now += 16.7) { while (q.length && q[0][0] <= now) { const [, k] = q.shift(); r.push(unpack(pack(k + 1, k * 100, { x: k * V * .1, y: 0, z: 0, yaw: 0, vx: V, vz: 0, steer: 0, slide: 0, spin: 0, hand: 0, brake: 0, offroad: 0 }, 0, 0)), now); } const s = r.sample(now); if (!s) continue; if (prev !== null) worst = Math.max(worst, Math.abs(s.x - prev - V * .0167)); prev = s.x; }
  assert.ok(worst < .45, `salto de ${worst.toFixed(2)} m en un cuadro`); assert.ok(r.lag >= 220 && r.lag <= 480, `${r.lag}`);
});

test('todo auto tiene su versión liviana para los rivales', async () => { const { statSync } = await import('node:fs'); for (const c of CARS) { const n = statSync(new URL(`../public/lite/${c.id}.glb`, import.meta.url)).size; assert.ok(n > 4e4 && n < 3e5, `${c.id} ${n}`); } });
