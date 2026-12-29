// Ranking de duelos sin servidor propio: cada equipo guarda una copia y las copias se combinan al encontrarse.
// Victorias y derrotas de cada piloto sólo suben, así que combinar es quedarse con el número mayor, en cualquier orden.
const KEEP = 200, MAX = 99999, okId = (s) => typeof s === 'string' && /^[0-9a-f]{12}$/.test(s), okN = (v) => Number.isInteger(v) && v >= 0 && v <= MAX;
export class Ranking {
  // store: { get(k, d), set(k, v) }; clean: deja el apodo en caracteres seguros
  constructor(store, clean, id = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('')) {
    this.store = store; this.clean = clean; const old = store.get('pid', null); this.me = okId(old) ? old : id; if (this.me !== old) store.set('pid', this.me);
    this.rows = new Map(); this.merge(store.get('ranking', []), false);
  }
  get mine() { return this.rows.get(this.me) ?? { id: this.me, n: '', w: 0, l: 0 }; }
  get row() { const m = this.mine; return [m.id, m.n, m.w, m.l]; }
  // Filas [id, apodo, ganados, perdidos]. Devuelve si algo cambió; lo que venga mal formado se ignora
  merge(list, save = true) {
    let ch = false; if (!Array.isArray(list)) return ch;
    for (const r of list.slice(0, KEEP + 1)) { if (!Array.isArray(r) || r.length !== 4 || !okId(r[0]) || !okN(r[2]) || !okN(r[3])) continue; const [id, n, w, l] = r, o = this.rows.get(id); if (!o) { if (w + l) { this.rows.set(id, { id, n: this.clean(n), w, l }); ch = true; } continue; } const W = Math.max(o.w, w), L = Math.max(o.l, l), name = id !== this.me && w + l >= o.w + o.l ? this.clean(n) : o.n; if (W !== o.w || L !== o.l || name !== o.n) { Object.assign(o, { w: W, l: L, n: name }); ch = true; } }
    if (ch) { if (this.rows.size > KEEP + 30) for (const r of this.top().slice(KEEP)) if (r.id !== this.me) this.rows.delete(r.id); if (save) this.save(); } return ch;
  }
  save() { this.store.set('ranking', this.pack(KEEP)); }
  name(n) { const m = this.rows.get(this.me); if (m && m.n !== n) { m.n = n; this.save(); } }
  result(won, n) { const m = this.mine; m.n = n; won ? m.w++ : m.l++; this.rows.set(this.me, m); this.save(); return m; }
  top(k = Infinity) { return [...this.rows.values()].sort((a, b) => b.w - a.w || a.l - b.l || (a.id < b.id ? -1 : 1)).slice(0, k); }
  pack(k) { const t = this.top(k); return t.map((r) => [r.id, r.n, r.w, r.l]); }
  place(id = this.me) { return this.top().findIndex((r) => r.id === id) + 1; }
}
