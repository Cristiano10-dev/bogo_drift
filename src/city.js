// Bogo: ciudad abierta inspirada en Bogotá. Este plano es la única fuente: de aquí salen la física
// (por niveles, con altura) y, con tools/make-bogo.mjs, el modelo GLB. Norte = -z, oriente = +x.
// El plano se dibuja en unidades base y todo se agranda K veces en horizontal; lo marcado con `fix` conserva su tamaño.
import { ROAD, PARK } from './map.js';
import { EDGE, HALF, GATE, VIEW, TOP, PATH, near, room, ground } from './calera.js';

export const K = 1.6, FLOOR = 4.4, BASE_LIM = { x0: -252, x1: 238, z0: -252, z1: 250 };
const grow = (o) => { const q = { ...o }; for (const k of ['x', 'z', 'x0', 'x1', 'z0', 'z1', 'c', 'w', ...o.fix ? [] : ['hx', 'hz', 'r', 'rx', 'rz', 'len', 'wid']]) if (typeof q[k] === 'number') q[k] *= K; return q; };
export const LIM = grow(BASE_LIM);
const RAMP = 15, LANE = 4.5; // media rampa: 30 m de largo por 9 de ancho, 14,7 % de pendiente
function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const BASE_ROADS = [ // v: carrera (norte-sur), h: calle (oriente-occidente)
  { n: 'Carrera 30', v: 1, c: -240, w: 22 }, { n: 'Avenida Caracas', v: 1, c: -80, w: 30 }, { n: 'Carrera 13', v: 1, c: 0, w: 12 }, { n: 'Carrera Séptima', v: 1, c: 80, w: 18 }, { n: 'Avenida Circunvalar', v: 1, c: 230, w: 14 },
  { n: 'Calle 100', c: -240, w: 22 }, { n: 'Calle 72', c: -120, w: 16, from: -95 }, { n: 'Calle 26', c: 0, w: 28 }, { n: 'Calle 19', c: 120, w: 14 }, { n: 'Calle 6', c: 240, w: 18 },
].map((r) => r.v ? { ...r, x0: r.c - r.w / 2, x1: r.c + r.w / 2, z0: BASE_LIM.z0, z1: BASE_LIM.z1 } : { ...r, x0: r.from ?? BASE_LIM.x0, x1: BASE_LIM.x1, z0: r.c - r.w / 2, z1: r.c + r.w / 2 });
export const ROADS = BASE_ROADS.map(grow);

