// Rutas por la ciudad: busca el mejor camino por las calles (A*), sube y baja rampas de los edificios y sigue la vía a La Calera.
import { K, FLOOR } from './city.js';
import { ROAD } from './map.js';

const C = 5, DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4143], [1, -1, 1.4143], [-1, 1, 1.4143], [-1, -1, 1.4143]];
export class Nav {
  constructor(map) { this.map = map; const L = this.L = map.lim; if (L) { this.W = Math.ceil((L.x1 - L.x0) / C); this.H = Math.ceil((L.z1 - L.z0) / C); } }
  #at(x, z) { // cuánto cuesta pasar por un punto; 0 = no se puede
    const LIM = this.L, d = this.map.dist(x, z, 0); if (d < (this.map.vias ? 3.6 : 2.4) || this.map.vias?.over(x, z).some((q) => q.d < q.v.half + 3.6 && q.y > .3 && q.y < 4.7) || x < LIM.x0 + 3 || z < LIM.z0 + 3 || z > LIM.z1 - 3 || x > this.map.hill.edge) return 0;
    const v = this.map.onRoad(x, z) ? 1 : this.map.surface(x, z, 0) === ROAD ? 1.5 : 2.3; return d < 4 && !this.map.vias ? v * 1.35 : v;
  }
  // Prepara el plano de calles con anticipación, para que la primera ruta no trabe
  ready() { if (this.L) this.#grid(); return this; }
  #grid() { if (this.cost) return; const { L: LIM, W, H } = this; this.cost = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) this.cost[j * W + i] = this.#at(LIM.x0 + (i + .5) * C, LIM.z0 + (j + .5) * C); }
  #cell(x, z) { // celda libre más cercana
    const { L: LIM, W, H } = this, a = Math.floor((x - LIM.x0) / C), b = Math.floor((z - LIM.z0) / C); let best = -1, bd = 1e9; for (let r = 0; r < 14 && best < 0; r++) for (let j = b - r; j <= b + r; j++) for (let i = a - r; i <= a + r; i++) { if (Math.max(Math.abs(i - a), Math.abs(j - b)) !== r || i < 0 || j < 0 || i >= W || j >= H || !this.cost[j * W + i]) continue; const d = (i - a) ** 2 + (j - b) ** 2; if (d < bd) { bd = d; best = j * W + i; } } return best;
  }
  // Camino a nivel de calle entre dos puntos
  streets(a, b) {
    this.#grid(); const { L: LIM, W, H } = this, s = this.#cell(a.x, a.z), g = this.#cell(b.x, b.z); if (s < 0 || g < 0) return null; const G = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), gx = g % W, gz = g / W | 0, heap = [[0, s]];
    const push = (e) => { let i = heap.push(e) - 1; while (i && heap[i >> 1 ? (i - 1) >> 1 : 0][0] > heap[i][0]) { const p = (i - 1) >> 1; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    G[s] = 0; while (heap.length) { const [, c] = pop(); if (done[c]) continue; if (c === g) break; done[c] = 1; const i = c % W, j = c / W | 0; for (const [dx, dz, l] of DIR) { const u = i + dx, v = j + dz, n = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H || done[n] || !this.cost[n] || dx && dz && (!this.cost[j * W + u] || !this.cost[v * W + i])) continue; const q = G[c] + l * (this.cost[c] + this.cost[n]) / 2; if (q < G[n]) { G[n] = q; from[n] = c; const ax = Math.abs(u - gx), az = Math.abs(v - gz); push([q + Math.max(ax, az) + .4142 * Math.min(ax, az), n]); } } }
    if (g !== s && from[g] < 0) return null; const cells = []; for (let c = g; c >= 0; c = from[c]) cells.unshift(c); const P = cells.map((c) => ({ x: LIM.x0 + (c % W + .5) * C, z: LIM.z0 + ((c / W | 0) + .5) * C, y: 0, g: G[c] })), out = [{ x: a.x, z: a.z, y: 0 }];
    // Se quitan los zigzags de la rejilla mientras el atajo sea libre y no salga más caro
    for (let i = 0; i < P.length - 1;) { let k = i + 1; for (let j = Math.min(P.length - 1, i + 70); j > k; j--) { const d = Math.hypot(P[j].x - P[i].x, P[j].z - P[i].z), n = Math.ceil(d / 2.5); let sum = 0, ok = true; for (let q = 0; q <= n && ok; q++) { const v = this.#at(P[i].x + (P[j].x - P[i].x) * q / n, P[i].z + (P[j].z - P[i].z) * q / n); if (!v) ok = false; sum += v; } if (ok && sum / (n + 1) * d / C <= (P[j].g - P[i].g) * 1.04 + .2) { k = j; break; } } out.push(P[i]); i = k; }
    out.push(P.at(-1), { x: b.x, z: b.z, y: 0 }); return out;
  }
  #garage(p) { return this.map.garages.find((g) => Math.abs(p.x - g.x) < g.hx && Math.abs(p.z - g.z) < g.hz && p.y > 2); }
  // Puntos para subir (o bajar) por las rampas entre dos pisos
  #climb(g, a, b) {
    const out = [], R = this.map.ramps.filter((r) => Math.abs(r.x * K - g.x) < 1 && Math.abs(r.z * K - g.z) < 1).sort((p, q) => p.y - q.y), HW = g.w / K / 2, at = (r, lx, lz, y) => ({ x: (r.x + (g.swap ? lz : lx)) * K, z: (r.z + (g.swap ? lx : lz)) * K, y });
    for (const r of R.slice(Math.min(a, b), Math.max(a, b))) { let L = 0, best = -1; for (let l = 18; l <= HW - 3; l += .5) { let m = 9; for (let q = -1; q <= 1; q += .05) { const p = at(r, r.up * l, r.c * q); m = Math.min(m, this.map.dist(p.x, p.z, r.y1)); } if (m > best + .05) { best = m; L = l; } } out.push(at(r, -r.up * L, r.c, r.y), at(r, -r.up * 15, r.c, r.y), at(r, r.up * 15, r.c, r.y1), at(r, r.up * L, r.c, r.y1)); }
    { const r = R[Math.max(a, b) - 1], e = out.at(-1), m = r && at(r, 0, 0, r.y1); if (r && e) out.push(g.swap ? { x: m.x, z: e.z, y: r.y1 } : { x: e.x, z: m.z, y: r.y1 }); } // al centro del piso, lejos del hueco de la rampa
    return b < a ? out.reverse() : out;
  }
  // Vía elevada sin salida propia al piso: se busca la rampa más cercana que baja desde ella
  #exit(dk, P, run) { let best = null; for (const u of this.map.vias.decks) { if (u === dk.v || u.path.at(-1).y > .3) continue; const s = u.path[0]; let j = -1, m = dk.v.half + 6; P.forEach((p, i) => { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < m && Math.abs(p.y - s.y) < 1.5) { m = d; j = i; } }); if (j < 0) continue; const loop = Math.hypot(P[0].x - P.at(-1).x, P[0].z - P.at(-1).z) < 8; for (const d of [1, -1]) { const w = []; for (let i = dk.i, n = 0; n < P.length; n++, i += d) { if (loop) i = (i + P.length) % P.length; if (!P[i]) break; w.push(P[i]); if (i === j) { const q = [...w, ...u.path.slice(2)]; if (!best || q.length < best.length) best = q; break; } } } } return best; }
  route(a, b) {
    const out = [{ ...a }], ga = this.#garage(a), gb = this.#garage(b), fl = (g, p) => Math.min(g.n, Math.round(p.y / FLOOR)); let s = a;
    if (ga && ga === gb) { out.push(...this.#climb(ga, fl(ga, a), fl(gb, b)), b); return measure(out); }
    if (ga) { const c = this.#climb(ga, fl(ga, a), 0); out.push(...c); s = c.at(-1) ?? a; }
    // Si se está sobre un puente, primero se sigue hasta donde toca el piso
    const dk = this.map.vias?.deckAt(s.x, s.z, s.y ?? 0); if (dk) { const P = dk.v.path, run = (d) => { const q = []; for (let i = dk.i + (d > 0 ? 1 : 0); P[i]; i += d) q.push(P[i]); return q; }, o = [run(1), run(-1)].filter((q) => q.length && q.at(-1).y < .3).sort((p, q) => p.length - q.length)[0] ?? this.#exit(dk, P, run); if (o) { out.push(...o.filter((_, i) => i % 2 === 0 || i === o.length - 1)); s = { ...o.at(-1), y: 0 }; } }
    const { path: PATH, edge: EDGE, near } = this.map.hill, gate = { x: EDGE - 8, z: this.map.hill.gate, y: 0 }, hill = (p) => p.x > EDGE + 1, idx = (p) => near(p.x, p.z)?.i ?? (Math.hypot(p.x - PATH[0].x, p.z - PATH[0].z) < 60 ? 0 : PATH.length - 2), pts = (i, j) => { const q = []; for (let k = i; i < j ? k <= j : k >= j; k += i < j ? 1 : -1) if (k % 3 === 0 && PATH[k].x > EDGE) q.push(PATH[k]); return q; };
    if (hill(a) && hill(b)) { out.push(...pts(idx(a), idx(b)), b); return measure(out); }
    if (hill(a)) { out.push(...pts(idx(a), 0)); s = gate; }
    const c = gb ? this.#climb(gb, 0, fl(gb, b)) : [], e = hill(b) ? gate : c[0] ?? b, st = this.streets(s, e); if (!st) return null; out.push(...st, ...c); if (hill(b)) out.push(...pts(0, idx(b))); if (gb || hill(b)) out.push(b); return measure(out);
  }
}
// Salida de un duelo: sobre la ruta y mirando hacia la meta, en el primer tramo recto con lugar para dos autos.
// Así nadie arranca de espaldas ni tiene que girar en U. Devuelve null si no hay ruta
export function salida(map, nav, a, meta) {
  const p = map.nearest(a.x, a.z), R = p && nav.route({ x: p.x, y: p.y ?? 0, z: p.z }, meta); if (!R || R.length < 2) return null; const turn = (u, v) => Math.abs(Math.atan2(Math.sin(u - v), Math.cos(u - v))), to = (s, e) => { const q = point(R, s), w = point(R, e); return Math.atan2(w.x - q.x, w.z - q.z); };
  for (const bend of [.3, .6, 1.1]) for (let s = 0; s <= 130 && s < R.at(-1).s - 60; s += 3) { const q = point(R, s), yaw = to(s, s + 14); if (turn(yaw, to(s + 14, s + 30)) > bend || Math.abs(q.y) > .3) continue; let ok = true; for (const f of [-3, 0, 4, 10]) for (const l of [-2.6, 2.6]) { const x = q.x + Math.sin(yaw) * f + Math.cos(yaw) * l, z = q.z + Math.cos(yaw) * f - Math.sin(yaw) * l; if (map.dist(x, z, 0) < 1.7 || map.height(x, z, 0) > .3) ok = false; } if (ok) return { x: q.x, y: 0, z: q.z, yaw }; }
  return { ...p, y: p.y ?? 0, yaw: to(0, 24) };
}
function measure(p) { const out = []; let s = 0; for (const q of p) { const l = out.at(-1); if (l) { const d = Math.hypot(q.x - l.x, q.z - l.z); if (d < .5) continue; s += d; } out.push({ x: q.x, y: q.y ?? 0, z: q.z, s }); } return out; }
// Dónde va el auto sobre la ruta: metros recorridos, separación y tramo
export function along(R, x, y, z) { let b = { d: 1e9, s: 0, i: 0 }; for (let i = 0; i + 1 < R.length; i++) { const p = R[i], q = R[i + 1], dx = q.x - p.x, dz = q.z - p.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / l)), h = Math.abs(p.y + (q.y - p.y) * t - y), d = Math.hypot(x - p.x - dx * t, z - p.z - dz * t) + (h > 2.6 ? h * 8 : 0); if (d < b.d - .01) b = { d, s: p.s + (q.s - p.s) * t, i }; } return b; }
export function point(R, s) { let i = 0; while (i + 2 < R.length && R[i + 1].s < s) i++; const p = R[i], q = R[i + 1] ?? p, t = Math.max(0, Math.min(1, (s - p.s) / (q.s - p.s || 1))); return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t, yaw: Math.atan2(q.x - p.x, q.z - p.z) }; }
