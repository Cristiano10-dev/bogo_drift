// Cámara de cine: elige planos sola, corta de uno a otro y evita paredes, techos y cerros. Sólo decide dónde mirar;
// recibe el auto y el mapa y devuelve posición, punto de mira y ángulo de lente, así se puede probar sin pantalla.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// f: hacia donde viaja; l: a un costado; h: altura. `d` y `r`: qué tanto se usa derrapando o rodando
export const SHOTS = {
  llanta: { secs: 3, d: 4, r: 1, fov: 66, at: () => [-3.1, 2.15, .42], see: [1.6, 0, .55] },
  lateral: { secs: 3.6, d: 4, r: 3, fov: 42, at: (t) => [1.6 - t * .5, 6.8, .85], see: [.2, 0, .65] },
  frente: { secs: 2.4, d: 3, r: 2, fov: 44, at: (t) => [7.4 - t * .5, 1.9, .6], see: [0, 0, .65] },
  grua: { secs: 4, d: 2, r: 3, fov: 52, at: (t) => { const k = clamp(t / 4, 0, 1), e = k * k * (3 - 2 * k); return [-6 - e * 3.5, 1.6 + e, .6 + e * 5]; }, see: [1.5, 0, .6] },
  aire: { secs: 4.6, d: 2, r: 3, fov: 40, open: 1, at: (t) => [-8 + t * 1.6, 7, 14], see: [2, 0, 0] },
  borde: { secs: 5, d: 4, r: 4, fov: 40, fixed: 1 },
};
export class Cine {
  constructor(rand = Math.random) { this.rand = rand; this.shot = null; }
  reset() { this.shot = null; }
  // ¿Se ve el auto desde ahí? Revisa muros, pisos y relieve
  clear(map, c, p) {
    if (map.dist(p[0], p[2], p[1] - .6) < .45) return false; const t = [c.x, c.y + .75, c.z];
    for (let i = 1; i < 9; i++) { const k = i / 9, x = p[0] + (t[0] - p[0]) * k, y = p[1] + (t[1] - p[1]) * k, z = p[2] + (t[2] - p[2]) * k; if (map.height(x, z, y) > y + .02) return false; }
    return !map.sight || map.sight(t[0], t[1], t[2], p[0], p[1], p[2]) >= 1;
  }
  #place(map, c, S, side, t) {
    if (S.fixed) return this.spot; const [f, l, h] = S.at(t), sy = Math.sin(this.dir), cy = Math.cos(this.dir), x = c.x + sy * f + cy * l * side, z = c.z + cy * f - sy * l * side; let y = c.y + h; y = Math.max(y, map.height(x, z, y) + .32); return [x, y, z];
  }
  #cut(map, c, travel) {
    const drift = Math.abs(c.beta) > .2 && c.speed > 5, inside = map.deep && map.height(c.x, c.z, c.y + 7) > c.y + 2.5, last = this.shot, left = Object.entries(SHOTS).filter(([k, s]) => k !== last && !(s.open && inside) && !(s.fixed && c.speed < 5)).map(([k, s]) => [k, (drift ? s.d : s.r) * (.4 + this.rand())]).sort((a, b) => b[1] - a[1]); this.dir = travel;
    for (const [k] of left) for (const side of this.rand() < .5 ? [1, -1] : [-1, 1]) {
      const S = SHOTS[k]; if (S.fixed) { // un camarógrafo al borde, más adelante en el camino
        const go = clamp(c.speed * 1.35, 12, 34), sy = Math.sin(travel), cy = Math.cos(travel); let ok = null; for (const o of [6.5, 5, 3.6]) { const x = c.x + sy * go + cy * o * side, z = c.z + cy * go - sy * o * side, y = map.height(x, z, c.y + 1.5) + .55 + this.rand() * 1.1; if (Math.abs(y - c.y) < 5 && map.dist(x, z, y - .5) > .7 && this.clear(map, c, [x, y, z])) { ok = [x, y, z]; break; } } if (!ok) continue; this.spot = ok;
      } else if (!this.clear(map, c, this.#place(map, c, S, side, 0))) continue;
      this.#start(k, side); return;
    }
    this.#start('grua', 1); this.safe = true; // sin ángulo libre: persecución corta
  }
  #start(k, side) { this.shot = k; this.side = side; this.t = 0; this.hid = 0; this.safe = false; this.secs = SHOTS[k].secs * (.85 + this.rand() * .3); }
  // c: { x, y, z, yaw, beta, speed, vf }. Devuelve { pos, look, fov, cut, shot }
  step(map, c, dt) {
    const travel = c.yaw + (c.speed > 3 && (c.vf ?? 1) > 0 ? clamp(c.beta, -1.2, 1.2) : 0), jump = this.old && Math.hypot(c.x - this.old[0], c.z - this.old[1]) > 12; this.old = [c.x, c.z]; let cut = false;
    if (this.shot) { this.t += dt; this.dir += turn(this.dir, travel) * (1 - Math.exp(-dt * 3.2)); }
    let S = SHOTS[this.shot], p = S && !this.safe ? this.#place(map, c, S, this.side, this.t) : null; if (p) this.hid = this.clear(map, c, p) ? 0 : this.hid + dt;
    const away = S?.fixed && Math.hypot(c.x - p[0], c.z - p[2]) > Math.max(30, c.speed * 1.6) && this.t > 1; if (!S || jump || this.t > this.secs || this.hid > .22 || away) { this.#cut(map, c, travel); cut = true; S = SHOTS[this.shot]; p = this.#place(map, c, S, this.side, 0); }
    if (this.safe) { const sy = Math.sin(this.dir), cy = Math.cos(this.dir); let k = 5.6; const at = (q) => [c.x - sy * q, c.y + 1.2 + q * .12, c.z - cy * q]; while (k > 1.8 && !this.clear(map, c, at(k))) k -= .5; p = at(k); if (this.t > .8) this.t = this.secs + 1; }
    const sy = Math.sin(this.dir), cy = Math.cos(this.dir), [f, , h] = S.see ?? [0, 0, .7], d = Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]); return { pos: p, look: [c.x + sy * f, c.y + h, c.z + cy * f], fov: S.fixed ? clamp(2 * Math.atan(3.4 / Math.max(d, 1)) * 180 / Math.PI, 13, 62) : S.fov, cut, shot: this.shot };
  }
}
