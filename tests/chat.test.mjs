import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, Chat, Pace, MAX, FRASES } from '../src/chat.js';
const store = () => { const m = new Map(); return { get: (k, d) => m.get(k) ?? d, set: (k, v) => m.set(k, v) }; };
test('textos normales quedan igual', () => { for (const t of [...FRASES, 'Vamos a Cali', '¿Quién está en la 80?', 'mi nombre es Ana María', 'computador nuevo', 'Dispute the race', 'El Peñón, 2 vueltas', 'es un perrazo', 'vergara', 'nos vemos a las 8:30']) assert.equal(clean(t), t); });
test('se tapan insultos, enlaces y teléfonos', () => { for (const t of ['hijueputa', 'HIJUEPUTAAA', 'h1ju3put4', 'malparido', 'gonorrea', 'p.u.t.a', 'mierdaaa', 'fuck']) assert.match(clean(t), /^•+$/, t); assert.equal(clean('entra a https://malo.xyz/a?b=1 ya'), 'entra a [enlace] ya'); assert.equal(clean('mira malo.com'), 'mira [enlace]'); assert.doesNotMatch(clean('llámame 300 123 45 67'), /\d/); assert.doesNotMatch(clean('ana@correo.com'), /@/); });
test('largo, repeticiones, mayúsculas y caracteres raros', () => { assert.ok([...clean('hola que tal '.repeat(40))].length <= MAX); assert.equal(clean('jajaaaaaaaa'), 'jajaaa'); assert.equal(clean('TODOS VENGAN A CALI'), 'Todos vengan a cali'); assert.equal(clean('a\u0000\u202Eb\nc'), 'a b c'); assert.equal(clean('   '), ''); assert.equal(clean(null), ''); assert.equal(clean('<b>hola</b>'), '<b>hola</b>'); });
test('no se puede inundar el chat', () => { const p = new Pace(); let n = 0; for (let t = 0; t < 15000; t += 100) if (p.ok(t)) n++; assert.equal(n, 5); assert.ok(p.ok(17000)); });
test('recibir: sin repetidos, sin silenciados y sin basura', () => {
  const s = store(), c = new Chat(s), a = { id: 'c1', pid: 'aa' }; assert.equal(c.heard(a, 'hola', 1, 0), 'hola'); assert.equal(c.heard(a, 'hola', 1, 5000), null); assert.equal(c.heard(a, 'dos', 2, 5000), 'dos'); for (const x of [null, 5, {}, 'x'.repeat(500)]) assert.equal(c.heard(a, x, 9, 9000), null); assert.equal(c.heard(null, 'hola', 1, 0), null); assert.equal(c.heard(a, 'hola', 'x', 0), null);
  c.silence(a); assert.equal(c.heard({ id: 'c9', pid: 'aa' }, 'volví', 1, 20000), null); assert.equal(new Chat(s).heard({ id: 'c9', pid: 'aa' }, 'volví', 1, 20000), null); c.free(); assert.equal(c.heard({ id: 'c9', pid: 'aa' }, 'volví', 3, 40000), 'volví'); c.toggle(false); assert.equal(c.heard(a, 'hola', 50, 90000), null);
});
