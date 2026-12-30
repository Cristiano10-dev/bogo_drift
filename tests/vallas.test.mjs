import test from 'node:test';
import assert from 'node:assert/strict';
import { CityMap } from '../src/city.js';
import { vallas, enRuta, postes, ANCHO } from '../src/vallas.js';
for (const id of ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai']) test(`${id}: vallas fuera de la calle y sin tapar nada`, () => {
  const m = new CityMap(id), L = vallas(id); assert.ok(L.length >= 6); for (const v of L) { for (const p of postes(v)) assert.ok(m.vias.edge(p.x, p.z) > 1.4 && m.vias.river(p.x, p.z) > 1.5, `${v.x} ${v.z}`); for (const s of m.stations) assert.ok(Math.hypot(s.x - v.x, s.z - v.z) > 30); for (const u of [-1, 0, 1]) { const x = v.x + Math.cos(v.yaw) * u * ANCHO / 2, z = v.z - Math.sin(v.yaw) * u * ANCHO / 2; assert.ok(!m.vias.over(x, z).some((d) => d.d < d.v.half + 2)); } assert.ok(m.vias.edge(v.x, v.z) < 14); }
});
for (const id of ['linea', 'mar', 'desierto']) test(`${id}: vallas detrás de la baranda`, () => { const m = new CityMap(id); for (const v of enRuta(m.hill)) for (const p of postes(v)) assert.ok(m.hill.room(p.x, p.z) < -.5, `${m.hill.room(p.x, p.z)}`); });
