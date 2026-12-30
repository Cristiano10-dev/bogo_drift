// Bogo: inspirada en Bogotá. Avenidas curvas, glorietas, puentes y orejas; al oriente, la vía a La Calera.
import { makeHill, climb, slope, moved } from '../hill.js';
import { builder, FLOOR } from '../plan.js';
import { makeVias } from '../vias.js';

const DX = 419, EDGE = 381 + DX, lim = { x0: -500, x1: 500, z0: -520, z1: 500 };
export const PEAK = { x: 640 + DX, z: 175 }; // Monserrate
const hill = makeHill({ edge: EDGE, y: climb(120), pads: [{ x: 852 + DX, z: 22, r: 34 }], natural: slope(EDGE, [[PEAK.x, PEAK.z, 78, 88, 118], [700 + DX, 430, 120, 130, 90]]), raw: moved([[352, -192], [384, -192], [415, -194], [455, -206], [492, -250], [508, -320], [512, -385], [536, -432], [578, -440], [604, -400], [604, -330], [596, -255], [604, -185], [632, -145], [672, -150], [692, -195], [690, -270], [690, -350], [712, -400], [754, -408], [784, -372], [786, -300], [774, -225], [776, -150], [794, -85], [822, -30], [838, -2]], DX) });
const NQS = [[-40, -520], [-46, -420], [-40, -300], [-80, -215], [-140, -120], [-165, 0], [-152, 120], [-112, 240], [-72, 360], [-60, 500]], C26 = [[-500, -150], [-400, -118], [-300, -72], [-165, 0], [-60, 28], [72, 45], [150, 58], [214, 62], [300, 30], [400, 20]];
const oreja = (q, h) => { const p = [[7, -16], [10, -34], [24, -50], [44, -50], [56, -36], [52, -18], [36, -7], [16, -4]]; return p.map(([x, z]) => [q[0] + x * h, q[1] + z * h]); };
const vias = makeVias({
  rings: [{ n: 'Glorieta de Los Héroes', x: -40, z: -300, r: 34, w: 17 }, { n: 'Glorieta de la 100', x: 62, z: -408, r: 27, w: 14 }, { n: 'Glorieta de la 63', x: -228, z: -172, r: 31, w: 15 }, { n: 'Glorieta de Banderas', x: -332, z: 214, r: 38, w: 17 }, { n: 'Glorieta de San Diego', x: 214, z: 62, r: 27, w: 14 }, { n: 'Glorieta de la Calle 6', x: 46, z: 400, r: 30, w: 15 }],
  streets: [
    { n: 'NQS Carrera 30', w: 27, p: NQS, mid: 1 }, { n: 'Avenida Caracas', w: 25, mid: 1, p: [[-40, -300], [2, -205], [40, -90], [68, 30], [82, 150], [64, 280], [46, 400], [54, 500]] },
    { n: 'Carrera Séptima', w: 17, p: [[172, -520], [180, -405], [214, -295], [226, -180], [207, -70], [214, 62], [240, 150], [230, 255], [204, 360], [198, 398], [192, 500]] },
    { n: 'Avenida Circunvalar', w: 12, p: [[424, -520], [402, -420], [426, -330], [394, -240], [428, -150], [400, -60], [400, 20], [424, 70], [388, 140], [420, 225], [394, 320], [414, 410], [408, 500]] },
    { n: 'Avenida Boyacá', w: 22, p: [[-402, -520], [-384, -380], [-404, -240], [-404, -118], [-420, 20], [-392, 150], [-398, 330], [-424, 500]] },
    { n: 'Avenida Calle 100', w: 19, p: [[402, -420], [300, -385], [180, -405], [62, -408], [-46, -420], [-160, -400], [-240, -345]] }, { n: 'Avenida 68', w: 21, p: [[-240, -345], [-282, -262], [-302, -160], [-300, -72], [-292, 60], [-268, 180], [-232, 290], [-206, 385], [-160, 500]] },
    { n: 'Avenida El Dorado', w: 27, p: C26, mid: 1 }, { n: 'Calle 80', w: 18, p: [[-500, -395], [-390, -352], [-275, -288], [-150, -272], [-40, -300]] },
    { n: 'Calle 63', w: 14, p: [[-500, -262], [-404, -240], [-300, -172], [-228, -172], [-118, -152], [20, -160], [120, -150], [226, -180]] }, { n: 'Calle 72', w: 14, p: [[-80, -215], [-10, -232], [100, -258], [218, -262], [310, -276], [394, -240]] },
    { n: 'Avenida de las Américas', w: 21, p: [[-500, 318], [-398, 262], [-332, 214], [-268, 180], [-152, 120]] }, { n: 'Avenida Jiménez', w: 13, p: [[-152, 120], [-60, 142], [82, 150], [140, 132], [186, 152], [240, 150], [310, 122], [388, 140]] },
    { n: 'Calle 6', w: 18, p: [[-500, 430], [-405, 400], [-300, 412], [-206, 385], [-68, 372], [46, 400], [198, 398], [300, 378], [414, 410]] }, { n: 'Carrera 15', w: 12, p: [[62, -408], [92, -340], [66, -290], [100, -258]] }, { n: 'Calle 19', w: 12, p: [[-160, 56], [-60, 78], [74, 96], [150, 94], [228, 108]] },
    { n: 'Carrera 50', w: 12, p: [[-228, -36], [-236, 60], [-214, 154]] }, { n: 'Calle del Embudo', w: 8.5, p: [[236, 212], [288, 226], [342, 208], [416, 222]] }, { n: 'Carrera Tercera', w: 8.5, p: [[304, 122], [318, 200], [302, 288], [300, 378]] }, { n: 'Calle 85', w: 13, p: [[424, -140], [456, -122], [500, -120]] }, { n: 'Calle 127', w: 14, p: [[-394, -470], [-240, -455], [-42, -478], [80, -462], [174, -480], [300, -462], [414, -478]] },
  ],
  bridges: [{ n: 'Puente de la 26', on: 'NQS Carrera 30', at: [-165, 0], top: 52, run: 46 }, { n: 'Puente de la 100', on: 'NQS Carrera 30', at: [-46, -420], top: 24, run: 44, w: 13 }, { n: 'Puente de las Américas', on: 'NQS Carrera 30', at: [-152, 122], top: 18, run: 38, h: 5.8 }, { n: 'Puente de la 68', on: 'Avenida 68', at: [-300, -74], top: 40, w: 10 }, { n: 'Puente de Boyacá', on: 'Avenida Boyacá', at: [-404, -118], top: 40, w: 10 }, { n: 'Viaducto de la Caracas', on: 'Avenida El Dorado', at: [66, 44], top: 36, w: 13 }],
  ramps: [{ n: 'Oreja nororiental', p: oreja([-164, 0], 1), y: [6.4, 0], w: 9 }, { n: 'Oreja suroccidental', p: oreja([-164, 0], -1), y: [6.4, 0], w: 9 }],
});
// Barrios: nombre, centro y cómo se construye
const BARRIO = [['Suba', -250, -460, 'casa'], ['Engativá', -450, -430, 'casa'], ['Usaquén', 290, -480, 'casa'], ['El Chicó', 130, -350, 'fino'], ['Centro Financiero', 300, -330, 'vidrio'], ['Los Héroes', -110, -350, 'medio'], ['Chapinero', 130, -205, 'medio'], ['Rosales', 320, -170, 'fino'], ['Teusaquillo', -60, -90, 'casa'], ['Salitre', -240, -100, 'fino'], ['Modelia', -450, 60, 'casa'], ['Corferias', -210, 60, 'medio'], ['Centro Internacional', 150, 10, 'vidrio'], ['La Macarena', 310, 0, 'casa'], ['Centro', 140, 110, 'alto'], ['La Candelaria', 320, 220, 'colonial'], ['Kennedy', -330, 330, 'medio'], ['Puente Aranda', -170, 290, 'bajo'], ['Los Mártires', -20, 230, 'medio'], ['Restrepo', 110, 460, 'casa'], ['San Cristóbal', 310, 450, 'casa'], ['Ciudad Bolívar', -290, 470, 'casa']];
const barrio = (x, z) => BARRIO.reduce((a, b) => Math.hypot(b[1] - x, b[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? b : a);
function plan() {
  const b = builder(1538, [], { lim, vias }), { P, R, box, cyl, kick, garage, limits, park, wood, meet, put, crowd, arena, rows, curb, fits, lampsVia, piers, islands, keep, pick } = b, { paths } = P;
  garage({ name: 'Parqueadero El Dorado', x: -350, z: 42, w: 104, d: 66, n: 4, rows: [-15, 0, 15], look: 'gris', swap: 1 });
  garage({ name: 'Obra La Sabana', x: -205, z: 226, w: 66, d: 46, n: 3, rows: [-5, 5], gap: 1, look: 'obra' });
  garage({ name: 'Centro Comercial Bogo', x: 118, z: -207, w: 90, d: 56, n: 2, rows: [-9, 9], look: 'ladrillo' });
  limits(hill); keep.push([-172, 196, -136, 256], [86, 160, 224, 274], [-280, -140, -176, -54]);
  islands({ 'Glorieta de Los Héroes': { k: 'heroes', r: 6, h: 26 }, 'Glorieta de la 100': { k: 'arcos', r: 3, h: 14 }, 'Glorieta de la 63': { k: 'fuente', r: 6, h: 1.2 }, 'Glorieta de Banderas': { k: 'banderas', r: 7, h: 16 }, 'Glorieta de San Diego': { k: 'fuente', r: 4, h: 1 }, 'Glorieta de la Calle 6': { k: 'obelisco', r: 2.6, h: 20 } });

  // Parque Simón Bolívar y Parque de la 93
  const simon = park('Parque Simón Bolívar', -278, -138, -182, -62); cyl(-206, -92, 15, 0, .6, 'lago'); paths.push({ t: 'ring', x: -244, z: -100, rx: 21, rz: 25, w: 11 }); for (const q of [[-280, -106, -260, -95], [-226, -80, -180, -70]]) paths.push({ t: 'rect', x0: q[0], z0: q[1], x1: q[2], z1: q[3] }); box(-244, -100, 6, 5, 0, 9, 'templete');
  const p93 = park('Parque de la 93', 106, -386, 166, -322); paths.push({ t: 'ring', x: 136, z: -354, rx: 19, rz: 21, w: 10 }); for (const q of [[104, -359, 122, -349], [131, -338, 141, -320], [150, -359, 168, -349]]) paths.push({ t: 'rect', x0: q[0], z0: q[1], x1: q[2], z1: q[3] }); cyl(136, -354, 5, 0, 1, 'fuente');
  const nac = park('Parque Nacional', 246, -140, 372, -92); wood(simon, 90); wood(p93, 26); wood(nac, 70);

  // TransMilenio por la Caracas y la NQS: estaciones y articulados en el separador
  const S = (n) => vias.streets.find((v) => v.n === n).path, along = (n, x, z, f) => { const p = S(n).reduce((a, q) => Math.hypot(q.x / 1.6 - x, q.z / 1.6 - z) < Math.hypot(a.x / 1.6 - x, a.z / 1.6 - z) ? q : a); f(p.x / 1.6, p.z / 1.6, p.yaw); };
  for (const [x, z] of [[24, -140], [80, 200], [56, 330]]) along('Avenida Caracas', x, z, (u, v, a) => { box(u, v, 2.4, 17, 0, 4.2, 'estacion', { a }); const c = Math.cos(a), s = Math.sin(a); box(u + c * 3.7 + s * 6, v - s * 3.7 + c * 6, 1.3, 9, 0, 3.3, 'bus', { fix: 1, a }); });
  along('NQS Carrera 30', -92, 300, (u, v, a) => box(u, v, 2.4, 17, 0, 4.2, 'estacion', { a }));

  // Centro: Colpatria, Bacatá, plaza de toros y Torres del Parque
  box(172, 12, 13, 13, 0, 196, 'colpatria'); box(122, 122, 10, 9, 0, 150, 'f_vidrio', { det: 1 }); box(184, 124, 9, 9, 0, 92, 'f_vidrio', { det: 1 });
  arena(286, -34, 32, 'plaza', 'Plaza de Toros La Santamaría'); for (const [x, z, h] of [[340, -66, 62], [352, -34, 78], [340, -4, 54]]) for (let i = 0; i < 4; i++) box(x + (i - 1.5) * 5.4, z + Math.sin(i * .9) * 5, 2.7, 8, 0, h - i * i * 3.6, 'f_ladrillo', { det: 2 });
  // Plaza de Bolívar
  const X = 154, Z = 219; box(X + 57, Z - 2, 8, 24, 0, 17, 'catedral'); box(X, Z + 45, 38, 5.5, 0, 14, 'capitolio'); box(X, Z - 45.5, 36, 5, 0, 16, 'justicia'); box(X - 55, Z, 5, 27, 0, 15, 'lievano'); cyl(X, Z, 1.8, 0, 5.5, 'estatua', { fix: 1 });
  // Lote de salto junto a la obra
  const COL = ['#e8c34a', '#c8553d', '#4f8fb0', '#e9e2d0', '#6aa07a', '#d98a4a', '#b0507a', '#efe6d2', '#8f6bb0', '#f0b6a0']; kick(-262, 96, 9, 9, 2.1, 'z', 1);
  piers();
  // Edificios con el frente hacia la calle, según el barrio
  const casa = (w = 11) => ({ hx: w + R() * 3, hz: 8 + R() * 3, h: 5.8 + R() * 3.4, k: 'casa', o: { c: pick(COL) } }), T = (hx, hz, h, k, det = 0) => ({ hx, hz, h, k, det });
  const make = (x, z, v) => { const t = barrio(x, z)[3], u = R(); if (v.w < 9 || t === 'colonial') return casa(8); if (t === 'casa') return u < .7 ? casa() : T(12 + R() * 6, 10, 12 + R() * 8, 'f_ladrillo'); if (t === 'bajo') return T(18 + R() * 10, 13, 9 + R() * 7, u < .5 ? 'f_gris' : 'f_ladrillo'); if (t === 'vidrio') return T(14 + R() * 8, 13 + R() * 5, 44 + R() * 80, u < .72 ? 'f_vidrio' : 'f_ladrillo'); if (t === 'alto') return T(12 + R() * 6, 11 + R() * 3, 28 + R() * 46, pick(['f_gris', 'f_ladrillo', 'f_vidrio'])); if (t === 'fino') return T(15 + R() * 9, 11 + R() * 3, 18 + R() * 24, u < .8 ? 'f_ladrillo' : 'f_vidrio'); return T(13 + R() * 9, 11 + R() * 3, 14 + R() * 22, u < .65 ? 'f_ladrillo' : 'f_gris'); };
  rows(make, { every: .93 }); // y detrás, casas y bloques sencillos que llenan las manzanas
  for (let i = 0, n = 0; i < 2600 && n < 150; i++) { const x = lim.x0 + 20 + R() * 960, z = lim.z0 + 20 + R() * 980, q = vias.street(x * 1.6, z * 1.6); if (q && q.d / 1.6 < 34) continue; const a = (q ? q.v.path[q.i].yaw : R() * 3) + Math.PI / 2, t = barrio(x, z)[3], hx = 12 + R() * 9, hz = 10 + R() * 5; if (!fits(x, z, hx, hz, a, 6, 5)) continue; const lo = t === 'casa' || t === 'colonial'; if (lo) box(x, z, hx * .75, hz * .8, 0, 6 + R() * 3, 'casa', { a, c: pick(COL), det: 2 }); else box(x, z, hx, hz, 0, 14 + R() * (t === 'vidrio' ? 70 : 28), pick(['f_ladrillo', 'f_ladrillo', 'f_gris', 'f_vidrio']), { a, det: 2 }); n++; }
  // Arborización de separadores y lotes
  for (let i = 0, n = 0; i < 5000 && n < 320; i++) { const x = lim.x0 + 8 + R() * 980, z = lim.z0 + 8 + R() * 1000; if (!fits(x, z, 1.2, 1.2, 0, 2.2, 3)) continue; P.trees.push({ x, z, s: .75 + R() * .7, r: R() * 6.3, k: R() < .22 ? 1 : 0 }); cyl(x, z, .4, 0, 4, null, { fix: 1 }); n++; }
  meet(X, Z + 5, 17, 15); curb({ autos: 170, verdes: 330, kind: (u) => u < .2 ? 1 : 0 }); lampsVia();
  put({ x2: [[X, Z - 19], [-8, -232], [-228, -146], [286, -34], [82, 180], [-430, 40], [40, -90], [-350, 80, 4], [118, -207, 2]], x3: [[-213, 218, 3], [-372, 12, 4], [332, 206]], turbo: [[-300, 90], [-42, -496], [-90, 290], [180, -440], [226, -200], [-404, -300], [-396, 280], [2, -205], [300, -385], [-100, 372], [-480, -386]], escudo: [[-343, 49, 1], [136.5, -207, 1], [-205, 226, 1], [300, 250], [400, 180], [-244, -76], [136, -334], [420, 60]], puntos: [[-332, 187, 0], [-40, -276], [62, -389], [46, 421], [214, 81], [410, 470], [120, 398], [-160, 480], [-300, 412], [-60, 142], [140, 132], [394, -240], [-404, 440]] });
  crowd(X, Z - 33, 30, 3, 46, 0); crowd(X, Z + 33, 32, 3, 46, Math.PI); crowd(X - 45, Z, 3, 20, 26, Math.PI / 2); crowd(X + 43, Z, 2.5, 22, 26, -Math.PI / 2); crowd(136, -354, 8, 8, 22, 0); crowd(-244, -100, 9, 9, 26, 0);
  return P;
}
export default {
  id: 'bogo', name: 'Bogo', roads: [], vias, lim, hill, plan, peak: { ...PEAK, n: 'Monserrate' }, hillName: 'Vía a La Calera', viewName: 'Mirador de La Calera',
  square: { x0: 107, x1: 200, z0: 182, z1: 256 },
  portals: [{ to: 'medellin', link: 'andes', end: 0, x: -489, z: -147, yaw: 1.88 }, { to: 'tokio', link: 'regreso', end: 1, x: -61, z: 488, yaw: Math.PI }, { to: 'dubai', link: 'oriente', end: 1, x: -41, z: -508, yaw: 0 }, { to: 'cali', link: 'linea', end: 0, x: -488, z: 320.5, yaw: 2.06 }],
  places: [
    { n: 'Mirador de La Calera', view: 1, big: 1 }, { n: 'Plaza de Bolívar', x: 154, z: 240, big: 1 }, { n: 'La Candelaria', x: 318, z: 200, big: 1 }, { n: 'Torre Colpatria', x: 206, z: 14, big: 1 }, { n: 'Plaza de Toros', x: 286, z: -34, big: 1 }, { n: 'Parque de la 93', x: 136, z: -372, big: 1 }, { n: 'Centro Comercial Bogo', x: 118, z: -168, big: 1 }, { n: 'Centro Financiero', x: 300, z: -385, big: 1 }, { n: 'Parque Simón Bolívar', x: -244, z: -122, big: 1 },
    { n: 'Glorieta de Los Héroes', x: -40, z: -266, big: 1 }, { n: 'Glorieta de Banderas', x: -294, z: 214, big: 1 }, { n: 'Glorieta de la 63', x: -228, z: -203 }, { n: 'Glorieta de la 100', x: 62, z: -381 }, { n: 'Glorieta de San Diego', x: 214, z: 89 }, { n: 'Glorieta de la Calle 6', x: 76, z: 400 },
    { n: 'Parqueadero El Dorado', x: -308, z: 42, big: 1 }, { n: 'Azotea El Dorado', x: -350, z: 70, y: FLOOR * 4 }, { n: 'Azotea del centro comercial', x: 145, z: -207, y: FLOOR * 2 }, { n: 'Obra La Sabana: salto', x: -191, z: 237, y: FLOOR * 3, big: 1 }, { n: 'Aeropuerto El Dorado', x: -470, z: -141 }, { n: 'Usaquén', x: 300, z: -462 }, { n: 'Kennedy', x: -398, z: 330 }, { n: 'Restrepo', x: 54, z: 480 },
  ],
  goals: [
    { n: 'Mirador de La Calera', view: 1 }, { n: 'Plaza de Bolívar', x: 154, z: 240 }, { n: 'Glorieta de Los Héroes', x: -40, z: -266 }, { n: 'Glorieta de Banderas', x: -294, z: 214 }, { n: 'Glorieta de la Calle 6', x: 76, z: 400 }, { n: 'Plaza de Toros', x: 286, z: -34 }, { n: 'Parque Simón Bolívar', x: -244, z: -122 }, { n: 'Azotea El Dorado', x: -350, z: 70, y: FLOOR * 4 }, { n: 'Glorieta de la 100', x: 62, z: -381 }, { n: 'La Candelaria', x: 318, z: 200 }, { n: 'Kennedy', x: -398, z: 330 },
  ],
  zone: (x, z) => barrio(x, z)[0], verde: (x, z) => ['casa', 'fino', 'medio'].includes(barrio(x, z)[3]),
};
