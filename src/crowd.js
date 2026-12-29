// Público: gente en andenes, plazas, curvas de la montaña y asomada a las ventanas. Un solo dibujo instanciado;
// se muestran los más cercanos, celebran los derrapes y se apartan si un auto se les viene encima.
import * as THREE from 'three';
import { K } from './plan.js';
import { Ragdolls } from './ragdoll.js';

const CELL = 40, SHOW = 620, FARV = 150, BAY = 3.25, rnd = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
// Lugares donde hay gente: { x, y, z, yaw, w: asomada a ventana }
export function people(map) {
  const out = [], R = rnd(map.id.length * 7919 + 17), add = (x, y, z, yaw, w = 0) => w && map.dist(x, z, y) < .1 ? 0 : out.push({ x, y, z, yaw, w, s: R(), c: Math.floor(R() * 12), h: (w ? 1.12 : .93) + R() * .15 });
  for (const c of map.crowds) for (let i = 0; i < c.n; i++) { const x = c.x + (R() - .5) * 2 * c.hx, z = c.z + (R() - .5) * 2 * c.hz; if (map.dist(x, z, 0) > .35) add(x, map.height(x, z, 5), z, c.yaw + (R() - .5) * .9); }
  // esquinas de los cruces
  for (const v of map.roads.filter((r) => r.v)) for (const h of map.roads.filter((r) => !r.v)) { if (v.c < h.x0) continue; for (const a of [-1, 1]) for (const b of [-1, 1]) { const x0 = a > 0 ? v.x1 : v.x0, z0 = b > 0 ? h.z1 : h.z0; if (R() < .25) continue; for (let i = 0, n = 5 + R() * 9; i < n; i++) { const x = x0 + a * (2.6 + R() * 4.5), z = z0 + b * (2.6 + R() * 4.5); if (map.dist(x, z, 0) > .5 && x < map.hill.edge - 2) add(x, 0, z, Math.atan2(v.c - x, h.c - z) + (R() - .5)); } } }
  // tribunas redondas
  for (const s of map.solids) if (s.t === 'ring') for (let i = 0; i < 330; i++) { const a = R() * 6.283, m = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (m < .24 || m > Math.PI - .24) continue; const f = Math.floor(R() * 5), r = s.r - s.w / 2 + (f + .55) * .5 * K; add(s.x + Math.cos(a) * r, 1.6 + f * 2.2 + 1.1, s.z + Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a))); }
    else if (s.k === 'grada') for (let i = 0; i < 150; i++) { const f = Math.floor(R() * 5); add(s.x + (R() - .5) * 2 * s.hx * .97, .9 + f, s.z + s.face * (s.hz - (f + .5) * s.hz * .4), s.face > 0 ? 0 : Math.PI); }
  // detrás de la baranda en las curvas de la carretera y alrededor del mirador
  const H = map.hill, P = H.path; for (let i = 6; i < P.length - 6; i++) { const a = P[i - 4].yaw, b = P[i + 4].yaw, k = Math.atan2(Math.sin(b - a), Math.cos(b - a)); if (P[i].x < H.edge + 12 || H.sheer || Math.abs(k) < .26 && R() < .94) continue; if (R() < .45) continue; const o = (k > 0 ? -1 : 1) * (H.half + 1.6 + R() * 2.6), x = P[i].x + Math.cos(P[i].yaw) * o, z = P[i].z - Math.sin(P[i].yaw) * o; if (H.room(x, z) < -1.2) add(x, H.ground(x, z) - .25, z, Math.atan2(P[i].x - x, P[i].z - z)); }
  for (const v of H.pads) for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = v.r + 1 + R() * 1.6, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r; if (H.near(x, z)?.d < H.half + 3 || H.sheer) continue; add(x, v.y - .3, z, Math.atan2(v.x - x, v.z - z)); }
  // ventanas: en la rejilla de las fachadas, del segundo piso al sexto
  for (const s of map.solids) {
    if (!/^f_/.test(s.k ?? '') || s.t !== 'box' || s.y1 < 8) { if (s.k === 'casa' && s.y1 > 6.4) for (const [dx, dz, len, yaw] of [[0, 1, s.hx, 0], [0, -1, s.hx, Math.PI], [1, 0, s.hz, Math.PI / 2], [-1, 0, s.hz, -Math.PI / 2]]) for (let i = -len + 2.6 * K; i < len - 1.6 * K; i += 3.7 * K) if (R() < .5) add(s.x + dx * (s.hx + .32) + (dz ? i : 0), 3.55, s.z + dz * (s.hz + .32) + (dx ? i : 0), yaw + (R() - .5) * .7, 1); continue; }
    const bay = s.k === 'f_vidrio' ? 3.5 : BAY; for (const [dx, dz, len, yaw, st] of [[0, 1, s.hx, 0, -1], [0, -1, s.hx, Math.PI, 1], [1, 0, s.hz, Math.PI / 2, 1], [-1, 0, s.hz, -Math.PI / 2, -1]]) { const n = Math.floor(2 * len / bay), m = Math.min(6, Math.floor(s.y1 / bay)); for (let j = 1; j < m; j++) for (let i = 0; i < n; i++) { if (R() > .38 - j * .03) continue; const o = st * (len - (i + .5) * bay); add(s.x + dx * (s.hx + .24) + (dz ? o : 0) + (dz ? (R() - .5) * 1 : 0), (j + .5) * bay - 1.95, s.z + dz * (s.hz + .24) + (dx ? o : 0) + (dx ? (R() - .5) * 1 : 0), yaw + (R() - .5) * .9, 1); } }
  }
  return out;
}
const SHIRT = ['#e8423a', '#f4f1e8', '#2f6fd6', '#f2b632', '#22262d', '#36a06a', '#ff7fb0', '#7a55c9', '#e87a2a', '#58b8d8', '#9aa1a9', '#fcd116'].map((c) => new THREE.Color(c)), SKIN = ['#8d5a3b', '#c98f68', '#e0ac86', '#a87048', '#f0c6a4'].map((c) => new THREE.Color(c)), HAIR = ['#1a1512', '#2c1d14', '#4a2f1c', '#0f0f12'].map((c) => new THREE.Color(c));
const PANT = ['#2d3c55', '#61594a'].map((c) => new THREE.Color(c));
// Muñeco sencillo: `part` dice qué color usa y `arm` cuánto sube al celebrar
function body(low) {
  const P = [], N = [], T = [], A = []; const box = (x, y, z, hx, hy, hz, part, arm = 0) => { const g = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2).toNonIndexed(); g.translate(x, y, z); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < 36; i++) { T.push(part); A.push(arm); } };
  const round = (x, y, z, r, len, part, arm = 0, sx = 1, sz = 1) => { const g = (len ? new THREE.CapsuleGeometry(r, len, 2, 7) : new THREE.IcosahedronGeometry(r, 1)).toNonIndexed(); g.scale(sx, 1, sz); g.translate(x, y, z); const n = g.attributes.position.count; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) { T.push(part); A.push(arm); } };
  if (!low) { for (const s of [-1, 1]) { round(s * .095, .42, 0, .085, .66, 2); round(s * .095, .05, .05, .07, 0, 3, 0, .9, 1.7); round(s * .25, 1.2, .01, .062, .22, 1, s); round(s * .265, .97, .03, .045, .2, 0, s); } round(0, 1.09, 0, .165, .34, 1, 0, 1.18, .78); round(0, 1.39, 0, .055, .08, 0); round(0, 1.55, .01, .118, 0, 0, 0, .9, 1); round(0, 1.6, -.022, .128, 0, 3, 0, .95, 1); } else {
  box(-.1, .4, 0, .085, .4, .09, 2); box(.1, .4, 0, .085, .4, .09, 2); box(0, 1.08, 0, .2, .29, .12, 1); box(0, 1.52, 0, .11, .13, .115, 0); box(0, 1.63, -.015, .125, .07, .13, 3); box(-.27, 1.08, .02, .055, .28, .065, 0, -1); box(.27, 1.08, .02, .055, .28, .065, 0, 1); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(T, 1)); g.setAttribute('arm', new THREE.Float32BufferAttribute(A, 1)); return g;
}
export class Crowd {
  constructor(scene, low = false) {
    this.scene = scene; this.rag = new Ragdolls(scene, low ? 4 : 10); this.cheer = 0; this.t = 0; this.next = 0; const g = this.g = body(low), at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(SHOW * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = { pos: at('ipos', 4), info: at('info', 4), shirt: at('shirt', 3), skin: at('skin', 3), hair: at('hair', 3) }; g.instanceCount = 0;
    this.u = { time: { value: 0 }, cheer: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, fog: { value: new THREE.Vector2(200, 1200) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: `attribute float part,arm;attribute vec4 ipos,info;attribute vec3 shirt,skin,hair;uniform float time,cheer;varying vec3 vC,vN;varying float vF;
      void main(){vec3 p=position;float s=info.x,w=info.y,hs=info.z,joy=clamp(cheer*1.25-s*.35,0.,1.),b=abs(sin(time*(5.+s*3.)+s*40.));
      if(arm!=0.){float up=max(joy,step(.82,s)*.75);float a=up*(2.5+.35*sin(time*9.+s*30.));vec2 q=p.yz-vec2(1.34,.02);float c=cos(-a),n=sin(-a);p.yz=vec2(c*q.x-n*q.y,n*q.x+c*q.y)+vec2(1.34,.02);p.x+=arm*up*.06;}
      if(w>.5&&part>1.5&&part<2.5)p.y=.8;p.y*=hs;p.y+=joy*b*(w>.5?.07:.3);p.x+=sin(time*1.4+s*20.)*.03*p.y;
      float k=cos(ipos.w),n=sin(ipos.w);vec3 r=vec3(k*p.x+n*p.z,p.y,-n*p.x+k*p.z);vN=vec3(k*normal.x+n*normal.z,normal.y,-n*normal.x+k*normal.z);
      vC=part<.5?skin:part<1.5?shirt:part<2.5?mix(vec3(.03,.045,.09),vec3(.12,.1,.08),step(.5,fract(s*7.))):hair;vec4 m=modelViewMatrix*vec4(r+ipos.xyz,1.);vF=-m.z;gl_Position=hs<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
      fragmentShader: 'uniform vec3 sun,sunC,sky,fogC;uniform vec2 fog;varying vec3 vC,vN;varying float vF;void main(){vec3 n=normalize(vN);vec3 c=vC*(sky*(.62+.38*n.y)+sunC*max(dot(n,sun),0.)*.32);gl_FragColor=vec4(mix(c,fogC,smoothstep(fog.x,fog.y,vF)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.cells = null;
  }
  build(map) {
    this.map = map; this.rag.clear(); this.cells = null; this.mesh.visible = false; if (!map?.deep) return; const L = this.all = people(map); this.cells = new Map(); for (const p of L) { const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`; this.cells.has(k) ? this.cells.get(k).push(p) : this.cells.set(k, [p]); } this.near = []; this.next = 0; this.mesh.visible = true;
  }
  // `cars`: posiciones que obligan a apartarse; `joy`: 0 a 1
  update(dt, world, cars, joy) {
    if (!this.cells) return 0; this.t += dt; if (this.rag.L.some((b) => b.touched && b.life < 9)) joy = 0; // nadie celebra con gente en el suelo
    this.cheer += (joy - this.cheer) * (1 - Math.exp(-dt * (joy > this.cheer ? 5 : .8))); const U = this.u, c = world.camera.position; U.time.value = this.t % 1000; U.cheer.value = this.cheer; U.sun.value.copy(world.sunDir); U.sunC.value.copy(world.sun.color).multiplyScalar(world.sun.intensity); U.sky.value.copy(world.hemi.color).multiplyScalar(world.hemi.intensity * .5); U.fogC.value.copy(world.scene.fog.color); U.fog.value.set(world.scene.fog.near, world.scene.fog.far);
    if ((this.next -= dt) <= 0) { this.next = .35; const a = Math.floor(c.x / CELL), b = Math.floor(c.z / CELL), r = Math.ceil(FARV / CELL), L = []; for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) for (const p of this.cells.get(`${i},${j}`) ?? []) { p.d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2 + (p.y - c.y) ** 2 * 2; if (p.d < FARV * FARV) L.push(p); } if (L.length > SHOW) { L.sort((p, q) => p.d - q.d); L.length = SHOW; } this.near = L; const A = this.a; L.forEach((p, i) => { p.i = i; A.info.array.set([p.s, p.w, p.rag ? 0 : p.h, 0], i * 4); SHIRT[p.c].toArray(A.shirt.array, i * 3); SKIN[Math.floor(p.s * 997) % 5].toArray(A.skin.array, i * 3); HAIR[Math.floor(p.s * 773) % 4].toArray(A.hair.array, i * 3); }); for (const k of ['info', 'shirt', 'skin', 'hair']) A[k].needsUpdate = true; this.g.instanceCount = L.length; }
    let close = 0; const P = this.a.pos.array, show = (p) => { if (this.near[p.i] === p) { this.a.info.array[p.i * 4 + 2] = p.rag ? 0 : p.h; this.a.info.needsUpdate = true; } }; this.near.forEach((p, i) => { p.ox ??= 0; p.oz ??= 0; if (!p.w && !p.rag) { for (const q of cars) { const dx = p.x + p.ox - q.x, dz = p.z + p.oz - q.z, d = Math.hypot(dx, dz), v = Math.hypot(q.vx ?? 0, q.vz ?? 0); if (d > 9 || Math.abs(p.y - (q.y ?? 0)) > 2) continue;
      const s = Math.sin(q.yaw), c = Math.cos(q.yaw), f = dx * s + dz * c, l = dx * c - dz * s, near = Math.abs(l) < 1.15 && Math.abs(f) < 2.4 + v * .02, come = v > 6 && (q.vx * dx + q.vz * dz) / v, side = come > 0 ? Math.abs(q.vx * dz - q.vz * dx) / v : 9;
      // contacto: cuerpo articulado. Si lo ve venir encima, algunos se lanzan a un lado
      const dive = !near && p.s > .45 && side < 1.5 && come < v * .34 + 1.4; if ((near || dive) && this.rag) { const b = this.rag.add({ x: p.x + p.ox, y: p.y, z: p.z + p.oz, yaw: p.yaw, h: p.h }, (x, z, y) => this.map.height(x, z, y), [SKIN[Math.floor(p.s * 997) % 5], SHIRT[p.c], PANT[p.s * 7 % 1 >= .5 ? 1 : 0], HAIR[Math.floor(p.s * 773) % 4], HAIR[3]]); if (b) { b.home.x = p.x; b.home.z = p.z; b.p = p; p.rag = b; show(p); if (dive) { const k = Math.sign(q.vx * dz - q.vz * dx) || 1; b.push(-q.vz / v * k * 4.6, 2.6, q.vx / v * k * 4.6, .5); b.fall(); } this.hits = (this.hits ?? 0) + (near ? 1 : 0); break; } }
      if (d < 3.6 && v > .5) { const m = Math.min(3.6 - d, (1.6 + p.s * 2) * dt); p.ox += dx / (d || 1) * m; p.oz += dz / (d || 1) * m; } } const back = Math.exp(-dt * .5); p.ox *= back; p.oz *= back; } if (p.d < 1600) close++; const j = i * 4; P[j] = p.x + p.ox; P[j + 1] = p.y; P[j + 2] = p.z + p.oz; P[j + 3] = p.yaw; }); this.a.pos.needsUpdate = true; this.rag.update(dt, cars.map((q) => ({ x: q.x, y: q.y ?? 0, z: q.z, yaw: q.yaw, vx: q.vx ?? 0, vz: q.vz ?? 0 })), this.map.link ? null : (x, z, y) => this.map.dist(x, z, y), world.camera.position, (b) => { const p = b.p; p.rag = null; p.ox = b.done ? b.X[2][0] - p.x : 0; p.oz = b.done ? b.X[2][2] - p.z : 0; show(p); }); return close;
  }
}