export function plan() {
  const R = rng(1538), solids = [], decks = [], ramps = [], garages = [], trees = [], buses = [], stations = [], parks = [], paths = [], kicks = [], houses = [];
  const box = (x, z, hx, hz, y0, y1, k, o) => { const s = { t: 'box', x, z, hx, hz, y0, y1, k, ...o }; solids.push(s); return s; }, cyl = (x, z, r, y0, y1, k, o) => solids.push({ t: 'cyl', x, z, r, y0, y1, k, ...o });
  const deck = (x0, z0, x1, z1, y, y2, axis) => decks.push({ x0, z0, x1, z1, y, y2: y2 ?? y, axis: axis ?? 'x' });
  const kick = (x, z, len, wid, h, axis, dir) => { const a = axis === 'x' ? [x - len / 2, z - wid / 2, x + len / 2, z + wid / 2] : [x - wid / 2, z - len / 2, x + wid / 2, z + len / 2]; deck(...a, dir > 0 ? 0 : h, dir > 0 ? h : 0, axis); kicks.push({ x, z, len, wid, h, axis, dir, y: 0 }); };

  // Edificio al que se entra manejando: pisos con columnas unidos por rampas que alternan de costado
  function garage({ name, x, z, w, d, n, rows, swap, gap, look }) {
    const B = (lx, lz, hx, hz, ...r) => swap ? box(x + lz, z + lx, hz, hx, ...r) : box(x + lx, z + lz, hx, hz, ...r);
    const D = (a, b, c, e, y, y2) => swap ? deck(x + b, z + a, x + e, z + c, y, y2, 'z') : deck(x + a, z + b, x + c, z + e, y, y2, 'x');
    const W = w / 2, H = d / 2, top = n * FLOOR;
    for (let k = 0; k < n; k++) {
      const y = k * FLOOR, y1 = y + FLOOR, s = k % 2 ? 1 : -1, c = s * (H - .6 - LANE), up = k % 2 ? -1 : 1, i = c - s * LANE;
      D(-RAMP, c - LANE, RAMP, c + LANE, up > 0 ? y : y1, up > 0 ? y1 : y);
      D(-W, -H, -RAMP, H, y1); D(RAMP, -H, W, H, y1); s < 0 ? D(-RAMP, i, RAMP, H, y1) : D(-RAMP, -H, RAMP, i, y1);
      B(0, i - s * .15, RAMP, .15, y, y1 + .95, null); B(up * (RAMP + .15), c, .15, LANE, y, y1 - .6, null); B(-up * (RAMP + .15), c, .15, LANE, y1 - .5, y1 + .95, null);
      ramps.push({ x, z, swap: !!swap, c, s, up, y, y1, i });
    }
    for (let k = 1; k <= n; k++) { // antepechos; `gap` abre la azotea por un costado para saltar
      const y = k * FLOOR; for (const s of [-1, 1]) { B(0, s * (H - .15), W, .15, y - .35, y + 1, 'antepecho', { look }); if (k === n && gap && s > 0) { for (const q of [-1, 1]) B(W - .15, q * (H + 7) / 2, .15, (H - 7) / 2, y - .35, y + 1, 'antepecho', { look }); } else B(s * (W - .15), 0, .15, H, y - .35, y + 1, 'antepecho', { look }); }
    }
    for (const s of [-1, 1]) { // primer piso: entradas en las esquinas de los lados largos y al centro de los cortos
      B(0, s * (H - .2), W - 19, .2, 0, 3, 'fachada', { look }); for (const q of [-1, 1]) { B(q * (W - 1.5), s * (H - .2), 1.5, .2, 0, 3, 'fachada', { look }); B(s * (W - .2), q * (H + 8) / 2, .2, (H - 8) / 2, 0, 3, 'fachada', { look }); }
    }
    for (let lx = -W + 9; lx <= W - 8.9; lx += (w - 18) / Math.round((w - 18) / 14)) for (const lz of rows) B(lx, lz, .55, .55, 0, top - .35, 'columna', { fix: 1 });
    for (const s of [-1, 1]) for (const lx of [-W + .5, -W / 2, W / 2, W - .5]) B(lx, s * (H - .5), .4, .4, 0, top + .9, 'columna', { fix: 1 });
    if (gap) { const a = W - 10, y = top; D(a, -6, W, 6, y, y + 1.3); kicks.push({ x: x + (swap ? 0 : W - 5), z: z + (swap ? W - 5 : 0), len: 10, wid: 12, h: 1.3, axis: swap ? 'z' : 'x', dir: 1, y }); }
    garages.push({ name, x, z, hx: swap ? H : W, hz: swap ? W : H, n, w, d, swap: !!swap, look, rows });
  }
  garage({ name: 'Parqueadero El Dorado', x: -162, z: 64, w: 104, d: 66, n: 4, rows: [-15, 0, 15], look: 'gris' });
  garage({ name: 'Obra La Sabana', x: -192, z: 179, w: 66, d: 46, n: 3, rows: [-5, 5], gap: 1, look: 'obra' });
  garage({ name: 'Centro Comercial Bogo', x: 38.5, z: -178.5, w: 90, d: 56, n: 2, rows: [-9, 9], swap: 1, look: 'ladrillo' });

  // Límite de la ciudad
  const { x0, x1, z0, z1 } = BASE_LIM, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; box(x0, mz, .5, (z1 - z0) / 2, 0, 1.1, 'barrera'); { const g = GATE / K, h = HALF / K; for (const [a, b] of [[z0, g - h], [g + h, z1]]) box(x1, (a + b) / 2, .5, (b - a) / 2, 0, 1.1, 'barrera'); } // al oriente queda abierta la vía a La Calera for (const z of [z0, z1]) box(mx, z, (x1 - x0) / 2, .5, 0, 1.1, 'barrera');

  // Parque Simón Bolívar: lago, vías internas y arboleda
  parks.push({ n: 'Parque Simón Bolívar', x0: -227, x1: -97, z0: -227, z1: -16 }); cyl(-172, -146, 24, 0, .6, 'lago'); cyl(-150, -132, 19, 0, .6, 'lago');
  paths.push({ t: 'ring', x: -162, z: -140, rx: 50, rz: 46, w: 13 }, { t: 'ring', x: -162, z: -56, rx: 32, rz: 28, w: 13 }); for (const q of [[-168, -229, -156, -184], [-229, -146, -208, -133], [-115, -146, -95, -133], [-168, -97, -156, -80], [-168, -30, -156, -14], [-133, -62, -95, -50], [-229, -62, -191, -50]]) paths.push({ t: 'rect', x0: q[0], z0: q[1], x1: q[2], z1: q[3] });
  box(-162, -56, 7, 5, 0, 9, 'templete'); kick(-162, -205, 9, 8, 2, 'z', 1);
  // Parque de la 93
  parks.push({ n: 'Parque de la 93', x0: 8, x1: 69, z0: -110, z1: -16 }); paths.push({ t: 'ring', x: 38.5, z: -63, rx: 22, rz: 31, w: 12 }); for (const q of [[32, -112, 45, -90], [32, -36, 45, -14], [4, -69, 20, -57], [57, -69, 73, -57]]) paths.push({ t: 'rect', x0: q[0], z0: q[1], x1: q[2], z1: q[3] }); cyl(38.5, -63, 5, 0, 1, 'fuente');
  const onPath = (x, z, m) => paths.some((p) => pathD(p, x, z) < m), tree = (x, z, r = 1) => { trees.push({ x, z, s: .8 + R() * .7, r: R() * 6.3, k: R() < .28 ? 1 : 0 }); cyl(x, z, .4, 0, 4, null, { fix: 1 }); };
  for (const [p, n] of [[parks[0], 250], [parks[1], 60]]) for (let i = 0, t = 0; i < n && t < 4000; t++) { const x = p.x0 + 3 + R() * (p.x1 - p.x0 - 6), z = p.z0 + 3 + R() * (p.z1 - p.z0 - 6); if (onPath(x, z, 2) || solids.some((s) => s.k !== null && sd(s, x, z) < 3) || trees.some((q) => Math.hypot(q.x - x, q.z - z) < 3.6)) continue; tree(x, z); i++; }

  // TransMilenio por la Caracas: estaciones y articulados en el separador
  for (const z of [-178, -62, 62, 178]) { box(-80, z, 2.6, 21, 0, 4.2, 'estacion'); stations.push({ x: -80, z }); }
  for (const [x, z] of [[-74.8, -170], [-85.2, -52], [-74.8, 74], [-85.2, 186]]) { box(x, z, 1.3, 9, 0, 3.3, 'bus', { fix: 1 }); buses.push({ x, z }); }

  // Edificios de manzana
  const B = (x, z, hx, hz, h, k, o) => box(x, z, hx, hz, 0, h, k, o), KIND = ['f_ladrillo', 'f_ladrillo', 'f_gris', 'f_vidrio', 'f_ladrillo'];
  for (const [a, b] of [[-229, -128], [-112, -14], [14, 113], [127, 231]]) { const L = (b - a - 7 - 22) / 3; for (let i = 0; i < 3; i++) { const z = a + 3.5 + L / 2 + i * (L + 11), k = KIND[Math.floor(R() * 5)]; if (R() < .45) { const h = 14 + R() * 26; B(-51, z, 10.5, L / 2, h, k); B(-19.5, z, 10, L / 2, 12 + R() * 34, KIND[Math.floor(R() * 5)]); } else B(-35.5, z, 26, L / 2, 16 + R() * 40, k); } }
  B(38, 44, 13, 13, 196, 'colpatria', { n: 'Torre Colpatria' }); B(22, 92, 11, 14, 150, 'f_vidrio', { n: 'BD Bacatá' }); B(54, 92, 11, 14, 96, 'f_vidrio'); B(16, 26, 5, 6, 24, 'f_ladrillo');
  for (const [x, z, hx, hz, h] of [[108, -209, 12, 13, 88], [148, -205, 13, 13, 122], [192, -206, 16, 14, 70], [112, -152, 14, 14, 104], [158, -152, 15, 13, 62], [203, -154, 13, 15, 92]]) B(x, z, hx, hz, h, R() < .7 ? 'f_vidrio' : 'f_ladrillo');
  // Plaza de toros La Santamaría: se entra por dos puertas y se derrapa en la arena
  solids.push({ t: 'ring', x: 128, z: -63, r: 34, w: 2.6, y0: 0, y1: 13, k: 'plaza', gaps: [[-.2, .2], [Math.PI - .2, Math.PI + .2]] }); parks.push({ n: 'Plaza de Toros La Santamaría', x: 128, z: -63, r: 31.4, sand: 1 });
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

  const spawns = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return { x: 152 + Math.cos(a) * 17, z: 179 + Math.sin(a) * 15, yaw: Math.atan2(-Math.sin(a), Math.cos(a)) }; }); // punto de encuentro: en ronda alrededor de la estatua
  const lamps = []; for (const r of BASE_ROADS) for (let t = (r.v ? BASE_LIM.z0 : r.x0) + 10; t < (r.v ? BASE_LIM.z1 : BASE_LIM.x1) - 8; t += 20) for (const s of [-1, 1]) { const o = r.c + s * (r.w / 2 + 1.1), [x, z] = r.v ? [o, t] : [t, o]; if (x < BASE_LIM.x0 + 1 || x > BASE_LIM.x1 - 1 || z < BASE_LIM.z0 + 1 || z > BASE_LIM.z1 - 1 || BASE_ROADS.some((q) => q !== r && x > q.x0 - 2 && x < q.x1 + 2 && z > q.z0 - 2 && z < q.z1 + 2) || solids.some((q) => q.y0 < 3 && sd(q, x, z) < .4)) continue; lamps.push({ x, z, yaw: r.v ? (s < 0 ? Math.PI / 2 : -Math.PI / 2) : (s < 0 ? 0 : Math.PI) }); }
  // Ítems: tipo, lugar y altura. Cada piloto recoge los suyos y vuelven a salir al rato
  const items = [], put = (k, x, z, y = 0) => items.push({ k, x, z, y });
  for (const [k, x, z, y] of [['x2', 152, 160], ['x2', -80 + 9, 0], ['x2', -162, -186], ['x2', 128, -63], ['x2', 80, 120], ['x2', -240, 0], ['x2', 0, -120], ['x2', -205, 64, FLOOR * 4], ['x2', 38.5, -205, FLOOR * 2], ['x3', -200, 171, FLOOR * 3], ['x3', -120, 84, FLOOR * 4], ['x3', 138.6, 80], ['turbo', -150, 0], ['turbo', 30, 0], ['turbo', 170, 0], ['turbo', 80, -180], ['turbo', 80, 60], ['turbo', -240, -120], ['turbo', -240, 170], ['turbo', 0, 60], ['turbo', 120, -240], ['turbo', -20, 240], ['turbo', -126, 215], ['escudo', -155, 71, FLOOR], ['escudo', 38.5, -160, FLOOR], ['escudo', -192, 179, FLOOR], ['escudo', 105, 46.7], ['escudo', 155.4, 63.4], ['escudo', -130, -56], ['escudo', 60.5, -63], ['escudo', 230, 60], ['puntos', -162, 84, FLOOR * 2], ['puntos', -200, 44, FLOOR * 3], ['puntos', 38.5, -150], ['puntos', -112, -140], ['puntos', 38.5, -94], ['puntos', 200, -120], ['puntos', 120, 210], ['puntos', 185, 150], ['puntos', -100, 179], ['puntos', 0, -240], ['puntos', -162, -28], ['puntos', 230, 200], ['puntos', 125, 120]]) put(k, x, z, y);

  return { items, solids, decks, ramps, garages, trees, buses, stations, parks, paths, kicks, spawns, lamps };
}

