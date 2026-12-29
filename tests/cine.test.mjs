import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Cine, SHOTS } from '../src/cine.js';
import { CityMap } from '../src/city.js';
import { Nav, point } from '../src/nav.js';
import { TrackMap } from '../src/map.js';
import { TRACKS } from '../src/data.js';
const rng = (s) => () => { s = s * 16807 % 2147483647; return s / 2147483647; };
// Recorre un camino con derrape fingido y mide qué hace la cámara
function film(map, at, secs, v = 16) {
  const cam = new Cine(rng(11)), dt = 1 / 30, used = {}; let cuts = 0, blocked = 0, n = 0, prev = null, under = 0; for (let t = 0; t < secs; t += dt) { const p = at(t * v); if (!p) break; const beta = Math.sin(t * .7) * .7, c = { x: p.x, y: p.y, z: p.z, yaw: p.yaw - beta, beta, speed: v, vf: v * .8 }, r = cam.step(map, c, dt); n++; used[r.shot] = (used[r.shot] ?? 0) + 1; if (r.cut) cuts++; assert.ok([...r.pos, ...r.look, r.fov].every(Number.isFinite)); if (r.pos[1] < map.height(r.pos[0], r.pos[2], r.pos[1] - .2) + .1) under++; if (!cam.clear(map, c, r.pos)) blocked++; assert.ok(Math.hypot(r.pos[0] - c.x, r.pos[2] - c.z) < 60); prev = r; } return { cuts, blocked: blocked / n, under: under / n, used, n };
}
const map = new CityMap(), nav = new Nav(map), GOALS = map.goals, PLACES = map.places;
test('en la ciudad cambia de plano, no se entierra y casi nunca pierde el auto', () => {
  const R = nav.route({ x: -384, y: 0, z: -384 }, GOALS[0]), f = film(map, (s) => s < R.at(-1).s ? point(R, s) : null, 150); assert.ok(f.cuts > 30 && f.cuts < 95, `cortes ${f.cuts}`); assert.ok(f.blocked < .06, `tapada ${f.blocked}`); assert.ok(f.under < .01, `enterrada ${f.under}`); assert.equal(Object.keys(f.used).length, Object.keys(SHOTS).length, JSON.stringify(f.used));
});
test('bajo techo no usa la toma aérea y no atraviesa muros', () => { const e = PLACES.find((p) => p.n === 'Azotea El Dorado'), R = nav.route({ x: -192, y: 0, z: 110 }, e), f = film(map, (s) => s < R.at(-1).s - 90 ? point(R, s) : null, 70, 11); assert.ok(f.n > 500); assert.ok(f.blocked < .12, `tapada ${f.blocked}`); assert.ok(f.under < .02); });
test('sirve en todas las pistas', () => { for (const T of TRACKS) { const b = zlib.gunzipSync(fs.readFileSync(`public/tracks/${T.id}.map.bin`)), m = new TrackMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), T.line), L = m.line, f = film(m, (s) => { const i = Math.floor(s / 2) % L.length, a = L[i], q = L[(i + 1) % L.length]; return { x: a[0], z: a[1], y: m.height(a[0], a[1]), yaw: Math.atan2(q[0] - a[0], q[1] - a[1]) }; }, 60); assert.ok(f.cuts > 10 && f.cuts < 60, `${T.id} cortes ${f.cuts}`); assert.ok(f.blocked < .1, `${T.id} tapada ${f.blocked}`); assert.ok(f.under < .02, `${T.id} enterrada`); } });
