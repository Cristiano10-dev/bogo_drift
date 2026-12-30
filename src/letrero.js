// Dibujo de las vallas: seis avisos en una sola imagen (los dos últimos, para carretera) y toda la estructura unida, para que cuesten dos dibujos por mapa
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vallas, enRuta, ANCHO, ALTO, BASE, POSTES } from './vallas.js';
import { cup, text } from './tanque.js';

const CREMA = '#f7ead0', CAFE = '#3a1d10', ROJO = '#f0381b', ORO = '#ffc21a', W = 1024, H = 512;
const marco = (g, a, b) => { g.fillStyle = a; g.fillRect(0, 0, W, H); g.strokeStyle = b; g.lineWidth = 12; g.strokeRect(14, 14, W - 28, H - 28); }, franja = (g, t, a, b) => { g.fillStyle = a; g.fillRect(20, 404, W - 40, 88); text(g, t, W / 2, 450, 54, b, { w: W - 90 }); };
// Surtidor con forma de greca, como los de la estación
const surtidor = (g, x, y, s, a, b) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = a; g.beginPath(); g.moveTo(-40, 80); g.lineTo(-52, 6); g.lineTo(-30, -14); g.lineTo(-44, -84); g.lineTo(44, -84); g.lineTo(30, -14); g.lineTo(52, 6); g.lineTo(40, 80); g.fill(); g.beginPath(); g.moveTo(-34, -92); g.lineTo(-12, -112); g.lineTo(12, -112); g.lineTo(34, -92); g.fill(); g.fillRect(-7, -126, 14, 16); g.fillStyle = b; g.fillRect(-26, -66, 52, 34); g.strokeStyle = a; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(48, 34); g.bezierCurveTo(96, 60, 92, -10, 82, -40); g.stroke(); g.beginPath(); g.moveTo(82, -40); g.lineTo(66, -58); g.stroke(); g.restore(); };
const persona = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y - 62 * s, 17 * s, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - 20 * s, y - 42 * s, 40 * s, 50 * s, 14 * s); g.fill(); g.fillRect(x - 16 * s, y + 4 * s, 13 * s, 40 * s); g.fillRect(x + 3 * s, y + 4 * s, 13 * s, 40 * s); g.lineWidth = 11 * s; g.strokeStyle = c; g.lineCap = 'round'; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x + q * 18 * s, y - 32 * s); g.lineTo(x + q * 34 * s, y - 72 * s); g.stroke(); } };
const AVISOS = [
  (g) => { marco(g, CAFE, ORO); text(g, '¿TE GUSTA EL JUEGO?', 610, 90, 74, CREMA, { w: 730 }); text(g, 'PASA POR LA', 610, 192, 96, ORO, { w: 730 }); text(g, 'GASOLINERA', 610, 312, 136, ORO, { w: 740 }); cup(g, 142, 262, 2, CREMA, ROJO); franja(g, 'En Tinto y Tanque puedes donar', ORO, CAFE); },
  (g) => { marco(g, ORO, CAFE); text(g, 'SAL EN EL JUEGO', W / 2, 98, 124, ROJO, { w: 900 }); ['#c8332c', '#2a5fb8', '#2f8f5d', '#6b4db0', '#3a1d10', '#d8702a', '#1f7a8a'].forEach((c, i) => persona(g, 152 + i * 120, 292, 1.18, c)); franja(g, 'Dona en la gasolinera y tu personaje vive aquí', CAFE, ORO); },
  (g) => { marco(g, ROJO, CREMA); text(g, 'TANQUEA GRATIS', 400, 118, 112, '#fff', { w: 700 }); text(g, 'Y SI QUIERES,', 400, 226, 84, ORO, { w: 700 }); text(g, 'DONA', 400, 330, 128, ORO, { w: 700 }); surtidor(g, 868, 242, 1.45, CREMA, CAFE); franja(g, 'Busca el punto naranja en el mapa', CREMA, ROJO); },
  (g, L) => { marco(g, '#12324a', ORO); if (L.length) { text(g, 'GRACIAS A', W / 2, 84, 84, ORO, { w: 900 }); L.slice(-6).forEach((n, i) => text(g, n.toUpperCase(), 270 + (i % 2) * 484, 178 + (i >> 1) * 80, 62, CREMA, { w: 450 })); } else { text(g, 'AQUÍ PUEDE IR', W / 2, 112, 104, CREMA, { w: 900 }); text(g, 'TU NOMBRE', W / 2, 272, 190, ORO, { w: 900 }); } franja(g, 'Dona en la gasolinera Tinto y Tanque', ORO, '#12324a'); },
  (g) => { marco(g, CAFE, ORO); text(g, '¿SIN GASOLINA?', 600, 104, 100, CREMA, { w: 720 }); text(g, 'TINTO', 600, 222, 130, ORO, { w: 720 }); text(g, 'Y TANQUE', 600, 338, 116, ORO, { w: 720 }); surtidor(g, 134, 246, 1.35, CREMA, ROJO); franja(g, 'En la próxima ciudad: tanquea gratis y dona', ORO, CAFE); },
  (g) => { marco(g, ROJO, CREMA); text(g, 'GRACIAS', 620, 124, 150, '#fff', { w: 720 }); text(g, 'POR JUGAR', 620, 282, 150, ORO, { w: 720 }); cup(g, 148, 262, 2, CREMA, CAFE); franja(g, 'Si te gusta, dona en la gasolinera al llegar', CREMA, ROJO); },
];
export class Letreros {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.L = []; }
  // Nombres de quienes ya apoyaron: van en la valla de agradecimiento
  names(L) { this.L = L; if (this.tex) this.#paint(); }
  #paint() { const c = this.tex.image, g = c.getContext('2d'); AVISOS.forEach((f, i) => { g.save(); g.translate(i % 2 * W, (i >> 1) * H); g.beginPath(); g.rect(0, 0, W, H); g.clip(); f(g, this.L); g.restore(); }); this.tex.needsUpdate = true; }
  #kit() {
    if (this.tex) return; const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 3; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.#paint(); document.fonts?.load('900 60px "Anybody Variable"', 'ÁÉ¿9').then(() => this.#paint()).catch(() => {});
    this.face = new THREE.MeshStandardMaterial({ map: this.tex, emissive: '#fff', emissiveMap: this.tex, roughness: .7 }); this.iron = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .65, metalness: .2 });
  }
  build(map, amb) {
    for (const m of this.group.children) m.geometry.dispose(); this.group.clear(); const L = !map?.deep ? [] : map.link ? enRuta(map.hill) : vallas(map.id); if (!L.length) return; this.#kit(); this.light(amb); const ad = (i) => map.link ? 4 + i % 2 : i % 4, F = [], I = [], M = new THREE.Matrix4(), col = (g, c) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const box = (w, h, d, x, y, z, c) => col(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), cara = (n, back) => { const g = new THREE.PlaneGeometry(ANCHO, ALTO), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (n % 2 + u.getX(i)) / 2, 1 - ((n >> 1) + 1 - u.getY(i)) / 3); if (back) g.rotateY(Math.PI); return g.translate(0, BASE + ALTO / 2, back ? -.26 : .26); };
    for (const v of L) { M.makeRotationY(v.yaw).setPosition(v.x, v.y, v.z); const h = v.hondo ?? .3; F.push(cara(ad(v.i)).applyMatrix4(M), cara(ad(v.i + (map.link ? 1 : 2)), 1).applyMatrix4(M)); I.push(...[-POSTES, POSTES].map((x) => box(.5, BASE + ALTO + h, .34, x, (BASE + ALTO - h) / 2, 0, '#3a3f45')), box(ANCHO + .5, ALTO + .5, .46, 0, BASE + ALTO / 2, 0, '#20242b'), box(ANCHO, .12, 1.5, 0, BASE - .45, 0, '#3a3f45'), ...[-4.4, 0, 4.4].flatMap((x) => [-1, 1].map((q) => box(.6, .16, .3, x, BASE - .3, q * .85, '#fff0cf')))); for (const g of I) if (!g.userData.ok) { g.applyMatrix4(M); g.userData.ok = 1; } }
    const a = new THREE.Mesh(mergeGeometries(F), this.face), b = new THREE.Mesh(mergeGeometries(I), this.iron); b.castShadow = b.receiveShadow = true; this.group.add(b, a);
  }
  light(amb) { if (this.face) this.face.emissiveIntensity = { day: .16, sunset: .5, night: .75 }[amb] ?? .2; }
}
