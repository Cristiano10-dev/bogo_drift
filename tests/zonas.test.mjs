import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CityMap } from '../src/city.js';
import { zonas, palos, dentro, Pasada, Marcas, MAXIMO, estrellas } from '../src/zonas.js';
const store = () => { const m = new Map(); return { get: (k, d) => m.has(k) ? JSON.parse(m.get(k)) : d, set: (k, v) => m.set(k, JSON.stringify(v)) }; }, id = (n) => String(n).padStart(12, '0'), IDS = ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai'];
const load = (i) => new CityMap(i, JSON.parse(fs.readFileSync(new URL(`../public/planos/${i}.json`, import.meta.url)))), MAPS = Object.fromEntries(IDS.map((i) => [i, load(i)]));
for (const c of IDS) test(`${c}: cinco zonas despejadas y con avisos fuera de la vía`, () => {
  const m = MAPS[c], Z = zonas(m); assert.equal(Z.length, 5); assert.equal(new Set(Z.map((z) => z.n)).size, 5);
  for (const z of Z) { assert.ok(z.len > 205 && z.len < 250, z.n + z.len); for (const p of z.P) assert.ok(m.dist(p.x, p.z, p.y) > 1.5, `${z.n} ${p.x | 0} ${p.z | 0}`); for (const a of z.aviso) z.alto ? assert.ok(m.hill.room(a.x, a.z) < -.5) : assert.ok(m.vias.edge(a.x, a.z) > 1); for (const q of Z) if (q !== z) assert.ok(Math.hypot(q.c.x - z.c.x, q.c.z - z.c.z) > 180, z.n + '/' + q.n); }
  for (const p of palos(Z)) assert.ok(m.solids.some((s) => s.k === 'zona' && Math.abs(s.x - p.x) < .01)); assert.equal(m.places.filter((p) => p.zona).length, 5);
});
// Recorre una zona a 18 m/s sumando 100 puntos por paso
const pasa = (z, o = {}) => { const r = new Pasada(), dt = .1, P = z.P, L = o.al ? [...P].reverse() : P, a = L[0], b = L[1], pre = Array.from({ length: 6 }, (_, k) => ({ x: a.x + (a.x - b.x) * (6 - k) / 2, z: a.z + (a.z - b.z) * (6 - k) / 2, y: a.y })), e = L.at(-1), f = L.at(-2), post = Array.from({ length: 8 }, (_, k) => ({ x: e.x + (e.x - f.x) * (k + 1), z: e.z + (e.z - f.z) * (k + 1), y: e.y })), E = []; let v = 0; [...pre, ...L, ...post].forEach((p, i) => { v += 100; const ev = r.step(dt, [z], { x: p.x, y: p.y, z: p.z, vivo: v, mult: o.mult ?? 1, fin: o.fin?.(i, () => { v = 0; }) }); if (ev) E.push(ev); }); return E; };
test('se entra por una punta, se sale por la otra y sólo cuenta lo hecho adentro', () => {
  for (const c of IDS) for (const z of zonas(MAPS[c])) for (const al of [0, 1]) { const E = pasa(z, { al }); assert.deepEqual(E.map((e) => e.t), ['entra', 'sale'], `${c} ${z.n}`); assert.ok(E[1].puntos > 4500 && E[1].puntos < 8800, String(E[1].puntos)); }
  const z = zonas(MAPS.bogo)[0]; assert.ok(Math.abs(pasa(z, { mult: 3 })[1].puntos * 3 - pasa(z)[1].puntos) < 5, 'los multiplicadores no dan ventaja');
  const k = pasa(z, { fin: (i, cero) => { if (i === 40) { cero(); return 'choque'; } } })[1].puntos; assert.ok(k < pasa(z)[1].puntos * .6, 'un choque pierde el drift en curso');
});
test('entrar por un lado, salirse o demorarse no cuenta', () => {
  const z = zonas(MAPS.bogo)[2], p = z.P[25], r = new Pasada(); r.step(.1, [z], { x: p.x + 90, y: 0, z: p.z + 90, vivo: 0 }); assert.equal(r.step(.1, [z], { x: p.x, y: 0, z: p.z, vivo: 0 }), null); assert.equal(r.z, null);
  const q = new Pasada(), a = z.P[1], go = (x, zz) => q.step(.5, [z], { x, y: 0, z: zz, vivo: 0 }); go(a.x + 200, a.z + 200); assert.equal(go(a.x, a.z).t, 'entra'); go(p.x, p.z); let e; for (let i = 0; i < 5 && !e; i++) e = go(p.x + 90, p.z + 90); assert.equal(e.t, 'corta'); const w = new Pasada(); w.step(.5, [z], { x: 999, y: 0, z: 999, vivo: 0 }); w.step(.5, [z], { x: a.x, y: 0, z: a.z, vivo: 0 }); let f; for (let i = 0; i < 100 && !f; i++) f = w.step(.5, [z], { x: p.x, y: 0, z: p.z, vivo: 0 }); assert.equal(f.why, 'tiempo'); assert.ok(dentro(z, p.x, 0, p.z)); assert.equal(dentro(z, p.x, 9, p.z), null);
});
test('tablas: gana la marca mayor en cualquier orden, con corona y puesto', () => {
  const s = store(), M = new Marcas(s, (n) => String(n).slice(0, 14), id(1)); let r = M.anota('bogo', 0, 5000, 'Ana'); assert.ok(r.primera && !r.corona && r.puesto === 1); assert.ok(M.merge('bogo', [[id(2), 'Beto', [9000, 0, 0, 0, 100]]])); assert.equal(M.rey('bogo', 0).n, 'Beto'); r = M.anota('bogo', 0, 7000, 'Ana'); assert.ok(r.mejora && !r.corona && r.puesto === 2 && r.de === 2); r = M.anota('bogo', 0, 6000, 'Ana'); assert.ok(!r.mejora); r = M.anota('bogo', 0, 9500, 'Ana'); assert.ok(r.corona && r.rey.n === 'Beto'); r = M.anota('bogo', 0, 9900, 'Ana'); assert.ok(!r.corona && r.mejora);
  assert.ok(!M.merge('bogo', [[id(2), 'Beto', [8000, 0, 0, 0, 100]]])); const N = new Marcas(s, String, id(1)); assert.equal(N.mia('bogo', 0), 9900); assert.deepEqual(N.fila('bogo'), [id(1), 'Ana', [9900, 0, 0, 0, 0]]); assert.equal(N.top('cali', 0).length, 0);
});
test('tablas: la basura de la red no entra y no crecen sin límite', () => {
  const M = new Marcas(store(), String, id(1)); for (const x of [null, 5, 'x', [null], [['x', 'n', [1]]], [[id(3), 'n', 'no']], [[id(3), 'n', [-5, 1.5, NaN, MAXIMO + 1, '9']]], [[id(3), 'n', Array(50).fill(5)]]]) assert.ok(!M.merge('bogo', x)); assert.ok(!M.merge('nada', [[id(3), 'n', [5]]]));
  M.anota('bogo', 1, 10, 'yo'); for (let k = 0; k < 6; k++) M.merge('bogo', Array.from({ length: 100 }, (_, i) => [id(1000 + k * 100 + i), 'p' + i, [100 + i, 0, 0, 0, k === 0 && i === 0 ? 999 : 0]])); assert.ok(M.top('bogo', 0).length <= 145); assert.equal(M.mia('bogo', 1), 10); assert.equal(M.rey('bogo', 4).p, 999); assert.deepEqual([0, 4000, 10000, 20000].map(estrellas), [0, 1, 2, 3]);
});
