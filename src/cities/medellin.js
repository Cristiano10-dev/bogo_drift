// Medellín: el río serpentea por el valle con autopistas a los lados, puentes, metro elevado y la subida por Las Palmas.
import { makeHill, climb, slope, moved } from '../hill.js';
import { builder } from '../plan.js';
import { makeVias } from '../vias.js';

const lim = { x0: -430, x1: 420, z0: -440, z1: 440 }, EDGE = 420 * 1.6 + .2, DX = EDGE - 381;
const hill = makeHill({ edge: EDGE, half: 9, y: climb(126), pads: [{ x: 829 + DX, z: -34, r: 34 }], natural: slope(EDGE, [[720 + DX, 330, 130, 120, 110], [560 + DX, -330, 130, 110, 80]], 128, 260), raw: moved([[352, 252], [384, 252], [430, 253], [500, 262], [580, 262], [638, 242], [652, 202], [618, 168], [560, 160], [500, 152], [462, 116], [480, 70], [540, 52], [610, 55], [668, 38], [698, -6], [668, -50], [610, -62], [548, -72], [516, -112], [538, -158], [600, -172], [670, -166], [735, -150], [788, -112], [814, -62]], DX) });
const RIO = [[-40, -440], [-20, -330], [-45, -210], [-30, -90], [-55, 40], [-35, 170], [-60, 300], [-40, 440]], side = (o) => RIO.map(([x, z]) => [x + o, z]);
const vias = makeVias({
  rivers: [{ n: 'Río Medellín', w: 34, p: RIO }], rail: { n: 'Metro', w: 5, p: side(50) },
  rings: [{ n: 'Glorieta de la 80', x: -318, z: -165, r: 28, w: 15 }, { n: 'Glorieta de Exposiciones', x: 125, z: 5, r: 31, w: 16 }, { n: 'Glorieta de Bulerías', x: -202, z: -5, r: 27, w: 14 }, { n: 'Glorieta de El Poblado', x: 130, z: 190, r: 28, w: 15 }],
  streets: [
    { n: 'Autopista Sur', w: 20, p: side(32) }, { n: 'Avenida Regional', w: 20, p: side(-32) },
    { n: 'Carrera 80', w: 18, p: [[-330, -440], [-344, -310], [-318, -165], [-334, -40], [-300, 90], [-324, 220], [-302, 335], [-320, 440]] }, { n: 'Carrera 65', w: 14, p: [[-190, -440], [-205, -292], [-182, -142], [-202, -5], [-190, 90], [-206, 180], [-214, 260], [-204, 332], [-195, 440]] },
    { n: 'Avenida El Poblado', w: 18, p: [[120, -440], [105, -312], [130, -200], [120, -122], [125, 5], [142, 90], [130, 190], [128, 260], [145, 332], [135, 440]] }, { n: 'Transversal Superior', w: 12, p: [[330, -440], [300, -350], [345, -250], [305, -150], [350, -60], [330, 0], [312, 60], [347, 145], [338, 190], [322, 250], [350, 336], [330, 440]] },
    { n: 'Calle 80', w: 18, p: [[-430, -318], [-344, -310], [-205, -292], [-20, -330], [105, -312], [200, -330], [300, -350]] }, { n: 'Avenida San Juan', w: 18, p: [[-430, -150], [-318, -165], [-182, -142], [-35, -128], [120, -122], [220, -136], [305, -150]] },
    { n: 'Calle 33', w: 20, p: [[-430, 14], [-330, 0], [-202, -5], [-48, 14], [125, 5], [240, -8], [330, 0]] }, { n: 'Calle 10', w: 17, p: [[-430, 204], [-322, 192], [-206, 180], [-35, 172], [130, 190], [240, 178], [338, 190]] }, { n: 'Calle 4 Sur', w: 18, p: [[-430, 352], [-302, 335], [-204, 332], [-54, 332], [145, 332], [250, 340], [350, 336]] },
    { n: 'Las Palmas', w: 13, p: [[347, 145], [380, 157], [420, 157.5]] },
  ],
  bridges: [{ n: 'Puente de la 4 Sur', on: 'Calle 4 Sur', at: [-54, 332], top: 88, run: 48, w: 11 }, { n: 'Puente de Punto Cero', on: 'Calle 80', at: [-20, -330], top: 88, run: 48, w: 11 }, { n: 'Intercambio de San Juan', on: 'Avenida San Juan', at: [-35, -128], top: 92, run: 48, w: 11 }, { n: 'Paso de la 80', on: 'Carrera 80', at: [-344, -310], top: 28, run: 48, w: 10 }],
  ramps: [{ n: 'Bajada a la Autopista Sur', w: 9, y: [6.4, 0], p: [[-20, -125], [4, -123], [25, -113], [38, -96], [39, -76], [27, -60], [6, -46], [-6, -28]] }, { n: 'Bajada a la Regional', w: 9, y: [6.4, 0], p: [[-50, -133], [-74, -137], [-96, -147], [-110, -164], [-111, -186], [-99, -205], [-82, -221], [-73, -238]] }],
});
const BARRIO = [['Comuna 13', -385, -235, 'comuna'], ['Robledo', -270, -390, 'casa'], ['Jardín Botánico', -130, -390, 'medio'], ['Estadio', -262, -75, 'medio'], ['Laureles', -250, 90, 'medio'], ['Belén', -375, 280, 'casa'], ['Guayabal', -260, 260, 'bajo'], ['Pueblito Paisa', -130, 95, 'casa'], ['Prado', 60, -390, 'casa'], ['La Candelaria', 60, -200, 'alto'], ['Ciudad del Río', 50, 80, 'torre'], ['Manrique', 220, -390, 'comuna'], ['Buenos Aires', 230, -230, 'comuna'], ['El Poblado', 230, 60, 'torre'], ['Castropol', 230, -60, 'torre'], ['Aeroparque Juan Pablo II', 235, 262, 'torre'], ['Envigado', 230, 400, 'casa'], ['Santo Domingo', 385, -200, 'comuna'], ['Los Balsos', 385, 250, 'torre'], ['Itagüí', -80, 400, 'bajo']];
const barrio = (x, z) => BARRIO.reduce((a, b) => Math.hypot(b[1] - x, b[2] - z) < Math.hypot(a[1] - x, a[2] - z) ? b : a);
function plan() {
  const b = builder(4040, [], { lim, vias }), { P, R, box, cyl, kick, garage, limits, park, ring, lane, wood, meet, put, crowd, arena, rows, curb, fits, lampsVia, railPosts, piers, islands, keep, pick } = b;
  const COL = ['#e2574c', '#f0a72f', '#3f9fc4', '#57b368', '#e9e0cc', '#c95fa0', '#f2d14b', '#7a6bd1'];
  garage({ name: 'Parqueadero Laureles', x: -251, z: 90, w: 98, d: 62, n: 3, rows: [-10, 10], swap: 1, look: 'gris' }); garage({ name: 'Terminal del Sur', x: -128, z: 254, w: 92, d: 52, n: 4, rows: [0], swap: 1, look: 'obra' }); garage({ name: 'Centro Comercial El Tesoro', x: 232, z: 92, w: 92, d: 52, n: 3, rows: [0], swap: 1, look: 'ladrillo' });
  limits(hill); railPosts(11.4); keep.push([184, 206, 286, 318], [28, -262, 96, -170], [-168, 42, -94, 150]);
  islands({ 'Glorieta de la 80': { k: 'fuente', r: 5, h: 1.2 }, 'Glorieta de Exposiciones': { k: 'arcos', r: 3, h: 14 }, 'Glorieta de Bulerías': { k: 'obelisco', r: 2.6, h: 20 }, 'Glorieta de El Poblado': { k: 'botero', r: 1.8, h: 3.6 } });
  arena(-262, -75, 33, 'estadio', 'Estadio Atanasio Girardot');
  // Jardín Botánico
  const jar = park('Jardín Botánico', -174, -430, -100, -346); ring(-137, -388, 24, 28, 12); lane([-143, -432, -131, -410], [-143, -366, -131, -344], [-120, -394, -98, -382]); cyl(-137, -388, 8, 0, 9, 'orquideorama'); wood(jar, 70, () => R() < .5 ? 1 : 0);
  // Pueblito Paisa: plazoleta con fuente rodeada de casas
  for (const [x, z, a, c] of [[-107, 0, 26, 5], [-107, 92, 26, 5], [-135, 30, 5, 13], [-135, 62, 5, 13], [-79.5, 30, 4.5, 13], [-79.5, 62, 4.5, 13]]) box(x - 23, z + 49, a, c, 0, 6.5, 'casa', { c: pick(COL) }); cyl(-130, 95, 3.4, 0, 1.2, 'fuente');
  // Centro: Plaza Botero y Coltejer
  box(62, -249, 24, 4.5, 0, 20, 'cultura'); for (const [x, z] of [[34, -204], [50.5, -208], [67, -204], [34, -184], [71, -184], [34, -163], [50.5, -158], [67, -163]]) cyl(x + 11.5, z - 25, 1.5, 0, 3.6, 'botero', { fix: 1 }); box(86, -78, 9, 14, 0, 175, 'coltejer');
  // Parque Lleras y pista de drift Aeroparque
  const ll = park('Parque Lleras', 164, -108, 280, -26); ring(222, -67, 42, 26, 13); lane([162, -73, 184, -61], [262, -73, 282, -61], [216, -110, 228, -89], [216, -45, 228, -24]); cyl(222, -67, 9, 0, .6, 'lago'); wood(ll, 100); kick(222, -100, 8, 8, 1.8, 'z', 1);
  P.paths.push({ t: 'rect', x0: 186, z0: 208, x1: 284, z1: 316 }); for (const [x, z] of [[204, 236], [204, 288], [234, 262], [264, 236], [264, 288]]) cyl(x, z, 4.2, 0, 1.1, 'llantas'); box(235, 211, 40, 2.6, 0, 5, 'grada', { face: 1 }); box(235, 313, 40, 2.6, 0, 5, 'grada', { face: -1 });
  piers();
  const casa = () => ({ hx: 8 + R() * 4, hz: 7 + R() * 3, h: 5.8 + R() * 3, k: 'casa', o: { c: pick(COL) } }), T = (hx, hz, h, k) => ({ hx, hz, h, k });
  rows((x, z) => { const t = barrio(x, z)[3], u = R(); if (t === 'comuna') return { ...casa(), hx: 6 + R() * 3, h: 6 + R() * 8 }; if (t === 'casa') return u < .75 ? casa() : T(13, 10, 12 + R() * 10, 'f_ladrillo'); if (t === 'bajo') return T(18 + R() * 9, 12, 9 + R() * 7, u < .5 ? 'f_gris' : 'f_ladrillo'); if (t === 'torre') return T(11 + R() * 5, 11 + R() * 3, 48 + R() * 62, u < .78 ? 'f_ladrillo' : 'f_vidrio'); if (t === 'alto') return T(12 + R() * 5, 11 + R() * 3, 30 + R() * 56, pick(['f_ladrillo', 'f_vidrio', 'f_gris'])); return T(13 + R() * 8, 11 + R() * 3, 18 + R() * 28, u < .75 ? 'f_ladrillo' : 'f_gris'); }, { every: .92 });
  for (let i = 0, n = 0; i < 2400 && n < 130; i++) { const x = lim.x0 + 14 + R() * 820, z = lim.z0 + 14 + R() * 850, q = vias.street(x * 1.6, z * 1.6), t = barrio(x, z)[3], lo = t === 'comuna' || t === 'casa'; if (q && q.d / 1.6 < (lo ? 26 : 34)) continue; const a = (q ? q.v.path[q.i].yaw : R() * 3) + Math.PI / 2 + (t === 'comuna' ? (R() - .5) * .5 : 0), hx = lo ? 7 + R() * 2 : 11, hz = lo ? 6.5 : 10; if (!fits(x, z, hx, hz, a, 5, lo ? 3.4 : 6)) continue; if (lo) box(x, z, hx, hz, 0, 6 + R() * (t === 'comuna' ? 9 : 3), 'casa', { a, c: pick(COL), det: 2 }); else box(x, z, hx, hz, 0, 26 + R() * 60, 'f_ladrillo', { a, det: 2 }); n++; }
  for (let i = 0, n = 0; i < 4500 && n < 300; i++) { const x = lim.x0 + 8 + R() * 834, z = lim.z0 + 8 + R() * 864; if (!fits(x, z, 1.2, 1.2, 0, 2.2, 3)) continue; P.trees.push({ x, z, s: .8 + R() * .8, r: R() * 6.3, k: R() < .4 ? 1 : 0 }); cyl(x, z, .4, 0, 4, null, { fix: 1 }); n++; }
  meet(235, 239, 14, 7); curb({ autos: 150, verdes: 320, kind: (u) => u < .4 ? 1 : 0 }); lampsVia();
  put({ x2: [[234, 280], [-262, -75], [-5, 60], [106, -400], [-130, 70], [-251, 115, 3], [232, 66, 3], [-316, 40]], x3: [[-400, -152], [-128, 229, 4], [62, -192]], turbo: [[-62, -400], [-85, 120], [10, -390], [-20, 250], [142, 90], [-338, -230], [-212, 230], [240, -8], [312, 60], [-430 + 16, 14], [220, -136]], escudo: [[-251, 90, 1], [232, 107, 1], [-128, 269, 2], [222, -95], [-190, 60], [230, 178], [-137, -416]], puntos: [[-137, -352], [280, 262], [190, 262], [120, -160], [200, -330], [-20, 172], [-48, 14], [-251, 75, 2], [232, 117, 2], [-128, 279, 3], [345, -250], [322, 250], [-318, -136]] });
  crowd(235, 217, 36, 1.6, 60, 0); crowd(235, 307, 36, 1.6, 60, Math.PI); crowd(62, -241, 20, 2, 30, 0); crowd(-130, 95, 8, 8, 30, 0); crowd(222, -67, 14, 13, 24, 0);
  return P;
}
export default {
  id: 'medellin', name: 'Medellín', roads: [], vias, lim, hill, plan, hillName: 'Vía Las Palmas', viewName: 'Mirador Las Palmas',
  portals: [{ to: 'bogo', link: 'andes', end: 1, x: -419, z: 13, yaw: Math.PI / 2 + .1 }, { to: 'tokio', link: 'mar', end: 0, x: -419, z: 203, yaw: Math.PI / 2 + .1 }, { to: 'cali', link: 'valle', end: 0, x: -8.5, z: 429, yaw: Math.PI + .15 }],
  places: [
    { n: 'Mirador Las Palmas', view: 1, big: 1 }, { n: 'Aeroparque: pista de drift', x: 219, z: 262, big: 1 }, { n: 'Comuna 13', x: -400, z: -154, big: 1 }, { n: 'Estadio Atanasio Girardot', x: -262, z: -75, big: 1 }, { n: 'Jardín Botánico', x: -137, z: -358, big: 1 }, { n: 'Pueblito Paisa', x: -130, z: 115, big: 1 }, { n: 'Plaza Botero', x: 62, z: -210, big: 1 }, { n: 'Edificio Coltejer', x: 122, z: -78 }, { n: 'Parque Lleras', x: 176, z: -67, big: 1 }, { n: 'El Poblado', x: 160, z: 190, big: 1 },
    { n: 'Glorieta de Exposiciones', x: 125, z: 36, big: 1 }, { n: 'Glorieta de la 80', x: -290, z: -165 }, { n: 'Glorieta de Bulerías', x: -175, z: -5 }, { n: 'Azotea Laureles', x: -248, z: 127, y: 13.2 }, { n: 'Azotea Terminal del Sur', x: -128, z: 291, y: 17.6, big: 1 }, { n: 'Azotea El Tesoro', x: 232, z: 129, y: 13.2, big: 1 }, { n: 'Puente de la 33', x: -50, z: 14 }, { n: 'Envigado', x: 137, z: 420 }, { n: 'Robledo', x: -344, z: -400 },
  ],
  goals: [{ n: 'Mirador Las Palmas', view: 1 }, { n: 'Aeroparque', x: 219, z: 262 }, { n: 'Plaza Botero', x: 62, z: -210 }, { n: 'Pueblito Paisa', x: -130, z: 115 }, { n: 'Estadio', x: -262, z: -75 }, { n: 'Glorieta de la 80', x: -290, z: -165 }, { n: 'Azotea El Tesoro', x: 232, z: 129, y: 13.2 }, { n: 'Puente de la 33', x: -50, z: 14 }, { n: 'Parque Lleras', x: 176, z: -67 }, { n: 'Envigado', x: 137, z: 420 }],
  zone: (x, z) => barrio(x, z)[0], verde: (x, z) => ['casa', 'medio', 'torre', 'comuna'].includes(barrio(x, z)[3]),
};
