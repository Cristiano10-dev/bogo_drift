// Celular: manejar ladeándolo como un timón. No toca pantalla: recibe los ángulos del sensor y entrega la dirección.
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Cuántos grados hay que ladear para girar a tope
export const SENS = { suave: 32, media: 23, rapida: 15 }, MUERTA = 2;
// Grados que el celular está ladeado, positivo hacia la derecha. Sale de la gravedad, así que sirve acostado o de pie.
// beta y gamma: los de DeviceOrientationEvent; giro: cuántos grados está rotada la pantalla (90 o 270 en horizontal)
export function inclinacion(beta, gamma, giro) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null; const b = beta * RAD, g = gamma * RAD, a = giro * RAD, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b); return Math.asin(clamp(-(x * Math.cos(a) - y * Math.sin(a)), -1, 1)) / RAD;
}
// Zona muerta pequeña y curva suave al centro: recto es fácil y a los lados responde con fuerza
export function direccion(grados, tope) { const v = Math.abs(grados), u = clamp((v - MUERTA) / (tope - MUERTA), 0, 1); return -Math.sign(grados) * (u * .62 + u * u * .38) || 0; } // el juego usa izquierda = +1
export class Ladeo {
  constructor() { this.on = false; this.sens = 'media'; this.centro = 0; this.crudo = null; this.suave = 0; this.dir = 0; this.jalon = 0; this.listo = true; this.t = 0; }
  // Llega del sensor, unas 60 veces por segundo
  mide(beta, gamma, giro) { const v = inclinacion(beta, gamma, giro); if (v === null) return; this.suave = this.crudo === null ? v : this.suave + (v - this.suave) * .45; this.crudo = v; this.dir = direccion(this.suave - this.centro, SENS[this.sens]); }
  centra() { if (this.crudo !== null) this.centro = clamp(this.suave, -25, 25); return this.centro; }
  // Mezcla con lo que ya se está oprimiendo. Ladear con fuerza y gas suelta la cola sola: un jalón corto de freno de mano
  aplica(cmd, car, dt) {
    if (!this.on || this.crudo === null) return cmd; const out = { ...cmd, steer: cmd.steer || this.dir }, f = Math.abs(out.steer), der = Math.abs(car.beta) > .2; this.jalon = Math.max(0, this.jalon - dt);
    if (f < .45) this.listo = true; if (this.listo && f > .72 && cmd.throttle > .3 && !cmd.brake && car.vf > 9 && !der) { this.jalon = .34; this.listo = false; } if (this.jalon > 0 && !der) out.hand = Math.max(out.hand, 1); return out;
  }
}
// Sólo celulares: pantalla táctil y corta. Tabletas y computadores siguen igual
export const esCelular = (w = globalThis) => !!w.matchMedia?.('(pointer:coarse)').matches && Math.min(w.screen?.width ?? 9999, w.screen?.height ?? 9999) <= 600;
