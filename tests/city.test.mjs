import test from 'node:test';
import assert from 'node:assert/strict';
import { CityMap, FLOOR, LIM, K, DEFS } from '../src/city.js';
import { Items } from '../src/items.js';
import { Duel } from '../src/duel.js';
import { Car, STEP } from '../src/physics.js';
import { CARS } from '../src/data.js';

const MAPS = Object.keys(DEFS).map((id) => new CityMap(id)), CITIES = MAPS.filter((m) => !m.link), GOALS = MAPS[0].goals, spec = CARS.find((c) => c.id === 'r34v'), IDLE = { steer: 0, throttle: 0, brake: 0, hand: 0 };
const local = (g, lx, lz) => g.swap ? [g.x + lz, g.z + lx] : [g.x + lx, g.z + lz];
// Conductor simple: persigue puntos a velocidad moderada
function follow(car, pts, v = 9, max = 90) {
  let i = 0, top = 0; for (let t = 0; t < max && i < pts.length; t += STEP) {
    const [x, z] = pts[i]; if (Math.hypot(x - car.x, z - car.z) < 3) { i++; continue; }
    const e = Math.atan2(Math.sin(Math.atan2(x - car.x, z - car.z) - car.yaw), Math.cos(Math.atan2(x - car.x, z - car.z) - car.yaw)), w = Math.abs(e) > .5 ? 4.5 : v;
    car.step({ ...IDLE, steer: Math.max(-1, Math.min(1, e * 2.2)), throttle: car.speed < w ? .7 : 0, brake: car.speed > w + 1.5 ? .5 : 0 }); top = Math.max(top, car.hit); car.hit = 0;
  }
  return { done: i === pts.length, i, top };
}

