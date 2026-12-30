// Neón bajo los autos: un resplandor sobre el piso, un dibujo por auto. Los legendarios traen el suyo; los demás lo ganan por nivel.
import * as THREE from 'three';
import { CARS } from './data.js';
import { HUMOS, NEONES } from './retos.js';

const LEG = new Map(CARS.filter((c) => c.leg).map((c) => [c.id, c.leg])), arco = new THREE.Color();
export const colorDe = (c, t, out) => c === 'arco' ? out.setHSL(t * .16 % 1, 1, .56) : out.set(c);
// El neón elegido manda; si no hay, el propio del legendario
export const neonDe = (look, car) => NEONES[look?.neon ?? 0]?.c ?? LEG.get(car) ?? null;
export const humoDe = (look) => HUMOS[look?.humo ?? 0]?.c ?? null;
export class Neones {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.map = new Map(); this.t = 0; }
  #tex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.filter = 'blur(13px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(28, 30, 72, 196, 18); g.fill(); g.filter = 'blur(6px)'; g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .6; g.beginPath(); g.roundRect(42, 46, 44, 164, 12); g.fill(); return new THREE.CanvasTexture(c);
  }
  #one() { this.geo ??= new THREE.PlaneGeometry(3.5, 6.6).rotateX(-Math.PI / 2); this.tex ??= this.#tex(); const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false })); m.renderOrder = 3; this.group.add(m); return m; }
  // L: [{ id, group, color }]. fuerza: de noche brilla más
  update(dt, L, fuerza) {
    this.t += dt; const vivos = new Set(); for (const { id, group, color } of L) { if (!color || !group?.visible) continue; vivos.add(id); let m = this.map.get(id); if (!m) this.map.set(id, m = this.#one()); m.position.copy(group.position); m.quaternion.copy(group.quaternion); m.position.y += .05; m.material.color.copy(colorDe(color, this.t, arco)).multiplyScalar(fuerza); }
    for (const [id, m] of this.map) if (!vivos.has(id)) { this.group.remove(m); m.material.dispose(); this.map.delete(id); }
  }
}
