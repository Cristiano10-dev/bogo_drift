import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { TrackMap, fetchBytes } from './map.js';
import { CityMap } from './city.js';

const BASE = import.meta.env?.BASE_URL ?? './';
let loader;
async function parse(buf) {
  if (!loader) {
    loader = new GLTFLoader();
    let dec = MeshoptDecoder;
    try { await dec.ready; } catch { dec = (await import('../node_modules/meshoptimizer/meshopt_decoder_reference.js')).MeshoptDecoder; } // sin WebAssembly
    loader.setMeshoptDecoder(dec);
    loader.register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img-textures' }; });
  }
  return (await loader.parseAsync(buf, '')).scene;
}

export const AMBIENCE = {
  day: { low: 1, power: 1, ambient: 1, env: .95, disc: 1, smoke: 1 },
  sunset: { sky: ['#4a5a94', '#ffb98a'], sun: '#ffab66', fill: '#f2b8a0', low: .3, power: 1.05, ambient: .72, env: .8, disc: 1.2, smoke: .85 },
  night: { sky: ['#070c1c', '#26345c'], sun: '#a8c0ff', fill: '#8ea6e6', low: .9, power: .3, ambient: .52, env: .45, disc: .35, smoke: .42 },
};

// Materiales de la ciudad que cambian con la hora: ventanas, avisos, charcos de luz y la torre Colpatria
const lit = (m, day, sunset, night) => { m.userData.lit = { day, sunset, night }; return m; }, front = (f = -2) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
const wall = (o) => lit(new THREE.MeshLambertMaterial({ name: o.name, map: o.map, vertexColors: true, emissive: '#fff', emissiveMap: o.emissiveMap }), 0, .5, 1);
const CITY_MAT = {
  f_ladrillo: wall, f_gris: wall, f_vidrio: wall,
  f_neon: (o) => { const m = wall(o); m.userData.lit.night = 1.25; return m; },
  aviso: (o) => lit(new THREE.MeshBasicMaterial({ name: 'aviso', map: o.map, vertexColors: true, toneMapped: false }), .8, 1.05, 1.5),
  sign: (o) => lit(new THREE.MeshLambertMaterial({ name: 'sign', map: o.map, vertexColors: true, emissive: '#fff', emissiveMap: o.emissiveMap }), .15, .4, .75),
  lit: () => lit(new THREE.MeshLambertMaterial({ name: 'lit', vertexColors: true, emissive: '#ffb765' }), 0, .45, .95),
  noche: () => lit(new THREE.MeshBasicMaterial({ name: 'noche', vertexColors: true, toneMapped: false }), .45, .9, 1.35),
  pool: () => lit(new THREE.MeshBasicMaterial({ name: 'pool', vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...front(-3) }), 0, .45, 1),
  paint: () => new THREE.MeshLambertMaterial({ name: 'paint', vertexColors: true, ...front() }),
};

