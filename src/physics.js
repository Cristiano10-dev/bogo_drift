// Modelo de auto de dos ejes con curvas de neumático, círculo de fricción en el eje trasero y
// contravolante asistido. Ejes: frente = (sin yaw, cos yaw); lateral positivo = izquierda.
import { ROAD, KERB, PARK } from './map.js';

export const STEP = 1 / 120;
const G = 9.81, A = 1.25, B = 1.3, INERTIA = 1.75, CG = 0.46, BASE = A + B;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (t) => { t = clamp(t, 0, 1); return t * (2 - t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const GEARS = [0, 0.17, 0.29, 0.43, 0.6, 0.79, 1.02];

// Curva de fuerza lateral normalizada: pico cerca de 9° y meseta de deslizamiento controlable
const tyre = (a) => { const s = Math.abs(a) / 0.155; return Math.sign(a) * (s < 1 ? s * (1.5 - 0.5 * s * s) : 0.84 + 0.16 / (1 + (s - 1) * 1.6)); };

// Ayudas de drift, de 0 a 1: contravolante automático, control de ángulo (evita trompos) y conservar velocidad
export const ASSIST = { full: { counter: 1, angle: 1, speed: 1 }, manual: { counter: 0, angle: 0, speed: 0 } };

export class Car {
  constructor(spec, map, assist = ASSIST.full) { this.spec = spec; this.map = map; this.assist = assist; this.reset(0, 0, 0); }
  reset(x, z, yaw, y = 0) {
    Object.assign(this, { x, z, yaw, vx: 0, vz: 0, r: 0, steer: 0, steerIn: 0, throttle: 0, brake: 0, hand: 0, spin: 0, gear: 1, shift: 0, rpm: 0.15, ax: 0, ay: 0, beta: 0, speed: 0, vf: 0, vs: 0, slide: 0, hit: 0, wheelAng: 0, slipF: 0, slipR: 0, offroad: 0, reverse: false, stopT: 0, drift: 0, on: false, target: 0, hold: 0, push: 0, vy: 0, air: false, land: 0, turbo: false });
    this.y = this.map.height(x, z, y);
  }
  // input: { steer: -1(der)..1(izq), throttle, brake, hand }
  step(input, dt = STEP) {
    const S = this.spec, map = this.map;
    // Entradas suavizadas: teclado se siente analógico
    const sRate = Math.sign(input.steer) !== Math.sign(this.steerIn) || !input.steer ? 7.5 : 4.6;
    this.steerIn += clamp(input.steer - this.steerIn, -sRate * dt, sRate * dt);
    this.throttle += clamp(input.throttle - this.throttle, -9 * dt, 6 * dt);
    this.brake += clamp(input.brake - this.brake, -14 * dt, 11 * dt);
    this.hand += clamp(input.hand - this.hand, -9 * dt, 16 * dt);

    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let vf = this.vx * sy + this.vz * cy, vs = this.vx * cy - this.vz * sy;
    const speed = Math.hypot(vf, vs);
    const beta = speed > 2 ? Math.atan2(vs, Math.max(Math.abs(vf), 0.01)) * (vf < 0 ? 0 : 1) : 0; // dirección de avance respecto al morro

    // Superficie por eje
    const gripOf = (o) => { const s = map.surface(this.x + sy * o, this.z + cy * o, this.y); return s === ROAD ? 1 : s === KERB ? 0.95 : s === PARK ? 0.84 : 0.62; };
    const gF = gripOf(A), gR = gripOf(-B); this.offroad = (gF < 0.8 ? 0.5 : 0) + (gR < 0.8 ? 0.5 : 0);

    // Marcha atrás: sólo tras quedar detenido un instante con el freno pisado
    this.stopT = this.brake > 0.1 && speed < 0.6 && this.throttle < 0.1 ? this.stopT + dt : 0;
    if (this.stopT > 0.28) this.reverse = true;
    if (this.throttle > 0.1 || (this.brake < 0.05 && vf > -0.3)) this.reverse = false;

    this.#driftState(dt, beta, vf, speed);
    const H = this.assist, D = this.drift * H.angle; // D: cuánto manda la ayuda de ángulo

    // Dirección: en agarre obedece al jugador; en drift contravolantea sola hacia donde viaja el auto
    const fast = clamp(speed / 7, 0, 1);
    const slip = clamp((Math.abs(beta) - 0.1) / 0.25, 0, 1), auto = this.drift * H.counter;
    const range = S.steer * (1 - 0.62 * clamp((speed - 8) / 30, 0, 1) * (1 - slip)) * (1 + 0.25 * slip); // de costado se abre todo el recorrido
    const want = clamp(this.steerIn * range * (1 - auto) + (beta * 0.95 + this.steerIn * 0.22) * auto, -0.95, 0.95);
    this.steer += clamp(want - this.steer, -7 * dt, 7 * dt);

    // Reparto de carga
    const mu = S.grip * G, Nf = clamp(B / BASE - this.ax * CG / (G * BASE), 0.25, 0.75), Nr = 1 - Nf;

    // Motor
    const ratio = Math.max(vf, 0) / S.top;
    this.shift = Math.max(0, this.shift - dt);
    if (this.shift <= 0) {
      const up = GEARS[this.gear], dn = GEARS[this.gear - 1];
      if (ratio > up && this.gear < 6) { this.gear++; this.shift = 0.13; } else if (this.gear > 1 && ratio < dn * 0.8) { this.gear--; this.shift = 0.08; }
    }
    let drive = 0;
    if (this.reverse) drive = -this.brake * 5 * clamp(1 + vf / 10, 0, 1);
    else drive = this.throttle * S.power * clamp(1.12 - ratio ** 1.6 * 1.12, 0, 1) * (this.shift > 0 ? 0.35 : 1) * (1 - 0.8 * this.hand);

    // Sin ayuda, el gas suelta la cola por su cuenta: soltarlo la vuelve a agarrar
    const loose = (1 - D) * this.throttle * clamp((speed - 6) / 6, 0, 1) * (0.3 + 0.4 * clamp((Math.abs(beta) - 0.06) / 0.25, 0, 1) + 0.3 * Math.abs(this.steerIn) * (1 - slip));
    const rearGrip = (1 - 0.62 * this.hand) * (1 - loose);

    const aF = Math.atan2(vs + A * this.r, Math.max(Math.abs(vf), 1.5)) - this.steer * (vf < -0.5 ? -1 : 1);
    const aR = Math.atan2(vs - B * this.r, Math.max(Math.abs(vf), 1.5));
    this.slipF = aF; this.slipR = aR;
    const low = clamp(speed / 3, 0, 1);
    const Fyf = -tyre(aF) * mu * gF * Nf * low, Fyr = -tyre(aR) * mu * gR * Nr * rearGrip * low;

    const vdir = Math.sign(vf) * clamp(Math.abs(vf) / 0.5, 0, 1);
    let Fx = drive * (0.55 + 0.45 * gR) - vdir * this.hand * (3.4 + 4.6 * (1 - Math.max(D, Math.min(1, Math.abs(this.steerIn) * 2)))) - vf * 0.012 * (1 + this.offroad * 9) - vdir * (0.14 + this.offroad * 1.3) - (this.throttle < 0.05 ? vdir * 0.9 : 0);

    if (this.turbo && !this.reverse) Fx += this.throttle * 7.5 * clamp(1.35 - ratio, 0, 1); // ítem de turbo
    const cs = Math.cos(this.steer), ss = Math.sin(this.steer), g = Math.min(gF, gR);
    let af = Fx - Fyf * ss, as = Fyf * cs + Fyr;
    let M = (A * Fyf * cs - B * Fyr) / INERTIA * S.turn - this.r * 0.9 * fast;

    if (D > 0) {
      // Drift: la fuerza lateral crece con el ángulo (más ángulo = línea más cerrada) y la guiñada
      // persigue el ángulo objetivo. dβ/dt = giro de la trayectoria − guiñada del auto.
      const lat = -Math.sign(beta) * mu * 0.97 * g * smooth(Math.abs(beta) / 0.62) * low;
      const path = speed > 3 ? (lat * Math.cos(beta) - Fx * Math.sin(beta)) / speed : 0;
      const goal = path + clamp((beta - this.target) * 4.6 * S.turn, -3.1, 3.1);
      af += (Fx - af) * D; as += (lat - as) * D;
      M += ((goal - this.r) * 9 - M) * D;
      // Con gas se recupera parte de la velocidad que se come el derrape
      const keep = D * H.speed * this.throttle * 0.52 * Math.abs(lat * Math.sin(beta)) * (1 - this.offroad * 0.6) * clamp(1.3 - speed / (S.top * 0.6), 0, 1);
      af += keep * Math.cos(beta); as += keep * Math.sin(beta);
    }
    // Freno: se opone al avance real del auto, así también detiene de costado o rodando hacia atrás
    if (!this.reverse && this.brake > 0.01 && speed > 0.01) {
      const f = Math.min(this.brake * 13 * (gF * 0.6 + gR * 0.4), speed / dt);
      af -= f * vf / speed; as -= f * vs / speed;
    }
    this.r = clamp(this.r + (this.air ? 0 : M * dt), -3.4, 3.4);
    if (speed < 3 && !this.air) this.r += (vf * Math.tan(this.steer) / BASE - this.r) * Math.min(1, 10 * dt) * (1 - low);

    if (this.air) { af = as = 0; } // en el aire las llantas no mandan
    // Pendiente (en la ciudad, el borde de una losa no cuenta como pendiente)
    const e = 0.8, hy = (x, z) => { const h = map.height(x, z, this.y); return map.deep ? this.air || Math.abs(h - this.y) > .5 ? this.y : h : Math.abs(h - this.y) > .9 ? this.y : h; }, gx = (hy(this.x + e, this.z) - hy(this.x - e, this.z)) / (2 * e), gz = (hy(this.x, this.z + e) - hy(this.x, this.z - e)) / (2 * e);
    this.vx += (af * sy + as * cy - G * 0.8 * clamp(gx, -0.5, 0.5)) * dt; this.vz += (af * cy - as * sy - G * 0.8 * clamp(gz, -0.5, 0.5)) * dt;
    if (speed < 0.5 && !this.throttle && !this.reverse) { this.vx *= 1 - 8 * dt; this.vz *= 1 - 8 * dt; }
    if (speed < 2) { const l = (this.vx * cy - this.vz * sy) * 6 * dt; this.vx -= l * cy; this.vz += l * sy; }

    this.yaw = wrap(this.yaw + this.r * dt); this.x += this.vx * dt; this.z += this.vz * dt;
    const x0 = this.x - this.vx * dt, z0 = this.z - this.vz * dt; this.#collide();
    if (map.deep) this.#vertical(dt, speed); else this.#ground(x0, z0);

    // Estado derivado para cámara, sonido, efectos y puntaje
    this.ax += (af - this.ax) * Math.min(1, 9 * dt); this.ay += (as - this.ay) * Math.min(1, 9 * dt);
    this.vf = vf; this.vs = vs; this.speed = speed;
    this.beta = speed > 1.5 ? Math.atan2(vs, vf) : 0;
    const spinT = this.throttle * (this.drift * 0.75 + (speed < 7 ? 0.5 * (1 - speed / 7) : 0));
    this.spin += (spinT - this.spin) * Math.min(1, 7 * dt);
    this.slide = clamp((Math.abs(aR) - 0.14) / 0.35, 0, 1) * clamp((speed - 3) / 6, 0, 1);
    this.wheelAng += (this.hand > 0.6 ? 0 : (vf + this.spin * 12) / 0.31) * dt;
    const g0 = GEARS[this.gear - 1] * 0.55, tgt = clamp((ratio - g0) / (GEARS[this.gear] - g0) * 0.8 + 0.18 + this.spin * 0.22 + (speed < 3 ? this.throttle * 0.3 : 0), 0.14, 1);
    this.rpm += (tgt - this.rpm) * Math.min(1, 11 * dt);
  }
  // Pistas: un escalón hacia arriba es una pared. No se sube: se frena y se rebota
  #ground(x0, z0) {
    const g = this.map.height(this.x, this.z), d = Math.hypot(this.x - x0, this.z - z0); if (g - this.y <= .4 + d * 1.5 || this.map.height(x0, z0) > this.y + .4) { this.y = g; return; }
    const v = Math.hypot(this.vx, this.vz) || 1, dx = this.x - x0, dz = this.z - z0, l = d || 1; this.x = x0; this.z = z0; const vn = (this.vx * dx + this.vz * dz) / l; if (vn > 0) { this.vx -= dx / l * vn * 1.25; this.vz -= dz / l * vn * 1.25; this.hit = Math.max(this.hit, Math.min(v, vn)); }
  }
  // Ciudad por niveles: el auto sigue el piso y, si el piso se acaba, vuela y cae
  #vertical(dt, speed) {
    const g = this.map.height(this.x, this.z, this.y), gap = this.y - g;
    if (!this.air && gap <= .03 + speed * dt * .5) { this.vy += ((g - this.y) / dt - this.vy) * Math.min(1, 30 * dt); this.y = g; return; }
    if (!this.air) { this.air = true; this.vy = clamp(this.vy, -5, 6); }
    this.vy -= G * 1.25 * dt; this.y += this.vy * dt;
    if (this.y <= g) { this.y = g; this.air = false; this.land = Math.max(this.land, -this.vy); this.vy = 0; }
  }
  // Entrada, mantenimiento y salida del drift, y ángulo que busca el auto
  #driftState(dt, beta, vf, speed) {
    const s = this.steerIn, st = Math.abs(s), ab = Math.abs(beta), S = this.spec;
    this.push = st > 0.6 && this.throttle > 0.6 && speed > 9.5 ? this.push + dt : 0; // gas a fondo + volante = la cola se va
    if (!this.on) {
      const start = speed > 6 && vf > 0 && ((this.hand > 0.3 && st > 0.15) || this.push > 0.22 || (ab > 0.17 && this.throttle > 0.3));
      if (start) { this.on = true; this.hold = 0; }
    } else if (speed < 4 || vf < -2 || (ab < 0.075 && st < 0.25 && this.hand < 0.3)) this.on = false;
    this.drift += clamp((this.on ? 1 : 0) - this.drift, -3.2 * dt, 7 * dt);
    if (!this.on) { this.target = 0; return; }

    this.hold = st > 0.2 ? 0 : this.hold + dt;
    const side = ab > 0.04 ? Math.sign(beta) : -Math.sign(s) || 1, u = -side * s; // u>0 cierra el drift, u<0 contravolantea
    const rest = (0.13 + 0.24 * this.throttle) * Math.exp(-Math.max(0, this.hold - 0.15) / 0.8); // sin volante se endereza de a poco
    const max = (0.62 + 0.24 * S.slide) * (0.62 + 0.38 * this.throttle) + 0.24 * this.hand;
    const t = side * (u > 0 ? rest + (max - rest) * u : rest + u * (rest + 0.62));
    this.target += clamp(t - this.target, -5.5 * dt, 5.5 * dt);
  }
  #collide() {
    const R = 0.98, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), map = this.map;
    for (const o of [1.35, -1.35]) {
      const px = this.x + sy * o, pz = this.z + cy * o, y = this.y, d = map.dist(px, pz, y);
      if (d >= R) continue;
      const e = map.deep ? 0.1 : 0.6; let nx = map.dist(px + e, pz, y) - map.dist(px - e, pz, y), nz = map.dist(px, pz + e, y) - map.dist(px, pz - e, y), l = Math.hypot(nx, nz);
      if (l < (map.deep ? 0.01 : 0.05)) { nx = -this.vx; nz = -this.vz; l = Math.hypot(nx, nz) || 1; }
      nx /= l; nz /= l;
      this.x += nx * (R - d); this.z += nz * (R - d);
      const rx = px - this.x, rz = pz - this.z, vx = this.vx + this.r * rz, vz = this.vz - this.r * rx, vn = vx * nx + vz * nz;
      if (vn >= 0) continue;
      const rn = rz * nx - rx * nz, j = -1.22 * vn / (1 + rn * rn / INERTIA);
      const tx = -nz, tz = nx, vt = vx * tx + vz * tz, jt = clamp(-vt * 0.25, -0.18 * j, 0.18 * j);
      this.vx += nx * j + tx * jt; this.vz += nz * j + tz * jt;
      this.r = clamp(this.r + (rn * j + (rz * tx - rx * tz) * jt) / INERTIA * 0.55, -2.6, 2.6);
      this.hit = Math.max(this.hit, -vn);
    }
  }
}
