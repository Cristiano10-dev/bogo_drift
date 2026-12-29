// Medellín: el río y el metro al centro, El Poblado y la subida por Las Palmas al oriente.
import { makeHill, climb, slope } from '../hill.js';
import { builder, lanes } from '../plan.js';

const hill = makeHill({ edge: 381, half: 9, y: climb(126), pads: [{ x: 829, z: -34, r: 34 }], natural: slope(381, [[720, 330, 130, 120, 110], [560, -330, 130, 110, 80]], 128, 260), raw: [[352, 252], [384, 252], [430, 253], [500, 262], [580, 262], [638, 242], [652, 202], [618, 168], [560, 160], [500, 152], [462, 116], [480, 70], [540, 52], [610, 55], [668, 38], [698, -6], [668, -50], [610, -62], [548, -72], [516, -112], [538, -158], [600, -172], [670, -166], [735, -150], [788, -112], [814, -62]] });
const roads = lanes([
  { n: 'Carrera 80', v: 1, c: -240, w: 20 }, { n: 'Carrera 65', v: 1, c: -150, w: 14 }, { n: 'Avenida Regional', v: 1, c: -62, w: 20 }, { n: 'Autopista Sur', v: 1, c: -2, w: 20 }, { n: 'Avenida El Poblado', v: 1, c: 90, w: 18 }, { n: 'Transversal Superior', v: 1, c: 230, w: 14 },
  { n: 'Calle 80', c: -240, w: 22 }, { n: 'Avenida San Juan', c: -130, w: 18 }, { n: 'Calle 33', c: -20, w: 20 }, { n: 'Calle 10', c: 110, w: 18 }, { n: 'Calle 2 Sur', c: 240, w: 18 },
]);
function plan() {
  const b = builder(4040, roads), { P, R, box, cyl, kick, garage, limits, park, ring, lane, wood, lamps, meet, put, crowd, arena, pick } = b, B = (x, z, hx, hz, h, k = 'f_ladrillo', o) => box(x, z, hx, hz, 0, h, k, o);
  const COL = ['#e2574c', '#f0a72f', '#3f9fc4', '#57b368', '#e9e0cc', '#c95fa0', '#f2d14b', '#7a6bd1'], house = (x, z, hx, hz, h) => B(x, z, hx, hz, h ?? 6 + R() * 3, 'casa', { c: pick(COL) });
  garage({ name: 'Parqueadero Laureles', x: -193, z: 45, w: 98, d: 62, n: 3, rows: [-10, 10], swap: 1, look: 'gris' }); garage({ name: 'Terminal del Sur', x: -107, z: 175, w: 92, d: 52, n: 4, rows: [0], swap: 1, look: 'obra' }); garage({ name: 'Centro Comercial El Tesoro', x: 50.5, z: 175, w: 92, d: 52, n: 3, rows: [0], swap: 1, look: 'ladrillo' });
  limits(hill);
  // Río Medellín entre las dos autopistas; las calles pasan por puentes
  for (const [a, z] of [[-229, -139], [-121, -30], [-10, 101], [119, 231]]) box(-32, (a + z) / 2, 17.5, (z - a) / 2, 0, .9, 'rio'); box(-32, -251, 17.5, .9, 0, 1, 'rio'); box(-32, 249.4, 17.5, .5, 0, 1, 'rio');
  // Metro elevado: columnas junto a la autopista
  for (let z = -222; z < 240; z += 19) if (!roads.some((r) => !r.v && z > r.z0 - 3 && z < r.z1 + 3)) box(12.6, z, .9, .9, 0, 7.2, 'pilar', { fix: 1 });
  // Comuna 13: casas de colores que suben por la ladera, con callejones para meterse
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { if (i === 1 && j === 2) continue; house(-219 + i * 17.8, -220 + j * 18.4, 5.6, 5.9, 5.5 + (3 - i) * 2.6 + R() * 2); }
  // Estadio: derrape en la cancha
  arena(-193, -75, 33, 'estadio', 'Estadio Atanasio Girardot');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) house(-216 + i * 23.5, 132 + j * 27.5, 7.6, 9.6);
  // Jardín Botánico
  const jar = park('Jardín Botánico', -141, -227, -74, -141); ring(-107.5, -184, 24, 30, 12); lane([-114, -229, -101, -208], [-114, -160, -101, -139], [-145, -190, -125, -178], [-90, -190, -72, -178]); cyl(-107.5, -184, 8, 0, 9, 'orquideorama'); wood(jar, 80, () => R() < .5 ? 1 : 0);
  for (const [x, z, h] of [[-127, -101, 42], [-90, -101, 34], [-127, -50, 30], [-90, -50, 52]]) B(x, z, 12, 15, h);
  // Pueblito Paisa: plazoleta con fuente rodeada de casas
  for (const [x, z, a, c] of [[-107, 0, 26, 5], [-107, 92, 26, 5], [-135, 30, 5, 13], [-135, 62, 5, 13], [-79.5, 30, 4.5, 13], [-79.5, 62, 4.5, 13]]) house(x, z, a, c, 6.5); cyl(-107, 46, 3.4, 0, 1.2, 'fuente');
  // Centro: Plaza Botero y Coltejer
  box(50.5, -224, 24, 4.5, 0, 20, 'cultura'); for (const [x, z] of [[34, -204], [50.5, -208], [67, -204], [30, -184], [71, -184], [34, -163], [50.5, -158], [67, -163]]) cyl(x, z, 1.5, 0, 3.6, 'botero', { fix: 1 });
  B(50.5, -96, 9, 14, 175, 'coltejer', { n: 'Edificio Coltejer' }); B(31, -48, 9, 13, 70, 'f_vidrio'); B(69, -48, 9, 13, 88, 'f_gris'); B(28, -108, 6, 9, 34); B(73, -108, 6, 9, 40); for (const [x, z, h] of [[33, 14, 64], [67, 14, 92], [33, 50, 78], [67, 50, 58], [33, 86, 96], [67, 86, 72]]) B(x, z, 10.5, 12, h, R() < .5 ? 'f_vidrio' : 'f_ladrillo');
  // El Poblado: torres de ladrillo
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) B(115 + i * 31, -212 + j * 30, 8.5, 9, 48 + R() * 52); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (i === 2 && j === 1) continue; B(116 + i * 31, 12 + j * 34, 9, 10, 55 + R() * 60, R() < .75 ? 'f_ladrillo' : 'f_vidrio'); } cyl(178, 46, 3, 0, 1.2, 'fuente');
  const ll = park('Parque Lleras', 103, -118, 219, -33); ring(161, -75.5, 44, 28, 13); lane([97, -82, 123, -69], [199, -82, 225, -69], [154, -121, 168, -98], [154, -53, 168, -28]); cyl(161, -75.5, 9, 0, .6, 'lago'); wood(ll, 110); kick(161, -110, 8, 8, 1.8, 'z', 1);
  // Pista de drift Aeroparque: trazado en asfalto abierto con llantas y graderías
  for (const [x, z] of [[130, 150], [130, 200], [160, 175], [190, 150], [190, 200]]) cyl(x, z, 4.2, 0, 1.1, 'llantas'); box(161, 126, 40, 2.6, 0, 5, 'grada', { face: 1 }); box(161, 226, 40, 2.6, 0, 5, 'grada', { face: -1 }); kick(109, 175, 9, 10, 1.7, 'z', 1);
  meet(161, 175, 17, 13); lamps();
  put({ x2: [[161, 188], [-193, -75], [-2, 40], [90, -180], [-107, 60], [-193, 70, 3], [50.5, 150, 3], [-240, 60]], x3: [[-196, -183], [-107, 150, 4], [50.5, -172]], turbo: [[-62, -180], [-62, 60], [-2, -80], [-2, 180], [90, 60], [-240, -120], [-150, 180], [150, -20], [-200, 110], [230, 160], [150, -240], [-120, 240]], escudo: [[-193, 45, 1], [50.5, 190, 1], [-107, 190, 2], [161, -103.5], [-150, -60], [130, 31], [-192.3, -201.6]], puntos: [[-107.5, -214], [205, 175], [115, 200], [50.5, -140], [100, -240], [-32, -130], [-32, -20], [-32, 110], [-193, 30, 2], [50.5, 200, 2], [-107, 200, 3], [230, -120], [190, 63]] });
  crowd(161, 131, 36, 1.6, 60, 0); crowd(161, 221, 36, 1.6, 60, Math.PI); crowd(50.5, -216, 20, 2, 30, 0); crowd(-107, 46, 8, 8, 30, 0); crowd(-201, -183, 5, 4, 14, 0); crowd(161, -75.5, 14, 13, 24, 0); crowd(24, -184, 2, 26, 20, Math.PI / 2);
  return P;
}
export default {
  id: 'medellin', name: 'Medellín', roads, hill, plan, hillName: 'Vía Las Palmas', viewName: 'Mirador Las Palmas', river: 1,
  portals: [{ to: 'bogo', link: 'andes', end: 1, x: -243, z: -20, yaw: Math.PI / 2 }, { to: 'tokio', link: 'mar', end: 0, x: -243, z: 110, yaw: Math.PI / 2 }],
  places: [
    { n: 'Mirador Las Palmas', view: 1, big: 1 }, { n: 'Aeroparque: pista de drift', x: 145, z: 162, big: 1 }, { n: 'Comuna 13', x: -192, z: -193, big: 1 }, { n: 'Estadio Atanasio Girardot', x: -193, z: -75, big: 1 }, { n: 'Jardín Botánico', x: -107.5, z: -154, big: 1 }, { n: 'Pueblito Paisa', x: -107, z: 66, big: 1 }, { n: 'Plaza Botero', x: 50.5, z: -190, big: 1 }, { n: 'Edificio Coltejer', x: 82, z: -96 }, { n: 'Parque Lleras', x: 117, z: -75, big: 1 }, { n: 'El Poblado', x: 163, z: 29, big: 1 },
    { n: 'Azotea Laureles', x: -190, z: 82, y: 13.2 }, { n: 'Azotea Terminal del Sur', x: -107, z: 212, y: 17.6, big: 1 }, { n: 'Azotea El Tesoro', x: 50.5, z: 212, y: 13.2, big: 1 }, { n: 'Puente de la 33', x: -32, z: -20 }, { n: 'Calle 80 con Carrera 80', x: -240, z: -240 }, { n: 'Calle 2 Sur con Transversal', x: 230, z: 240 },
  ],
  goals: [{ n: 'Mirador Las Palmas', view: 1 }, { n: 'Aeroparque', x: 145, z: 162 }, { n: 'Plaza Botero', x: 50.5, z: -190 }, { n: 'Pueblito Paisa', x: -107, z: 66 }, { n: 'Estadio', x: -193, z: -75 }, { n: 'Calle 80 con Carrera 80', x: -240, z: -240 }, { n: 'Azotea El Tesoro', x: 50.5, z: 212, y: 13.2 }, { n: 'Puente de la 33', x: -32, z: -20 }, { n: 'Parque Lleras', x: 117, z: -75 }, { n: 'Calle 2 Sur con Transversal', x: 230, z: 240 }],
  zone: (x, z) => x > 99 ? z > 119 ? 'Aeroparque Juan Pablo II' : z > -10 ? 'El Poblado' : 'Castropol' : x > 8 ? z < -139 ? 'Plaza Botero' : z < -30 ? 'La Candelaria' : 'Ciudad del Río' : x > -52 ? 'Río Medellín' : x > -143 ? z > -10 && z < 101 ? 'Pueblito Paisa' : 'Centro' : z < -139 ? 'Comuna 13' : z < -30 ? 'Estadio' : 'Laureles',
};
