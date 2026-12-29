// Ítems y meta del duelo en el mundo: discos que giran, su halo en el piso y una columna de luz sobre la meta
import * as THREE from 'three';
import { KINDS } from './items.js';

const badge = (k) => { const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), K = KINDS[k]; x.fillStyle = K.color; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#11151b'; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.stroke(); x.fillStyle = '#11151b'; x.font = `900 ${K.sign.length > 1 ? 58 : 76}px "Anybody Variable",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(K.sign, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export class Pickups {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.all = []; this.t = 0; scene.add(this.group);
    const g = new THREE.CylinderGeometry(9, 9, 190, 28, 1, true); g.translate(0, 95, 0);
    this.beacon = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h;void main(){h=position.y/190.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;void main(){gl_FragColor=vec4(vec3(1.,.36,.12)*(.75*pow(1.-h,2.2)+.04),1.);}' })); this.beacon.visible = false; this.beacon.frustumCulled = false; scene.add(this.beacon);
  }
  build(items) {
    this.group.clear(); this.all = []; if (!items) return; const M = {}, disc = new THREE.CircleGeometry(1.05, 28), ring = new THREE.RingGeometry(1.3, 1.75, 32).rotateX(-Math.PI / 2);
    for (const i of items.list) {
      M[i.k] ??= { face: new THREE.MeshBasicMaterial({ map: badge(i.k), side: THREE.DoubleSide, transparent: true, alphaTest: .4, fog: false, toneMapped: false }), halo: new THREE.MeshBasicMaterial({ color: KINDS[i.k].color, transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }) };
      const o = new THREE.Group(), f = new THREE.Mesh(disc, M[i.k].face), h = new THREE.Mesh(ring, M[i.k].halo); h.position.y = .1; o.add(f, h); o.position.set(i.x, i.y, i.z); this.group.add(o); this.all.push({ i, o, f, h });
    }
  }
  update(dt, cam, goal) {
    this.t += dt; for (const { i, o, f, h } of this.all) { const d = Math.hypot(i.x - cam.position.x, i.z - cam.position.z); o.visible = i.off <= 0 && d < 260; if (!o.visible) continue; f.position.y = 1.5 + Math.sin(this.t * 2.4 + i.x) * .16; f.rotation.y = Math.atan2(cam.position.x - i.x, cam.position.z - i.z) + Math.sin(this.t * 1.7 + i.z) * .5; h.scale.setScalar(1 + .12 * Math.sin(this.t * 4 + i.x)); }
    this.beacon.visible = !!goal; if (goal) this.beacon.position.set(goal.x, goal.y, goal.z);
  }
}
