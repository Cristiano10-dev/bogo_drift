import * as THREE from 'three';

const N = 900, Q = 6000;
export class Fx {
  constructor(scene) {
    // Humo: partículas de cara a la cámara
    this.p = Array.from({ length: N }, () => ({ life: 0 })); this.i = 0;
    const g = this.sg = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('d', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.smoke = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { px: { value: 800 }, map: { value: puff() } },
      vertexShader: 'attribute vec3 d,tint;varying vec3 v,c;uniform float px;void main(){v=d;c=tint;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(d.x*px/max(-m.z,.5),px);v.y*=smoothstep(.6,2.6,-m.z);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform sampler2D map;varying vec3 v,c;void main(){vec2 p=gl_PointCoord-.5;float s=sin(v.z),k=cos(v.z);p=mat2(k,-s,s,k)*p+.5;float a=texture2D(map,p).a*v.y;if(a<.004)discard;gl_FragColor=vec4(c*(.86+.14*texture2D(map,p).r),a);\n#include <colorspace_fragment>\n}',
    }));
    this.smoke.frustumCulled = false; this.smoke.renderOrder = 5; scene.add(this.smoke);
    // Marcas de goma: buffer circular de cuadriláteros
    const m = this.mg = new THREE.BufferGeometry(), idx = new Uint32Array(Q * 6);
    for (let i = 0; i < Q; i++) idx.set([0, 2, 1, 1, 2, 3].map((k) => i * 4 + k), i * 6);
    this.mp = new THREE.BufferAttribute(new Float32Array(Q * 12), 3).setUsage(THREE.DynamicDrawUsage); this.mc = new THREE.BufferAttribute(new Float32Array(Q * 16), 4).setUsage(THREE.DynamicDrawUsage);
    m.setAttribute('position', this.mp); m.setAttribute('color', this.mc); m.setIndex(new THREE.BufferAttribute(idx, 1));
    this.marks = new THREE.Mesh(m, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.marks.frustumCulled = false; this.marks.renderOrder = 2; this.marks.layers.set(1); scene.add(this.marks); this.q = 0;
  }
  clear() { this.p.forEach((p) => { p.life = 0; }); this.mc.array.fill(0); this.mc.needsUpdate = true; }
  puff(x, y, z, vx, vz, power, color) {
    const p = this.p[this.i = (this.i + 1) % N];
    Object.assign(p, { x, y, z, vx: vx + (Math.random() - .5) * 1.4, vy: 0.5 + Math.random() * 0.9, vz: vz + (Math.random() - .5) * 1.4, life: 1, max: 0.9 + Math.random() * 1.1 * power + 0.3, size: 0.4 + Math.random() * .3, grow: 2.2 + 2.6 * power, a: 0.07 + 0.23 * power, rot: Math.random() * 6.3, w: (Math.random() - .5) * 1.6, c: color });
  }
  // Humo y marcas de un auto (propio o rival); el estado de emisión vive en view.fx
  emit(dt, car, view, map, tint, dust) {
    const F = view.fx, H0 = (X, Z) => map.height(X, Z, car.y ?? 0), lock = car.reverse || car.air ? 0 : car.brake * Math.min(1, Math.max(0, car.speed - 5) / 12) * .3, sy = Math.sin(car.yaw), cy = Math.cos(car.yaw), rear = car.air ? 0 : Math.max(car.slide, car.spin * 0.8, car.hand * (car.speed > 4 ? 0.7 : 0), lock), rate = rear > 0.12 ? 26 + 75 * rear : !car.air && car.offroad && car.speed > 6 ? 24 : 0;
    F.acc += rate * dt; const col = car.offroad >= 0.5 ? dust : tint;
    const at = (w) => { const [s, , f] = w.c, x = car.x + sy * f + cy * s, z = car.z + cy * f - sy * s; return [x, H0(x, z), z]; };
    const rw = view.wheels.filter((w) => !w.front);
    while (F.acc > 1) { F.acc--; const [x, y, z] = at(rw[Math.random() < .5 ? 0 : 1]); this.puff(x, y + .15, z, car.vx * .16 - sy * car.spin * 2, car.vz * .16 - cy * car.spin * 2, Math.min(1, rear), col); }
    // marcas
    view.wheels.forEach((w, i) => {
      const s = w.front ? Math.max(lock, Math.max(0, Math.abs(car.slipF) - .13) * 1.6 * Math.min(1, car.speed / 8)) : Math.max(rear, 0), a = car.offroad ? 0 : Math.min(.62, s * .8), L = F.last[i];
      if (a < .07) { F.last[i] = null; return; }
      const [x, , z] = at(w), hw = Math.min(.13, w.w * .4);
      if (!L) { F.last[i] = { x, z, a: 0, e: null }; return; }
      const dx = x - L.x, dz = z - L.z, l = Math.hypot(dx, dz); if (l < .28) return;
      if (l > 4) { F.last[i] = null; return; }
      const nx = -dz / l * hw, nz = dx / l * hw, H = (X, Z) => [X, H0(X, Z) + (map.deep ? .06 : .022), Z], e = [...H(x + nx, z + nz), ...H(x - nx, z - nz)], b = L.e ?? [...H(L.x + nx, L.z + nz), ...H(L.x - nx, L.z - nz)];
      const k = this.q = (this.q + 1) % Q; this.mp.array.set(b, k * 12); this.mp.array.set(e, k * 12 + 6);
      for (let v = 0; v < 4; v++) this.mc.array.set([.025, .025, .03, v < 2 ? L.a : a], k * 16 + v * 4);
      this.mp.addUpdateRange(k * 12, 12); this.mc.addUpdateRange(k * 16, 16); this.mp.needsUpdate = this.mc.needsUpdate = true;
      F.last[i] = { x, z, a, e };
    });
  }
  update(dt, height) {
    this.smoke.material.uniforms.px.value = height;
    const P = this.sg.attributes.position.array, D = this.sg.attributes.d.array, C = this.sg.attributes.tint.array, drag = Math.exp(-1.7 * dt);
    this.p.forEach((p, i) => {
      if (p.life <= 0) { D[i * 3] = D[i * 3 + 1] = 0; return; }
      p.life -= dt / p.max; p.vx *= drag; p.vz *= drag; p.vy *= Math.exp(-.8 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt * Math.max(.25, p.life); p.rot += p.w * dt;
      P[i * 3] = p.x; P[i * 3 + 1] = p.y + p.size * .3; P[i * 3 + 2] = p.z; D[i * 3] = p.size; D[i * 3 + 1] = p.a * Math.max(0, p.life) ** 1.3 * Math.min(1, (1 - p.life) * 4); D[i * 3 + 2] = p.rot; C[i * 3] = p.c.r; C[i * 3 + 1] = p.c.g; C[i * 3 + 2] = p.c.b;
    });
    for (const k of ['position', 'd', 'tint']) this.sg.attributes[k].needsUpdate = true;
  }
}
function puff() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 34, R = 30 - r * .35, X = 64 + Math.cos(a) * r, Y = 64 + Math.sin(a) * r, g = x.createRadialGradient(X, Y, 0, X, Y, R), v = i % 3 ? 255 : 190; g.addColorStop(0, `rgba(${v},${v},${v},.24)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(0, 0, s, s); }
  return new THREE.CanvasTexture(c);
}
