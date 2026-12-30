import test from 'node:test';
import assert from 'node:assert/strict';
import { inclinacion, direccion, Ladeo, SENS, esCelular } from '../src/ladeo.js';
import { Car, STEP } from '../src/physics.js';
import { ROAD } from '../src/map.js';
import { CARS } from '../src/data.js';
const near = (a, b, e = .01) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`), flat = { height: () => 0, dist: () => 99, surface: () => ROAD };
// Matriz del estándar (Z-X'-Y''): se arma una postura real y se sacan beta y gamma como los daría el celular
const postura = (alza, lado, giro) => { // alza: cuánto se levanta la pantalla hacia la cara; lado: giro de timón, derecha +
  const r = Math.PI / 180, a = alza * r, l = -lado * r, g = giro * r, mul = (A, B) => A.map((_, i) => B[0].map((_, j) => A[i].reduce((s, v, k) => s + v * B[k][j], 0))), X = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], Z = (t) => [[Math.cos(t), -Math.sin(t), 0], [Math.sin(t), Math.cos(t), 0], [0, 0, 1]], R = mul(mul(X, Z(l)), Z(g)), u = R[2]; // tercera fila: «arriba» visto desde el celular
  return [Math.asin(u[1]) / r, Math.atan2(-u[0], u[2]) / r]; };
test('ladear a la derecha da derecha, en las dos formas de poner el celular en horizontal', () => { for (const giro of [90, 270]) for (const alza of [30, 60, 90]) for (const lado of [-20, -8, 0, 8, 20]) { const [b, g] = postura(alza, lado, giro), v = inclinacion(b, g, giro), real = Math.asin(Math.sin(lado * Math.PI / 180) * Math.sin(alza * Math.PI / 180)) * 180 / Math.PI; near(v, real); if (lado) assert.equal(Math.sign(direccion(v, 23)), v > 2 ? -1 : v < -2 ? 1 : 0); } assert.equal(inclinacion(null, 3, 90), null); });
test('recto queda quieto y a tope gira todo', () => { for (const t of Object.values(SENS)) { assert.equal(direccion(1.5, t), 0); near(direccion(t, t), -1); near(direccion(-t * 2, t), 1); let p = 0; for (let g = 2; g <= t; g += .5) { const v = -direccion(g, t); assert.ok(v >= p); p = v; } } });
test('centrar toma la postura cómoda de cada quien', () => { const l = new Ladeo(); for (let i = 0; i < 40; i++) l.mide(...postura(60, 9, 90), 90); assert.ok(l.dir < 0); l.centra(); l.mide(...postura(60, 9, 90), 90); near(l.dir, 0); });
test('apagado o sin sensor no toca los mandos', () => { const l = new Ladeo(), c = { steer: 0, throttle: 1, brake: 0, hand: 0 }; assert.equal(l.aplica(c, {}, .01), c); l.on = true; assert.equal(l.aplica(c, {}, .01), c); });
for (const id of ['ae86', 'mx5', 'r34', 'charger', 'civicr', 'svj']) for (const s of [1, -1]) test(`${id}: ladear a la ${s > 0 ? 'derecha' : 'izquierda'} con gas inicia y sostiene el drift hacia ese lado`, () => {
  const car = new Car(CARS.find((c) => c.id === id), flat), l = new Ladeo(); l.on = true; let on = 0, max = 0; const go = (seg, lado) => { for (let i = 0; i < seg / STEP; i++) { if (i % 2 === 0) l.mide(...postura(65, lado, 90), 90); car.step(l.aplica({ steer: 0, throttle: 1, brake: 0, hand: 0 }, car, STEP), STEP); if (lado) { const b = Math.abs(car.beta); max = Math.max(max, b); if (b > .19) on += STEP; } } };
  go(4, 0); assert.ok(Math.abs(car.beta) < .03); const y = car.yaw; go(3, s * 25); assert.ok(s * (y - car.yaw) > .8, 'gira hacia donde se ladea'); assert.ok(on > 1.2, `sólo ${on.toFixed(2)} s de drift`); assert.ok(max < 1.9, 'sin trompo'); go(2.5, 0); assert.ok(Math.abs(car.beta) < .15, 'al enderezar se recupera');
});
test('sólo celulares', () => { const w = (c, a, b) => ({ matchMedia: () => ({ matches: c }), screen: { width: a, height: b } }); assert.ok(esCelular(w(true, 390, 844)) && esCelular(w(true, 844, 390))); assert.ok(!esCelular(w(false, 1920, 1080)) && !esCelular(w(true, 820, 1180)) && !esCelular(w(false, 390, 800))); });
import { gira, margenes } from '../src/marco.js';
test('la imagen nunca se mueve respecto al celular, esté como esté la pantalla', () => { for (const fijo of [90, 270]) { for (const a of [0, 180]) { const g = gira(fijo, a, true); assert.ok(g === 90 || g === 270); assert.equal((a + g) % 360, fijo); } assert.equal(gira(fijo, fijo, false), 0); } });
test('los márgenes de la cámara giran con la imagen', () => { assert.deepEqual(margenes([47, 0, 34, 0], 0), [47, 0, 34, 0]); assert.deepEqual(margenes([47, 0, 34, 0], 90), [0, 34, 0, 47]); assert.deepEqual(margenes([47, 0, 34, 0], 270), [0, 47, 0, 34]); });
import { espacio } from '../src/marco.js';
test('el marco nunca se sale de la pantalla del iPhone', () => {
  const S = { sw: 393, sh: 852 }; assert.deepEqual(espacio({ ...S, iw: 393, ih: 793, arriba: 0, app: true }), [393, 793]); assert.deepEqual(espacio({ ...S, iw: 393, ih: 852, arriba: 0, app: true }), [393, 793]); assert.deepEqual(espacio({ ...S, iw: 393, ih: 793, arriba: 59, app: true }), [393, 852]); assert.deepEqual(espacio({ ...S, iw: 393, ih: 660, arriba: 0, app: false }), [393, 660]); assert.deepEqual(espacio({ ...S, iw: 852, ih: 393, arriba: 0, app: true }), [852, 393]); assert.deepEqual(espacio({ sw: 375, sh: 667, iw: 375, ih: 647, arriba: 0, app: true }), [375, 647]);
});
