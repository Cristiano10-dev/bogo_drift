// Ítems y meta del duelo en el mundo: discos que giran, su halo en el piso y una columna de luz sobre la meta
import * as THREE from 'three';
import { KINDS } from './items.js';
import { point } from './nav.js';
const N = 18, GAP = 9;

const badge = (k) => { const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), K = KINDS[k]; x.fillStyle = K.color; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#11151b'; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.stroke(); x.fillStyle = '#11151b'; x.font = `900 ${K.sign.length > 1 ? 58 : 76}px "Anybody Variable",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(K.sign, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export class Pickups {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.all = []; this.t = 0; scene.add(this.group);
    const g = new THREE.CylinderGeometry(9, 9, 190, 28, 1, true); g.translate(0, 95, 0);
    this.beacon = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h;void main(){h=position.y/190.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;void main(){gl_FragColor=vec4(vec3(1.,.36,.12)*(.75*pow(1.-h,2.2)+.04),1.);}' })); { const s = new THREE.Shape(); s.moveTo(0, 2.6); s.lineTo(1.7, -.3); s.lineTo(1.7, -2.6); s.lineTo(0, .3); s.lineTo(-1.7, -2.6); s.lineTo(-1.7, -.3); s.closePath(); const a = new THREE.ShapeGeometry(s); a.rotateX(-Math.PI / 2); a.rotateY(Math.PI); this.arrows = new THREE.InstancedMesh(a, new THREE.MeshBasicMaterial({ color: '#2f9bff', transparent: true, opacity: .92, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), N); this.arrows.frustumCulled = false; this.arrows.count = 0; this.arrows.renderOrder = 1; scene.add(this.arrows); }
    this.beacon.visible = false; this.beacon.frustumCulled = false; scene.add(this.beacon);
  }
  build(items) {
    this.group.clear(); this.all = []; if (!items) return; const M = {}, disc = new THREE.CircleGeometry(1.05, 28), ring = new THREE.RingGeometry(1.3, 1.75, 32).rotateX(-Math.PI / 2);
    for (const i of items.list) {
      M[i.k] ??= { face: new THREE.MeshBasicMaterial({ map: badge(i.k), side: THREE.DoubleSide, transparent: true, alphaTest: .4, fog: false, toneMapped: false }), halo: new THREE.MeshBasicMaterial({ color: KINDS[i.k].color, transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }) };
      const o = new THREE.Group(), f = new THREE.Mesh(disc, M[i.k].face), h = new THREE.Mesh(ring, M[i.k].halo); h.position.y = .1; o.add(f, h); o.position.set(i.x, i.y, i.z); this.group.add(o); this.all.push({ i, o, f, h });
    }
  }
  // Flechas sobre el piso por delante del auto, inclinadas con la rampa o la subida
  #lead(way, map) {
    if (!way?.path) { this.arrows.count = 0; return; } const R = way.path, end = R.at(-1).s, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); let n = 0;
    for (let s = Math.ceil((way.pos.s + 9) / GAP) * GAP; n < N && s < end - 2; s += GAP) { const a = point(R, s), f = (d) => map.height(a.x + Math.sin(a.yaw) * d, a.z + Math.cos(a.yaw) * d, a.y + .3), y0 = f(-1), y1 = f(1); e.set(-Math.atan2(Math.abs(y1 - y0) > 1 ? 0 : y1 - y0, 2), a.yaw, 0); this.arrows.setMatrixAt(n++, m.compose(v.set(a.x, f(0) + .1, a.z), q.setFromEuler(e), one)); }
    this.arrows.count = n; this.arrows.instanceMatrix.needsUpdate = true;
  }
  update(dt, cam, goal, way, map) {
    this.#lead(way, map);
    this.t += dt; for (const { i, o, f, h } of this.all) { const d = Math.hypot(i.x - cam.position.x, i.z - cam.position.z); o.visible = i.off <= 0 && d < 260; if (!o.visible) continue; f.position.y = 1.5 + Math.sin(this.t * 2.4 + i.x) * .16; f.rotation.y = Math.atan2(cam.position.x - i.x, cam.position.z - i.z) + Math.sin(this.t * 1.7 + i.z) * .5; h.scale.setScalar(1 + .12 * Math.sin(this.t * 4 + i.x)); }
    this.beacon.visible = !!goal; if (goal) this.beacon.position.set(goal.x, goal.y, goal.z);
  }
}
