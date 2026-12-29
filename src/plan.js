// Herramientas para dibujar el plano de una ciudad en unidades base; al cargar se agranda K veces en horizontal.
// Lo marcado con `fix` conserva su tamaño.
export const K = 1.6, FLOOR = 4.4, BASE_LIM = { x0: -252, x1: 238, z0: -252, z1: 250 };
export const grow = (o) => { const q = { ...o }; for (const k of ['x', 'z', 'x0', 'x1', 'z0', 'z1', 'c', 'w', ...o.fix ? [] : ['hx', 'hz', 'r', 'rx', 'rz', 'len', 'wid']]) if (typeof q[k] === 'number') q[k] *= K; return q; };
const RAMP = 15, LANE = 4.5; // media rampa: 30 de largo por 9 de ancho
function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// v: vía norte-sur; `from`: dónde empieza una calle que no cruza todo; `mid`: tiene separador con obstáculos
export const lanes = (list) => list.map((r) => r.v ? { ...r, x0: r.c - r.w / 2, x1: r.c + r.w / 2, z0: BASE_LIM.z0, z1: BASE_LIM.z1 } : { ...r, x0: r.from ?? BASE_LIM.x0, x1: BASE_LIM.x1, z0: r.c - r.w / 2, z1: r.c + r.w / 2 });
export const pathD = (p, x, z) => p.t === 'rect' ? Math.max(p.x0 - x, x - p.x1, p.z0 - z, z - p.z1) : Math.abs(Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) - 1) * Math.min(p.rx, p.rz) - p.w / 2;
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
export function builder(seed, roads) {
  const R = rng(seed), P = { solids: [], decks: [], ramps: [], garages: [], trees: [], parks: [], paths: [], kicks: [], spawns: [], lamps: [], items: [], crowds: [] }, { solids, decks, ramps, garages, trees, parks, paths, kicks, items } = P;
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
  // Límite de la ciudad, abierto donde sale la vía de montaña
  const limits = (hill) => { const { x0, x1, z0, z1 } = BASE_LIM, g = hill.gate / K, h = hill.half / K; box(x0, (z0 + z1) / 2, .5, (z1 - z0) / 2, 0, 1.1, 'barrera'); for (const [a, b] of [[z0, g - h], [g + h, z1]]) box(x1, (a + b) / 2, .5, (b - a) / 2, 0, 1.1, 'barrera'); for (const z of [z0, z1]) box((x0 + x1) / 2, z, (x1 - x0) / 2, .5, 0, 1.1, 'barrera'); };
  const park = (n, x0, z0, x1, z1) => { const p = { n, x0, x1, z0, z1 }; parks.push(p); return p; }, ring = (x, z, rx, rz, w) => paths.push({ t: 'ring', x, z, rx, rz, w }), lane = (...q) => { for (const [x0, z0, x1, z1] of q) paths.push({ t: 'rect', x0, z0, x1, z1 }); };
  // Arboleda sin tapar vías internas ni otros obstáculos
  const wood = (p, n, k = () => R() < .28 ? 1 : 0) => { for (let i = 0, t = 0; i < n && t < 4000; t++) { const x = p.x0 + 3 + R() * (p.x1 - p.x0 - 6), z = p.z0 + 3 + R() * (p.z1 - p.z0 - 6); if (paths.some((q) => pathD(q, x, z) < 2) || solids.some((s) => s.k !== null && sd(s, x, z) < 3) || trees.some((q) => Math.hypot(q.x - x, q.z - z) < 3.6)) continue; trees.push({ x, z, s: .8 + R() * .7, r: R() * 6.3, k: k() }); cyl(x, z, .4, 0, 4, null, { fix: 1 }); i++; } };
  const lamps = () => { for (const r of roads) for (let t = (r.v ? BASE_LIM.z0 : r.x0) + 10; t < (r.v ? BASE_LIM.z1 : BASE_LIM.x1) - 8; t += 20) for (const s of [-1, 1]) { const o = r.c + s * (r.w / 2 + 1.1), [x, z] = r.v ? [o, t] : [t, o]; if (x < BASE_LIM.x0 + 1 || x > BASE_LIM.x1 - 1 || z < BASE_LIM.z0 + 1 || z > BASE_LIM.z1 - 1 || roads.some((q) => q !== r && x > q.x0 - 2 && x < q.x1 + 2 && z > q.z0 - 2 && z < q.z1 + 2) || solids.some((q) => q.y0 < 3 && sd(q, x, z) < .4)) continue; P.lamps.push({ x, z, yaw: r.v ? (s < 0 ? Math.PI / 2 : -Math.PI / 2) : (s < 0 ? 0 : Math.PI) }); } };
  const meet = (x, z, rx, rz) => { P.spawns = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return { x: x + Math.cos(a) * rx, z: z + Math.sin(a) * rz, yaw: Math.atan2(-Math.sin(a), Math.cos(a)) }; }); };
  // Ítems: { x2: [[x, z, piso?], …] }
  const put = (o) => { for (const k in o) for (const [x, z, f = 0] of o[k]) items.push({ k, x, z, y: f * FLOOR }); };
  // Público: rectángulo donde se reparten `n` personas mirando hacia `yaw`
  const crowd = (x, z, hx, hz, n, yaw = 0) => P.crowds.push({ x, z, hx, hz, n, yaw });
  return { P, R, box, cyl, deck, kick, garage, limits, park, ring, lane, wood, lamps, meet, put, crowd, pick: (a) => a[Math.floor(R() * a.length)], arena: (x, z, r, k, name, gaps = [[-.2, .2], [Math.PI - .2, Math.PI + .2]]) => { solids.push({ t: 'ring', x, z, r, w: 2.6, y0: 0, y1: 13, k, gaps }); parks.push({ n: name, x, z, r: r - 2.6, sand: 1 }); } };
}
