// Puntaje: el contador corre mientras hay drift, se detiene y entrega los puntos cuando se corta,
// y vuelve a empezar de cero con el siguiente.
const RAD = 180 / Math.PI;
export const RULES = { minAngle: 11, minSpeed: 6.5, spin: 115, grace: 0.75, minPoints: 80, crash: 4, maxMult: 10 };
export const GRADES = [[0, 'Limpio'], [2500, 'Buen drift'], [8000, 'Gran drift'], [20000, 'Brutal'], [45000, 'Leyenda']];
export const gradeOf = (p) => GRADES.findLast(([m]) => p >= m)[1];

export class DriftScore {
  constructor() { this.reset(); }
  reset() { this.total = 0; this.best = 0; this.count = 0; this.last = null; this.#clear(); }
  #clear() { this.active = false; this.points = 0; this.time = 0; this.gap = 0; this.angle = 0; this.maxAngle = 0; this.mult = 1; this.wall = false; this.side = 0; this.links = 0; }
  // s: { speed m/s, beta rad, road bool, hit m/s, wall m (distancia de la cola al muro) } → evento | null
  update(dt, s) {
    const deg = Math.abs(s.beta) * RAD, ok = deg > RULES.minAngle && deg < RULES.spin && s.speed > RULES.minSpeed && s.road;
    this.angle = ok ? deg : 0;
    if (this.active && (s.hit > RULES.crash || deg >= RULES.spin && s.speed > 3)) return this.finish(s.hit > RULES.crash ? 'choque' : 'trompo');
    if (!ok) {
      if (!this.active) return null;
      this.gap += dt; this.wall = false; // tolerancia breve para enlazar un drift con el del lado contrario
      return this.gap > RULES.grace ? this.finish('fin') : null;
    }
    let ev = null;
    if (!this.active) { this.active = true; ev = { type: 'start' }; }
    const side = Math.sign(s.beta); if (this.side && side !== this.side) { this.links++; ev = { type: 'link', links: this.links }; } this.side = side;
    this.gap = 0; this.time += dt; this.maxAngle = Math.max(this.maxAngle, deg);
    this.mult = Math.min(RULES.maxMult, 1 + this.time * 0.35 + this.links * 0.5);
    this.wall = s.wall < 1.9;
    const byAngle = 0.5 + 1.7 * Math.min(1, (deg - RULES.minAngle) / 42), bySpeed = Math.min(2.2, s.speed / 15);
    this.points += (s.boost ?? 1) * 130 * byAngle * bySpeed * this.mult * (this.wall ? 1.5 : 1) * dt;
    return ev;
  }
  bonus(n) { this.total += n; }
  finish(reason = 'fin') {
    if (!this.active) return null;
    const points = Math.round(this.points), ev = { type: 'end', reason, points, time: this.time, maxAngle: this.maxAngle, mult: this.mult, links: this.links, grade: gradeOf(points), counted: points >= RULES.minPoints };
    if (ev.counted) { this.total += points; this.count++; this.best = Math.max(this.best, points); this.last = ev; }
    this.#clear();
    return ev;
  }
}
