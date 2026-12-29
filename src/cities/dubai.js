// Dubái: rectas enormes, enlaces elevados, la torre más alta, dunas y la subida a Jebel Jais.
import { makeHill, climb, slope, moved } from '../hill.js';
import { builder, FLOOR } from '../plan.js';
import { makeVias } from '../vias.js';

const lim = { x0: -480, x1: 450, z0: -470, z1: 470 }, EDGE = 450 * 1.6 + .2, DX = EDGE - 381;
const hill = makeHill({ edge: EDGE, half: 8.4, y: climb(140), pads: [{ x: 818 + DX, z: 348, r: 34 }], natural: slope(EDGE, [[1020 + DX, 60, 190, 200, 240], [620 + DX, -260, 150, 150, 90]], 136, 210), raw: moved([[352, -60], [384, -60], [425, -60], [470, -76], [497, -120], [500, -185], [505, -245], [535, -280], [566, -250], [566, -185], [562, -115], [565, -48], [596, -14], [627, -46], [628, -112], [627, -180], [630, -248], [661, -282], [692, -250], [692, -182], [690, -112], [690, -42], [692, 28], [723, 62], [754, 30], [756, -32], [758, -95], [774, -152], [800, -192]], DX, 132, -1) });
const C = [-164, -94], oreja = (h) => [[7, -16], [10, -34], [24, -50], [44, -50], [56, -36], [52, -18], [36, -7], [16, -4]].map(([x, z]) => [C[0] + x * h, C[1] + z * h]);
const vias = makeVias({
  rings: [{ n: 'Boulevard de la Torre', x: -12, z: 0, r: 44, w: 14 }, { n: 'Glorieta del Reloj', x: 112, z: 92, r: 30, w: 15 }, { n: 'Glorieta de Meydan', x: 228, z: 318, r: 35, w: 17 }, { n: 'Glorieta de la Marina', x: -384, z: -322, r: 27, w: 14 }],
  streets: [
    { n: 'Sheikh Zayed Road', w: 30, mid: 1, p: [[-306, -470], [-268, -325], [-220, -205], [-164, -94], [-112, 40], [-88, 104], [-68, 230], [-88, 350], [-62, 470]] }, { n: 'Jumeirah Beach Road', w: 14, p: [[-400, -470], [-384, -322], [-346, -180], [-310, -78], [-274, 100], [-262, 250], [-286, 360], [-270, 470]] }, { n: 'Al Khail Road', w: 23, mid: 1, p: [[-62, -470], [2, -325], [40, -200], [72, -92], [112, 92], [104, 210], [126, 306], [122, 470]] },
    { n: 'Emirates Road', w: 18, p: [[300, -470], [332, -318], [308, -190], [330, -90], [326, 104], [348, 200], [342, 292], [320, 470]] }, { n: 'Financial Centre Road', w: 19, p: [[-310, -78], [-164, -94], [-50, -86], [72, -92], [200, -104], [330, -90]] }, { n: 'Hessa Street', w: 16, p: [[-384, -322], [-268, -325], [-130, -300], [2, -325], [170, -305], [332, -318]] },
    { n: 'Al Safa Street', w: 16, p: [[-274, 100], [-180, 122], [-88, 104], [10, 84], [112, 92], [220, 116], [326, 104], [400, 120], [450, 120]] }, { n: 'Meydan Road', w: 15, p: [[-72, 260], [20, 304], [126, 306], [228, 318], [342, 292]] }, { n: 'Happiness Street', w: 12, p: [[-12, -88], [-12, 0], [-14, 88]] }, { n: 'Camino del Desierto', w: 11, p: [[-286, 360], [-180, 372], [-88, 350]] },
  ],
  bridges: [{ n: 'Enlace Trade Centre', on: 'Sheikh Zayed Road', at: C, top: 76, w: 14 }, { n: 'Enlace de Hessa', on: 'Sheikh Zayed Road', at: [-268, -325], top: 30, run: 52, w: 14 }, { n: 'Puente de Al Khail', on: 'Al Khail Road', at: [2, -325], top: 30, w: 12 }],
  ramps: [{ n: 'Rampa del Trade Centre', p: oreja(1), y: [6.4, 0], w: 9 }, { n: 'Rampa de Satwa', p: oreja(-1), y: [6.4, 0], w: 9 }],
});
const BARRIO = [['Marina', -330, -400, 'torre'], ['Jumeirah', -330, 60, 'villa'], ['Umm Suqeim', -300, -190, 'villa'], ['Business Bay', -60, -170, 'torre'], ['Downtown', -20, 0, 'torre'], ['Al Quoz', 130, -200, 'bajo'], ['Trade Centre', -140, 30, 'torre'], ['Deira', 210, 30, 'medio'], ['Nad Al Sheba', 230, 210, 'arena'], ['Al Barsha', -130, -390, 'medio'], ['Meydan', 40, 390, 'villa'], ['Al Wasl', -180, 220, 'villa'], ['Silicon Oasis', 200, -400, 'medio'], ['Mirdif', 390, -200, 'villa'], ['Al Awir', 390, 320, 'villa']];
const barrio = (x, z) => BARRIO.reduce((a, b) => Math.hypot(b[1] - x, b[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? b : a);
function plan() {
  const b = builder(971, [], { lim, vias }), { P, R, box, cyl, kick, garage, limits, park, meet, put, crowd, rows, curb, fits, lampsVia, piers, islands, keep, pick } = b;
  garage({ name: 'Mall de Dubái', x: 14, z: 190, w: 90, d: 56, n: 3, rows: [-9, 9], look: 'gris' }); garage({ name: 'Parqueo Al Quoz', x: 192, z: -204, w: 104, d: 66, n: 4, rows: [-15, 0, 15], look: 'ladrillo' });
  limits(hill); keep.push([-480, -470, -412, 470], [150, 142, 316, 268], [140, -72, 306, 78]);
  islands({ 'Glorieta del Reloj': { k: 'reloj', r: 4, h: 15 }, 'Glorieta de Meydan': { k: 'fuente', r: 6, h: 1.2 }, 'Glorieta de la Marina': { k: 'arcos', r: 3, h: 14 } });
  { const p = park('Playa de Jumeirah', -479, -469, -418, 469); p.sand = 1; const q = park('Dunas de Nad Al Sheba', 152, 144, 314, 266); q.sand = 1; } for (const [x, z, a, d] of [[190, 180, 'x', 1], [270, 200, 'x', -1], [230, 236, 'z', 1], [180, 240, 'z', -1], [290, 160, 'z', 1]]) kick(x, z, 13, 14, 2.2, a, d);
  cyl(-12, 0, 13, 0, 420, 'burj'); cyl(-438, -150, 13, 0, 190, 'vela'); for (const s of [-1, 1]) box(224 + s * 26, 4, 5, 5, 0, 118, 'marco', { s: s }); // el gran marco
  // Explanada de drift junto al marco
  P.paths.push({ t: 'rect', x0: 150, z0: -70, x1: 298, z1: 74 });
  for (const [u, v, r] of [[-52, -44, 5], [-10, -40, 5], [40, -38, 6], [-48, 42, 6], [54, 44, 5], [0, 40, 5]]) cyl(224 + u, 4 + v, r, 0, 1.1, 'llantas'); box(224, -66, 40, 4.5, 0, 5, 'grada', { face: 1 });
  piers();
  const COL = ['#efe2c8', '#e2cda6', '#f6f0e2', '#d9b98c', '#e8d6bd'], villa = () => ({ hx: 11 + R() * 4, hz: 9 + R() * 3, h: 6 + R() * 2.6, k: 'villa', o: { c: pick(COL) } }), T = (hx, hz, h, k) => ({ hx, hz, h, k });
  rows((x, z, v) => { const t = barrio(x, z)[3], u = R(); if (v.n === 'Sheikh Zayed Road' && Math.abs(z) < 420) return T(13 + R() * 6, 13 + R() * 4, 80 + R() * 150, u < .85 ? 'f_vidrio' : 'f_gris'); if (t === 'torre') return T(13 + R() * 6, 12 + R() * 4, 60 + R() * 120, u < .8 ? 'f_vidrio' : 'f_gris'); if (t === 'villa') return u < .85 ? villa() : T(14, 11, 12 + R() * 8, 'f_gris'); if (t === 'arena') return null; if (t === 'bajo') return T(18 + R() * 10, 13, 9 + R() * 6, 'f_gris'); return T(14 + R() * 8, 12, 14 + R() * 34, u < .6 ? 'f_gris' : 'f_vidrio'); }, { every: .82 });
  for (let i = 0, n = 0; i < 2200 && n < 80; i++) { const x = lim.x0 + 80 + R() * 830, z = lim.z0 + 20 + R() * 900, q = vias.street(x * 1.6, z * 1.6); if (q && q.d / 1.6 < 34) continue; const a = (q ? q.v.path[q.i].yaw : 0) + Math.PI / 2, t = barrio(x, z)[3], hx = 12, hz = 10; if (!fits(x, z, hx, hz, a, 6, 6)) continue; t === 'torre' || t === 'medio' ? box(x, z, hx, hz, 0, 40 + R() * 100, 'f_vidrio', { a, det: 2 }) : box(x, z, hx, hz, 0, 6 + R() * 3, 'villa', { a, c: pick(COL) }); n++; }
  for (const v of vias.streets) if (!v.ring) for (let s = 14; s < v.len; s += 30) for (const o of [-1, 1]) { const q = v.path.find((p) => p.s >= s); if (!q) continue; const w = o * (v.half + 3), x = (q.x + Math.cos(q.yaw) * w) / 1.6, z = (q.z - Math.sin(q.yaw) * w) / 1.6; if (!fits(x, z, .5, .5, 0, .8, 1.6)) continue; P.trees.push({ x, z, s: .85 + R() * .4, r: R() * 6.3, k: 1 }); cyl(x, z, .35, 0, 4, null, { fix: 1 }); }
  meet(224, 4, 15, 14); curb({ autos: 120, verdes: 0 }); lampsVia(28);
  put({ x2: [[224, 34], [-12, 44], [228, 283], [14, 190, 3], [192, -204, 4], [-384, -295]], x3: [[230, 210], [160, -190, 4]], turbo: [[-220, -205], [-68, 230], [-290, -410], [-88, 390], [40, -200], [330, 0], [308, -190], [20, 304], [-200, 122]], escudo: [[199, -197, 1], [21, 197, 1], [112, 62], [-346, -180], [326, 200], [-50, -86]], puntos: [[-440, 0], [-440, 200], [300, 240], [-180, 372], [122, 420], [170, -305], [-262, 250], [250, -100], [-44, -30]] });
  crowd(224, -54, 38, 2, 40, 0); crowd(-12, 26, 18, 5, 40, 0); crowd(-404, -150, 4, 24, 26, Math.PI / 2); crowd(140, 200, 3, 26, 24, Math.PI / 2);
  return P;
}
export default {
  id: 'dubai', name: 'Dubái', roads: [], vias, lim, hill, plan, sea: 1, tierra: [2.7, 1.25, 1.35], seco: 1, hillName: 'Subida a Jebel Jais', viewName: 'Mirador de Jebel Jais',
  tiendas: ['SHAWARMA', 'GOLD SOUK', 'TYRE CENTER', 'KARAK CHAI', 'PHARMACY', 'PERFUMES'],
  portals: [{ to: 'losangeles', link: 'desierto', end: 1, x: 122, z: 458, yaw: Math.PI }, { to: 'bogo', link: 'oriente', end: 0, x: -306, z: -458, yaw: .24 }],
  places: [{ n: 'Mirador de Jebel Jais', view: 1, big: 1 }, { n: 'Gran torre', x: -12, z: 44, big: 1 }, { n: 'El Marco: pista de drift', x: 224, z: 20, big: 1 }, { n: 'Dunas', x: 230, z: 210, big: 1 }, { n: 'Glorieta del Reloj', x: 112, z: 62, big: 1 }, { n: 'Glorieta de Meydan', x: 228, z: 353, big: 1 }, { n: 'Marina', x: -384, z: -349, big: 1 }, { n: 'Playa de Jumeirah', x: -440, z: -90, big: 1 }, { n: 'Enlace Trade Centre', x: -230, z: -88 }, { n: 'Mall de Dubái', x: 14, z: 150 }, { n: 'Azotea del mall', x: 41, z: 190, y: FLOOR * 3 }, { n: 'Azotea Al Quoz', x: 164, z: -204, y: FLOOR * 4 }, { n: 'Emirates Road', x: 332, z: -318 }],
  goals: [{ n: 'Mirador de Jebel Jais', view: 1 }, { n: 'Gran torre', x: -12, z: 44 }, { n: 'Glorieta de Meydan', x: 228, z: 353 }, { n: 'Marina', x: -384, z: -349 }, { n: 'El Marco: pista de drift', x: 224, z: 20 }, { n: 'Azotea Al Quoz', x: 164, z: -204, y: FLOOR * 4 }, { n: 'Playa de Jumeirah', x: -440, z: -90 }, { n: 'Dunas', x: 230, z: 210 }],
  zone: (x, z) => barrio(x, z)[0],
};
