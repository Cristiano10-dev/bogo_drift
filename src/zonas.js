// Zonas de drift: tramos marcados en cada ciudad con su propia tabla. Se entra por una punta y se sale por la otra.
// Sin servidor: cada piloto deja sus marcas en el relevo y las copias se combinan quedándose con la mayor.
// Por zona: calle, de qué punto a qué punto, y a qué lado del eje van los dos avisos. La última es la subida al mirador.
// El orden importa: las marcas guardadas van en este orden. Para agregar una zona, ponerla al final.
const AT = {
  bogo: [['Avenida Jiménez', 117, 175, -12.6, -12.6], ['Avenida Circunvalar', 30, 86, -11.8, -11.8], ['Calle 6', 33, 89, 16.6, -16.6], ['Calle 63', 48, 103, 13.4, -13.4], ['', 91, 169]],
  medellin: [['Transversal Superior', 270, 326, -11.8, -11.8], ['Avenida El Poblado', 81, 139, -16.6, 16.6], ['Carrera 80', 267, 322, -16.6, -16.6], ['Calle 80', 51, 106, -16.6, -16.6], ['', 93, 173]],
  cali: [['Pasoancho', 204, 262, -14.2, 14.2], ['Avenida Ciudad de Cali', 297, 351, 15.0, -15.0], ['Avenida Circunvalar', 18, 71, -12.6, -12.6], ['Carrera 100', 57, 114, 16.6, -16.6], ['', 359, 438]],
  tokio: [['Harumi-dori', 201, 256, -14.2, -14.2], ['Yasukuni-dori', 258, 315, -17.4, -17.4], ['Meiji-dori', 186, 243, -16.6, -16.6], ['Koen-dori', 99, 154, -13.4, -13.4], ['', 405, 483]],
  losangeles: [['Crenshaw Boulevard', 150, 203, -12.6, -12.6], ['Sunset Boulevard', 21, 76, -15.0, 15.0], ['Slauson Avenue', 177, 232, -13.6, -11.8], ['Wilshire Boulevard', 159, 214, -15.8, 15.8], ['', 99, 177]],
  dubai: [['Al Safa Street', 195, 251, -15.0, 15.0], ['Jumeirah Beach Road', 297, 353, -13.4, -13.4], ['Hessa Street', 93, 150, -15.0, -15.0], ['Emirates Road', 51, 106, -16.6, -16.6], ['', 553, 634]],
};
export const LIMITE = 40, ESTRELLAS = [4000, 10000, 20000], MAXIMO = 250000, POSTE = 2.4;
export const estrellas = (p) => ESTRELLAS.filter((q) => p >= q).length;
export function zonas(m) {
  if (m.link || !m.vias) return []; return (AT[m.id] ?? []).map(([n, a, b, w0, w1], i) => {
    const alto = !n, V = alto ? m.hill : m.vias.streets.find((v) => v.n === n && !v.ring), half = V.half, P = []; for (let k = a, s = 0; k <= b; k++) { const p = V.path[k]; if (P.length) s += Math.hypot(p.x - P.at(-1).x, p.z - P.at(-1).z); P.push({ x: p.x, z: p.z, y: p.y ?? 0, yaw: p.yaw, s }); }
    const w = alto ? [-half - 1.8, half + 1.8] : [w0, w1], aviso = [[P[0], w[0], 0], [P.at(-1), w[1], Math.PI]].map(([p, o, g]) => ({ x: p.x + Math.cos(p.yaw) * o, z: p.z - Math.sin(p.yaw) * o, y: p.y, yaw: p.yaw + Math.PI + g, hondo: alto ? 9 : .2 })), c = P[P.length >> 1];
    return { i, n: n || (m.def.hillName ?? 'Subida al mirador'), alto, half, P, len: P.at(-1).s, aviso, c, r: Math.max(...P.map((p) => Math.hypot(p.x - c.x, p.z - c.z))) + half + 4 };
  });
}
export const palos = (Z) => Z.filter((z) => !z.alto).flatMap((z) => z.aviso.map((a) => ({ t: 'cyl', x: a.x, z: a.z, r: .22, y0: 0, y1: 5, k: 'zona', fix: 1 })));
// A qué altura de la zona va un punto: { s, d } o null si está fuera
export function dentro(z, x, y, zz, m = 2) { if (Math.hypot(x - z.c.x, zz - z.c.z) > z.r + m) return null; let b = null; for (let i = 0; i + 1 < z.P.length; i++) { const p = z.P[i], q = z.P[i + 1], dx = q.x - p.x, dz = q.z - p.z, l = dx * dx + dz * dz || 1, u = ((x - p.x) * dx + (zz - p.z) * dz) / l; if (u < 0 && i || u > 1 && i + 2 < z.P.length) { if (u < -.4 || u > 1.4) continue; } if (u < 0 && !i || u > 1 && i + 2 === z.P.length) continue; const t = Math.max(0, Math.min(1, u)), d = Math.hypot(x - p.x - dx * t, zz - p.z - dz * t); if (d < z.half + m && Math.abs(y - p.y - (q.y - p.y) * t) < 4 && (!b || d < b.d)) b = { s: p.s + (q.s - p.s) * t, d }; } return b; }

