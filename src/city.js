// Mapa físico de una ciudad o de una carretera entre ciudades: pisos con altura, obstáculos y consultas de juego.
// Los planos están en src/cities; de ellos salen esta física y, con tools/make-city.mjs, los modelos GLB.
import { ROAD, PARK } from './map.js';
import { K, FLOOR, BASE_LIM, grow, pathD, sd } from './plan.js';
import bogo from './cities/bogo.js';
import medellin from './cities/medellin.js';
import cali from './cities/cali.js';
import tokio from './cities/tokio.js';
import losangeles from './cities/losangeles.js';
import dubai from './cities/dubai.js';
import { LINKS } from './cities/links.js';
import { stations, blocks } from './estaciones.js';
import { vallas, postes } from './vallas.js';
import { zonas, palos } from './zonas.js';
export { K, FLOOR, sd };

// Ningún árbol en la calzada: se quita con su tronco, que también choca. Medidas del plano; el margen, en metros
const despeja = (P, vias) => { const out = P.trees.filter((t) => vias.edge(t.x * K, t.z * K) < 1.9); if (!out.length) return P; const at = new Set(out.map((t) => t.x + ',' + t.z)); P.trees = P.trees.filter((t) => !at.has(t.x + ',' + t.z)); P.solids = P.solids.filter((q) => !(q.t === 'cyl' && q.k === null && q.r <= .5 && at.has(q.x + ',' + q.z))); return P; };
const limpia = (d) => d.vias ? { ...d, plan: () => despeja(d.plan(), d.vias) } : d;
export const LIM = grow(BASE_LIM), DEFS = Object.fromEntries([bogo, medellin, cali, tokio, losangeles, dubai, ...LINKS].map((d) => [d.id, limpia(d)]));
const CELL = 16, FAR = 4, key = (i, j) => (i + 512) * 1024 + j + 512;
export class CityMap {
  // `plano`: el resultado de `plan()` ya calculado (public/planos). Calcularlo toma más de un segundo y congelaría el juego
  constructor(id = 'bogo', plano = null) {
    const D = DEFS[id], hill = this.hill = D.hill, V = hill.view; this.deep = true; this.def = D; this.id = id; this.link = !!D.link; this.vias = D.vias ?? null; this.lim = D.link ? null : D.lim ? grow(D.lim) : LIM; this.roads = D.roads.map(grow); const P = plano ?? D.plan(); for (const k in P) if (k !== 'ramps' && k !== 'canal') this[k] = P[k].map(grow); this.ramps = P.ramps;
    const spot = (g) => g.view ? { n: g.n, big: g.big, x: V.x, z: V.z, y: V.y } : { y: 0, ...g, x: g.x * K, z: g.z * K }; this.places = D.places.map(spot); this.goals = D.goals.map(spot); this.portals = D.portals.map(grow); this.square = D.square && grow(D.square);
    const H = hill.path, side = (t, o) => { const p = H[Math.round(t * (H.length - 1))]; return { x: p.x + Math.cos(p.yaw) * o, z: p.z - Math.sin(p.yaw) * o, y: p.y }; };
    for (const [k, t, o] of [['turbo', .1, 0], ['escudo', .3, 3], ['x2', .42, -3], ['turbo', .55, 0], ['puntos', .66, 4], ['x3', .82, 0]]) this.items.push({ k, ...side(t, o) }); if (!D.link) this.items.push({ k: 'x2', x: V.x + 12, z: V.z + 8, y: V.y }, { k: 'puntos', x: V.x + 8, z: V.z - 14, y: V.y });
    if (D.link) { // dos explanadas: por cada una se llega a una ciudad
      const e = [[H[0], hill.pads[0], 1], [H.at(-1), hill.pads[1], -1]]; this.portals = e.map(([p, q], i) => ({ to: D.ends[i], x: q.x, z: q.z, y: q.y, end: i, arrive: 1 })); this.starts = e.map(([, , s], i) => { const p = H[i ? H.length - 9 : 8]; return { x: p.x, z: p.z, y: p.y, yaw: p.yaw + (s < 0 ? Math.PI : 0) }; }); this.spawns = this.starts; this.places = this.goals = [];
    }
    for (const v of vallas(id)) this.solids.push(...postes(v));
    this.zonas = zonas(this); this.solids.push(...palos(this.zonas)); for (const z of this.zonas) this.places.push({ n: `Zona ${z.n}`, x: z.P[1].x, z: z.P[1].z, y: z.P[1].y, zona: 1 });
    this.stations = stations(id); for (const s of this.stations) { this.solids.push(...blocks(s)); this.places.push({ n: s.n, x: s.x + Math.sin(s.yaw) * 6.1, z: s.z + Math.cos(s.yaw) * 6.1, y: 0, gas: 1 }); }
    const xs = H.map((p) => p.x), zs = H.map((p) => p.z); const Q = this.lim; this.box = { x0: Math.min(...xs, Q ? Q.x0 - 27 : 1e9) - (D.link ? 90 : 0), x1: Math.max(...xs) + 90, z0: Math.min(...zs, Q ? Q.z0 - 27 : 1e9) - 60, z1: Math.max(...zs, Q ? Q.z1 - 30 : -1e9) + 60 };
    this.cells = new Map(); this.dcells = new Map();
    const put = (M, a, b, c, d, o) => { for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++) { const k = key(i, j); M.has(k) ? M.get(k).push(o) : M.set(k, [o]); } };
    for (const s of this.solids) { const g = s.a ? Math.hypot(s.hx, s.hz) : 0, rx = g || (s.hx ?? s.r + (s.w ?? 0)), rz = g || (s.hz ?? rx); put(this.cells, s.x - rx - FAR, s.z - rz - FAR, s.x + rx + FAR, s.z + rz + FAR, s); } for (const d of this.decks) put(this.dcells, d.x0, d.z0, d.x1, d.z1, d);
    // Vuelta de referencia por las avenidas del borde (para lo que espera una pista)
    this.line = []; if (D.link) this.line = H.map((p) => [p.x, p.z]); else if (this.vias) this.line = this.vias.streets.filter((v) => !v.ring).sort((a, b) => b.len - a.len)[0].path.map((p) => [p.x, p.z]); else { const c = [[-240, -240], [230, -240], [230, 240], [-240, 240]].map((q) => q.map((v) => v * K)); c.forEach(([x, z], i) => { const [u, v] = c[(i + 1) % 4], n = Math.round(Math.hypot(u - x, v - z) / 2); for (let k = 0; k < n; k++) this.line.push([x + (u - x) * k / n, z + (v - z) * k / n]); }); }
  }
  // Por dónde se aparece al llegar desde una carretera
  entry(link) { const p = this.portals.find((q) => q.link === link); return p ? { x: p.x + Math.sin(p.yaw) * 34, z: p.z + Math.cos(p.yaw) * 34 + 4, y: 0, yaw: p.yaw } : this.spawns[0]; }
  // Suelo más alto al que se puede apoyar un auto que va a la altura y
  height(x, z, y = 0) {
    if (x > this.hill.edge) return this.hill.ground(x, z);
    let b = this.vias ? this.vias.height(x, z, y) : 0; const L = this.dcells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!L) return b;
    for (const d of L) { if (x < d.x0 || x > d.x1 || z < d.z0 || z > d.z1) continue; const h = d.y === d.y2 ? d.y : d.y + (d.y2 - d.y) * (d.axis === 'x' ? (x - d.x0) / (d.x1 - d.x0) : (z - d.z0) / (d.z1 - d.z0)); if (h > b && h <= y + .7) b = h; }
    return b;
  }
  dist(x, z, y = 0) {
    let b = x > this.hill.edge - 8 ? Math.min(FAR, this.hill.room(x, z)) : FAR; if (this.vias) b = Math.min(b, this.vias.dist(x, z, y)); const L = this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!L) return b;
    for (const s of L) if (y + .2 < s.y1 && y + 1.2 > s.y0) { const d = sd(s, x, z); if (d < b) b = d; }
    return b;
  }
  // Fracción del trayecto libre de paredes, para que la cámara no quede detrás de un muro (columnas y árboles no cuentan)
  sight(x0, y0, z0, x1, y1, z1) {
    for (let k = 3; k <= 12; k++) { const t = k / 12, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t; if (this.vias?.over(x, z).some((q) => q.d < q.v.half + .35 && y < q.y + (q.d > q.v.half - .5 ? 1.1 : 0) && (q.y < 4.6 || y > q.y - 1.4))) return Math.max(.3, (k - 1) / 12); for (const s of this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (s.k !== 'columna' && s.k !== 'pilar' && !(s.t === 'cyl' && s.r < 1) && y > s.y0 - .2 && y < s.y1 + .2 && sd(s, x, z) < .3) return Math.max(.3, (k - 1) / 12); }
    return 1;
  }
  surface(x, z, y = 0) {
    if (y > .5 || x > this.hill.edge || this.vias && this.vias.edge(x, z) < .3) return ROAD; if (this.paths.some((p) => pathD(p, x, z) < 0)) return ROAD;
    for (const p of this.parks) if (p.r ? Math.hypot(x - p.x, z - p.z) < p.r : x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return PARK;
    return ROAD;
  }
  nearest(x, z) { // centro de carril más cercano sin obstáculos
    let b = null; const H = this.hill; if (x > H.edge + 4) { for (const p of H.path) { const d = Math.hypot(p.x - x, p.z - z); if (p.x > H.edge && (!b || d < b.d)) b = { i: 0, d, x: p.x, z: p.z, y: p.y, yaw: p.yaw }; } return b; }
    if (this.vias) { for (const v of this.vias.streets) for (let i = 2; i < v.path.length - 2; i++) { const p = v.path[i]; if (p.off) continue; for (const o of [-.5, .5]) { const X = p.x + Math.cos(p.yaw) * o * v.half, Z = p.z - Math.sin(p.yaw) * o * v.half, d = Math.hypot(X - x, Z - z); if ((!b || d < b.d) && this.dist(X, Z) > 2.5 && X < this.lim.x1 - 6) b = { i: 0, d, x: X, z: Z, yaw: p.yaw + (o > 0 && !v.ring ? Math.PI : 0) }; } } return b; }
    for (const r of this.roads) for (const s of [-1, 1]) { const o = r.c + s * r.w * (r.mid ? .36 : .22); for (let t = LIM.z0 + 14; t <= LIM.x1 - 8; t += 5) { const [X, Z] = r.v ? [o, t] : [t, o]; if (X < r.x0 || X > LIM.x1 - 5 || this.dist(X, Z) < 2.5) continue; const d = Math.hypot(X - x, Z - z); if (!b || d < b.d) b = { i: 0, d, x: X, z: Z, yaw: r.v ? (s > 0 ? Math.PI : 0) : (s > 0 ? Math.PI / 2 : -Math.PI / 2) }; } }
    return b;
  }
  onRoad(x, z) { return this.vias ? this.vias.edge(x, z) < 0 : this.roads.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1); }
  // Nombre del lugar para el marcador
  where(x, z, y = 0) {
    const D = this.def, V = this.hill.view; if (D.link) return D.name; if (x > this.hill.edge + 2) return Math.hypot(x - V.x, z - V.z) < V.r ? D.viewName : `${D.hillName}. ${Math.round(y)} m de ascenso`;
    for (const g of this.garages) if (Math.abs(x - g.x) < g.hx && Math.abs(z - g.z) < g.hz) { const k = Math.round(y / FLOOR); return `${g.name}. ${k >= g.n ? 'Azotea' : `Piso ${k + 1}`}`; }
    if (this.vias) { const q = this.vias.deckAt(x, z, y) ?? this.vias.street(x, z); if (q && q.d < q.v.half) return q.v.n; }
    for (const p of this.parks) if (p.r ? Math.hypot(x - p.x, z - p.z) < p.r : x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p.n;
    for (const r of this.roads) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.n;
    return D.zone(x / K, z / K);
  }
}