export class World {
  constructor(canvas, lite) {
    this.lite = lite;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.25, 3000);
    this.sun = new THREE.DirectionalLight('#fff', 2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 }); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 a,b,s,sc;varying vec3 d;void main(){vec3 n=normalize(d);float h=clamp(n.y,0.,1.);vec3 c=mix(b,a,pow(h,.45));float k=max(dot(n,s),0.);c+=sc*(pow(k,700.)*2.+pow(k,14.)*.16);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
    }));
    this.head = new THREE.SpotLight('#ffeccb', 2600, 110, .55, .75, 1.4); this.head.position.set(0, .8, 1.6); this.head.target.position.set(0, -.6, 16); this.head.visible = false;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.sky);
    this.tracks = new Map(); this.protos = new Map(); this.cars = new Map(); this.scale = 1; this.slow = 0; this.fast = 0;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.5 : 2) * this.scale);
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  // Resolución dinámica: mantiene la fluidez en equipos modestos
  adapt(ms) {
    if (ms > 200) return;
    if (ms > 21) { this.slow++; this.fast = 0; } else { this.fast++; this.slow = Math.max(0, this.slow - 1); }
    if (this.slow > 40 && this.scale > 0.45) { this.scale = Math.max(0.45, this.scale - 0.12); this.slow = 0; this.resize(); }
    if (this.fast > 900 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.1); this.fast = 0; this.resize(); }
  }
  // Descarga y prepara un mapa sin mostrarlo: sirve para adelantar la ciudad a la que se va
  load(T, onBytes) { if (!this.tracks.has(T.id)) this.tracks.set(T.id, this.#build(T, onBytes).catch((e) => { this.tracks.delete(T.id); throw e; })); return this.tracks.get(T.id); }
  async #build(T, onBytes) {
    {
      const [map, buf] = await Promise.all([T.city ? new CityMap(T.id) : TrackMap.load(`${BASE}tracks/${T.id}.map.bin`, T.line, onBytes), fetchBytes(`${BASE}tracks/${T.glb ?? T.id}.glb`, onBytes)]);
      const g = await parse(buf), aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), mats = new Map();
      g.traverse((m) => {
        if (!m.isMesh) return;
        const o = m.material;
        if (!mats.has(o)) {
          const soft = o.transparent;
          mats.set(o, T.city && CITY_MAT[o.name] ? CITY_MAT[o.name](o) : o.name === 'glow' ? new THREE.MeshBasicMaterial({ name: 'glow', vertexColors: true, toneMapped: false }) : o.name === 'water' ? new THREE.MeshStandardMaterial({ name: 'water', vertexColors: true, roughness: .16, metalness: .25 }) : new THREE.MeshLambertMaterial({ name: o.name, map: o.map, color: o.color, vertexColors: o.vertexColors, side: o.side, transparent: soft, alphaTest: o.alphaTest || (soft ? 0.02 : 0), depthWrite: !soft, polygonOffset: soft, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
          if (o.map) o.map.anisotropy = aniso;
          // La luz horneada en los vértices viene en sRGB: sin corregir, la pista queda casi negra
          if (T.baked) mats.get(o).onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= pow(vColor.rgb, vec3(.45)) * 1.55;'); };
        }
        m.material = mats.get(o); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
        m.castShadow = !T.baked && !/road|ground|kerb|paint|glow|water|snow|^ice|grass|sand|asphalt|asp_n|conc|^(sign|pool|cerro|noche|aviso)$|MountainsPalette$|MiscTrack\.?002/.test(o.name);
      });
      return ({ group: g, map, lit: [...mats.values()].filter((m) => m.userData.lit), glow: [...mats.values()].filter((m) => m.name === 'glow') });
    }
  }
  async setTrack(T, onBytes) {
    const t = await this.load(T, onBytes); this.tracks.delete(T.id); this.tracks.set(T.id, Promise.resolve(t));
    // Se conservan los tres mapas más recientes; los demás liberan memoria
    for (const [id, q] of [...this.tracks].slice(0, -3)) { this.tracks.delete(id); q.then(({ group }) => group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.map?.dispose(); m.material.emissiveMap?.dispose(); m.material.dispose(); } })).catch(() => {}); }
    if (this.track) this.scene.remove(this.track.group);
    this.track = t; this.scene.add(t.group);
    this.light(T, this.ambience); return t.map;
  }
  // Ambiente: misma pista de día, al atardecer o de noche con faros
  light(T, id = 'day') {
    this.ambience = id; const A = AMBIENCE[id], gnd = T.sky[2], [zen, hor] = A.sky ?? T.sky, sun = [T.sun[0], T.sun[1] * A.low, T.sun[2]];
    CarView.night = id === 'night'; this.smoke = A.smoke; this.head.visible = CarView.night;
    this.sky.material.uniforms.a.value.set(zen); this.sky.material.uniforms.b.value.set(hor); this.sunDir = new THREE.Vector3(...sun).normalize();
    this.sky.material.uniforms.s.value.copy(this.sunDir); this.sky.material.uniforms.sc.value.set(A.sun ?? T.sunColor).multiplyScalar(A.disc);
    for (const m of this.track?.glow ?? []) m.color.setScalar({ day: .8, sunset: 1, night: 1.25 }[id]);
    for (const m of this.track?.lit ?? []) { const v = m.userData.lit[id]; if (m.isMeshBasicMaterial) { m.color.setScalar(v); m.visible = v > 0; } else m.emissiveIntensity = v; }
    this.scene.fog = new THREE.Fog(hor, ...T.fog); this.sun.color.set(A.sun ?? T.sunColor); this.sun.intensity = T.sunPower * A.power;
    this.hemi.color.set(A.fill ?? hor); this.hemi.groundColor.set(gnd); this.hemi.intensity = T.ambient * A.ambient;
    this.#environment(gnd, A.env);
  }
  #environment(gnd, level) { // reflejos de la carrocería a partir del cielo de cada pista
    const s = new THREE.Scene(), sky = this.sky.clone(); sky.scale.setScalar(0.02); s.add(sky);
    const f = new THREE.Mesh(new THREE.CircleGeometry(45, 24), new THREE.MeshBasicMaterial({ color: gnd })); f.rotation.x = -Math.PI / 2; f.position.y = -2; f.material.color.multiplyScalar(0.55); s.add(f);
    const pm = new THREE.PMREMGenerator(this.renderer), rt = pm.fromScene(s, 0.01, 0.1, 100);
    this.env?.dispose(); this.env = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = level; pm.dispose();
  }
  // Instancia independiente de un auto; geometría y materiales se comparten entre copias
  async newCar(id, onBytes) {
    if (!this.protos.has(id)) this.protos.set(id, fetchBytes(`${BASE}models/${id}.glb`, onBytes).then(parse));
    try { return new CarView((await this.protos.get(id)).clone(true)); } catch (e) { this.protos.delete(id); throw e; }
  }
  async setCar(id, onBytes) {
    if (!this.cars.has(id)) this.cars.set(id, this.newCar(id, onBytes));
    this.want = id;
    let v; try { v = await this.cars.get(id); } catch (e) { this.cars.delete(id); throw e; }
    if (this.want !== id) return this.car;
    if (this.car) this.scene.remove(this.car.group);
    this.car = v; v.group.add(this.head, this.head.target); this.scene.add(v.group); return v;
  }
  render(at) {
    this.sun.target.position.copy(at); this.sun.position.copy(at).addScaledVector(this.sunDir, 80);
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}