for (const map of CITIES) for (const g of map.garages) test(`${map.id}, ${g.name}: se sube por rampas hasta la azotea y se vuelve a bajar`, () => {
  const H = g.d / 2 * K, car = new Car(spec, map), W = g.hx > g.hz === !g.swap ? Math.max(g.hx, g.hz) : Math.max(g.hx, g.hz), route = [];
  for (let k = 0; k < g.n; k++) { const s = k % 2 ? 1 : -1, up = k % 2 ? -1 : 1, c = s * (H - 5.1 * K), a = 23 * K, b = 15 * K; route.push([k, [[-up * a, c], [-up * b, c], [0, c], [up * b, c], [up * a, c], [up * (W - 9), c * .8], [up * (W - 9), 0]]]); }
  const s0 = local(g, -23 * K, -4); car.reset(...s0, g.swap ? Math.PI / 2 * -1 : Math.PI);
  for (const [k, p] of route) { const r = follow(car, p.map((q) => local(g, ...q))); assert.ok(r.done, `piso ${k}: quedó en el punto ${r.i} (${car.x.toFixed(1)}, ${car.y.toFixed(2)}, ${car.z.toFixed(1)})`); assert.ok(Math.abs(car.y - (k + 1) * FLOOR) < (map.kicks.some((q) => q.y === g.n * FLOOR && Math.abs(q.x - g.x) < g.hx && Math.abs(q.z - g.z) < g.hz) && k === g.n - 1 ? 1.35 : .05), `altura ${car.y}`); assert.ok(r.top < 4, `golpe ${r.top}`); }
  for (const [k, p] of route.reverse()) { const r = follow(car, [...p].reverse().map((q) => local(g, ...q))); assert.ok(r.done, `bajando ${k}`); assert.ok(Math.abs(car.y - k * FLOOR) < .05, `altura ${car.y}`); }
  assert.ok(W > 20 && !car.air);
});
const map = MAPS[0];
test('las columnas frenan en su piso y las paredes no dejan caer', () => {
  const g = map.garages[0], car = new Car(spec, map); car.reset(...local(g, 45 * K, 24 * K), Math.PI / 2, FLOOR * 2); assert.ok(Math.abs(car.y - FLOOR * 2) < .01);
  let hit = 0; for (let t = 0; t < 4; t += STEP) { car.step({ ...IDLE, throttle: 1 }); hit = Math.max(hit, car.hit); car.hit = 0; } assert.ok(hit > 1); assert.ok(Math.abs(car.y - FLOOR * 2) < .05); assert.ok(Math.abs(car.x - g.x) < g.hx);
});
test('desde la azotea de la obra se salta y se aterriza en el lote', () => {
  const g = map.garages.find((q) => q.look === 'obra'), car = new Car(spec, map); car.reset(g.x - 42, g.z, Math.PI / 2, g.n * FLOOR); let air = 0, land = 0;
  for (let t = 0; t < 9; t += STEP) { car.step({ ...IDLE, throttle: car.air ? 0 : 1 }); if (car.air) air += STEP; land = Math.max(land, car.land); if (land && car.x > g.x + g.hx + 4) break; }
  assert.ok(air > 1, `aire ${air}`); assert.ok(car.y < .01, `y ${car.y}`); assert.ok(car.x > g.x + g.hx + 8 && car.x < g.x + g.hx + 95, `x ${car.x}`);
});
for (const m of MAPS) test(`${m.id}: reapariciones, encuentro, ítems, metas, lugares y salidas quedan libres`, () => {
  const ok = (p, r, n) => { assert.ok(m.dist(p.x, p.z, p.y ?? 0) > r, `${n} en ${(p.x / K).toFixed(1)}, ${(p.z / K).toFixed(1)}: ${m.dist(p.x, p.z, p.y ?? 0).toFixed(2)}`); assert.ok(Math.abs(m.height(p.x, p.z, p.y ?? 0) - (p.y ?? 0)) < .3, `${n} altura ${m.height(p.x, p.z, p.y ?? 0)} / ${p.y}`); };
  for (const s of m.spawns) ok(s, 2.4, 'aparición'); for (const i of m.items) ok(i, 1.2, i.k); for (const g of [...m.goals, ...m.places]) ok(g, 2, g.n); for (const p of m.portals) { ok(p, 2, `salida a ${p.to}`); if (!m.link) { ok(m.entry(p.link), 2.4, 'entrada'); assert.ok(DEFS[p.link].ends[p.end] === m.id && DEFS[p.link].ends[1 - p.end] === p.to); } }
  if (!m.link) for (let i = 0; i < 200; i++) { const n = m.nearest(m.lim.x0 + Math.random() * (m.lim.x1 - m.lim.x0), m.lim.z0 + Math.random() * (m.lim.z1 - m.lim.z0)); assert.ok(n && m.dist(n.x, n.z) > 2.4); }
});
for (const m of CITIES) test(`${m.id}: el borde está cerrado por los cuatro lados`, () => { const LIM = m.lim, at = (a, b) => Array.from({ length: Math.floor((b - a - 14) / 6) }, (_, i) => a + 7 + i * 6); for (const [x, z] of [...at(LIM.z0, LIM.z1).flatMap((t) => [[LIM.x0, t], [LIM.x1, t]]), ...at(LIM.x0, LIM.x1).flatMap((t) => [[t, LIM.z0], [t, LIM.z1]])]) { const t = z; if (x === LIM.x1 && Math.abs(t - m.hill.gate) < m.hill.half + 2) continue; assert.ok(m.dist(x, z) < .3, `hueco en ${x}, ${z}`); } });
test('todo auto derrapa en la plaza y el parque sin salirse de la ciudad', () => {
  for (const id of ['r34v', 'mx5', 'camaro']) { const car = new Car(CARS.find((c) => c.id === id), map); { const n = map.nearest(-300, 0); car.reset(n.x, n.z, n.yaw); } for (let t = 0; t < 25; t += STEP) car.step({ ...IDLE, throttle: 1, steer: Math.sin(t * .8), hand: t % 3 < .3 ? 1 : 0 }); assert.ok(car.x > map.lim.x0 && car.x < map.lim.x1 && car.z > map.lim.z0 && car.z < map.lim.z1); assert.ok(Number.isFinite(car.x + car.y)); }
});
test('la distancia a obstáculos responde rápido', () => { const t = performance.now(); let s = 0; for (let i = 0; i < 2e5; i++) s += map.dist(-250 + i % 480, -250 + i * 7 % 480, 0) + map.height(-250 + i % 480, i % 200, 9); assert.ok(performance.now() - t < 2500, `${performance.now() - t}`); assert.ok(s); });

