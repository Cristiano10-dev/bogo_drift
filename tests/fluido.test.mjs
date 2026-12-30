import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { World } from '../src/world.js';
import { DEFS, CityMap } from '../src/city.js';

// Simula un equipo: `cost(corte, resolución)` da los ms por cuadro; la pantalla redondea hacia arriba a su refresco
function rig(cost, { hz = 60, fixed = false, post = true } = {}) {
  const w = Object.create(World.prototype); Object.assign(w, { post: post ? { cut: 0 } : null, scale: 1, fixed, lv: 0, sizes: 0, moves: [], resize() { this.sizes++; }, thin() {}, onStep(n) { this.moves.push(n); }, onSlow() { this.told = true; } });
  const T = 1000 / hz; w.run = (secs) => { let ms = 0; for (let t = 0; t < secs * 1000; t += ms) { ms = Math.ceil(cost(w.post?.cut ?? 0, w.scale) / T - .01) * T; w.adapt(ms); } return ms; }; return w;
}
test('un equipo potente conserva la máxima calidad', () => { const w = rig(() => 9); w.run(120); assert.equal(w.lv, 0); assert.equal(w.sizes, 0); });
test('un equipo justo llega a 60 cuadros sin subir y bajar en bucle', () => { const w = rig((c, k) => (30 - c * 7) * k * k); const ms = w.run(300); assert.ok(ms < 17, `${ms}`); assert.ok(w.sizes <= 3, `${w.sizes} cambios de tamaño`); assert.ok(w.moves.length <= 6, `${w.moves}`); });
test('si la pantalla va a 30 Hz no se sacrifica la nitidez', () => { const w = rig(() => 9, { hz: 30 }); w.run(120); assert.equal(w.scale, 1); assert.ok(w.post.cut <= 1); });
test('calidad elegida a mano: baja poco', () => { const w = rig((c, k) => 60 * k * k, { fixed: true }); w.run(120); assert.ok(w.scale >= .76); });
for (const id of ['bogo', 'medellin', 'cali', 'tokio', 'losangeles', 'dubai']) test(`${id}: el plano guardado es el vigente y se arma rápido`, () => {
  const txt = fs.readFileSync(new URL(`../public/planos/${id}.json`, import.meta.url), 'utf8'); assert.ok(txt === JSON.stringify(DEFS[id].plan()), `corre: node tools/make-city.mjs ${id}`); const t = performance.now(), m = new CityMap(id, JSON.parse(txt)); assert.ok(performance.now() - t < 120); assert.ok(m.spawns.length === 12 && m.stations.length >= 4);
});
