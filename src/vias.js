// Avenidas curvas, glorietas y puentes. Se definen en unidades base y aquí quedan en metros.
// Una vía es una curva por puntos; las elevadas (`up`) llevan altura, barandas y rampas de tierra.
import { K } from './plan.js';

const CELL = 32, STEP = 4, key = (i, j) => (i + 512) * 1024 + j + 512, CLEAR = 4.5, FREE = 4;
function curve(raw) {
  const p = [], n = raw.length, at = (i) => raw[Math.max(0, Math.min(n - 1, i))].map((v) => v * K);
  for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / STEP)); for (let k = 0; k < m; k++) { const t = k / m, f = (q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); p.push({ x: f(0), z: f(1), y: 0 }); } }
  p.push({ x: at(n - 1)[0], z: at(n - 1)[1], y: 0 }); return p;
}
function finish(v) { const p = v.path; let s = 0; p.forEach((q, i) => { if (i) s += Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z); q.s = s; const N = p.length, c = v.ring ? p[(i + 1) % (N - 1)] : p[Math.min(i + 1, N - 1)], d = v.ring ? p[(i - 1 + N - 1) % (N - 1)] : p[Math.max(i - 1, 0)]; q.yaw = Math.atan2(c.x - d.x, c.z - d.z); }); v.len = s; return v; }
// Subida y bajada con entrada suave: 0 → 1 → 0
const ease = (t) => { t = Math.max(0, Math.min(1, t)); const e = .28, k = 1 / (1 - e); return t < e ? t * t / (2 * e) * k : t > 1 - e ? 1 - (1 - t) ** 2 / (2 * e) * k : (t - e / 2) * k; };

export const trail = (n, w, p) => finish({ n, half: w * K / 2, path: curve(p) });
export function makeVias({ streets, rings = [], bridges = [], ramps = [], rivers = [], rail = null }) {
  const L = []; // al nivel del piso
  for (const r of rings) { const path = [], n = 40; for (let i = 0; i <= n; i++) { const a = -i / n * Math.PI * 2; path.push({ x: (r.x + Math.cos(a) * r.r) * K, z: (r.z + Math.sin(a) * r.r) * K, y: 0 }); } L.push(finish({ n: r.n, half: r.w * K / 2, path, ring: { x: r.x * K, z: r.z * K, r: r.r * K } })); }
  for (const s of streets) { const v = finish({ n: s.n, half: s.w * K / 2, path: curve(s.p), mid: s.mid, main: s.w >= 18 }); for (const q of v.path) q.off = rings.some((r) => Math.hypot(q.x - r.x * K, q.z - r.z * K) < r.r * K); L.push(v); }
  const U = [];
  // Puente a lo largo de una avenida, centrado en el punto dado
  for (const b of bridges) { const v = L.find((q) => q.n === b.on), h = b.h ?? 6.4, top = (b.top ?? 50) * K, run = (b.run ?? 58) * K, x = b.at[0] * K, z = b.at[1] * K; if (!v) throw new Error('sin vía ' + b.on); let c = v.path[0]; for (const q of v.path) if (Math.hypot(q.x - x, q.z - z) < Math.hypot(c.x - x, c.z - z)) c = q; const a = c.s - top / 2 - run, e = c.s + top / 2 + run; if (a < 4 || e > v.len - 4) throw new Error(`puente sin espacio: ${b.n} ${a} ${e - v.len}`); U.push(finish({ n: b.n, on: b.on, up: 1, half: (b.w ?? 12) * K / 2, h, path: v.path.filter((q) => q.s >= a && q.s <= e).map((q) => ({ x: q.x, z: q.z, y: h * Math.min(ease((q.s - a) / run), ease((e - q.s) / run)) })) })); }
  // Rampas y orejas: curva propia que baja (o sube) entre dos alturas
  for (const r of ramps) { const v = finish({ n: r.n, up: 1, loop: 1, half: (r.w ?? 9) * K / 2, h: Math.max(...r.y), path: curve(r.p) }); const [y0, y1] = r.y, f = r.flat ?? [.1, .06]; for (const q of v.path) q.y = y0 + (y1 - y0) * ease((q.s / v.len - f[0]) / (1 - f[0] - f[1])); U.push(v); }
  const index = (S, extra) => { const M = new Map(); S.forEach((v) => v.path.forEach((q, i) => { const n = v.path[i + 1]; if (!n || q.off && n.off) return; const m = v.half + extra; for (let a = Math.floor((Math.min(q.x, n.x) - m) / CELL); a <= Math.floor((Math.max(q.x, n.x) + m) / CELL); a++) for (let b = Math.floor((Math.min(q.z, n.z) - m) / CELL); b <= Math.floor((Math.max(q.z, n.z) + m) / CELL); b++) { const k = key(a, b); M.has(k) ? M.get(k).push([v, i]) : M.set(k, [[v, i]]); } })); return M; }, G = index(L, 14), D = index(U, 9), W = rivers.map((r) => trail(r.n, r.w, r.p)), A = index(W, 9);
  // Lo más cercano de cada vía alrededor de un punto: { v, i, d, y }
  const around = (M, x, z) => { const o = []; let last = null; for (const [v, i] of M.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) { const a = v.path[i], b = v.path[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (last?.v !== v) { last = { v, i, d, y: a.y + (b.y - a.y) * t }; o.push(last); } else if (d < last.d) { last.d = d; last.i = i; last.y = a.y + (b.y - a.y) * t; } } return o; };
  const street = (x, z, not) => { let b = null; for (const q of around(G, x, z)) if (q.v !== not && (!b || q.d - q.v.half < b.d - b.v.half)) b = q; return b; };
  const V = {
    streets: L, decks: U, rivers: W, rail: rail && trail(rail.n, rail.w, rail.p), street, river: (x, z) => { let b = 99; if (W.length) for (const q of around(A, x, z)) b = Math.min(b, q.d - q.v.half); return b; }, /* negativo: en el agua */ over: (x, z) => around(D, x, z),
    edge: (x, z, not) => { const q = street(x, z, not); return q ? q.d - q.v.half : 99; }, // negativo: sobre la calzada
    height(x, z, y) { let b = 0; for (const q of around(D, x, z)) if (q.d < q.v.half + .4 && q.y > b && q.y <= y + .75) b = q.y; return b; },
    // Distancia a barandas (arriba) y a los muros de las rampas (abajo)
    dist(x, z, y) {
      // Río: sólo se cruza por las calles (o por encima, en un puente)
      if (W.length && y < 1) { const r = V.river(x, z); if (r < FREE) { const e = -V.edge(x, z), m = Math.max(r, e); if (m < FREE) return Math.min(m, V.decks0(x, z, y)); } }
      return V.decks0(x, z, y);
    },
    decks0(x, z, y) {
      const Q = around(D, x, z); if (!Q.length) return FREE; let inn = -99, out = FREE, side = FREE, on = false; for (const q of Q) { const e = q.v.half - q.d; if (y > q.y - .72) { if (y > q.y + 1.3) continue; if (e > -.7) { on = true; inn = Math.max(inn, q.y < .55 ? FREE : e); } else if (q.y > .75) side = Math.min(side, -e); } else if (q.y < CLEAR) out = Math.min(out, -e); }
      return on ? inn >= FREE ? Math.min(FREE, Math.max(out, .4)) : Math.min(FREE, inn) : Math.min(out, side);
    },
    deckAt: (x, z, y) => { let b = null; for (const q of around(D, x, z)) if (q.d < q.v.half + .4 && Math.abs(q.y - y) < 1 && q.y > .9 && (!b || q.d < b.d)) b = q; return b; },
  };
  return V;
}
