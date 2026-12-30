import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { CARS, TRACKS } from '../src/data.js';
import { Story, RACES, CHAPTERS, CLASSES, START, info, inClass } from '../src/story.js';
import { TrackMap } from '../src/map.js';
import { Bot } from '../src/race.js';
import { STEP } from '../src/physics.js';

const box = (d = {}) => ({ d, get(k, v) { return this.d[k] ?? v; }, set(k, v) { this.d[k] = JSON.parse(JSON.stringify(v)); } });
test('todos los autos tienen clase y el precio sube con el rendimiento', () => {
  assert.equal(CLASSES.reduce((s, _, k) => s + inClass(k).length, 0), CARS.filter((c) => !c.leg).length); const L = CARS.filter((c) => !c.leg).map((c) => info(c.id)).sort((a, b) => a.rating - b.rating); for (let i = 1; i < L.length; i++) assert.ok(L[i].price >= L[i - 1].price && L[i].cls >= L[i - 1].cls); CLASSES.forEach((_, k) => assert.ok(inClass(k).length >= 5)); assert.equal(info(START).cls, 0);
});
test('carreras: pistas que existen, rivales de la clase y premios crecientes', () => {
  assert.equal(RACES.length, 20); let last = 0; for (const r of RACES) { assert.ok(TRACKS.some((t) => t.id === r.track)); assert.equal(TRACKS.find((t) => t.id === r.track).laps ?? r.laps, r.laps, r.id); assert.equal(new Set(r.cars).size, 3); for (const c of r.cars) assert.equal(info(c).cls, r.ch, `${r.id} ${c}`); if (r.i) assert.ok(r.prize > last); last = r.prize; }
});
test('se empieza con un auto y sin plata; sólo ganar paga', () => {
  const b = box(), s = new Story(b); assert.deepEqual(s.cars, [START]); assert.equal(s.money, 0); assert.equal(s.at.id, '1-1'); for (const p of [2, 3, 4]) assert.equal(s.finish(s.at, p, 9000).prize, 0); assert.equal(s.money, 0); assert.equal(s.wins, 0);
  const w = s.finish(s.at, 1, 5000); assert.ok(w.first && w.prize === 2000 && w.bonus === 400); assert.equal(s.money, 2400); s.advance(); assert.equal(s.at.id, '1-2'); const again = s.finish(RACES[0], 1, 0); assert.equal(again.prize, 1000); assert.ok(!again.first); assert.equal(s.wins, 1); assert.equal(s.finish(RACES[1], 1, 1e9).bonus, 1000);
  const t = new Story(b); assert.equal(t.money, s.money); assert.equal(t.wins, 2);
});
test('comprar: exige clase abierta y plata, y descuenta el precio', () => {
  const b = box({ historia: { v: 1, money: 30000, cars: [START], car: START, won: [] } }), s = new Story(b); assert.equal(s.status('s15'), 'cerrado'); assert.equal(s.buy('s15'), false); assert.equal(s.status('satsuma'), 'venta'); assert.ok(s.buy('satsuma')); assert.equal(s.money, 26000); assert.equal(s.car, 'satsuma'); assert.equal(s.buy('satsuma'), false);
  for (let i = 0; i < 4; i++) { assert.equal(s.status('s15'), 'cerrado'); assert.equal(s.finish(RACES[i], 1, 0).chapter, i === 3); } assert.equal(s.level, 1); assert.equal(s.status('s15'), 'venta'); assert.equal(s.status('lp700'), 'cerrado'); assert.ok(s.buy('s15')); assert.ok(!s.fits('s15', RACES[0]) && s.fits('s15', RACES[4]) && s.fits(START, RACES[19])); assert.equal(s.use('lp700'), false);
  assert.equal(b.d.car, undefined); assert.equal(b.d.cityCar, undefined); // el auto de los otros modos no se toca
});
test('ganar cada capítulo alcanza para un auto de la clase que se abre', () => { for (let k = 0; k < 4; k++) assert.ok(CHAPTERS[k].races.reduce((s, r) => s + r.prize, 0) >= inClass(k + 1)[0].price, `capítulo ${k + 1}`); });
test('una partida guardada dañada no rompe el juego', () => {
  for (const d of [null, 5, {}, { v: 1, cars: 'x', won: [] }, { v: 1, cars: ['nada'], won: ['3-1'], money: 'mucho', car: 'lp700' }, { v: 1, cars: [], won: ['1-1', '1-3'], money: -5 }]) { const s = new Story(box({ historia: d })); assert.ok(s.cars.includes(START) && s.owns(s.car) && s.money === 0 && s.wins <= 1); }
  const s = new Story(box()); RACES.forEach((r) => s.finish(r, 1, 0)); assert.ok(s.done && s.next === null && s.level === 4); s.advance(); assert.equal(new Story(s.store).at.id, '5-4'); s.restart(); assert.deepEqual([s.money, s.wins, s.cars.length, s.at.id], [0, 0, 1, '1-1']);
});
// Dificultad: un piloto parejo gana la primera con el auto inicial; el jefe final exige mejorar
const M = new Map(), map = (id) => { if (!M.has(id)) { const T = TRACKS.find((t) => t.id === id), b = zlib.gunzipSync(fs.readFileSync(new URL(`../public/tracks/${id}.map.bin`, import.meta.url))); M.set(id, new TrackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), T.line)); } return M.get(id); };
const lap = (r, id, skill, pace) => { const m = map(r.track), b = new Bot(info(id).spec, m, skill, r.laps, 'x', pace); b.place(m.nearest(...m.line[0]), 0); let t = 0; while (!b.finish && t < 330) { b.step(true, t, 0); t += STEP; } return b.finish; };
test('rivales: terminan siempre y la dificultad sube', () => {
  const time = (r) => Math.min(...r.cars.map((c, k) => { const f = lap(r, c, r.skill + (r.boss ? [.04, -.02, -.05] : [.03, 0, -.05])[k], r.pace); assert.ok(f > 60, `${r.id} ${c} no terminó`); return f; }));
  const a = RACES[0], z = RACES[19]; assert.ok(lap(a, START, 1.02, 33) < time(a), 'la primera se puede ganar'); assert.ok(lap(z, START, 1.02, 33) > time(z) * 1.1, 'el final exige un auto mejor');
});
test('cada carrera tiene su escena, con voz grabada y subtítulo', () => {
  const V = JSON.parse(fs.readFileSync(new URL('../src/voces.json', import.meta.url))); for (const r of RACES) { assert.ok(V[r.n ? r.id : 'prologo']?.length, r.id); if (r.boss && r.n < 19) assert.ok(V[r.id + 'b']?.length, r.id); }
  for (const k of ['salida', 'primero', 'pasaron', 'drift', 'golpe', 'ultima', 'gana', 'pierde']) assert.ok(V['r-' + k]); for (const l of Object.values(V).flat()) { assert.ok(l.t && !/[\[\]]/.test(l.t) && l.d > 1); assert.ok(fs.existsSync(new URL(`../public/voces/${l.f}.mp3`, import.meta.url)), l.f); }
});
