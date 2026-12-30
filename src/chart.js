// Mapa grande de la ciudad: nombres de todos los lugares, ruta, ítems, salidas y pilotos. Se arrastra, se acerca y se toca para ir.
import { KINDS } from './items.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class CityChart {
  constructor(cv, pick) {
    this.cv = cv; this.pick = pick; this.g = cv.getContext('2d'); const P = new Map(); let moved = 0, gap = 0;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.offsetX, e.offsetY]); if (P.size === 1) moved = 0; gap = 0; });
    cv.addEventListener('pointermove', (e) => {
      const o = P.get(e.pointerId); if (!o) return; const q = [e.offsetX, e.offsetY];
      if (P.size === 1) { moved += Math.hypot(q[0] - o[0], q[1] - o[1]); this.x -= (q[0] - o[0]) / this.k; this.z -= (q[1] - o[1]) / this.k; P.set(e.pointerId, q); } else { P.set(e.pointerId, q); moved = 99; const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; } this.draw();
    });
    const up = (e) => { if (!P.delete(e.pointerId)) return; if (e.type === 'pointerup' && !P.size && moved < 9) this.#tap(e.offsetX, e.offsetY); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), e.offsetX, e.offsetY); this.draw(); }, { passive: false }); addEventListener('resize', () => { if (this.d && cv.closest('dialog').open) { this.#size(); this.draw(); } });
  }
  #size() { const r = this.cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio); this.w = r.width; this.h = r.height; this.cv.width = r.width * q; this.cv.height = r.height * q; this.q = q; this.min = Math.min(this.w / (this.B.x1 - this.B.x0), this.h / (this.B.z1 - this.B.z0)); }
  // Pantalla ancha: todo a la vista. Celular vertical: se llena el alto y se empieza en el auto
  open(d) { this.d = d; this.B = d.map.box; this.#size(); const wide = this.w / this.h > 1.15; this.k = wide ? this.min : this.h / (this.B.z1 - this.B.z0); this.x = wide ? (this.B.x0 + this.B.x1) / 2 : d.car.x; this.z = wide ? (this.B.z0 + this.B.z1) / 2 : d.car.z; this.draw(); clearInterval(this.t); this.t = setInterval(() => this.cv.closest('dialog').open ? this.draw() : clearInterval(this.t), 200); }
  zoom(f, u, v) { const k = clamp(this.k * f, this.min, 3), x = this.x + (u - this.w / 2) / this.k, z = this.z + (v - this.h / 2) / this.k; this.k = k; this.x = x - (u - this.w / 2) / k; this.z = z - (v - this.h / 2) / k; }
  at(x, z) { return [this.w / 2 + (x - this.x) * this.k, this.h / 2 + (z - this.z) * this.k]; }
  #tap(u, v) {
    let b = null; for (const [p, r] of this.hits ?? []) if (u > r[0] && u < r[2] && v > r[1] && v < r[3]) b = p; if (!b) { let m = 24; for (const p of this.d.map.places) { const [a, c] = this.at(p.x, p.z), d = Math.hypot(a - u, c - v); if (d < m) { m = d; b = p; } } }
    if (!b) { const x = this.x + (u - this.w / 2) / this.k, z = this.z + (v - this.h / 2) / this.k, m = this.d.map, H = m.hill, PATH = H.path, hill = x > H.edge; let n; if (hill) { n = PATH.reduce((a, p) => Math.hypot(p.x - x, p.z - z) < Math.hypot(a.x - x, a.z - z) ? p : a); if (Math.hypot(n.x - x, n.z - z) > 45) return; } else { if (x < -400 || z < -400 || z > 398) return; n = m.dist(x, z, 0) > 2.5 ? { x, z, y: 0 } : m.nearest(x, z); } b = { n: 'Punto marcado', x: n.x, z: n.z, y: n.y ?? 0 }; }
    this.pick(b);
  }
  draw() {
    const hw = this.w / 2 / this.k, hh = this.h / 2 / this.k, mid = (v, a, b, h) => b - a < h * 2 ? (a + b) / 2 : clamp(v, a + h, b - h); this.x = mid(this.x, this.B.x0, this.B.x1, hw); this.z = mid(this.z, this.B.z0, this.B.z1, hh);
    const { g, d, k } = this, { map, car, items, way } = d, f = (x, z) => this.at(x, z), rect = (q, c, r = 0) => { const [a, b] = f(q.x0, q.z0), [u, v] = f(q.x1, q.z1); g.fillStyle = c; g.beginPath(); g.roundRect(a, b, u - a, v - b, r); g.fill(); }, line = (P, w, c) => { g.beginPath(); for (const p of P) g.lineTo(...f(p.x, p.z)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }, disc = (x, z, r, c) => { g.beginPath(); g.arc(...f(x, z), r, 0, 7); g.fillStyle = c; g.fill(); };
    g.setTransform(this.q, 0, 0, this.q, 0, 0); g.lineJoin = g.lineCap = 'round'; g.fillStyle = '#171c22'; g.fillRect(0, 0, this.w, this.h); const H = map.hill, PATH = H.path, VIEW = H.view, ROADS = map.roads, PLACES = map.places, PEAK = map.def.peak; rect({ x0: map.link ? -3000 : map.lim.x1, x1: 3000, z0: -3000, z1: 3000 }, H.sheer ? '#1d4557' : '#23402c'); if (!map.link) { rect(map.lim, '#262d35'); if (map.def.sea) rect({ x0: -3000, x1: map.lim.x0, z0: -3000, z1: 3000 }, '#1d4557'); }
    for (const p of map.parks) p.r ? disc(p.x, p.z, p.r * k, p.isla ? '#3f7d43' : '#c79f66') : rect(p, p.sand ? '#b99a68' : '#3f7d43', 4); const spin = (s, c) => { g.save(); g.translate(...f(s.x, s.z)); g.rotate(-s.a); g.fillStyle = c; g.fillRect(-s.hx * k, -s.hz * k, s.hx * 2 * k, s.hz * 2 * k); g.restore(); }, via = (v, c, m = 0) => { g.beginPath(); let on = 0; for (const p of v.path) { if (p.off) { on = 0; continue; } on ? g.lineTo(...f(p.x, p.z)) : g.moveTo(...f(p.x, p.z)); on = 1; } g.lineWidth = v.half * 2 * k + m; g.strokeStyle = c; g.lineCap = 'butt'; g.stroke(); g.lineCap = 'round'; }; for (const s of map.solids) if (s.k === 'lago') disc(s.x, s.z, s.r * k, '#4a8ea0'); else if (s.t === 'box' && s.y1 > 6 && s.k !== 'columna' && s.k !== 'antepecho' && s.k !== null) s.a ? spin(s, '#3a434d') : rect({ x0: s.x - s.hx, x1: s.x + s.hx, z0: s.z - s.hz, z1: s.z + s.hz }, '#3a434d', 1);
    for (const s of map.solids) if (s.k === 'rio') rect({ x0: s.x - s.hx, x1: s.x + s.hx, z0: s.z - s.hz, z1: s.z + s.hz }, '#4a7f86'); if (map.square) rect(map.square, '#a8936a', 3); for (const q of map.garages) rect({ x0: q.x - q.hx, x1: q.x + q.hx, z0: q.z - q.hz, z1: q.z + q.hz }, '#b98a14', 3);
    for (const p of map.paths) if (p.t === 'rect') rect(p, '#9aa1a6'); else { g.beginPath(); g.ellipse(...f(p.x, p.z), p.rx * k, p.rz * k, 0, 0, 7); g.lineWidth = p.w * k; g.strokeStyle = '#9aa1a6'; g.stroke(); }
    for (const r of ROADS) rect(r, '#c9cdd0'); line(PATH, H.half * 2 * k + 1, '#c9cdd0'); for (const v of H.pads) disc(v.x, v.z, v.r * k, '#c9cdd0');
    if (map.vias) { for (const v of map.vias.rivers) via(v, '#4a7f86'); for (const v of map.vias.streets) via(v, '#c9cdd0'); for (const v of map.vias.decks) { via(v, '#1a1f26', 2.5); via(v, '#f0d9a0'); }
      g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${clamp(15 * k, 9, 15)}px "Anybody Variable",sans-serif`; g.fillStyle = '#4b535b'; for (const v of map.vias.streets) if (!v.ring && v.half * 2 * k > 9) for (const t of [.22, .72]) { const p = v.path[Math.floor(v.path.length * t)]; let a = Math.PI / 2 - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > Math.PI / 2) a += Math.PI; g.save(); g.translate(...f(p.x, p.z)); g.rotate(a); g.fillText(v.n, 0, .5); g.restore(); } g.restore(); }
    // nombres de las vías, sobre la calzada
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${clamp(15 * k, 9, 15)}px "Anybody Variable",sans-serif`; g.fillStyle = '#4b535b'; for (const r of ROADS) if (r.w * k > 9) { g.save(); const [a, b] = r.v ? f(r.c, -300) : f(-310, r.c); g.translate(r.v ? a : a, b); if (r.v) g.rotate(-Math.PI / 2); g.fillText(r.n, 0, .5); g.restore(); }
    for (const i of items.list) if (i.off <= 0) { disc(i.x, i.z, clamp(5 * k, 2.6, 7), KINDS[i.k].color); }
    if (way.path) { const P = [{ x: car.x, z: car.z }, ...way.path.filter((q) => q.s > way.pos.s)]; line(P, 9, '#0b2f6e'); line(P, 5.5, '#3d95ff'); }
    for (const z of map.zonas ?? []) line(z.P, Math.max(4, z.half * 1.6 * k), '#ff2f8e');
    // etiquetas: primero los lugares principales; cada una busca un lado libre
    this.hits = []; const used = [], goal = way.goal, exits = map.portals.map((p) => ({ ...p, y: p.y ?? 0, n: `${map.link ? 'Llegada a' : 'Salida a'} ${d.city(p.to)}`, big: 1, exit: 1 })), L = [...PLACES, ...exits.filter((p) => !goal || Math.hypot(p.x - goal.x, p.z - goal.z) > 5), ...(goal && !PLACES.includes(goal) ? [goal] : [])]; this.exits = exits; g.textAlign = 'left';
    const [cx, cy] = f(car.x, car.z); used.push([cx - 11, cy - 11, cx + 11, cy + 11]); for (const p of L) { const [a, b] = f(p.x, p.z); used.push([a - 7, b - 7, a + 7, b + 7]); }
    for (const p of [...L].sort((a, b) => (b === goal) - (a === goal) || (b.exit ?? 0) - (a.exit ?? 0) || (b.big ?? 0) - (a.big ?? 0))) {
      const [a, b] = f(p.x, p.z), on = p === goal, z = on ? 15 : p.big ? 13.5 : 12; g.font = `${on ? 850 : 700} ${z}px "Anybody Variable",sans-serif`; const w = g.measureText(p.n).width + 14, h = z + 9; let best = null, bs = 1e9;
      for (const [u, v] of [[a + 10, b - h / 2], [a - 10 - w, b - h / 2], [a - w / 2, b - h - 10], [a - w / 2, b + 10], [a + 6, b - h - 7], [a - 6 - w, b - h - 7], [a + 6, b + 7], [a - 6 - w, b + 7], [a - w / 2, b - h - 30], [a - w / 2, b + 30]]) { const r = [u, v, u + w, v + h]; let s = used.reduce((q, o) => q + Math.max(0, Math.min(r[2], o[2]) - Math.max(r[0], o[0])) * Math.max(0, Math.min(r[3], o[3]) - Math.max(r[1], o[1])), 0); s += Math.max(0, 4 - u, r[2] - this.w + 4) * 40 + Math.max(0, 4 - v, r[3] - this.h + 4) * 40; if (s < bs) { bs = s; best = r; } if (!s) break; }
      disc(p.x, p.z, on ? 9 : 6.5, '#14181d'); disc(p.x, p.z, on ? 7 : 4.5, on ? '#f0381b' : p.zona ? '#ff2f8e' : p.gas ? '#ff8a3c' : p.y > 5 && p.y < 60 ? '#ffc21a' : '#fff'); if (a < -20 || b < -20 || a > this.w + 20 || b > this.h + 20 || bs > 260 && !on) continue;
      used.push(best); this.hits.push([p, best]); g.fillStyle = on ? '#f0381b' : p.exit ? '#1a6b3f' : p.zona ? '#8c1450' : p.gas ? '#6b3417' : p.big ? '#0d1116e6' : '#0d1116b3'; g.beginPath(); g.roundRect(best[0], best[1], w, h, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(p.n, best[0] + 7, best[1] + h / 2 + .5);
    }
    if (PEAK) { const [a, b] = f(PEAK.x, PEAK.z); g.font = '600 12px "Anybody Variable",sans-serif'; g.fillStyle = '#b9d3bd'; g.textAlign = 'center'; g.fillText(`▲ ${PEAK.n}`, a, b); }
    for (const p of d.players()) { disc(p.x, p.z, 8, '#14181d'); disc(p.x, p.z, 6, p.c); const [a, b] = f(p.x, p.z); g.font = '800 13px "Anybody Variable",sans-serif'; g.lineWidth = 4; g.strokeStyle = '#14181d'; g.strokeText(p.n, a, b - 16); g.fillStyle = p.c; g.fillText(p.n, a, b - 16); }
    g.save(); g.translate(cx, cy); g.rotate(-car.yaw); g.beginPath(); g.moveTo(0, 14); g.lineTo(9, -9); g.lineTo(0, -4); g.lineTo(-9, -9); g.closePath(); g.fillStyle = '#f0381b'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); g.fill(); g.restore();
  }
}
