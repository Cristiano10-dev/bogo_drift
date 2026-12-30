// Cómo se ven las zonas de drift: franjas en los dos bordes, línea en cada punta y avisos con el nombre de quien tiene la corona.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { text } from './tanque.js';
import { zonas } from './zonas.js';

const W = 512, H = 256, FUCSIA = '#ff2f8e', fmt = (n) => n.toLocaleString('es-CO');
const corona = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); [[-1, .5], [-1, -.45], [-.45, 0], [0, -.7], [.45, 0], [1, -.45], [1, .5]].forEach(([a, b]) => g.lineTo(x + a * s, y + b * s)); g.fill(); };
export class PintaZonas {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.list = []; }
  #kit() {
    if (this.mat) return; const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 4; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const s = document.createElement('canvas'); s.width = 64; s.height = 128; const g = s.getContext('2d'); g.fillStyle = FUCSIA; g.fillRect(0, 0, 64, 128); g.fillStyle = '#fff'; g.beginPath(); for (const [x, y] of [[0, 34], [32, 2], [64, 34], [64, 66], [32, 34], [0, 66]]) g.lineTo(x, y); g.fill(); this.raya = new THREE.CanvasTexture(s); this.raya.wrapT = THREE.RepeatWrapping; this.raya.colorSpace = THREE.SRGBColorSpace; this.raya.anisotropy = 8;
    this.piso = new THREE.MeshStandardMaterial({ map: this.raya, emissive: '#fff', emissiveMap: this.raya, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.mat = new THREE.MeshStandardMaterial({ map: this.tex, emissive: '#fff', emissiveMap: this.tex, roughness: .7 }); this.palo = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: .6 }); document.fonts?.load('900 60px "Anybody Variable"', 'ÁÉ9').then(() => this.paint()).catch(() => {});
  }
  build(map, amb) {
    for (const m of this.group.children) m.geometry.dispose(); this.group.clear(); this.list = map ? zonas(map) : []; if (!this.list.length) return; this.#kit(); this.reyes = []; this.paint(); this.light(amb); const F = [], A = [], P = [], M = new THREE.Matrix4();
    for (const z of this.list) {
      const cinta = (pts, u) => { const p = [], uv = [], n = [], ix = []; pts.forEach(([a, b, v], i) => { p.push(...a, ...b); uv.push(0, v, 1, v); n.push(0, 1, 0, 0, 1, 0); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); { const v = (i, k) => p[ix[i] * 3 + k], y = (v(1, 2) - v(0, 2)) * (v(2, 0) - v(0, 0)) - (v(1, 0) - v(0, 0)) * (v(2, 2) - v(0, 2)); if (y < 0) for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); F.push(g); };
      const at = (p, o) => { const x = p.x + Math.cos(p.yaw) * o, q = p.z - Math.sin(p.yaw) * o; return [x, map.height(x, q, p.y + .4) + .045, q]; };
      for (const o of [-1, 1]) cinta(z.P.map((p) => { const a = at(p, o * (z.half - .95)), b = at(p, o * (z.half - .3)); return o < 0 ? [b, a, p.s / 2.2] : [a, b, p.s / 2.2]; }));
      for (const [p, d] of [[z.P[0], 1], [z.P.at(-1), -1]]) { const L = []; for (let i = 0; i <= 12; i++) { const o = (i / 12 * 2 - 1) * (z.half - .3), f = (k) => { const x = p.x + Math.cos(p.yaw) * o + Math.sin(p.yaw) * k, q = p.z - Math.sin(p.yaw) * o + Math.cos(p.yaw) * k; return [x, map.height(x, q, p.y + .4) + .05, q]; }; L.push([f(.35), f(-.35), (o + z.half) / 2.2]); } cinta(L); }
      for (const a of z.aviso) { M.makeRotationY(a.yaw).setPosition(a.x, a.y, a.z); for (const back of [0, 1]) { const g = new THREE.PlaneGeometry(4.4, 2.2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (z.i % 2 + u.getX(i)) / 2, 1 - ((z.i >> 1) + 1 - u.getY(i)) / 4); if (back) g.rotateY(Math.PI); A.push(g.translate(0, 3.9, back ? -.07 : .07).applyMatrix4(M)); } P.push(new THREE.BoxGeometry(.24, 5 + a.hondo, .12).translate(0, (5 - a.hondo) / 2, 0).applyMatrix4(M), new THREE.BoxGeometry(4.56, 2.36, .12).translate(0, 3.9, 0).applyMatrix4(M)); }
    }
    const f = new THREE.Mesh(mergeGeometries(F), this.piso), a = new THREE.Mesh(mergeGeometries(A), this.mat), p = new THREE.Mesh(mergeGeometries(P), this.palo); f.receiveShadow = true; p.castShadow = true; this.group.add(f, a, p);
  }
  // Coronas: [{ n, p }] por zona. Sólo se repinta si algo cambió
  crown(L) { const k = JSON.stringify(L.map((r) => r && [r.n, r.p])); if (!this.list.length || k === this.k) return; this.k = k; this.reyes = L; this.paint(); }
  paint() {
    if (!this.tex || !this.list.length) return; const g = this.tex.image.getContext('2d'); for (const z of this.list) { const r = this.reyes?.[z.i]; g.save(); g.translate(z.i % 2 * W, (z.i >> 1) * H); g.fillStyle = '#14101f'; g.fillRect(0, 0, W, H); g.fillStyle = FUCSIA; g.fillRect(0, 0, W, 62); text(g, 'ZONA DE DRIFT', W / 2, 34, 46, '#fff', { w: 460 }); text(g, z.n, W / 2, 98, 40, '#fff', { w: 476, wt: 800 }); if (r) { corona(g, 62, 178, 34, '#ffc21a'); text(g, r.n || 'Piloto', 304, 160, 50, '#ffc21a', { w: 372 }); text(g, fmt(r.p), 304, 218, 50, '#fff', { w: 372 }); } else { corona(g, 62, 180, 34, '#ffffff55'); text(g, 'CORONA LIBRE', 304, 182, 54, '#ffc21a', { w: 380 }); } g.restore(); } this.tex.needsUpdate = true;
  }
  light(amb) { if (!this.mat) return; const n = { day: .2, sunset: .55, night: .85 }[amb] ?? .3; this.mat.emissiveIntensity = n; this.piso.emissiveIntensity = n * .75; }
}
