import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CityMap } from '../src/city.js';
import { CLIPS } from '../src/people.js';
import { code, parse, list, homes, HOMES, FACES, INKS, INKN, MOVES } from '../src/donantes.js';

test('el código va y vuelve, y se descarta lo que no sirve', () => {
  const d = { city: 'cali', face: 3, ink: 5, move: 1, name: 'Ana María' }; assert.equal(code(d), 'BOGO-cali-3-5-1-Ana María'); assert.deepEqual(parse(code(d)), d); assert.equal(parse('BOGO-cali-3-5-1-<b>Ana</b>').name, 'bAnab'); assert.equal(parse('BOGO-cali-3-5-1-Ana-Lu').name, 'Ana-Lu');
  for (const x of ['', 'hola', 'BOGO-paris-1-1-1-Ana', 'BOGO-cali-99-1-1-Ana', 'BOGO-cali-1-99-1-Ana', 'BOGO-cali-1-1-9-Ana', 'BOGO-cali-1-1-1-<<>>']) assert.equal(parse(x), null, x);
  assert.equal(list('# BOGO-cali-1-1-1-No\n\nBOGO-cali-1-1-1-Sí\r\nbasura\n  bogo-tokio-0-0-0-Leo  ').length, 2); assert.equal(INKS.length, INKN.length); for (const [c] of MOVES) assert.ok(CLIPS.includes(c)); assert.ok(FACES.every((f) => f >= 0 && f < 12 && f !== 5));
});
test('toda línea de la lista publicada es válida', () => { const T = fs.readFileSync(new URL('../public/donantes.txt', import.meta.url), 'utf8'); for (const l of T.split('\n')) if (l.trim() && !l.startsWith('#')) assert.ok(parse(l), l); });
for (const [id] of HOMES) test(`${id}: caben muchas personas sin tapar calles ni puestos`, () => {
  const m = new CityMap(id), L = Array.from({ length: 150 }, (_, i) => ({ city: id, face: i % 11, ink: i % 11, move: i % 6, name: 'P' + i })), H = homes(m, L); assert.equal(H.length, 150); assert.equal(homes(m, L.map((d) => ({ ...d, city: 'otra' }))).length, 0);
  for (const h of H) { assert.ok(m.dist(h.x, h.z, 0) > .6 && m.vias.edge(h.x, h.z) > .8, `${h.x} ${h.z}`); for (const s of m.stations) for (const [a, b] of s.bays) assert.ok(Math.hypot(a - h.x, b - h.z) > 3.3); }
  const first = homes(m, L.slice(0, 1))[0]; assert.ok(m.stations.some((s) => Math.hypot(s.x - first.x, s.z - first.z) < 12));
});