const pathD = (p, x, z) => p.t === 'rect' ? Math.max(p.x0 - x, x - p.x1, p.z0 - z, z - p.z1) : Math.abs(Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) - 1) * Math.min(p.rx, p.rz) - p.w / 2;
// Distancia con signo a cada obstáculo (negativa adentro)
export function sd(s, x, z) {
  const dx = x - s.x, dz = z - s.z;
  if (s.t === 'cyl') return Math.hypot(dx, dz) - s.r;
  if (s.t === 'ring') {
    const r = Math.hypot(dx, dz), a = Math.atan2(dz, dx); for (const [p, q] of s.gaps) { const m = (p + q) / 2, h = (q - p) / 2, e = Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))); if (e < h) return Math.max(Math.abs(r - s.r) - s.w / 2, (h - e) * s.r); }
    return Math.abs(r - s.r) - s.w / 2;
  }
  const u = Math.abs(dx) - s.hx, v = Math.abs(dz) - s.hz; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v);
}

const CELL = 16, FAR = 4, key = (i, j) => (i + 512) * 1024 + j + 512;
export class CityMap {
  constructor() {
    this.deep = true; const P = plan(); for (const k in P) if (k !== 'ramps') this[k] = P[k].map(grow); this.ramps = P.ramps;
    for (const [k, t, o] of [['turbo', .1, 0], ['escudo', .3, 3], ['x2', .42, -3], ['turbo', .55, 0], ['puntos', .66, 4], ['x3', .82, 0]]) { const p = PATH[Math.round(t * (PATH.length - 1))]; this.items.push({ k, x: p.x + Math.cos(p.yaw) * o, z: p.z - Math.sin(p.yaw) * o, y: p.y }); } this.items.push({ k: 'x2', x: VIEW.x + 12, z: VIEW.z + 8, y: TOP }, { k: 'puntos', x: VIEW.x + 8, z: VIEW.z - 14, y: TOP });
    this.cells = new Map(); this.dcells = new Map();
    const put = (M, a, b, c, d, o) => { for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++) { const k = key(i, j); M.has(k) ? M.get(k).push(o) : M.set(k, [o]); } };
    for (const s of this.solids) { const rx = s.hx ?? s.r + (s.w ?? 0), rz = s.hz ?? rx; put(this.cells, s.x - rx - FAR, s.z - rz - FAR, s.x + rx + FAR, s.z + rz + FAR, s); } for (const d of this.decks) put(this.dcells, d.x0, d.z0, d.x1, d.z1, d);
    // Vuelta de referencia por las avenidas del borde (para el minimapa y lo que espera una pista)
    this.line = []; const c = [[-240, -240], [230, -240], [230, 240], [-240, 240]].map((q) => q.map((v) => v * K)); c.forEach(([x, z], i) => { const [u, v] = c[(i + 1) % 4], n = Math.round(Math.hypot(u - x, v - z) / 2); for (let k = 0; k < n; k++) this.line.push([x + (u - x) * k / n, z + (v - z) * k / n]); });
  }
  // Suelo más alto al que se puede apoyar un auto que va a la altura y
  height(x, z, y = 0) {
    if (x > EDGE) return ground(x, z);
    let b = 0; const L = this.dcells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!L) return b;
    for (const d of L) { if (x < d.x0 || x > d.x1 || z < d.z0 || z > d.z1) continue; const h = d.y === d.y2 ? d.y : d.y + (d.y2 - d.y) * (d.axis === 'x' ? (x - d.x0) / (d.x1 - d.x0) : (z - d.z0) / (d.z1 - d.z0)); if (h > b && h <= y + .7) b = h; }
    return b;
  }
  dist(x, z, y = 0) {
    let b = x > EDGE - 8 ? Math.min(FAR, room(x, z)) : FAR; const L = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!L) return b;
    for (const s of L) if (y + .2 < s.y1 && y + 1.2 > s.y0) { const d = sd(s, x, z); if (d < b) b = d; }
    return b;
  }
  // Fracción del trayecto libre de paredes, para que la cámara no quede detrás de un muro (columnas y árboles no cuentan)
  sight(x0, y0, z0, x1, y1, z1) {
    for (let k = 3; k <= 12; k++) { const t = k / 12, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t; for (const s of this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (s.k !== 'columna' && !(s.t === 'cyl' && s.r < 1) && y > s.y0 - .2 && y < s.y1 + .2 && sd(s, x, z) < .3) return Math.max(.3, (k - 1) / 12); }
    return 1;
  }
  surface(x, z, y = 0) {
    if (y > .5 || x > EDGE) return ROAD; if (this.paths.some((p) => pathD(p, x, z) < 0)) return ROAD;
    for (const p of this.parks) if (p.r ? Math.hypot(x - p.x, z - p.z) < p.r : x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return PARK;
    return ROAD;
  }
  nearest(x, z) { // centro de carril más cercano sin obstáculos
    let b = null; if (x > EDGE + 4) { for (const p of PATH) { const d = Math.hypot(p.x - x, p.z - z); if (p.x > EDGE && (!b || d < b.d)) b = { i: 0, d, x: p.x, z: p.z, y: p.y, yaw: p.yaw }; } return b; } for (const r of ROADS) for (const s of [-1, 1]) { const o = r.c + s * r.w * (r.n === 'Avenida Caracas' ? .36 : .22); for (let t = LIM.z0 + 14; t <= LIM.x1 - 8; t += 5) { const [X, Z] = r.v ? [o, t] : [t, o]; if (X < r.x0 || X > LIM.x1 - 5 || this.dist(X, Z) < 2.5) continue; const d = Math.hypot(X - x, Z - z); if (!b || d < b.d) b = { i: 0, d, x: X, z: Z, yaw: r.v ? (s > 0 ? Math.PI : 0) : (s > 0 ? Math.PI / 2 : -Math.PI / 2) }; } }
    return b;
  }
  // Nombre del lugar para el marcador
  where(x, z, y = 0) {
    if (x > EDGE + 2) return Math.hypot(x - VIEW.x, z - VIEW.z) < VIEW.r ? 'Mirador de La Calera' : `Vía a La Calera. ${Math.round(y)} m de ascenso`;
    for (const g of this.garages) if (Math.abs(x - g.x) < g.hx && Math.abs(z - g.z) < g.hz) { const k = Math.round(y / FLOOR); return `${g.name}. ${k >= g.n ? 'Azotea' : `Piso ${k + 1}`}`; }
    for (const p of this.parks) if (p.r ? Math.hypot(x - p.x, z - p.z) < p.r : x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.n;
    for (const r of ROADS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.n;
    x /= K; z /= K; return x > 88 ? z > 126 ? 'Plaza de Bolívar' : z > 14 ? 'La Candelaria' : z > -112 ? 'Torres del Parque' : 'Centro Financiero' : x > 5 ? z > 126 ? 'Las Cruces' : z > 14 ? 'Torre Colpatria' : 'Zona Rosa' : x > -66 ? z > 14 ? 'Centro' : 'Chapinero' : 'La Sabana';
  }
}

// Metas de los duelos: se llega primero a uno de estos lugares
export const GOALS = [
  { n: 'Mirador de La Calera', x: VIEW.x, z: VIEW.z, y: TOP }, { n: 'Plaza de Bolívar', x: 152, z: 200 }, { n: 'Calle 100 con Carrera 30', x: -240, z: -240 }, { n: 'Calle 6 con Carrera 30', x: -240, z: 240 }, { n: 'Zona Rosa', x: 80, z: -178 }, { n: 'Plaza de Toros', x: 80, z: -63 },
  { n: 'Parque Simón Bolívar', x: -162, z: -94 }, { n: 'Azotea El Dorado', x: -190, z: 64, y: FLOOR * 4 }, { n: 'Portal de la 26', x: -112, z: 0 }, { n: 'Chorro de Quevedo', x: 138.6, z: 46.7 }, { n: 'Calle 100 con Circunvalar', x: 230, z: -240 },
].map((g, i) => i ? { y: 0, ...g, x: g.x * K, z: g.z * K } : g);
// Hacia dónde apuntar la flecha: a La Calera se entra y se sale por su única vía
export function guide(x, z, g) {
  const up = g.x > EDGE, on = x > EDGE - 6; if (!on && up) return { x: EDGE - 4, z: GATE }; if (!on) return g;
  if (up && Math.hypot(x - g.x, z - g.z) < 50) return g; const n = near(x, z); if (!n) return up ? g : PATH.at(-2); if (!up && n.i < 14) return { x: EDGE - 20, z: GATE }; return PATH[Math.max(0, Math.min(PATH.length - 1, n.i + (up ? 13 : -13)))];
}
