// Tokio nocturno: cruce de Shibuya, autopista elevada en anillo, torre de parqueo, neones y un paso de montaña angosto.
import { makeHill, climb, slope, moved } from '../hill.js';
import { builder } from '../plan.js';
import { makeVias } from '../vias.js';

const lim = { x0: -430, x1: 420, z0: -440, z1: 440 }, EDGE = 420 * 1.6 + .2, DX = EDGE - 381;
const hill = makeHill({ edge: EDGE, half: 7.8, y: climb(130), pads: [{ x: 818 + DX, z: -216, r: 34 }], natural: slope(EDGE, [[1020 + DX, 60, 190, 200, 330]], 130, 120), raw: moved([[352, -60], [384, -60], [425, -60], [470, -76], [497, -120], [500, -185], [505, -245], [535, -280], [566, -250], [566, -185], [562, -115], [565, -48], [596, -14], [627, -46], [628, -112], [627, -180], [630, -248], [661, -282], [692, -250], [692, -182], [690, -112], [690, -42], [692, 28], [723, 62], [754, 30], [756, -32], [758, -95], [774, -152], [800, -192]], DX) });
const C1 = [[170, 0], [168, 50], [148, 118], [90, 146], [0, 150], [-90, 146], [-168, 124], [-201, 60], [-200, -20], [-170, -92], [-90, -124], [0, -136], [90, -140], [150, -106], [170, -50], [170, 0]];
const vias = makeVias({
  rings: [{ n: 'Rotonda de Ueno', x: -110, z: -350, r: 28, w: 15 }, { n: 'Rotonda de la Estación', x: -14, z: 368, r: 33, w: 17 }, { n: 'Rotonda de Hibiya', x: 252, z: 14, r: 30, w: 16 }],
  streets: [
    { n: 'Meiji-dori', w: 18, p: [[-300, -440], [-285, -322], [-312, -200], [-290, -80], [-256, 42], [-268, 150], [-246, 250], [-248, 368], [-255, 440]] }, { n: 'Aoyama-dori', w: 24, p: [[-30, 440], [-14, 368], [-4, 245], [-12, 150], [20, 30], [66, -80], [62, -185], [95, -332], [85, -440]] },
    { n: 'Dogenzaka', w: 24, p: [[-430, 92], [-350, 72], [-256, 42], [-120, 58], [20, 30], [140, 44], [252, 14], [332, -24], [420, -37.5]] }, { n: 'Koen-dori', w: 14, p: [[20, 30], [-46, -60], [-108, -168], [-132, -260], [-110, -350]] },
    { n: 'Yasukuni-dori', w: 19, p: [[-430, -334], [-285, -322], [-200, -346], [-110, -350], [0, -330], [95, -332], [220, -350], [318, -312], [420, -330]] }, { n: 'Shinjuku-dori', w: 18, p: [[-430, -186], [-312, -200], [-210, -176], [-108, -168], [62, -185], [190, -190], [300, -164], [420, -190]] },
    { n: 'Omotesando', w: 14, p: [[-290, -80], [-180, -58], [-46, -60], [66, -80], [140, -72], [214, -84], [318, -90]] }, { n: 'Ginza', w: 17, p: [[200, -440], [220, -350], [190, -190], [214, -84], [252, 14], [228, 130], [248, 242], [238, 372], [230, 440]] },
    { n: 'Harumi-dori', w: 15, p: [[-430, 254], [-350, 240], [-246, 250], [-120, 234], [-4, 245], [110, 236], [248, 242], [342, 260], [420, 240]] }, { n: 'Avenida de la Bahía', w: 20, p: [[-430, 372], [-248, 368], [-120, 352], [-14, 368], [120, 384], [238, 372], [332, 390], [420, 372]] },
    { n: 'Ruta Kanjo', w: 14, p: [[332, -440], [318, -312], [300, -164], [320, -90], [332, -24], [352, 110], [342, 260], [332, 390], [346, 440]] },
  ],
  bridges: [{ n: 'Puente Arcoíris', on: 'Avenida de la Bahía', at: [238, 372], top: 34, run: 48, w: 11 }, { n: 'Paso de Shinjuku', on: 'Meiji-dori', at: [-312, -200], top: 28, run: 48, w: 10 }],
  ramps: [{ n: 'Autopista Shuto C1', p: C1, y: [6.4, 6.4], w: 13 }, { n: 'Salida Ginza', w: 9, y: [6.4, 0], p: [[170, -4], [177, 28], [188, 62], [201, 96], [215, 124], [230, 152], [236, 180]] }, { n: 'Salida Meiji', w: 9, y: [6.4, 0], p: [[-201, 6], [-207, 36], [-216, 66], [-230, 98], [-246, 128], [-262, 156], [-264, 178]] }, { n: 'Salida Shinjuku', w: 9, y: [6.4, 0], p: [[64, -140], [34, -141], [4, -147], [-26, -160], [-56, -172], [-84, -171]] }],
});
const BARRIO = [['Shinjuku', -215, -260, 'alto'], ['Golden Gai', -150, 190, 'bar'], ['Asakusa', -345, 170, 'bar'], ['Shibuya', 0, 20, 'neon'], ['Harajuku', -120, -60, 'medio'], ['Ueno', -20, -270, 'medio'], ['Torre de Tokio', 145, -262, 'medio'], ['Marunouchi', 120, -60, 'alto'], ['Ginza', 230, 80, 'alto'], ['Akihabara', 100, 90, 'neon'], ['Sumida', 265, -250, 'medio'], ['Muelle Daikoku', 120, 306, 'bajo'], ['Puerto', 292, 312, 'bajo'], ['Estación', -125, 300, 'neon'], ['Nakano', -380, -260, 'bar'], ['Setagaya', -370, -50, 'medio'], ['Kawasaki', -350, 400, 'bajo'], ['Odaiba', 120, 420, 'alto'], ['Chiba', 385, 60, 'medio'], ['Ikebukuro', -10, -400, 'neon']];
const barrio = (x, z) => BARRIO.reduce((a, b) => Math.hypot(b[1] - x, b[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? b : a);
function plan() {
  const b = builder(2006, [], { lim, vias }), { P, R, box, cyl, kick, garage, limits, park, ring, lane, wood, meet, put, crowd, arena, rows, curb, fits, lampsVia, piers, islands, keep } = b, ad = () => ({ ad: Math.floor(R() * 99) });
  garage({ name: 'Torre de parqueo Shinjuku', x: -212, z: -260, w: 104, d: 70, n: 6, rows: [-16, 0, 16], look: 'tokio' }); garage({ name: 'Parqueo Estación', x: -128, z: 294, w: 88, d: 60, n: 2, rows: [-9, 9], look: 'tokio' });
  limits(hill); keep.push([44, 256, 204, 362], [262, 272, 324, 346], [-396, 104, -300, 226], [116, -296, 176, -232], [-238, 156, -76, 226]);
  islands({ 'Rotonda de Ueno': { k: 'fuente', r: 5, h: 1.2, tree: 2 }, 'Rotonda de la Estación': { k: 'reloj', r: 4, h: 15, tree: 2 }, 'Rotonda de Hibiya': { k: 'arcos', r: 3, h: 14, tree: 2 } });
  // Parque Ueno: cerezos y estanque
  const ueno = park('Parque Ueno', -80, -314, 46, -212); ring(-17, -263, 40, 32, 13); lane([-24, -316, -10, -290], [-24, -236, -10, -210], [-82, -270, -52, -256], [18, -270, 48, -256]); cyl(-17, -263, 20, 0, .6, 'lago'); wood(ueno, 130, () => R() < .82 ? 2 : 0);
  // Golden Gai y templo Asakusa
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { if (i === 2 && j === 1) continue; box(-222 + i * 26, 176 + j * 32 + Math.sin(i) * 3, 8.4, 9.4, 0, 7 + R() * 5, 'izakaya', { a: (R() - .5) * .22, ...ad() }); }
  box(-345, 200, 22, 9, 0, 13, 'templo'); cyl(-390, 196, 6, 0, 30, 'pagoda'); for (const z of [140, 156, 172]) for (const s of [-1, 1]) cyl(-345 + s * 8, z, .7, 0, 9, 'torii', { fix: 1 }); for (const s of [-1, 1]) box(-345 + s * 36, 154, 8, 14, 0, 7, 'izakaya', ad());
  // Torre de Tokio: se pasa manejando entre las patas
  for (const a of [-1, 1]) for (const c of [-1, 1]) box(146 + a * 19, -264 + c * 19, 3, 3, 0, 14, 'pata'); box(146, -264, 6, 6, 14, 15, 'tokyo');
  arena(262, -256, 33, 'sumo', 'Arena Sumida');
  // Muelle Daikoku y puerto de contenedores
  P.paths.push({ t: 'rect', x0: 46, z0: 258, x1: 202, z1: 360 }); for (const [x, z] of [[84, 290], [150, 288], [84, 326], [150, 328], [186, 308]]) cyl(x, z, 3.8, 0, 1.1, 'llantas'); kick(60, 308, 9, 9, 1.8, 'z', -1); box(118, 262, 40, 2.6, 0, 5, 'grada', { face: 1 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) box(272 + i * 20, 282 + j * 26, 5.4, 6.8, 0, 2.7 * (1 + Math.floor(R() * 3)), 'contenedor', { c: ['#c8553d', '#2f7f86', '#d98a4a', '#4f8fb0', '#8a8f94'][Math.floor(R() * 5)] });
  piers();
  const T = (hx, hz, h, k = 'f_neon') => ({ hx, hz, h, k, o: ad() });
  rows((x, z) => { const t = barrio(x, z)[3], u = R(); if (t === 'bar') return u < .7 ? T(9 + R() * 4, 9, 7 + R() * 5, 'izakaya') : T(12, 11, 18 + R() * 16); if (t === 'neon') return T(11 + R() * 5, 11 + R() * 3, 46 + R() * 64); if (t === 'alto') return T(12 + R() * 6, 12 + R() * 4, 60 + R() * 80, u < .6 ? 'f_neon' : 'f_vidrio'); if (t === 'bajo') return T(17 + R() * 8, 12, 10 + R() * 8, u < .5 ? 'f_gris' : 'f_neon'); return T(12 + R() * 6, 11 + R() * 3, 24 + R() * 42, u < .8 ? 'f_neon' : 'f_gris'); }, { every: .92 });
  for (let i = 0, n = 0; i < 2200 && n < 95; i++) { const x = lim.x0 + 16 + R() * 815, z = lim.z0 + 16 + R() * 845, q = vias.street(x * 1.6, z * 1.6); if (q && q.d / 1.6 < 33) continue; const a = (q ? q.v.path[q.i].yaw : 0) + Math.PI / 2, t = barrio(x, z)[3], hx = 11 + R() * 3, hz = 10; if (!fits(x, z, hx, hz, a, 5, 5)) continue; box(x, z, hx, hz, 0, (t === 'bar' || t === 'bajo' ? 12 : 34) + R() * 50, R() < .7 ? 'f_neon' : 'f_gris', { a, det: 2, ...ad() }); n++; }
  for (let i = 0, n = 0; i < 3500 && n < 210; i++) { const x = lim.x0 + 8 + R() * 834, z = lim.z0 + 8 + R() * 864; if (!fits(x, z, 1.2, 1.2, 0, 2, 3)) continue; P.trees.push({ x, z, s: .8 + R() * .5, r: R() * 6.3, k: R() < .6 ? 2 : 0 }); cyl(x, z, .4, 0, 4, null, { fix: 1 }); n++; }
  meet(118, 308, 13, 9); curb({ autos: 110, verdes: 230, kind: (u) => u < .55 ? 2 : 0 }); lampsVia(28);
  put({ x2: [[20, 30], [-17, -218], [262, -256], [-290, -80], [118, 278], [-183, -260, 6], [-128, 306, 2], [338, 300]], x3: [[-212, -271, 5], [146, -240], [-345, 126]], turbo: [[-300, -120], [-256, 200], [-122, -215], [76, -250], [-10, 190], [200, -230], [246, 290], [-200, -346], [150, 388], [-180, 50], [160, 42], [309, -240]], escudo: [[-233, -253, 1], [-193, -268, 3], [-128, 286, 1], [-345, 182], [180, 284], [350, 160], [-120, 234]], puntos: [[95, -400], [-60, -262], [-233, -271, 2], [-193, -251, 4], [60, 238], [300, -164], [-120, 58], [-400, 246], [228, 130], [282, 295], [-370, 370], [214, -84]] });
  crowd(-14, 56, 6, 2.4, 30, 0); crowd(52, 58, 6, 2.4, 30, 0); crowd(118, 267, 34, 1.6, 44, 0); crowd(118, 354, 30, 2, 44, Math.PI); crowd(-345, 184, 14, 2, 22, Math.PI);
  return P;
}
export default {
  id: 'tokio', name: 'Tokio', roads: [], vias, lim, hill, plan, hillName: 'Paso de Hakone', viewName: 'Mirador del Fuji', scramble: { x: 20, z: 30 },
  portals: [{ to: 'medellin', link: 'mar', end: 1, x: -419, z: -187, yaw: Math.PI / 2 + .1 }, { to: 'bogo', link: 'regreso', end: 0, x: -419, z: 253, yaw: Math.PI / 2 }, { to: 'losangeles', link: 'pacifico', end: 0, x: -27, z: 429, yaw: Math.PI }],
  places: [
    { n: 'Mirador del Fuji', view: 1, big: 1 }, { n: 'Cruce de Shibuya', x: 20, z: 38, big: 1 }, { n: 'Azotea de la torre de parqueo', x: -183, z: -260, y: 26.4, big: 1 }, { n: 'Torre de parqueo Shinjuku', x: -212, z: -210, big: 1 }, { n: 'Muelle Daikoku', x: 118, z: 300, big: 1 }, { n: 'Torre de Tokio', x: 146, z: -285, big: 1 }, { n: 'Parque Ueno', x: -17, z: -224, big: 1 }, { n: 'Golden Gai', x: -170, z: 205, big: 1 }, { n: 'Templo Asakusa', x: -345, z: 180, big: 1 }, { n: 'Arena Sumida', x: 262, z: -256, big: 1 }, { n: 'Puerto', x: 282, z: 295 }, { n: 'Azotea Estación', x: -105, z: 294, y: 8.8 }, { n: 'Rotonda de Hibiya', x: 252, z: 44, big: 1 }, { n: 'Rotonda de la Estación', x: 19, z: 368 }, { n: 'Autopista Shuto C1', x: 236, z: 176, big: 1 }, { n: 'Nakano', x: -400, z: -333 }, { n: 'Bahía con Kanjo', x: 340, z: 330 },
  ],
  goals: [{ n: 'Mirador del Fuji', view: 1 }, { n: 'Cruce de Shibuya', x: 20, z: 38 }, { n: 'Azotea de la torre de parqueo', x: -183, z: -260, y: 26.4 }, { n: 'Muelle Daikoku', x: 118, z: 300 }, { n: 'Torre de Tokio', x: 146, z: -285 }, { n: 'Golden Gai', x: -170, z: 205 }, { n: 'Templo Asakusa', x: -345, z: 180 }, { n: 'Nakano', x: -400, z: -333 }, { n: 'Bahía con Kanjo', x: 340, z: 330 }, { n: 'Parque Ueno', x: -17, z: -224 }],
  zone: (x, z) => barrio(x, z)[0],
};
