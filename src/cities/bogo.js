// Bogo: inspirada en Bogotá. Vía de montaña: La Calera.
import { makeHill, climb, slope } from '../hill.js';
import { builder, lanes, FLOOR } from '../plan.js';

export const PEAK = { x: 640, z: 175 }; // Monserrate
const hill = makeHill({ edge: 381, y: climb(120), pads: [{ x: 852, z: 22, r: 34 }], natural: slope(381, [[PEAK.x, PEAK.z, 78, 88, 118], [700, 430, 120, 130, 90]]), raw: [[352, -192], [384, -192], [415, -194], [455, -206], [492, -250], [508, -320], [512, -385], [536, -432], [578, -440], [604, -400], [604, -330], [596, -255], [604, -185], [632, -145], [672, -150], [692, -195], [690, -270], [690, -350], [712, -400], [754, -408], [784, -372], [786, -300], [774, -225], [776, -150], [794, -85], [822, -30], [838, -2]] });
const roads = lanes([
  { n: 'Carrera 30', v: 1, c: -240, w: 22 }, { n: 'Avenida Caracas', v: 1, c: -80, w: 30, mid: 1 }, { n: 'Carrera 13', v: 1, c: 0, w: 12 }, { n: 'Carrera Séptima', v: 1, c: 80, w: 18 }, { n: 'Avenida Circunvalar', v: 1, c: 230, w: 14 },
  { n: 'Calle 100', c: -240, w: 22 }, { n: 'Calle 72', c: -120, w: 16, from: -95 }, { n: 'Calle 26', c: 0, w: 28 }, { n: 'Calle 19', c: 120, w: 14 }, { n: 'Calle 6', c: 240, w: 18 },
]);
function plan() {
  const b = builder(1538, roads), { P, R, box, cyl, kick, garage, limits, park, wood, lamps, meet, put, crowd, arena } = b, { paths } = P;
  garage({ name: 'Parqueadero El Dorado', x: -162, z: 64, w: 104, d: 66, n: 4, rows: [-15, 0, 15], look: 'gris' });
  garage({ name: 'Obra La Sabana', x: -192, z: 179, w: 66, d: 46, n: 3, rows: [-5, 5], gap: 1, look: 'obra' });
  garage({ name: 'Centro Comercial Bogo', x: 38.5, z: -178.5, w: 90, d: 56, n: 2, rows: [-9, 9], swap: 1, look: 'ladrillo' });

  limits(hill);

  // Parque Simón Bolívar: lago, vías internas y arboleda
  const simon = park('Parque Simón Bolívar', -227, -227, -97, -16); cyl(-172, -146, 24, 0, .6, 'lago'); cyl(-150, -132, 19, 0, .6, 'lago');
  paths.push({ t: 'ring', x: -162, z: -140, rx: 50, rz: 46, w: 13 }, { t: 'ring', x: -162, z: -56, rx: 32, rz: 28, w: 13 }); for (const q of [[-168, -229, -156, -184], [-229, -146, -208, -133], [-115, -146, -95, -133], [-168, -97, -156, -80], [-168, -30, -156, -14], [-133, -62, -95, -50], [-229, -62, -191, -50]]) paths.push({ t: 'rect', x0: q[0], z0: q[1], x1: q[2], z1: q[3] });
  box(-162, -56, 7, 5, 0, 9, 'templete'); kick(-162, -205, 9, 8, 2, 'z', 1);
  // Parque de la 93
  const p93 = park('Parque de la 93', 8, -110, 69, -16); paths.push({ t: 'ring', x: 38.5, z: -63, rx: 22, rz: 31, w: 12 }); for (const q of [[32, -112, 45, -90], [32, -36, 45, -14], [4, -69, 20, -57], [57, -69, 73, -57]]) paths.push({ t: 'rect', x0: q[0], z0: q[1], x1: q[2], z1: q[3] }); cyl(38.5, -63, 5, 0, 1, 'fuente');
  wood(simon, 250); wood(p93, 60);

  // TransMilenio por la Caracas: estaciones y articulados en el separador
  for (const z of [-178, -62, 62, 178]) { box(-80, z, 2.6, 21, 0, 4.2, 'estacion'); }
  for (const [x, z] of [[-74.8, -170], [-85.2, -52], [-74.8, 74], [-85.2, 186]]) { box(x, z, 1.3, 9, 0, 3.3, 'bus', { fix: 1 }); }

  // Edificios de manzana
  const B = (x, z, hx, hz, h, k, o) => box(x, z, hx, hz, 0, h, k, o), KIND = ['f_ladrillo', 'f_ladrillo', 'f_gris', 'f_vidrio', 'f_ladrillo'];
  for (const [a, b] of [[-229, -128], [-112, -14], [14, 113], [127, 231]]) { const L = (b - a - 7 - 22) / 3; for (let i = 0; i < 3; i++) { const z = a + 3.5 + L / 2 + i * (L + 11), k = KIND[Math.floor(R() * 5)]; if (R() < .45) { const h = 14 + R() * 26; B(-51, z, 10.5, L / 2, h, k); B(-19.5, z, 10, L / 2, 12 + R() * 34, KIND[Math.floor(R() * 5)]); } else B(-35.5, z, 26, L / 2, 16 + R() * 40, k); } }
  B(38, 44, 13, 13, 196, 'colpatria', { n: 'Torre Colpatria' }); B(22, 92, 11, 14, 150, 'f_vidrio', { n: 'BD Bacatá' }); B(54, 92, 11, 14, 96, 'f_vidrio'); B(16, 26, 5, 6, 24, 'f_ladrillo');
  for (const [x, z, hx, hz, h] of [[108, -209, 12, 13, 88], [148, -205, 13, 13, 122], [192, -206, 16, 14, 70], [112, -152, 14, 14, 104], [158, -152, 15, 13, 62], [203, -154, 13, 15, 92]]) B(x, z, hx, hz, h, R() < .7 ? 'f_vidrio' : 'f_ladrillo');
  // Plaza de toros La Santamaría: se entra por dos puertas y se derrapa en la arena
  arena(128, -63, 34, 'plaza', 'Plaza de Toros La Santamaría');
  for (const [x, z, h] of [[186, -96, 62], [201, -70, 78], [186, -42, 54]]) for (let i = 0; i < 4; i++) B(x + (i - 1.5) * 5.4, z + Math.sin(i * .9) * 5, 2.7, 8, h - i * i * 3.6, 'f_ladrillo', { terraza: 1 });
  cyl(214, -28, 9, 0, 11, 'domo');
  // La Candelaria: casas coloniales con callejones angostos
  const COL = ['#e8c34a', '#c8553d', '#4f8fb0', '#e9e2d0', '#6aa07a', '#d98a4a', '#b0507a', '#efe6d2'], house = (x, z, hx, hz) => { const h = 6 + R() * 3; B(x, z, hx, hz, h, 'casa', { c: COL[Math.floor(R() * COL.length)] }); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (i === 1 && j === 1) continue; house(105 + i * 33.6, 30 + j * 33.4, 12, 11.6); } cyl(138.6, 63.4, 2.2, 0, 1.4, 'fuente'); // Chorro de Quevedo
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) house(22 + i * 33.5, 144 + j * 34.6, 11.5, 12);
  // Plaza de Bolívar
  box(210, 179, 9, 26, 0, 17, 'catedral'); box(152, 224, 40, 5.5, 0, 14, 'capitolio'); box(152, 133.5, 36, 5, 0, 16, 'justicia'); box(95.5, 179, 5, 27, 0, 15, 'lievano'); cyl(152, 179, 1.8, 0, 5.5, 'estatua', { fix: 1 });
  // Lote de salto junto a la obra
  for (const [x, z, a] of [[-104, 136, 0], [-104, 222, 0], [-150, 136, 1], [-150, 223, 1]]) box(x, z, a ? 6 : 1.3, a ? 1.3 : 6, 0, 2.7, 'contenedor', { c: COL[Math.floor(R() * COL.length)] }); kick(-126, 204, 9, 9, 2.1, 'z', -1);

  meet(152, 179, 17, 15); lamps(); // punto de encuentro: en ronda alrededor de la estatua
  put({ x2: [[152, 160], [-71, 0], [-162, -186], [128, -63], [80, 120], [-240, 0], [0, -120], [-205, 64, 4], [38.5, -205, 2]], x3: [[-200, 171, 3], [-120, 84, 4], [138.6, 80]], turbo: [[-150, 0], [30, 0], [170, 0], [80, -180], [80, 60], [-240, -120], [-240, 170], [0, 60], [120, -240], [-20, 240], [-126, 215]], escudo: [[-155, 71, 1], [38.5, -160, 1], [-192, 179, 1], [105, 46.7], [155.4, 63.4], [-130, -56], [60.5, -63], [230, 60]], puntos: [[-162, 84, 2], [-200, 44, 3], [38.5, -150], [-112, -140], [38.5, -94], [200, -120], [120, 210], [185, 150], [-100, 179], [0, -240], [-162, -28], [230, 200], [125, 120]] });
  crowd(152, 146, 30, 3, 46, 0); crowd(152, 212, 32, 3, 46, Math.PI); crowd(107, 179, 3, 20, 26, Math.PI / 2); crowd(194, 179, 2.5, 22, 26, -Math.PI / 2); crowd(38.5, -63, 9, 9, 22, 0); crowd(-162, -56, 11, 9, 26, 0); crowd(-120, 158, 14, 2, 16, 0);
  return P;
}
export default {
  id: 'bogo', name: 'Bogo', roads, hill, plan, peak: { ...PEAK, n: 'Monserrate' }, hillName: 'Vía a La Calera', viewName: 'Mirador de La Calera',
  square: { x0: 106, x1: 199, z0: 142, z1: 216 },
  portals: [{ to: 'medellin', link: 'andes', end: 0, x: -243, z: 0, yaw: Math.PI / 2 }, { to: 'tokio', link: 'regreso', end: 1, x: -243, z: 120, yaw: Math.PI / 2 }],
  places: [
    { n: 'Mirador de La Calera', view: 1, big: 1 }, { n: 'Plaza de Bolívar', x: 152, z: 200, big: 1 }, { n: 'La Candelaria', x: 138.6, z: 46.7, big: 1 }, { n: 'Torre Colpatria', x: 73, z: 44, big: 1 }, { n: 'Plaza de Toros', x: 128, z: -63, big: 1 },
  { n: 'Torres del Parque', x: 172, z: -20, big: 1 }, { n: 'Parque de la 93', x: 38.5, z: -94, big: 1 }, { n: 'Centro Comercial Bogo', x: 38.5, z: -140, big: 1 }, { n: 'Centro Financiero', x: 130, z: -180, big: 1 }, { n: 'Parque Simón Bolívar', x: -162, z: -90, big: 1 }, { n: 'Portal de la 26', x: -112, z: 0, big: 1 },
  { n: 'Parqueadero El Dorado', x: -120, z: 72, big: 1 }, { n: 'Azotea El Dorado', x: -190, z: 64, y: FLOOR * 4 }, { n: 'Azotea del centro comercial', x: 38.5, z: -205, y: FLOOR * 2 }, { n: 'Obra La Sabana: salto', x: -178, z: 190, y: FLOOR * 3, big: 1 }, { n: 'Zona Rosa', x: 80, z: -178 },
  { n: 'Estación Calle 72', x: -70, z: -112 }, { n: 'Calle 100 con Carrera 30', x: -240, z: -240 }, { n: 'Calle 100 con Circunvalar', x: 230, z: -240 }, { n: 'Calle 6 con Carrera 30', x: -240, z: 240 }, { n: 'Calle 6 con Circunvalar', x: 230, z: 240 },
  ],
  goals: [
    { n: 'Mirador de La Calera', view: 1 }, { n: 'Plaza de Bolívar', x: 152, z: 200 }, { n: 'Calle 100 con Carrera 30', x: -240, z: -240 }, { n: 'Calle 6 con Carrera 30', x: -240, z: 240 }, { n: 'Zona Rosa', x: 80, z: -178 }, { n: 'Plaza de Toros', x: 80, z: -63 },
  { n: 'Parque Simón Bolívar', x: -162, z: -94 }, { n: 'Azotea El Dorado', x: -190, z: 64, y: FLOOR * 4 }, { n: 'Portal de la 26', x: -112, z: 0 }, { n: 'Chorro de Quevedo', x: 138.6, z: 46.7 }, { n: 'Calle 100 con Circunvalar', x: 230, z: -240 },
  ],
  zone: (x, z) => x > 88 ? z > 126 ? 'Plaza de Bolívar' : z > 14 ? 'La Candelaria' : z > -112 ? 'Torres del Parque' : 'Centro Financiero' : x > 5 ? z > 126 ? 'Las Cruces' : z > 14 ? 'Torre Colpatria' : 'Zona Rosa' : x > -66 ? z > 14 ? 'Centro' : 'Chapinero' : 'La Sabana',
};
