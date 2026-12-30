// Público: gente en andenes, plazas, curvas de la montaña y asomada a las ventanas. Un solo dibujo instanciado;
// se muestran los más cercanos, celebran los derrapes y se apartan si un auto se les viene encima.
import * as THREE from 'three';
import { K } from './plan.js';
import { Ragdolls } from './ragdoll.js';
import { crew } from './estaciones.js';
import { homes } from './donantes.js';
import { loadPeople, skeleton, CLIPS, FRAMES } from './people.js';

const CELL = 40, SHOW = 620, FARV = 150, BAY = 3.25, rnd = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;
// Lugares donde hay gente: { x, y, z, yaw, w: asomada a ventana }
export function people(map) {
  const turnS = (s, x, z) => { if (!s.a) return [x, z]; const u = x - s.x, v = z - s.z, c = Math.cos(s.a), n = Math.sin(s.a); return [s.x + c * u + n * v, s.z - n * u + c * v]; }, out = [], R = rnd(map.id.length * 7919 + 17), add = (x, y, z, yaw, w = 0) => w && map.dist(x, z, y) < .1 ? 0 : out.push({ x, y, z, yaw, w, s: R(), c: Math.floor(R() * 12), h: .96 + R() * .12 });
  for (const c of map.crowds) for (let i = 0; i < c.n; i++) { const x = c.x + (R() - .5) * 2 * c.hx, z = c.z + (R() - .5) * 2 * c.hz; if (map.dist(x, z, 0) > .35) add(x, map.height(x, z, 5), z, c.yaw + (R() - .5) * .9); }
  // ciudades de avenidas curvas: grupos en los andenes y alrededor de las glorietas
  if (map.vias) for (const v of map.vias.streets) for (let i = 4; i < v.path.length - 4; i += v.ring ? 3 : 11) { if (R() < (v.ring ? .2 : .5)) continue; const p = v.path[i], o = v.ring ? -1 : R() < .5 ? 1 : -1; for (let k = 0, n = 3 + R() * 7; k < n; k++) { const w = o * (v.half + 1.4 + R() * 3), f = (R() - .5) * 11, x = p.x + Math.cos(p.yaw) * w + Math.sin(p.yaw) * f, z = p.z - Math.sin(p.yaw) * w + Math.cos(p.yaw) * f; if (map.dist(x, z, 0) > .5 && map.vias.edge(x, z) > .7 && x < map.hill.edge - 2 && !map.spawns.some((s) => Math.hypot(s.x - x, s.z - z) < 4)) add(x, 0, z, p.yaw - o * Math.PI / 2 + (R() - .5)); } }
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
    if (!/^f_/.test(s.k ?? '') || s.t !== 'box' || s.y1 < 8) { if (s.k === 'casa' && s.y1 > 6.4) for (const [dx, dz, len, yaw] of [[0, 1, s.hx, 0], [0, -1, s.hx, Math.PI], [1, 0, s.hz, Math.PI / 2], [-1, 0, s.hz, -Math.PI / 2]]) for (let i = -len + 2.6 * K; i < len - 1.6 * K; i += 3.7 * K) if (R() < .5 && s.det !== 2 && !(s.front && dz !== 1)) { const [X, Z] = turnS(s, s.x + dx * (s.hx + .32) + (dz ? i : 0), s.z + dz * (s.hz + .32) + (dx ? i : 0)); add(X, 3.55, Z, yaw + (s.a ?? 0) + (R() - .5) * .7, 1); } continue; }
    if (s.det === 2) continue; const bay = s.k === 'f_vidrio' ? 3.5 : BAY; for (const [dx, dz, len, yaw, st] of [[0, 1, s.hx, 0, -1], [0, -1, s.hx, Math.PI, 1], [1, 0, s.hz, Math.PI / 2, 1], [-1, 0, s.hz, -Math.PI / 2, -1]]) { const n = Math.floor(2 * len / bay), m = Math.min(6, Math.floor(s.y1 / bay)); for (let j = 1; j < m; j++) for (let i = 0; i < n; i++) { if (R() > .38 - j * .03) continue; const o = st * (len - (i + .5) * bay); const [X, Z] = turnS(s, s.x + dx * (s.hx + .24) + (dz ? o + (R() - .5) : 0), s.z + dz * (s.hz + .24) + (dx ? o + (R() - .5) : 0)); add(X, (j + .5) * bay - 1.95, Z, yaw + (s.a ?? 0) + (R() - .5) * .9, 1); } }
  }
  for (const s of map.stations ?? []) for (const q of crew(s)) { add(q.x, 0, q.z, q.yaw); out.at(-1).m = q.m; }
  return out;
}
const TINT = ['#c8332c', '#e9e4d8', '#2a5fb8', '#e0a62a', '#2b2f36', '#2f8f5d', '#d9708f', '#6b4db0', '#d8702a', '#4f9fbe', '#8d949c', '#7a5a3c'].map((c) => new THREE.Color(c)), NEARD = [20, 62], SPEED = [.24, .22, .25, 1.05, 1.1, .95, .9, .42, .2];
export class Crowd {
  constructor(scene, low = false) {
    this.scene = scene; this.low = low; this.rag = new Ragdolls(low ? 4 : 10); this.cheer = 0; this.t = 0; this.next = 0; this.cells = null; this.sets = null; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const v = (x) => ({ value: x }); this.u = { bones: v(null), ropa: v(null), cara: v(null), sun: v(new THREE.Vector3(0, 1, 0)), sunC: v(new THREE.Color()), sky: v(new THREE.Color()), gnd: v(new THREE.Color()), fogC: v(new THREE.Color()), fog: v(new THREE.Vector2(200, 1200)) };
  }
  // Las personas se bajan aparte; mientras llegan, la ciudad ya se puede manejar
  async load(base) {
    const D = await loadPeople(base), U = this.u; this.D = D; U.bones.value = D.bones; U.ropa.value = D.ropa; U.cara.value = D.cara;
    const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.FrontSide, vertexShader: `precision highp float;precision highp sampler2D;attribute vec4 hue,color,ipos,info;attribute vec3 tint;uniform sampler2D bones;varying vec2 vU;varying vec3 vN,vC;varying vec4 vI;varying float vF;
      mat4 bone(float b,float row){int x=int(b)*3,y=int(row);vec4 a=texelFetch(bones,ivec2(x,y),0),c=texelFetch(bones,ivec2(x+1,y),0),d=texelFetch(bones,ivec2(x+2,y),0);return transpose(mat4(a,c,d,vec4(0,0,0,1)));}
      mat4 pose(float row){float w=hue.z/255.;return bone(hue.x,row)*w+bone(hue.y,row)*(1.-w);}
      void main(){vec3 p=position/14000.;mat4 M;if(info.y>=${CLIPS.length}.)M=pose(${CLIPS.length * FRAMES}.+info.z);else{float f=fract(info.z)*${FRAMES}.,r=info.y*${FRAMES}.,i=floor(f);M=pose(r+i)*(1.-fract(f))+pose(r+mod(i+1.,${FRAMES}.))*fract(f);}
      vec3 q=(M*vec4(p,1.)).xyz*info.x,n=mat3(M)*normal.xyz;float k=cos(ipos.w),s=sin(ipos.w);vec3 r=vec3(k*q.x+s*q.z,q.y,-s*q.x+k*q.z);vN=vec3(k*n.x+s*n.z,n.y,-s*n.x+k*n.z);vU=uv;vI=vec4(hue.w,color.a>.5&&tint.r>=0.?1.:0.,info.w,q.y);vC=color.a>.5&&tint.r>=0.?tint:color.rgb*color.rgb;vec4 m=viewMatrix*vec4(r+ipos.xyz,1.);vF=-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `precision highp float;precision highp sampler2DArray;uniform sampler2DArray ropa,cara;uniform vec3 sun,sunC,sky,gnd,fogC;uniform vec2 fog;varying vec2 vU;varying vec3 vN,vC;varying vec4 vI;varying float vF;
      void main(){if(vI.z>=100.&&vI.w<.86)discard;float who=mod(vI.z,100.);vec3 c=vI.x>199.?texture(cara,vec3(vU,who)).rgb:texture(ropa,vec3(vU,vI.x)).rgb;if(vI.y>.5){float l=dot(c,vec3(.3,.59,.11));c=vC*(.3+l*1.7);}else c*=vC;
      vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);float d=dot(n,sun);vec3 L=mix(gnd,sky,.5+.5*n.y)+sunC*(max(d,0.)*.85+.12*smoothstep(-.4,.5,d))*.32;gl_FragColor=vec4(mix(c*L,fogC,smoothstep(fog.x,fog.y,vF)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.sets = D.gente.map((L) => L.map((m) => { const g = new THREE.InstancedBufferGeometry(), at = (k, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(SHOW * w), w).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; for (const k of ['position', 'normal', 'uv', 'hue', 'color']) g.setAttribute(k, m[k]); g.setIndex(m.index); const o = { ipos: at('ipos', 4), info: at('info', 4), tint: at('tint', 3), L: [], g }; g.instanceCount = 0; o.mesh = new THREE.Mesh(g, mat); o.mesh.frustumCulled = false; this.group.add(o.mesh); return o; })); this.next = 0; if (this.cells) this.group.visible = true;
  }
  // Personas que apoyaron el juego: van con nombre, ropa y gesto propios
  settle(L) { this.fans = L; if (this.map) this.build(this.map); }
  build(map) {
    this.map = map; this.named = []; this.rag.clear(); this.cells = null; this.group.visible = false; if (!map?.deep) return; const L = this.all = people(map); if (map.vias && this.fans?.length) for (const h of homes(map, this.fans)) { const k = CLIPS.indexOf(h.clip), p = { ...h, w: 0, s: (h.x * 7.31 % 1 + 1) % 1, c: 0, h: 1.03, calm: k, joy: k === 1 || k === 2 ? 4 : k, ink: h.ink ? new THREE.Color(h.ink) : null }; L.push(p); this.named.push(p); } this.cells = new Map(); for (const p of L) { p.m ??= Math.floor(p.s * 9973) % 12; if (!p.name) p.calm = p.w ? p.s < .5 ? 0 : 1 : [0, 0, 1, 2, 2][Math.floor(p.s * 613) % 5]; if (!p.name) p.joy = p.w || p.m === 5 && map.stations ? 3 : [3, 4, 5, 2, 4][Math.floor(p.s * 811) % 5]; const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`; this.cells.has(k) ? this.cells.get(k).push(p) : this.cells.set(k, [p]); } this.near = []; this.next = 0; this.group.visible = !!this.sets;
  }
  // Actores de una escena: { m: modelo, clip, tint, x, y, z, yaw, t }. Con null se bajan del escenario
  stage(L, world, fill = 0) {
    if (!this.sets) return; for (const S of this.sets) for (const o of S) { o.g.instanceCount = 0; o.mesh.visible = false; } if (!L) { this.group.visible = !!this.cells; this.next = 0; return; } this.group.visible = true; this.#light(world, true); if (fill) { const U = this.u; U.sky.value.addScalar(fill); U.gnd.value.addScalar(fill * .8); }
    L.forEach((p) => { const o = this.sets[p.m][0], i = o.g.instanceCount++, k = CLIPS.indexOf(p.clip); o.ipos.array.set([p.x, p.y, p.z, p.yaw], i * 4); o.info.array.set([1.02, k, p.t * SPEED[k], p.m], i * 4); o.tint.array.set(p.tint ? new THREE.Color(p.tint).toArray() : [-1, 0, 0], i * 3); o.ipos.needsUpdate = o.info.needsUpdate = o.tint.needsUpdate = o.mesh.visible = true; });
  }
  // La gente recibe la luz del lugar; en escena se suma relleno para que de noche se vean las caras
  #light(world, set) { const U = this.u, a = world.ambience, k = set ? { day: .95, sunset: .8, night: 2.6 }[a] : 1; U.sun.value.copy(world.sunDir); U.sunC.value.copy(world.sun.color).multiplyScalar(world.sun.intensity * (set && a === 'sunset' ? .55 : 1)); U.sky.value.copy(world.hemi.color).multiplyScalar(world.hemi.intensity * .62 * k); U.gnd.value.copy(world.hemi.groundColor).multiplyScalar(world.hemi.intensity * .4 * k); if (set && a === 'night') { U.sky.value.r += .75; U.sky.value.g += .62; U.sky.value.b += .5; U.gnd.value.addScalar(.3); } U.fogC.value.copy(world.scene.fog.color); U.fog.value.set(world.scene.fog.near, world.scene.fog.far); }
  // `cars`: posiciones que obligan a apartarse; `joy`: 0 a 1
  update(dt, world, cars, joy) {
    if (!this.cells || !this.sets) return 0; this.t += dt; if (this.rag.L.some((b) => b.touched && b.life < 9)) joy = 0; // nadie celebra con gente en el suelo
    this.cheer += (joy - this.cheer) * (1 - Math.exp(-dt * (joy > this.cheer ? 5 : .8))); const c = world.camera.position; this.#light(world);
    if ((this.next -= dt) <= 0) { // quiénes se ven y con cuánto detalle
      this.next = .35; const a = Math.floor(c.x / CELL), b = Math.floor(c.z / CELL), r = Math.ceil(FARV / CELL), L = []; for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) for (const p of this.cells.get(`${i},${j}`) ?? []) { p.d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2 + (p.y - c.y) ** 2 * 2; if (p.d < FARV * FARV || p.rag) L.push(p); } if (L.length > SHOW) { L.sort((p, q) => p.d - q.d); L.length = SHOW; } this.near = L; for (const S of this.sets) for (const o of S) o.L.length = 0;
      for (const p of L) { const l = p.rag ? 0 : p.d < NEARD[0] ** 2 ? this.low ? 1 : 0 : p.d < (this.low ? 26 : NEARD[1]) ** 2 ? 1 : 2, o = this.sets[p.m][l]; p.o = o; o.L.push(p); } }
    let close = 0; this.near.forEach((p) => { p.ox ??= 0; p.oz ??= 0; if (!p.w && !p.rag) { for (const q of cars) { const dx = p.x + p.ox - q.x, dz = p.z + p.oz - q.z, d = Math.hypot(dx, dz), v = Math.hypot(q.vx ?? 0, q.vz ?? 0); if (d > 9 || Math.abs(p.y - (q.y ?? 0)) > 2) continue;
      const s = Math.sin(q.yaw), co = Math.cos(q.yaw), f = dx * s + dz * co, l = dx * co - dz * s, near = Math.abs(l) < 1.15 && Math.abs(f) < 2.4 + v * .02, come = v > 6 && (q.vx * dx + q.vz * dz) / v, side = come > 0 ? Math.abs(q.vx * dz - q.vz * dx) / v : 9;
      // contacto: cuerpo articulado. Si lo ve venir encima, algunos se lanzan a un lado
      const dive = !near && p.s > .45 && side < 1.5 && come < v * .34 + 1.4; if (near || dive) { const b = this.rag.add({ x: p.x + p.ox, y: p.y, z: p.z + p.oz, yaw: p.yaw, h: p.h }, (x, z, y) => this.map.height(x, z, y)); if (b) { b.home.x = p.x; b.home.z = p.z; b.p = p; p.rag = b; this.next = 0; if (dive) { const k = Math.sign(q.vx * dz - q.vz * dx) || 1; b.push(-q.vz / v * k * 4.6, 2.6, q.vx / v * k * 4.6, .5); b.fall(); } this.hits = (this.hits ?? 0) + (near ? 1 : 0); break; } }
      if (d < 3.6 && v > .5) { const m = Math.min(3.6 - d, (1.6 + p.s * 2) * dt); p.ox += dx / (d || 1) * m; p.oz += dz / (d || 1) * m; } } const back = Math.exp(-dt * .5); p.ox *= back; p.oz *= back; } if (p.d < 1600) close++; });
    this.rag.update(dt, cars.map((q) => ({ x: q.x, y: q.y ?? 0, z: q.z, yaw: q.yaw, vx: q.vx ?? 0, vz: q.vz ?? 0 })), this.map.link ? null : (x, z, y) => this.map.dist(x, z, y), c, (b) => { const p = b.p; p.rag = null; p.ox = b.done ? b.X[2][0] - p.x : 0; p.oz = b.done ? b.X[2][2] - p.z : 0; });
    for (const b of this.rag.L) skeleton(b.X, this.D.data, CLIPS.length * FRAMES + b.slot, .92 * b.k, b.X[2][0], b.X[2][2]); if (this.rag.L.length) this.D.bones.needsUpdate = true;
    // Sólo se envían las personas que entran en la cámara y no están detrás de un edificio
    const cull = world.track?.cull; cull?.view(world.camera, 1.2); for (const S of this.sets) for (const o of S) o.n = 0; this.drawn = 0;
    for (const p of this.near) { if (cull && !p.rag && !cull.sees(p.x + p.ox, p.y, p.z + p.oz, .6, 2.2)) continue; this.drawn++; const o = p.o, n = o.n++, i = n * 4, t = n * 3; if (p.name) p.ink ? p.ink.toArray(o.tint.array, t) : o.tint.array[t] = -1; else if (Math.floor(p.s * 457) % 5 < 3) TINT[p.c].toArray(o.tint.array, t); else o.tint.array[t] = -1; const P = o.ipos.array, I = o.info.array, b = p.rag, glad = this.cheer > .12 + p.s * .55; if (b) { P[i] = b.X[2][0]; P[i + 1] = 0; P[i + 2] = b.X[2][2]; P[i + 3] = 0; I[i] = 1; I[i + 1] = CLIPS.length; I[i + 2] = b.slot; I[i + 3] = p.m; continue; } const clip = glad ? p.joy : p.calm; P[i] = p.x + p.ox; P[i + 1] = p.y; P[i + 2] = p.z + p.oz; P[i + 3] = p.yaw; I[i] = p.h; I[i + 1] = clip; I[i + 2] = this.t * SPEED[clip] * (.85 + p.s * .3) + p.s * 7; I[i + 3] = p.m + (p.w ? 100 : 0); }
    for (const S of this.sets) for (const o of S) { o.g.instanceCount = o.n; o.mesh.visible = o.n > 0; if (o.n) o.ipos.needsUpdate = o.info.needsUpdate = o.tint.needsUpdate = true; } return close;
  }
}
