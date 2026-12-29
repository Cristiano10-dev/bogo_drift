import test from 'node:test';
import assert from 'node:assert/strict';
import { Ranking } from '../src/ranking.js';
import { cleanName } from '../src/net.js';
const mem = (d = {}) => ({ d, get: (k, v) => k in d ? structuredClone(d[k]) : v, set: (k, v) => { d[k] = structuredClone(v); } }), id = (n) => String(n).padStart(12, '0');
test('gana puestos, se guarda y sobrevive a recargar', () => { const s = mem(), r = new Ranking(s, cleanName, id(1)); r.result(true, 'Ana'); r.result(true, 'Ana'); r.result(false, 'Ana'); const b = new Ranking(s, cleanName, id(9)); assert.equal(b.me, id(1)); assert.deepEqual(b.row, [id(1), 'Ana', 2, 1]); assert.equal(b.place(), 1); });
test('las copias quedan iguales sin importar el orden ni las repeticiones', () => {
  const A = new Ranking(mem(), cleanName, id(1)), B = new Ranking(mem(), cleanName, id(2)), C = new Ranking(mem(), cleanName, id(3)); for (let i = 0; i < 5; i++) A.result(true, 'Ana'); B.result(true, 'Beto'); C.result(false, 'Caro'); const old = A.pack(30); A.result(true, 'Ana');
  C.merge(B.pack(30)); B.merge(A.pack(30)); B.merge(old); C.merge(B.pack(30)); A.merge(C.pack(30)); A.merge(old); B.merge(C.pack(30)); for (const r of [A, B, C]) assert.deepEqual(r.pack(9), [[id(1), 'Ana', 6, 0], [id(2), 'Beto', 1, 0], [id(3), 'Caro', 0, 1]]); assert.equal(A.merge(B.pack(30)), false);
});
test('ignora filas mal formadas, limpia apodos y no deja que otros cambien mi nombre', () => {
  const r = new Ranking(mem(), cleanName, id(1)); r.result(true, 'Ana'); for (const x of [null, 5, [null], [['x', 'a', 1, 1]], [[id(4), 'a', -1, 0]], [[id(4), 'a', 1.5, 0]], [[id(4), 'a', 1e9, 0]], [[id(4), 'a', 1]]]) r.merge(x); assert.equal(r.rows.size, 1);
  r.merge([[id(1), 'Otro', 3, 0], [id(5), '<img src=x>', 2, 0]]); assert.equal(r.mine.n, 'Ana'); assert.equal(r.mine.w, 3); assert.ok(!/[<>=]/.test(r.top()[1].n));
  r.merge(Array.from({ length: 900 }, (_, i) => [String(i).padStart(12, 'a'), 'x', 50, 0])); r.merge(Array.from({ length: 200 }, (_, i) => [String(i).padStart(12, 'b'), 'x', 40, 0])); assert.ok(r.rows.size <= 231); assert.ok(r.rows.has(id(1)));
});