// Jerarquía: grupo (posición, rumbo, pendiente) → chasis (balanceo) / rueda (dirección → giro)
class CarView {
  static night = false;
  constructor(g) {
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.group.add(this.body); this.wheels = [];
    g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = !m.material.transparent; m.material.envMapIntensity = 1; if (m.material.transparent) m.material.depthWrite = false; } });
    for (const n of [...g.children]) {
      if (!n.name.startsWith('wheel_')) { this.body.add(n); continue; }
      const { r, w, c } = n.userData, steer = new THREE.Group(), spin = new THREE.Group();
      steer.position.set(...c); n.position.sub(steer.position); spin.add(n); steer.add(spin); this.group.add(steer);
      this.wheels.push({ steer, spin, r, w, c, front: n.name[6] === 'F' });
    }
    // Luces de freno: se busca la superficie trasera real del modelo a la altura de los faros
    this.lights = []; this.group.updateMatrixWorld(true); const ray = new THREE.Raycaster();
    for (const s of [-1, 1]) {
      ray.set(new THREE.Vector3(s * .58, .72, -4), new THREE.Vector3(0, 0, 1)); const h = ray.intersectObjects(this.body.children.filter((x) => !x.isSprite), true)[0]; if (!h || h.point.z > -1) continue;
      const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ff1206', depthWrite: false, transparent: true, opacity: 0 }));
      l.position.set(s * .58, .72, h.point.z - .09); l.scale.set(1, .62, 1); this.body.add(l); this.lights.push(l);
    }
    this.lamps = [];
    for (const s of [-1, 1]) {
      ray.set(new THREE.Vector3(s * .6, .62, 4), new THREE.Vector3(0, 0, -1)); const h = ray.intersectObjects(this.body.children.filter((x) => !x.isSprite), true)[0]; if (!h || h.point.z < 1) continue;
      const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#fff3d6', blending: THREE.AdditiveBlending, depthWrite: false })); l.position.set(s * .6, .62, h.point.z + .08); l.scale.set(.9, .7, 1); this.body.add(l); this.lamps.push(l);
    }
    this.fx = { acc: 0, last: [null, null, null, null] };
    this.roll = 0; this.pitch = 0; this.vr = 0; this.vp = 0;
  }
  update(p, car, map, dt) {
    const g = this.group, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), h = (f, s) => { const v = map.height(p.x + sy * f + cy * s, p.z + cy * f - sy * s, p.y); return !map.deep ? v : car.air ? p.y : Math.min(p.y + .5, Math.max(p.y - .5, v)); };
    const fl = h(1.3, 0.75), fr = h(1.3, -0.75), rl = h(-1.3, 0.75), rr = h(-1.3, -0.75);
    g.position.set(p.x, Math.max((fl + fr + rl + rr) / 4, p.y - 0.02), p.z);
    g.rotation.set(-Math.atan2(fl + fr - rl - rr, 5.2), p.yaw, Math.atan2(fl + rl - fr - rr, 3));
    // Suspensión: resorte amortiguado contra las aceleraciones
    const spring = (x, v, t) => { v += ((t - x) * 90 - v * 11) * dt; return [x + v * dt, v]; };
    [this.roll, this.vr] = spring(this.roll, this.vr, THREE.MathUtils.clamp(car.ay * 0.0055, -0.075, 0.075));
    [this.pitch, this.vp] = spring(this.pitch, this.vp, THREE.MathUtils.clamp(-car.ax * 0.0055, -0.05, 0.07));
    this.body.rotation.set(this.pitch, 0, this.roll); this.body.position.y = car.offroad ? Math.sin(p.x * 3.1 + p.z * 2.3) * 0.012 * Math.min(1, car.speed / 10) : 0;
    const b = car.reverse ? 0 : Math.max(car.brake, car.hand * .7); for (const l of this.lights) l.material.opacity = Math.max(b * .95, CarView.night ? .4 : 0); for (const l of this.lamps) l.visible = CarView.night;
    for (const w of this.wheels) { if (w.front) w.steer.rotation.y = car.steer; w.spin.rotation.x = car.wheelAng * (w.front ? 1 : 1.0); }
  }
}

let glowTex;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.18, '#ffffffb0'); g.addColorStop(.5, '#ffffff30'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowTex = new THREE.CanvasTexture(c);
}
