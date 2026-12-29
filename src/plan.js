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
  let dx = x - s.x, dz = z - s.z; if (s.a) { const c = Math.cos(s.a), n = Math.sin(s.a), u = dx * c - dz * n; dz = dx * n + dz * c; dx = u; } // `a`: giro del edificio
  if (s.t === 'cyl') return Math.hypot(dx, dz) - s.r;
  if (s.t === 'ring') {
    const r = Math.hypot(dx, dz), a = Math.atan2(dz, dx); for (const [p, q] of s.gaps) { const m = (p + q) / 2, h = (q - p) / 2, e = Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))); if (e < h) return Math.max(Math.abs(r - s.r) - s.w / 2, (h - e) * s.r); }
    return Math.abs(r - s.r) - s.w / 2;
  }
  const u = Math.abs(dx) - s.hx, v = Math.abs(dz) - s.hz; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v);
}
export function builder(seed, roads, L0 = {}) {
  const { lim: BASE = BASE_LIM, vias = null } = L0;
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
  const limits = (hill) => { const { x0, x1, z0, z1 } = BASE, g = hill.gate / K, h = hill.half / K; box(x0, (z0 + z1) / 2, .5, (z1 - z0) / 2, 0, 1.1, 'barrera'); for (const [a, b] of [[z0, g - h], [g + h, z1]]) box(x1, (a + b) / 2, .5, (b - a) / 2, 0, 1.1, 'barrera'); for (const z of [z0, z1]) box((x0 + x1) / 2, z, (x1 - x0) / 2, .5, 0, 1.1, 'barrera'); };
  const park = (n, x0, z0, x1, z1) => { const p = { n, x0, x1, z0, z1 }; parks.push(p); return p; }, ring = (x, z, rx, rz, w) => paths.push({ t: 'ring', x, z, rx, rz, w }), lane = (...q) => { for (const [x0, z0, x1, z1] of q) paths.push({ t: 'rect', x0, z0, x1, z1 }); };
  // Arboleda sin tapar vías internas ni otros obstáculos
  const wood = (p, n, k = () => R() < .28 ? 1 : 0) => { for (let i = 0, t = 0; i < n && t < 4000; t++) { const x = p.x0 + 3 + R() * (p.x1 - p.x0 - 6), z = p.z0 + 3 + R() * (p.z1 - p.z0 - 6); if (paths.some((q) => pathD(q, x, z) < 2) || solids.some((s) => s.k !== null && sd(s, x, z) < 3) || trees.some((q) => Math.hypot(q.x - x, q.z - z) < 3.6)) continue; trees.push({ x, z, s: .8 + R() * .7, r: R() * 6.3, k: k() }); cyl(x, z, .4, 0, 4, null, { fix: 1 }); i++; } };
  const lamps = () => { for (const r of roads) for (let t = (r.v ? BASE.z0 : r.x0) + 10; t < (r.v ? BASE.z1 : BASE.x1) - 8; t += 20) for (const s of [-1, 1]) { const o = r.c + s * (r.w / 2 + 1.1), [x, z] = r.v ? [o, t] : [t, o]; if (x < BASE.x0 + 1 || x > BASE.x1 - 1 || z < BASE.z0 + 1 || z > BASE.z1 - 1 || roads.some((q) => q !== r && x > q.x0 - 2 && x < q.x1 + 2 && z > q.z0 - 2 && z < q.z1 + 2) || solids.some((q) => q.y0 < 3 && sd(q, x, z) < .4)) continue; P.lamps.push({ x, z, yaw: r.v ? (s < 0 ? Math.PI / 2 : -Math.PI / 2) : (s < 0 ? 0 : Math.PI) }); } };
  const meet = (x, z, rx, rz) => { P.spawns = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return { x: x + Math.cos(a) * rx, z: z + Math.sin(a) * rz, yaw: Math.atan2(-Math.sin(a), Math.cos(a)) }; }); };
  // Ítems: { x2: [[x, z, piso?], …] }
  const put = (o) => { for (const k in o) for (const [x, z, f = 0] of o[k]) items.push({ k, x, z, y: f * FLOOR }); };
  // Público: rectángulo donde se reparten `n` personas mirando hacia `yaw`
  const crowd = (x, z, hx, hz, n, yaw = 0) => P.crowds.push({ x, z, hx, hz, n, yaw });
  // ---------- Ciudad de avenidas curvas ----------
  const V = vias, W2 = (a, u, v) => [Math.cos(a) * u + Math.sin(a) * v, -Math.sin(a) * u + Math.cos(a) * v], keep = [];
  // ¿Cabe un edificio de hx × hz girado `a` sin tocar vías, puentes, parques ni a otros?
  const fits = (x, z, hx, hz, a, m = 3, gap = 2.5) => { const far = Math.hypot(hx, hz) + gap + 2, near = solids.filter((s) => { const r = far + (s.hx ? Math.hypot(s.hx, s.hz) : s.r + (s.w ?? 0)); return Math.abs(s.x - x) < r && Math.abs(s.z - z) < r; }); const nx = Math.max(2, Math.ceil(hx / 5)), nz = Math.max(2, Math.ceil(hz / 5)); for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) { const [u, v] = W2(a, i / nx * hx, j / nz * hz), X = x + u, Z = z + v; if (X < BASE.x0 + 4 || X > BASE.x1 - 4 || Z < BASE.z0 + 4 || Z > BASE.z1 - 4) return false; if (V.edge(X * K, Z * K) < m * K || V.river(X * K, Z * K) < 3 * K || V.rail && V.rail.path.some((p) => Math.abs(p.x - X * K) < 7 && Math.abs(p.z - Z * K) < 7)) return false; if (V.over(X * K, Z * K).some((q) => q.d < q.v.half + 2.5)) return false; if (parks.some((p) => p.r ? Math.hypot(X - p.x, Z - p.z) < p.r + 3 : X > p.x0 - 2 && X < p.x1 + 2 && Z > p.z0 - 2 && Z < p.z1 + 2) || keep.some((p) => X > p[0] && X < p[2] && Z > p[1] && Z < p[3]) || garages.some((g) => Math.abs(X - g.x) < g.hx + 5 && Math.abs(Z - g.z) < g.hz + 5)) return false; if (near.some((s) => sd(s, X, Z) < gap)) return false; } return true; };
  // Fila de edificios a los dos lados de cada vía, con el frente hacia ella. `make(x, z, a, vía)` decide cuáles
  const rows = (make, { every = 1, depth = 0 } = {}) => { for (const v of V.streets) { if (v.ring) continue; for (const o of [-1, 1]) for (let s = 10 + R() * 14; s < v.len - 12;) { const q = v.path[Math.min(v.path.length - 1, v.path.findIndex((p) => p.s >= s))], b = make(q.x / K, q.z / K, v); if (!b) { s += 18; continue; } const a = q.yaw + (o > 0 ? -Math.PI / 2 : Math.PI / 2), off = o * (v.half / K + 4.2 + depth + b.hz), x = q.x / K + Math.cos(q.yaw) * off, z = q.z / K - Math.sin(q.yaw) * off; if (R() < every && fits(x, z, b.hx, b.hz, a)) { box(x, z, b.hx, b.hz, 0, b.h, b.k, { a, front: 1, det: b.det ?? 0, ...b.o }); s += (b.hx * 2 + 3 + R() * 5) * K; } else s += 9; } } };
  const lampsVia = (every = 26) => { for (const v of V.streets) { if (v.ring) continue; let side = 1; for (let s = 12; s < v.len - 8; s += every * K / (v.main ? 1 : 1.2)) { side = -side; for (const o of v.main ? [-1, 1] : [side]) { const q = v.path.find((p) => p.s >= s), w = o * (v.half + 1.6), x = q.x + Math.cos(q.yaw) * w, z = q.z - Math.sin(q.yaw) * w; if (q.off || V.edge(x, z) < 1.1 || V.river(x, z) < 1 || V.over(x, z).some((d) => d.d < d.v.half + 1.5) || solids.some((b) => b.k !== null && b.y0 < 3 && Math.abs(b.x - x / K) < 95 && Math.abs(b.z - z / K) < 95 && sd(b, x / K, z / K) < .5) || x < (BASE.x0 + 2) * K || x > (BASE.x1 - 2) * K || z < (BASE.z0 + 2) * K || z > (BASE.z1 - 2) * K) continue; P.lamps.push({ x: x / K, z: z / K, yaw: q.yaw + (o > 0 ? -Math.PI / 2 : Math.PI / 2) }); } } } };
  // Pilares bajo los puentes, sin caer en la vía que pasa por debajo
  const piers = () => { for (const v of V.decks) for (let s = 14; s < v.len; s += 23) { const q = v.path.find((p) => p.s >= s); if (!q || q.y < 4.9) continue; const cross = V.streets.some((r) => r.n !== v.on && r.path.some((p) => !p.off && Math.hypot(p.x - q.x, p.z - q.z) < r.half + 2.5)); if (!cross && !V.decks.some((d) => d !== v && d.path.some((p) => p.y < q.y - 2 && Math.hypot(p.x - q.x, p.z - q.z) < d.half + 2))) cyl(q.x / K, q.z / K, .62, 0, q.y - 1.1, 'pila', { yaw: q.yaw, half: v.half }); } };
  // Columnas de una vía férrea elevada, fuera de las calles
  const railPosts = (h, every = 21, k = 'pilar') => { for (let s = 8; s < V.rail.len; s += every) { const q = V.rail.path.find((p) => p.s >= s); if (q && V.edge(q.x, q.z) > 1.8 && V.river(q.x, q.z) > 1 && !V.over(q.x, q.z).some((d) => d.d < d.v.half + 2) && q.z > (BASE.z0 + 3) * K && q.z < (BASE.z1 - 3) * K) cyl(q.x / K, q.z / K, .55, 0, h, k); } };
  // Glorietas: isla con pasto y árboles alrededor de un monumento
  const islands = (mon = {}) => { for (const v of V.streets) if (v.ring) { const x = v.ring.x / K, z = v.ring.z / K, r = (v.ring.r - v.half) / K; parks.push({ n: v.n, x, z, r, isla: 1 }); const m = mon[v.n]; if (m) cyl(x, z, m.r ?? 2.2, 0, m.h ?? 9, m.k, { tone: m.tone }); if (r > 9) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .4, u = x + Math.cos(a) * r * .72, w = z + Math.sin(a) * r * .72; trees.push({ x: u, z: w, s: .8 + R() * .4, r: R() * 6.3, k: m?.tree ?? 1 }); cyl(u, w, .4, 0, 4, null, { fix: 1 }); } } };
  // Autos estacionados y árboles de andén: llenan la orilla de las calles sin tapar la calzada
  const COCHE = ['#d9dcdf', '#23262b', '#8d9298', '#7a1f22', '#1f3f6b', '#e4e0d4', '#3f4a3c', '#a86a2c'];
  const curb = ({ autos = 150, verdes = 260, kind = () => 0 } = {}) => { const S = V.streets.filter((v) => !v.ring); let a = 0, g = 0; for (let t = 0; t < 9000 && (a < autos || g < verdes); t++) { const v = S[Math.floor(R() * S.length)], q = v.path[3 + Math.floor(R() * (v.path.length - 6))], o = R() < .5 ? 1 : -1, car = a < autos && !v.main && R() < .5, w = o * (v.half + (car ? 2.3 : 2.2)), x = (q.x + Math.cos(q.yaw) * w) / K, z = (q.z - Math.sin(q.yaw) * w) / K; if (q.off) continue; if (car) { if (!fits(x, z, .65, 1.6, q.yaw, .72, 1)) continue; box(x, z, .92, 2.2, 0, 1.45, 'coche', { fix: 1, a: q.yaw + (o > 0 ? Math.PI : 0) + 1e-4, c: COCHE[Math.floor(R() * COCHE.length)], v: Math.floor(R() * 3) }); a++; } else if (g < verdes) { if (!fits(x, z, .5, .5, 0, .85, 4.4)) continue; trees.push({ x, z, s: .72 + R() * .4, r: R() * 6.3, k: kind(R()), pot: 1 }); cyl(x, z, .3, 0, 4, null, { fix: 1 }); g++; } } };
  return { curb, fits, rows, railPosts, lampsVia, piers, islands, keep, P, R, box, cyl, deck, kick, garage, limits, park, ring, lane, wood, lamps, meet, put, crowd, pick: (a) => a[Math.floor(R() * a.length)], arena: (x, z, r, k, name, gaps = [[-.2, .2], [Math.PI - .2, Math.PI + .2]]) => { solids.push({ t: 'ring', x, z, r, w: 2.6, y0: 0, y1: 13, k, gaps }); parks.push({ n: name, x, z, r: r - 2.6, sand: 1 }); } };
}
