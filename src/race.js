// Carreras: avance por el eje de la pista, vueltas, posiciones, rivales y contacto entre autos
import { Car, STEP } from './physics.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Sigue a un auto por el eje buscando sólo cerca de su último punto: los atajos no suman avance
export class Progress {
  constructor(map, laps) { this.map = map; this.laps = laps; this.reset(); }
  reset(x, z) { this.i = x === undefined ? 0 : this.map.nearest(x, z).i; const n = this.map.line.length; this.dist = this.i > n / 2 ? this.i - n : this.i; this.off = 0; this.done = false; this.lapAt = 0; this.bestLap = 0; this.lap = 1; }
  update(x, z, time = 0) {
    const L = this.map.line, n = L.length; let b = 0, d = Infinity;
    for (let k = -12; k <= 30; k++) { const p = L[(this.i + k + n) % n], e = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (e < d) { d = e; b = k; } }
    this.off = Math.sqrt(d); if (this.off > 32) return; // lejos del circuito: no avanza hasta volver
    this.i = (this.i + b + n) % n; this.dist += b;
    const lap = clamp(Math.floor(this.dist / n) + 1, 1, this.laps + 1);
    if (lap > this.lap) { const t = time - this.lapAt; this.lapAt = time; this.bestLap = this.bestLap ? Math.min(this.bestLap, t) : t; this.lap = lap; if (lap > this.laps) this.done = true; }
  }
  get ratio() { return clamp(this.dist / (this.map.line.length * this.laps), 0, 1); }
}

// Piloto automático: apunta por delante, frena antes de las curvas y las toma de costado
export class Bot {
  constructor(spec, map, skill, laps, name, pace = 31) { this.pace = pace; this.car = new Car(spec, map); this.map = map; this.skill = skill; this.prog = new Progress(map, laps); this.name = name; this.n = 0; this.cmd = { steer: 0, throttle: 0, brake: 0, hand: 0 }; this.finish = 0; this.stuck = 0; this.side = 0; }
  place(p, side) { this.car.reset(p.x, p.z, p.yaw); this.prog.reset(p.x, p.z); this.side = side; this.finish = 0; }
  step(go, time, lead) {
    const c = this.car;
    if (go && this.n++ % 4 === 0) { this.prog.update(c.x, c.z, time); this.#drive(lead); if (this.prog.done && !this.finish) this.finish = time; }
    c.step(go ? this.cmd : { steer: 0, throttle: 0, brake: 0, hand: 0 }, STEP); c.hit = 0;
  }
  #drive(lead) {
    const c = this.car, L = this.map.line, n = L.length, i = this.prog.i, dir = c.speed > 3 ? Math.atan2(c.vx, c.vz) : c.yaw;
    const to = (m) => { const p = L[(i + Math.round(m / 2)) % n], q = L[(i + Math.round(m / 2) + 1) % n], y = Math.atan2(q[0] - p[0], q[1] - p[1]); return wrap(Math.atan2(p[0] + Math.cos(y) * this.side - c.x, p[1] - Math.sin(y) * this.side - c.z) - dir); };
    const e = to(7 + c.speed * .62), b = Math.max(Math.abs(to(12 + c.speed * 1.3)), Math.abs(to(16 + c.speed * 2)) * .72), push = this.skill * (1 + clamp(lead * .0011, -.09, .12)), v = (this.pace - (this.pace - 9.5) * Math.min(1, b / 1.05)) * push;
    if (c.speed < 1.5) this.stuck++; else this.stuck = 0;
    if (this.stuck > 90) { const p = L[i], q = L[(i + 1) % n]; c.reset(p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1])); this.stuck = 0; }
    this.cmd = { steer: clamp(e * 3.2, -1, 1), throttle: this.finish ? .25 : c.speed < v ? 1 : .3, brake: c.speed > v + 3.5 ? .7 : 0, hand: b > .5 && Math.abs(c.beta) < .2 && c.speed > 12 && c.speed < v + 2 ? 1 : 0 };
  }
}

// Contacto entre dos autos simulados: cada uno son dos círculos; se separan e intercambian impulso
export function bump(a, b) {
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 24) return 0;
  let hit = 0;
  for (const p of [1.25, -1.25]) for (const q of [1.25, -1.25]) {
    const ax = a.x + Math.sin(a.yaw) * p, az = a.z + Math.cos(a.yaw) * p, bx = b.x + Math.sin(b.yaw) * q, bz = b.z + Math.cos(b.yaw) * q, d = Math.hypot(ax - bx, az - bz);
    if (d > 1.84 || d < 1e-4) continue;
    const nx = (ax - bx) / d, nz = (az - bz) / d, o = (1.84 - d) / 2, vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    a.x += nx * o; a.z += nz * o; b.x -= nx * o; b.z -= nz * o;
    if (vn < 0) { const j = -vn * .6; a.vx += nx * j; a.vz += nz * j; b.vx -= nx * j; b.vz -= nz * j; hit = Math.max(hit, -vn); }
  }
  return hit;
}

// Choque con un auto que llega por la red. Cada equipo mueve sólo el suyo y se queda con su mitad del golpe:
// el otro hace lo mismo del otro lado. `m` recuerda el contacto; devuelve la velocidad de cierre al empezar.
const GRACE = 2.5;
export function touch(a, b, m, dt) {
  const dx = a.x - b.x, dz = a.z - b.z, far = dx * dx + dz * dz > 24 || Math.abs((a.y ?? 0) - (b.y ?? 0)) > 1.5;
  // Por el retraso, el otro puede llegar ya frenado por su propio choque: se guarda la velocidad que traía, que cae más rápido que frenando
  const sp = Math.hypot(b.vx, b.vz); m.s = Math.max(0, (m.s ?? 0) - 14 * dt); if (sp >= m.s) { m.s = sp; m.vx = b.vx; m.vz = b.vz; }
  if (m.ghost === undefined) m.ghost = GRACE; // recién aparecido: se atraviesa hasta que pase el plazo y queden separados
  if (m.ghost > 0) { m.ghost -= dt; if (m.ghost <= 0 && !far) m.ghost = .1; return 0; }
  if (far) { m.on = false; return 0; }
  let hit = 0, any = false;
  for (const p of [1.25, -1.25]) for (const q of [1.25, -1.25]) {
    const rx = Math.sin(a.yaw) * p, rz = Math.cos(a.yaw) * p, ax = a.x + rx - b.x - Math.sin(b.yaw) * q, az = a.z + rz - b.z - Math.cos(b.yaw) * q, d = Math.hypot(ax, az);
    if (d > 1.84 || d < 1e-4) continue; any = true;
    const nx = ax / d, nz = az / d, o = Math.min(.05, (1.84 - d) / 2), k = m.on || !m.s ? 0 : m.s / (Math.hypot(m.vx, m.vz) || 1), now = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, vn = m.on ? now : Math.min(now, (a.vx - m.vx * k) * nx + (a.vz - m.vz * k) * nz); a.x += nx * o; a.z += nz * o;
    if (vn >= 0) continue; const j = -vn * (m.on ? .02 : .6); a.vx += nx * j; a.vz += nz * j; // el golpe va una vez; después sólo se empuja
    if (!m.on) { a.r = Math.max(-2.6, Math.min(2.6, a.r + (rz * nx - rx * nz) * j * .28)); hit = Math.max(hit, -vn); m.on = true; }
  }
  m.on = any; return hit;
}

export const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
