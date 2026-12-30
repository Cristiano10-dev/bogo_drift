// Estaciones «Tinto y Tanque»: dónde quedan en cada ciudad, qué ocupan y dónde se tanquea. La parte visual está en tanque.js.
// Lugares en metros: x, z, rumbo del frente (hacia la calle) y la vía. Se escogieron en lotes libres.
export const KOFI = 'https://ko-fi.com/bogodrift';
const AT = {
  bogo: [[343.1, 415.2, 1.378, 'Carrera Séptima'], [-681.0, -613.5, -0.373, 'Calle 80'], [652.2, -809.2, 1.285, 'Avenida Circunvalar'], [-767.5, 701.4, 3.521, 'Calle 6'], [46.8, -295.3, -1.229, 'Avenida Caracas'], [-494.4, 91.4, 1.687, 'Avenida 68']],
  medellin: [[374.1, 308.2, 3.189, 'Calle 10'], [-520.0, -515.7, -0.178, 'Calle 80'], [-538.8, 518.1, 0.126, 'Calle 4 Sur'], [210.3, -526.7, 0.162, 'Calle 80']],
  cali: [[1.6, 116.9, 3.321, 'Carrera 15'], [282.3, -474.2, 1.767, 'Calle 5'], [-323.5, -580.0, 1.661, 'Autopista Simón Bolívar'], [-377.1, 470.8, -0.152, 'Avenida 6 Norte'], [287.4, 415.1, 1.681, 'Calle 5'], [-356.6, 150.9, 3.072, 'Carrera 15']],
  tokio: [[227.3, 587.4, 0.089, 'Avenida de la Bahía'], [-484.3, -587.0, 1.703, 'Meiji-dori'], [635.8, -493.2, 3.402, 'Yasukuni-dori'], [-580.1, 363.6, 0.091, 'Harumi-dori']],
  losangeles: [[-282.6, 384.8, -0.118, 'Slauson Avenue'], [357.9, -561.8, 1.636, 'Alameda Street'], [-654.1, -560.8, 1.477, 'Pacific Coast Highway'], [661.4, 600.6, -0.324, 'Shoreline Drive']],
  dubai: [[500.4, 19.4, 1.523, 'Emirates Road'], [-650.9, -636.9, 1.664, 'Jumeirah Beach Road'], [-397.8, 364.6, -1.561, 'Jumeirah Beach Road'], [-39.0, -550.0, 1.968, 'Al Khail Road']],
};
export const NAME = 'Tinto y Tanque', BAYS = [[0, 4.6], [0, -1.7]], NEAR = 4.4; // puestos, a cada lado de los surtidores
const put = (s, u, v) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + c * u + n * v, s.z - n * u + c * v]; };
export function stations(id) { return (AT[id] ?? []).map(([x, z, yaw, via], i) => { const s = { i, x, z, y: 0, yaw, via, n: `${NAME}, ${via}` }; s.bays = BAYS.map((b) => put(s, ...b)); return s; }); }
// Lo que choca: surtidores, pilares, tienda y el poste del aviso
export function blocks(s) {
  const at = (u, v, o) => { const [x, z] = put(s, u, v); return { x, z, y0: 0, fix: 1, ...o }; };
  return [...[-2.7, 2.7].map((u) => at(u, 1.5, { t: 'cyl', r: .75, y1: 2.6, k: 'surtidor' })), ...[-6.1, 6.1].map((u) => at(u, 1.5, { t: 'cyl', r: .8, y1: 5, k: 'surtidor' })), at(0, -6.4, { t: 'box', hx: 7.2, hz: 1.5, y1: 3.8, a: s.yaw, k: 'tienda' }), at(-10.6, 6.3, { t: 'cyl', r: .4, y1: 9, k: 'surtidor' })];
}
// Quién acompaña: Don Chucho en la puerta de la tienda y dos clientes. En los surtidores atiende el avatar (tanque.js)
export const crew = (s) => [[.6, -4.4, 0, 5], [-4.6, -4.3, .5, 6], [4.9, -4.2, -.4, 3]].map(([u, v, r, m]) => { const [x, z] = put(s, u, v); return { x, z, yaw: s.yaw + r, m }; });

// Tanquear: detenerse en un puesto un instante. Cada estación vuelve a servir después de un minuto
export class Pump {
  constructor() { this.reset(); }
  reset() { this.at = null; this.t = 0; this.off = new Map(); }
  // Devuelve 'llega', 'lleno', 'sale' o null
  step(dt, list, x, y, z, speed) {
    for (const [k, v] of this.off) v - dt <= 0 ? this.off.delete(k) : this.off.set(k, v - dt);
    const s = list?.find((q) => Math.abs(q.x - x) < 14 && Math.abs(q.z - z) < 14 && y < 1 && q.bays.some(([a, b]) => Math.hypot(a - x, b - z) < NEAR)) ?? null;
    if (s !== this.at) { const was = this.at; this.at = s; this.t = 0; this.done = !!s && this.off.has(s.i); return s ? 'llega' : was ? 'sale' : null; }
    if (!s || this.done) return null; if (speed > 3.2) { this.t = Math.max(0, this.t - dt); return null; }
    this.t += dt; if (this.t < FILL) return null; this.done = true; this.off.set(s.i, 60); return 'lleno';
  }
  get ratio() { return this.done ? 1 : Math.min(1, this.t / FILL); }
}
export const FILL = 1.8;
