// Los Ángeles: autopistas en varios niveles, el río de concreto, Long Beach (cuna del drift en América) y Mulholland Drive.
import { makeHill, climb, slope, moved } from '../hill.js';
import { builder, FLOOR } from '../plan.js';
import { makeVias } from '../vias.js';

const lim = { x0: -470, x1: 430, z0: -470, z1: 470 }, EDGE = 430 * 1.6 + .2, DX = EDGE - 381;
// Curvas largas por el filo de la montaña, sin horquillas
const hill = makeHill({ edge: EDGE, half: 9.5, y: climb(116), pads: [{ x: 830 + DX, z: 412, r: 34 }], natural: slope(EDGE, [[640 + DX, -190, 90, 110, 80], [700 + DX, -430, 130, 130, 70]], 116, 170), raw: moved([[352, 192], [384, 192], [425, 196], [470, 225], [488, 280], [478, 340], [498, 400], [555, 432], [612, 408], [628, 350], [606, 290], [602, 230], [628, 170], [622, 105], [596, 45], [612, -20], [660, -66], [720, -54], [750, 0], [740, 60], [714, 115], [720, 175], [756, 225], [760, 290], [738, 345], [760, 396], [812, 410]], DX) });
const C = [94, 114], oreja = (h, m) => [[7, -16], [10, -34], [24, -50], [44, -50], [57, -36], [54, -21], [38, -12], [18, -10]].map(([x, z]) => [C[0] + x * h, C[1] + z * m]);
const vias = makeVias({
  rings: [{ n: 'Traffic Circle de Long Beach', x: 246, z: 385, r: 35, w: 17 }, { n: 'Glorieta del muelle', x: -380, z: 0, r: 28, w: 14 }],
  streets: [
    { n: 'Harbor Freeway 110', w: 27, mid: 1, p: [[60, -470], [78, -330], [96, -205], [112, -80], [94, 114], [104, 260], [122, 392], [130, 470]] }, { n: 'Santa Monica Freeway 10', w: 27, mid: 1, p: [[-362, 138], [-250, 112], [-100, 124], [94, 114], [240, 126], [330, 116], [430, 120]] },
    { n: 'Pacific Coast Highway', w: 17, p: [[-376, -470], [-396, -310], [-366, -165], [-380, 0], [-362, 138], [-344, 290], [-352, 385], [-362, 470]] }, { n: 'Sunset Boulevard', w: 16, p: [[-366, -165], [-290, -206], [-196, -188], [-100, -232], [96, -205], [232, -160]] }, { n: 'Hollywood Boulevard', w: 14, p: [[-394, -320], [-262, -300], [-120, -330], [78, -330], [238, -312], [420, -290]] },
    { n: 'Wilshire Boulevard', w: 17, p: [[-380, 0], [-280, -32], [-196, -20], [-40, -52], [106, -30], [180, -4], [236, 10]] }, { n: 'Crenshaw Boulevard', w: 13, p: [[-196, -188], [-184, -80], [-200, 20], [-186, 118], [-200, 250], [-186, 392]] }, { n: 'Shoreline Drive', w: 17, p: [[-352, 385], [-186, 392], [-40, 372], [122, 392], [246, 385], [340, 372], [418, 392]] },
    { n: 'Alameda Street', w: 13, p: [[226, -470], [238, -312], [232, -160], [236, 10], [240, 126], [252, 250], [246, 385], [252, 470]] }, { n: 'La Brea', w: 11, p: [[-120, -330], [-100, -232], [-70, -140], [-40, -52], [-60, 40], [-46, 121]] }, { n: 'Slauson Avenue', w: 12, p: [[-200, 250], [-60, 262], [103, 250], [252, 250], [330, 262], [404, 240]] },
  ],
  bridges: [{ n: 'Cuatro Niveles', on: 'Harbor Freeway 110', at: C, top: 78 }, { n: 'Paso de Crenshaw', on: 'Santa Monica Freeway 10', at: [-186, 118], top: 30, w: 13 }, { n: 'Paso de Sunset', on: 'Harbor Freeway 110', at: [96, -205], top: 34, w: 13 }],
  ramps: [[1, 1], [-1, -1], [1, -1], [-1, 1]].map(([h, m], i) => ({ n: `Rampa ${i + 1} de los Cuatro Niveles`, p: oreja(h, m), y: [6.4, 0], w: 9 })),
});
const BARRIO = [['Malibú', -430, -400, 'casa'], ['Santa Mónica', -330, 60, 'medio'], ['Venice', -300, 210, 'casa'], ['Beverly Hills', -280, -110, 'casa'], ['Hollywood', -100, -380, 'medio'], ['Koreatown', -100, -130, 'medio'], ['Downtown', 170, 40, 'vidrio'], ['Echo Park', 160, -250, 'casa'], ['Arts District', 290, -60, 'bajo'], ['South Central', -60, 220, 'casa'], ['Boyle Heights', 340, 190, 'casa'], ['Long Beach', 60, 430, 'medio'], ['Puerto de Long Beach', -270, 330, 'bajo'], ['Pasadena', 330, -400, 'casa']];
const barrio = (x, z) => BARRIO.reduce((a, b) => Math.hypot(b[1] - x, b[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? b : a);
function plan() {
  const b = builder(90210, [], { lim, vias }), { P, R, box, cyl, deck, kick, garage, limits, park, meet, put, crowd, arena, rows, curb, fits, lampsVia, piers, islands, keep, pick } = b;
  garage({ name: 'Beverly Center', x: -282, z: -110, w: 90, d: 56, n: 3, rows: [-9, 9], look: 'ladrillo' }); garage({ name: 'Parqueo de South Central', x: -118, z: 192, w: 104, d: 66, n: 4, rows: [-15, 0, 15], look: 'gris' });
  limits(hill); keep.push([-332, 166, -212, 366], [286, -262, 372, 84], [-470, -470, -404, 470]);
  islands({ 'Traffic Circle de Long Beach': { k: 'fuente', r: 6, h: 1.2 }, 'Glorieta del muelle': { k: 'arcos', r: 3, h: 14 } });
  // Playa, muelle y rueda de la fortuna
  { const p = park('Playa de Santa Mónica', -469, -469, -410, 469); p.sand = 1; } cyl(-440, 40, 4, 0, 5, 'rueda'); for (let z = -440; z < 460; z += 46) if (Math.abs(z - 40) > 40) box(-440 + R() * 12, z, 2.2, 2.2, 0, 5.4, 'salvavidas', { fix: 1, c: pick(['#e8423a', '#2f7fd6', '#f2b632']) }); kick(-438, -120, 10, 10, 2, 'z', 1); kick(-438, 180, 10, 10, 2, 'z', -1);
  // Río de Los Ángeles: canal de concreto con taludes para subirse de lado
  { const x = 330, z0 = -254, z1 = 74; for (const s of [-1, 1]) { const a = x + s * 15, c = x + s * 27; deck(Math.min(a, c), z0, Math.max(a, c), z1, s > 0 ? 0 : 3, s > 0 ? 3 : 0, 'x'); box(x + s * 27.4, (z0 + z1) / 2, .4, (z1 - z0) / 2, 0, 4, 'talud', { side: s }); } P.canal = [{ x, z0, z1, fix: 0, hx: 27, r: 15 }]; }
  // Pista del puerto: donde se corre el drift de Long Beach
  P.paths.push({ t: 'rect', x0: -330, z0: 162, x1: -212, z1: 370 }); { const x = -272, z = 266; for (const [u, v, r] of [[-26, -62, 6], [28, -54, 5], [-24, 6, 5], [28, 44, 6], [-22, 72, 5]]) cyl(x + u, z + v, r, 0, 1.1, 'llantas'); box(x + 52, z, 4.5, 40, 0, 6, 'contenedores'); for (const [u, v, a] of [[-50, -80, 0], [-50, -40, 0], [-50, 30, 0], [-50, 84, 0]]) box(x + u, z + v, 1.3, 6, 0, 2.7, 'contenedor', { c: pick(['#c8553d', '#4f8fb0', '#d98a4a', '#6aa07a']) }); box(x, 168.5, 40, 4.5, 0, 5, 'grada', { face: 1 }); box(x, 363.5, 40, 4.5, 0, 5, 'grada', { face: -1 }); }
  arena(158, -404, 34, 'estadio', 'Estadio del Dodger'); // tribuna redonda
  cyl(168, 40, 13, 0, 236, 'torrecorona'); box(200, -46, 12, 12, 0, 190, 'f_vidrio', { det: 1 }); box(146, -62, 12, 12, 0, 150, 'f_vidrio', { det: 1 }); box(202, 52, 12, 12, 0, 168, 'f_vidrio', { det: 1 }); box(-330, -262, 20, 14, 0, 12, 'teatro');
  piers();
  const COL = ['#f3e3c3', '#e9b6a0', '#a9cfd6', '#f4f1e8', '#d8c48a', '#c9d6b0', '#e8a07a'], casa = () => ({ hx: 11 + R() * 4, hz: 8 + R() * 3, h: 5 + R() * 1.6, k: 'casa', o: { c: pick(COL) } }), T = (hx, hz, h, k) => ({ hx, hz, h, k });
  rows((x, z) => { const t = barrio(x, z)[3], u = R(); if (t === 'casa') return u < .75 ? casa() : T(14 + R() * 6, 11, 8 + R() * 6, 'f_gris'); if (t === 'bajo') return T(18 + R() * 10, 13, 8 + R() * 8, u < .6 ? 'f_ladrillo' : 'f_gris'); if (t === 'vidrio') return T(13 + R() * 6, 12 + R() * 4, 50 + R() * 100, u < .75 ? 'f_vidrio' : 'f_gris'); return T(14 + R() * 9, 11 + R() * 3, 10 + R() * 22, u < .5 ? 'f_gris' : u < .8 ? 'f_ladrillo' : 'f_vidrio'); }, { every: .9 });
  for (let i = 0, n = 0; i < 2200 && n < 95; i++) { const x = lim.x0 + 70 + R() * 800, z = lim.z0 + 20 + R() * 900, q = vias.street(x * 1.6, z * 1.6); if (q && q.d / 1.6 < 32) continue; const a = (q ? q.v.path[q.i].yaw : 0) + Math.PI / 2; if (!fits(x, z, 12, 9, a, 6, 5)) continue; box(x, z, 12, 9, 0, 5 + R() * 1.6, 'casa', { a, c: pick(COL), det: 2 }); n++; }
  // Palmeras a lo largo de las avenidas
  for (const v of vias.streets) if (!v.ring && v.half < 15) for (let s = 14; s < v.len; s += 27) for (const o of [-1, 1]) { const q = v.path.find((p) => p.s >= s); if (!q) continue; const w = o * (v.half + 3), x = (q.x + Math.cos(q.yaw) * w) / 1.6, z = (q.z - Math.sin(q.yaw) * w) / 1.6; if (!fits(x, z, .5, .5, 0, .8, 1.6)) continue; P.trees.push({ x, z, s: 1.15 + R() * .5, r: R() * 6.3, k: 1 }); cyl(x, z, .35, 0, 4, null, { fix: 1 }); }
  meet(-262, 236, 16, 16); curb({ autos: 150, verdes: 120 }); lampsVia(28);
  put({ x2: [[-272, 312], [94, 60], [330, -100], [158, -404], [-282, -110, 3], [-118, 192, 4]], x3: [[-150, 210, 4], [-440, 0]], turbo: [[-300, 124], [330, 116], [80, -300], [104, 280], [330, 0], [330, -200], [-396, -310], [-344, 290], [0, -340], [-40, 372]], escudo: [[-111, 199, 1], [-275, -103, 1], [246, 350], [-380, 28], [236, 60], [-186, -100]], puntos: [[330, 40], [-440, -300], [-440, 300], [400, -292], [240, -420], [-60, 262], [340, 372], [-290, -206], [-120, -52]] });
  crowd(-272, 178, 38, 2, 40, 0); crowd(-272, 354, 38, 2, 40, Math.PI); crowd(-400, 30, 4, 26, 30, Math.PI / 2); crowd(158, -404, 9, 9, 20, 0); crowd(330, 92, 20, 3, 24, Math.PI);
  return P;
}
export default {
  id: 'losangeles', name: 'Los Ángeles', roads: [], vias, lim, hill, plan, sea: 1, tierra: [1.75, 1.05, .9], letras: 1, hillName: 'Mulholland Drive', viewName: 'Mirador de Mulholland',
  tiendas: ['DONUTS', 'TACOS EL REY', 'MOTEL', 'TIRE SHOP', 'DINER 24H', 'SURF SHOP'],
  portals: [{ to: 'tokio', link: 'pacifico', end: 1, x: -376, z: -458, yaw: 0 }, { to: 'dubai', link: 'desierto', end: 0, x: 130, z: 458, yaw: Math.PI }],
  places: [{ n: 'Mirador de Mulholland', view: 1, big: 1 }, { n: 'Pista del puerto', x: -262, z: 236, big: 1 }, { n: 'Traffic Circle', x: 246, z: 420, big: 1 }, { n: 'Cuatro Niveles', x: 0, z: 119, big: 1 }, { n: 'Río de Los Ángeles', x: 330, z: -40, big: 1 }, { n: 'Playa de Santa Mónica', x: -420, z: 40, big: 1 }, { n: 'Hollywood', x: -120, z: -330, big: 1 }, { n: 'Downtown', x: 180, z: -4, big: 1 }, { n: 'Estadio', x: 158, z: -404, big: 1 }, { n: 'Beverly Center', x: -282, z: -70 }, { n: 'Azotea Beverly Center', x: -255, z: -110, y: FLOOR * 3 }, { n: 'Azotea de South Central', x: -146, z: 192, y: FLOOR * 4 }, { n: 'Malibú', x: -396, z: -310 }, { n: 'Boyle Heights', x: 330, z: 262 }],
  goals: [{ n: 'Mirador de Mulholland', view: 1 }, { n: 'Traffic Circle', x: 246, z: 420 }, { n: 'Pista del puerto', x: -262, z: 236 }, { n: 'Hollywood', x: -120, z: -330 }, { n: 'Río de Los Ángeles', x: 330, z: -40 }, { n: 'Playa de Santa Mónica', x: -420, z: 40 }, { n: 'Downtown', x: 180, z: -4 }, { n: 'Azotea de South Central', x: -146, z: 192, y: FLOOR * 4 }],
  zone: (x, z) => barrio(x, z)[0], verde: (x, z) => ['casa', 'medio'].includes(barrio(x, z)[3]),
};
