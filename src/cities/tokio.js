// Tokio nocturno: cruce de Shibuya, torre de parqueo, neones y un paso de montaña angosto.
import { makeHill, climb, slope } from '../hill.js';
import { builder, lanes } from '../plan.js';

const hill = makeHill({ edge: 381, half: 7.8, y: climb(130), pads: [{ x: 818, z: -216, r: 34 }], natural: slope(381, [[1020, 60, 190, 200, 330]], 130, 120), raw: [[352, -60], [384, -60], [425, -60], [470, -76], [497, -120], [500, -185], [505, -245], [535, -280], [566, -250], [566, -185], [562, -115], [565, -48], [596, -14], [627, -46], [628, -112], [627, -180], [630, -248], [661, -282], [692, -250], [692, -182], [690, -112], [690, -42], [692, 28], [723, 62], [754, 30], [756, -32], [758, -95], [774, -152], [800, -192]] });
const roads = lanes([
  { n: 'Meiji-dori', v: 1, c: -240, w: 20 }, { n: 'Koen-dori', v: 1, c: -100, w: 16 }, { n: 'Aoyama-dori', v: 1, c: 20, w: 26 }, { n: 'Ginza', v: 1, c: 130, w: 18 }, { n: 'Ruta Kanjo', v: 1, c: 230, w: 14 },
  { n: 'Yasukuni-dori', c: -240, w: 20 }, { n: 'Shinjuku-dori', c: -90, w: 18 }, { n: 'Dogenzaka', c: 30, w: 30 }, { n: 'Harumi-dori', c: 140, w: 14 }, { n: 'Avenida de la Bahía', c: 240, w: 20 },
]);
function plan() {
  const b = builder(2006, roads), { P, R, box, cyl, kick, garage, limits, park, ring, lane, wood, lamps, meet, put, crowd, arena } = b, B = (x, z, hx, hz, h, k = 'f_neon', o) => box(x, z, hx, hz, 0, h, k, { ad: Math.floor(R() * 99), ...o });
  garage({ name: 'Torre de parqueo Shinjuku', x: -169, z: -33, w: 104, d: 70, n: 6, rows: [-16, 0, 16], look: 'tokio' }); garage({ name: 'Parqueo Estación', x: -43, z: 188.5, w: 88, d: 60, n: 2, rows: [-9, 9], look: 'tokio' });
  limits(hill);
  // Parque Ueno: cerezos y estanque
  const ueno = park('Parque Ueno', -227, -227, -111, -102); ring(-169, -164, 42, 44, 13); lane([-176, -229, -162, -205], [-176, -123, -162, -98], [-229, -171, -208, -158], [-130, -171, -108, -158]); cyl(-169, -164, 25, 0, .6, 'lago'); wood(ueno, 170, () => R() < .82 ? 2 : 0);
  // Golden Gai: callejones con faroles
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { if (i === 2 && j === 1) continue; B(-218 + i * 24.6, 61 + j * 29, 8, 9, 7 + R() * 5, 'izakaya'); }
  // Templo Asakusa
  box(-169, 216, 22, 9, 0, 13, 'templo'); cyl(-214, 214, 6, 0, 30, 'pagoda'); for (const z of [156, 172, 188]) for (const s of [-1, 1]) cyl(-169 + s * 8, z, .7, 0, 9, 'torii', { fix: 1 }); for (const s of [-1, 1]) B(-169 + s * 36, 170, 8, 14, 7, 'izakaya');
  // Alrededor del cruce de Shibuya y torres
  for (const [x, z, hx, hz, h] of [[-76, -208, 12, 17, 62], [-43, -212, 13, 13, 96], [-10, -206, 13, 18, 74], [-76, -160, 12, 18, 88], [-43, -164, 13, 14, 58], [-10, -158, 13, 17, 110], [-76, -118, 12, 12, 46], [-43, -120, 13, 11, 80], [-10, -117, 13, 11, 64], [-76, -56, 12, 17, 70], [-43, -52, 13, 14, 92], [-10, -56, 13, 17, 60], [-76, -10, 12, 16, 52], [-43, -8, 13, 14, 66], [-12, -8, 11, 14, 84], [-78, 62, 11, 13, 58], [-43, 66, 13, 16, 90], [-12, 64, 11, 14, 72], [-78, 108, 11, 17, 44], [-43, 112, 13, 14, 64], [-12, 110, 11, 17, 98], [48, -58, 11, 15, 88], [77, -52, 11, 18, 62], [106, -58, 11, 15, 104], [48, -7, 10, 13, 70], [77, -8, 11, 14, 96], [106, -7, 11, 14, 58], [48, 64, 10, 14, 92], [77, 66, 11, 16, 66], [106, 64, 11, 14, 80], [48, 112, 10, 15, 60], [77, 114, 11, 13, 102], [106, 112, 11, 15, 74], [152, -206, 9, 18, 112], [181, -210, 12, 14, 78], [210, -206, 9, 18, 94], [152, -156, 9, 18, 70], [181, -152, 12, 15, 130], [210, -156, 9, 18, 66], [181, -114, 14, 9, 54], [154, 66, 10, 15, 86], [181, 66, 10, 15, 60], [208, 66, 10, 15, 108], [154, 114, 10, 13, 64], [181, 114, 10, 13, 90], [208, 114, 10, 13, 50]]) B(x, z, hx, hz, h); 
  // Torre de Tokio: se pasa manejando entre las patas
  for (const a of [-1, 1]) for (const c of [-1, 1]) box(77 + a * 19, -165 + c * 19, 3, 3, 0, 14, 'pata'); box(77, -165, 6, 6, 14, 15, 'tokyo'); for (const [x, z] of [[46, -215], [108, -215], [46, -114], [108, -114]]) B(x, z, 9, 9, 24 + R() * 20);
  arena(181, -33, 33, 'sumo', 'Arena Sumida');
  // Muelle Daikoku: parqueo abierto donde se reúnen los autos, y puerto de contenedores
  for (const [x, z] of [[60, 175], [94, 175], [60, 205], [94, 205]]) cyl(x, z, 3.4, 0, 1.1, 'llantas'); kick(40, 190, 9, 9, 1.8, 'z', -1); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(152 + i * 19.5, 162 + j * 25, 5.4, 6.8, 0, 2.7 * (1 + Math.floor(R() * 3)), 'contenedor', { c: ['#c8553d', '#2f7f86', '#d98a4a', '#4f8fb0', '#8a8f94'][Math.floor(R() * 5)] });
  meet(77, 190, 9, 8); lamps();
  put({ x2: [[20, 30], [-169, -118.5], [181, -33], [-100, 60], [77, 165], [-140, -33, 6], [-43, 200, 2], [230, 60]], x3: [[-169, -44, 5], [77, -140], [-169, 90]], turbo: [[-240, -120], [-240, 100], [-100, -180], [20, -160], [20, 100], [130, -100], [130, 190], [-20, -240], [100, 240], [-150, 30], [180, 30], [230, -160]], escudo: [[-190, -26, 1], [-150, -41, 3], [-43, 180, 1], [-181, 118], [110, 190], [230, 160], [-130, 200]], puntos: [[77, -200], [-218, -118], [-190, -44, 2], [-150, -24, 4], [40, 160], [180, 140], [-60, 30], [-169, 146], [130, 90], [171, 174], [-200, 240], [130, -180]] });
  crowd(-1, 9.5, 5, 2.4, 34, 0); crowd(41, 9.5, 5, 2.4, 34, 0); crowd(-1, 50, 5, 2.4, 34, Math.PI); crowd(41, 50, 5, 2.4, 34, Math.PI); crowd(77, 219, 30, 2.5, 44, Math.PI); crowd(77, 154, 30, 2, 44, 0); crowd(117, 190, 2, 20, 26, -Math.PI / 2); crowd(-169, 200, 14, 2, 22, Math.PI);
  return P;
}
export default {
  id: 'tokio', name: 'Tokio', roads, hill, plan, hillName: 'Paso de Hakone', viewName: 'Mirador del Fuji', scramble: { x: 20, z: 30 },
  portals: [{ to: 'medellin', link: 'mar', end: 1, x: -243, z: -90, yaw: Math.PI / 2 }, { to: 'bogo', link: 'regreso', end: 0, x: -243, z: 140, yaw: Math.PI / 2 }, { to: 'losangeles', link: 'pacifico', end: 0, x: 20, z: 241, yaw: Math.PI }],
  places: [
    { n: 'Mirador del Fuji', view: 1, big: 1 }, { n: 'Cruce de Shibuya', x: 20, z: 38, big: 1 }, { n: 'Azotea de la torre de parqueo', x: -140, z: -33, y: 26.4, big: 1 }, { n: 'Torre de parqueo Shinjuku', x: -128, z: -41, big: 1 }, { n: 'Muelle Daikoku', x: 77, z: 176, big: 1 }, { n: 'Torre de Tokio', x: 77, z: -186, big: 1 }, { n: 'Parque Ueno', x: -169, z: -119, big: 1 }, { n: 'Golden Gai', x: -168.8, z: 90, big: 1 }, { n: 'Templo Asakusa', x: -169, z: 197, big: 1 }, { n: 'Arena Sumida', x: 181, z: -33, big: 1 }, { n: 'Puerto', x: 162, z: 174 }, { n: 'Azotea Estación', x: -20, z: 188, y: 8.8 }, { n: 'Ginza', x: 130, z: 90 }, { n: 'Yasukuni con Meiji', x: -240, z: -240 }, { n: 'Bahía con Kanjo', x: 230, z: 240 },
  ],
  goals: [{ n: 'Mirador del Fuji', view: 1 }, { n: 'Cruce de Shibuya', x: 20, z: 38 }, { n: 'Azotea de la torre de parqueo', x: -140, z: -33, y: 26.4 }, { n: 'Muelle Daikoku', x: 77, z: 176 }, { n: 'Torre de Tokio', x: 77, z: -186 }, { n: 'Golden Gai', x: -168.8, z: 90 }, { n: 'Templo Asakusa', x: -169, z: 197 }, { n: 'Yasukuni con Meiji', x: -240, z: -240 }, { n: 'Bahía con Kanjo', x: 230, z: 240 }, { n: 'Parque Ueno', x: -169, z: -119 }],
  zone: (x, z) => x > 139 ? z > 147 ? 'Puerto' : z > 45 ? 'Akihabara' : z > -81 ? 'Sumida' : 'Marunouchi' : x > 33 ? z > 147 ? 'Muelle Daikoku' : z < -99 ? 'Torre de Tokio' : 'Shibuya' : x > -92 ? z > 147 ? 'Estación' : 'Shibuya' : z > 147 ? 'Asakusa' : z > 45 ? 'Golden Gai' : 'Shinjuku',
};