for (const m of MAPS) test(`${m.id}: la carretera se maneja de punta a punta, sin escalones ni partes angostas`, () => {
  const { path: PATH, half, pads, edge, room, ground } = m.hill; assert.ok(m.hill.length > 1300, `${m.hill.length}`); for (let i = 1; i < PATH.length; i++) { const p = PATH[i], q = PATH[i - 1], g = (p.y - q.y) / (p.s - q.s); assert.ok(Math.abs(g) < .12, `pendiente ${g}`); if (p.x > edge + 3) for (const o of [1.1 - half, 0, half - 1.1]) { const x = p.x + Math.cos(p.yaw) * o, z = p.z - Math.sin(p.yaw) * o; assert.ok(room(x, z) > .85, `angosta en ${i}: ${room(x, z)}`); assert.ok(Math.abs(ground(x, z) - p.y) < 1.4, `altura en ${i}`); } }
  const end = pads.at(-1), car = new Car(spec, m), a = PATH[m.link ? 6 : 1]; car.reset(a.x, a.z, a.yaw, a.y); const r = follow(car, [...PATH.filter((p, i) => i % 3 === 0 && i > 8).map((p) => [p.x, p.z]), [end.x, end.z]], 15, 300);
  assert.ok(r.done, `quedó en ${r.i}: ${car.x.toFixed()}, ${car.y.toFixed(1)}, ${car.z.toFixed()}`); assert.ok(Math.abs(car.y - end.y) < .1, `${car.y}`); let hit = 0; for (let t = 0; t < 6; t += STEP) { car.step({ ...IDLE, throttle: 1 }); hit = Math.max(hit, car.hit); car.hit = 0; } assert.ok(hit > 2 && Math.hypot(car.x - end.x, car.z - end.z) < end.r + 2, 'la baranda detiene');
});
test('x2 dura 60 segundos y el ítem vuelve a salir', () => {
  const it = new Items([{ k: 'x2', x: 0, z: 0, y: 0 }]); assert.equal(it.step(.1, 0, 9, 0), null); assert.equal(it.step(.1, 1, 0, 1).k, 'x2'); assert.equal(it.mult, 2);
  for (let t = 0; t < 59; t += .5) it.step(.5, 99, 0, 99); assert.equal(it.mult, 2); for (let t = 0; t < 2; t += .5) it.step(.5, 99, 0, 99); assert.equal(it.mult, 1); assert.equal(it.step(.1, 0, 0, 0).k, 'x2');
});
// Dos equipos con retraso de red; `lose` descarta mensajes
function pair(lose = () => false) {
  const out = [], log = { a: [], b: [] }, D = {}; for (const [me, o] of [['a', 'b'], ['b', 'a']]) D[me] = new Duel((to, m) => { if (!lose(me, m)) out.push({ at: now + .2, to, from: me, m: { ...m } }); }, { start: (r) => log[me].push(['start', r.slot]), end: (r) => log[me].push(['end', r.won, r.why, r.time]), note: (t) => log[me].push(['note', t]) }, GOALS);
  let now = 0; const run = (s, pos) => { for (let t = 0; t < s; t += .05) { now += .05; for (const q of out.splice(0).filter((q) => q.at > now || (D[q.to].heard(q.from, q.m), false))) out.push(q); for (const k of ['a', 'b']) { const p = pos?.(k, D[k].time) ?? [0, 0, 0]; D[k].step(.05, ...p); } } }; return { ...D, log, run };
}
const arrive = (ta, tb) => (k, t) => t >= (k === 'a' ? ta : tb) ? [GOALS[1].x, 0, GOALS[1].z] : [0, 0, 0];
test('duelo: reto, aceptación y un solo ganador aunque la red pierda mensajes', () => {
  for (const [ta, tb, lose] of [[20, 24], [24, 20], [20, 20.1], [30, 22, (() => { let n = 0; return () => n++ % 3 === 0; })()]]) {
    const p = pair(lose); p.a.ask('b', [0, 0, 0, 0], 1); p.run(4); assert.equal(p.b.st, 'asked'); p.b.accept(); p.run(45, arrive(ta, tb));
    const A = p.log.a.find((e) => e[0] === 'end'), B = p.log.b.find((e) => e[0] === 'end'); assert.ok(A && B); assert.equal(A[1], ta < tb, `a ${JSON.stringify(A)}`); assert.equal(B[1], tb < ta, `b ${JSON.stringify(B)}`); assert.equal(p.a.st, 'idle'); assert.equal(p.b.st, 'idle');
  }
});
test('duelo: rechazo, silencio, abandono y mensajes basura', () => {
  let p = pair(); p.a.ask('b', [0, 0, 0, 0], 1); p.run(1); p.b.decline(); p.run(1); assert.deepEqual(p.log.a, [['note', 'No aceptó el reto']]);
  p = pair(); p.a.ask('b', [0, 0, 0, 0], 1); p.run(14); assert.equal(p.a.st, 'idle'); assert.equal(p.b.st, 'idle');
  p = pair(); p.a.ask('b', [0, 0, 0, 0], 1); p.run(1); p.b.accept(); p.run(6); p.b.quit(); p.run(1); assert.equal(p.log.a.at(-1)[1], true); assert.equal(p.log.b.at(-1)[1], false);
  p = pair(); for (const m of [null, {}, { d: 'ask', id: 'x' }, { d: 'ask', id: 'x', s: [1, 2, 'a', 3], g: 1 }, { d: 'ask', id: 'x', s: [1, 2, 3, 4], g: 99 }, { d: 'fin', id: '', t: 5 }]) p.b.heard('a', m); assert.equal(p.b.st, 'idle');
});