export class Pasada {
  constructor() { this.clear(); }
  clear() { this.z = null; this.antes = null; this.last = 0; }
  get puntos() { return this.z ? Math.min(MAXIMO, Math.round(this.firme + this.cad)) : 0; }
  // d: { x, y, z, vivo: puntos del drift en curso, mult: multiplicador de objetos, fin: motivo si un drift acaba de terminar }
  // Devuelve { t: 'entra' | 'sale' | 'corta', z, puntos } o null
  step(dt, Z, d) {
    let inc = Math.max(0, d.vivo - this.last) / (d.mult || 1); this.last = d.vivo; const at = Z.map((z) => dentro(z, d.x, d.y, d.z)); let ev = null;
    if (!this.z) { const i = at.findIndex((q, k) => q && !(this.antes?.[k])); if (this.antes && i >= 0) { const z = Z[i], s = at[i].s; if (s < 14 || s > z.len - 14) { Object.assign(this, { z, lado: s < z.len / 2 ? 0 : 1, firme: 0, cad: 0, t: 0, fuera: 0, s }); ev = { t: 'entra', z }; } } this.antes = at; return ev; }
    const z = this.z, q = at[Z.indexOf(z)]; this.t += dt; this.antes = at; if (d.fin === 'choque' || d.fin === 'trompo') this.cad = 0; else { this.cad += inc; if (d.fin) { this.firme += this.cad; this.cad = 0; } }
    if (q) { this.s = q.s; this.fuera = 0; } else this.fuera += dt; const lejos = this.lado ? this.s : z.len - this.s; // lo que falta para la otra punta
    if (!q && lejos < 9) { const p = this.puntos; this.z = null; return { t: 'sale', z, puntos: p }; }
    if (this.fuera > 1.2 || this.t > LIMITE) { const why = this.t > LIMITE ? 'tiempo' : 'fuera'; this.z = null; return { t: 'corta', z, why, puntos: 0 }; } return null;
  }
}
const okId = (s) => typeof s === 'string' && /^[0-9a-f]{12}$/.test(s), KEEP = 120;
// Tablas por ciudad: ciudad → id de piloto → { n, p: [marca por zona] }
export class Marcas {
  constructor(store, clean, me) { this.store = store; this.clean = clean; this.me = me; this.C = {}; const g = store.get('zonas', {}); if (g && typeof g === 'object') for (const c of Object.keys(AT)) this.merge(c, g[c], false); }
  #c(c) { return this.C[c] ??= new Map(); }
  #save() { const o = {}; for (const c in this.C) o[c] = this.pack(c, KEEP); this.store.set('zonas', o); }
  // Filas [id, apodo, [marcas]]. Lo que venga mal formado se ignora
  merge(c, list, save = true) {
    if (!AT[c] || !Array.isArray(list)) return false; const M = this.#c(c), N = AT[c].length; let ch = false;
    for (const r of list.slice(0, KEEP + 5)) { if (!Array.isArray(r) || r.length !== 3 || !okId(r[0]) || !Array.isArray(r[2]) || r[2].length > 20) continue; const o = M.get(r[0]) ?? { id: r[0], n: '', p: Array(N).fill(0) }; let up = false; for (let i = 0; i < N; i++) { const v = r[2][i]; if (Number.isInteger(v) && v > o.p[i] && v <= MAXIMO) { o.p[i] = v; up = true; } } if (!up) continue; if (r[0] !== this.me || !o.n) o.n = this.clean(r[1]); M.set(r[0], o); ch = true; }
    if (ch) { if (M.size > KEEP + 20) { const keep = new Set(this.pack(c, KEEP).map((r) => r[0])); for (const id of M.keys()) if (!keep.has(id) && id !== this.me) M.delete(id); } if (save) this.#save(); } return ch;
  }
  // Los mejores de cada zona primero, para que nadie con una corona se quede por fuera
  pack(c, k) { const M = this.#c(c), ids = new Set(); if (M.has(this.me)) ids.add(this.me); const T = AT[c].map((_, i) => this.top(c, i)); for (let j = 0; ids.size < k && T.some((t) => t[j]); j++) for (const t of T) if (t[j] && ids.size < k) ids.add(t[j].id); return [...ids].map((id) => { const r = M.get(id); return [id, r.n, r.p]; }); }
  top(c, i) { return [...this.#c(c).values()].filter((r) => r.p[i] > 0).sort((a, b) => b.p[i] - a.p[i] || (a.id < b.id ? -1 : 1)).map((r) => ({ id: r.id, n: r.n, p: r.p[i] })); }
  rey(c, i) { return this.top(c, i)[0] ?? null; }
  mia(c, i) { return this.#c(c).get(this.me)?.p[i] ?? 0; }
  fila(c) { const r = this.#c(c).get(this.me); return r ? [this.me, r.n, r.p] : null; }
  name(n) { let ch = false; for (const c in this.C) { const r = this.C[c].get(this.me); if (r && r.n !== n) { r.n = n; ch = true; } } if (ch) this.#save(); }
  // Guarda una pasada. Devuelve cómo quedó: marca anterior, puesto y si se llevó la corona
  anota(c, i, p, n) { const antes = this.mia(c, i), rey = this.rey(c, i), M = this.#c(c), r = M.get(this.me) ?? { id: this.me, n, p: Array(AT[c].length).fill(0) }; r.n = n; if (p > antes) { r.p[i] = p; M.set(this.me, r); this.#save(); } const T = this.top(c, i); return { antes, mejora: p > antes, puesto: T.findIndex((q) => q.id === this.me) + 1, de: T.length, corona: p > antes && T[0]?.id === this.me && !!rey && rey.id !== this.me, primera: !rey && p > 0, rey: rey?.id === this.me ? null : rey }; }
}