// Puentes y orejas: se suben por la rampa, se cruza por debajo y las barandas no dejan caer
for (const m of CITIES.filter((q) => q.vias)) test(`${m.id}: puentes, orejas y pasos por debajo`, () => {
  const { decks, streets } = m.vias; assert.ok(decks.length >= 4);
  for (const v of decks) { const P = v.path, car = new Car(spec, m), a = v.loop ? P[2] : P[0]; for (let i = 1; i < P.length; i++) assert.ok(Math.abs(P[i].y - P[i - 1].y) / (P[i].s - P[i - 1].s) < .14, `${v.n}: pendiente`); car.reset(a.x, a.z, a.yaw, a.y); const r = follow(car, P.filter((_, i) => i % 2 === 0 && i > 4).map((p) => [p.x, p.z]), v.loop ? 8 : 15, Math.max(120, v.len / 5)); assert.ok(r.done && r.top < 3, `${v.n}: punto ${r.i} de ${P.length / 2 | 0}, golpe ${r.top.toFixed(1)} en ${car.x / K | 0}, ${car.z / K | 0}, y ${car.y.toFixed(1)}`); assert.ok(Math.abs(car.y - P.at(-1).y) < .4, `${v.n}: altura final ${car.y}`);
    if (!v.loop) { const q = P[P.length >> 1], c = new Car(spec, m); c.reset(q.x, q.z, q.yaw + 1.57, q.y); let hit = 0; for (let t = 0; t < 4; t += STEP) { c.step({ ...IDLE, throttle: 1 }); hit = Math.max(hit, c.hit); c.hit = 0; } assert.ok(hit > 1 && c.y > q.y - 1.5, `${v.n}: la baranda detiene (${hit.toFixed(1)}, ${c.y.toFixed(1)})`);
      // por debajo, siguiendo la vía que cruza
      for (const s of streets) if (s.n !== v.on && !s.ring) s.path.forEach((p, i) => { const o = m.vias.over(p.x, p.z).find((d) => d.v === v); if (!p.off && o && o.d < v.half && o.y > 4.6 && m.vias.street(p.x, p.z).v === s) assert.ok(m.dist(p.x, p.z, 0) > 1.2, `${v.n}: ${s.n} tapada por debajo ${m.dist(p.x, p.z, 0).toFixed(2)}`); }); } }
  for (const s of streets) for (const p of s.path) if (!p.off && p.x < m.lim.x1 - 16 && p.x > m.lim.x0 + 16 && p.z > m.lim.z0 + 16 && p.z < m.lim.z1 - 16) { const under = m.vias.over(p.x, p.z).some((d) => d.d < d.v.half + 1); const lane = (o) => m.dist(p.x + Math.cos(p.yaw) * o * s.half, p.z - Math.sin(p.yaw) * o * s.half, 0); if (!under) assert.ok(s.mid ? lane(.6) > 1 && lane(-.6) > 1 : m.dist(p.x, p.z, 0) > 1, `${s.n} bloqueada en ${p.x / K | 0}, ${p.z / K | 0}`); }
});
