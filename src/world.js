import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { TrackMap, fetchBytes } from './map.js';
import { CityMap } from './city.js';
import { Post } from './post.js';
import { real, shared, skyMat, loadPhotos } from './mats.js';
import { Trees } from './trees.js';
import { finish } from './paint.js';
import { batch, batching, calmly, Culler } from './cull.js';

const BASE = import.meta.env?.BASE_URL ?? './';
let loader;
async function parse(buf) {
  if (!loader) {
    loader = new GLTFLoader();
    let dec = MeshoptDecoder;
    try { await dec.ready; } catch { dec = (await import('../node_modules/meshoptimizer/meshopt_decoder_reference.js')).MeshoptDecoder; } // sin WebAssembly
    dec.useWorkers?.(navigator.hardwareConcurrency > 4 ? 2 : 1); loader.setMeshoptDecoder(dec); // la descompresión va en otro hilo
    loader.register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img-textures' }; });
  }
  return (await loader.parseAsync(buf, '')).scene;
}

export const AMBIENCE = {
  day: { low: 1, power: 1, ambient: 1, env: .95, disc: 1, smoke: 1 },
  sunset: { sky: ['#4a5a94', '#ffb98a'], sun: '#ffbe8c', fill: '#efc4b4', low: .3, power: 1.05, ambient: .72, env: .8, disc: 1.2, smoke: .85 },
  night: { sky: ['#070c1c', '#26345c'], sun: '#a8c0ff', fill: '#8ea6e6', low: .9, power: .3, ambient: .52, env: .45, disc: .35, smoke: .42 },
};

// Materiales de la ciudad que cambian con la hora: ventanas, avisos, charcos de luz y la torre Colpatria
const lit = (m, day, sunset, night) => { m.userData.lit = { day, sunset, night }; return m; }, front = (f = -2) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
const wall = (o) => lit(new THREE.MeshLambertMaterial({ name: o.name, map: o.map, vertexColors: true, emissive: '#fff', emissiveMap: o.emissiveMap }), 0, .5, 1);
const CITY_MAT = {
  f_local: wall, f_ladrillo: wall, f_gris: wall, f_vidrio: wall,
  f_neon: (o) => { const m = wall(o); m.userData.lit.night = 1.25; return m; },
  aviso: (o) => lit(new THREE.MeshBasicMaterial({ name: 'aviso', map: o.map, vertexColors: true, toneMapped: false }), .8, 1.05, 1.5),
  ventana: (o) => lit(new THREE.MeshLambertMaterial({ name: 'ventana', color: '#5b6b72', vertexColors: true, emissive: '#ffb765' }), 0, .3, .7), puerta: (o) => new THREE.MeshLambertMaterial({ name: 'puerta', vertexColors: true }),
  sign: (o) => lit(new THREE.MeshLambertMaterial({ name: 'sign', map: o.map, vertexColors: true, emissive: '#fff', emissiveMap: o.map }), .15, .4, .75),
  lit: () => lit(new THREE.MeshLambertMaterial({ name: 'lit', vertexColors: true, emissive: '#ffb765' }), 0, .45, .95),
  noche: () => lit(new THREE.MeshBasicMaterial({ name: 'noche', vertexColors: true, toneMapped: false }), .45, .9, 1.35),
  pool: () => lit(new THREE.MeshBasicMaterial({ name: 'pool', vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...front(-3) }), 0, .45, 1),
  paint: () => new THREE.MeshLambertMaterial({ name: 'paint', vertexColors: true, ...front() }),
};

// Exposición, resplandor y reflejo de los autos según la hora
const LOOKS = { day: { expo: .98, bloom: .08, car: 1.1, sun: 3.3, fill: 1.25 }, sunset: { expo: 1.2, bloom: .14, car: 1.1, sun: 2.2, fill: 1.6 }, night: { expo: 1.5, bloom: .2, car: 1.7, sun: 1, fill: 1 } };

export class World {
  // quality: 0 básica, 1 media, 2 alta
  constructor(canvas, lite, quality = lite ? 0 : 2) {
    this.lite = lite; this.quality = quality; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !quality, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    if (quality && Post.ok(r)) { this.post = new Post(r, quality); r.toneMapping = THREE.NoToneMapping; }
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.25, 3000); this.camera.layers.enable(1); this.skies = {}; // capa 1: lo que no sale en reflejos
    this.sun = new THREE.DirectionalLight('#fff', 2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar([1024, 2048, 4096][quality]); const F = this.reach = [30, 46, 72][quality];
    Object.assign(this.sun.shadow.camera, { left: -F, right: F, top: F, bottom: -F, near: 1, far: 420 }); this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 1.6; this.sun.shadow.normalBias = 0.04;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), skyMat());
    this.head = new THREE.SpotLight('#ffeccb', 2600, 110, .55, .75, 1.4); this.head.position.set(0, .8, 1.6); this.head.target.position.set(0, -.6, 16); this.head.visible = false;
    this.others = new THREE.Group(); this.scene.add(this.others); this.scene.add(this.sun, this.sun.target, this.hemi, this.sky);
    this.tracks = new Map(); this.protos = new Map(); this.cars = new Map(); this.scale = 1;
    // Faroles cercanos: iluminan de verdad el auto y la calle
    this.lamps = Array.from({ length: [0, 3, 5][quality] }, () => { const l = new THREE.PointLight('#ffc887', 0, 30, 1.7); l.visible = false; this.scene.add(l); return l; }); this.lampT = 0;
    if (quality > 1) { this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }); this.probe = new THREE.CubeCamera(.6, 420, this.cube); this.pm = new THREE.PMREMGenerator(r); this.face = -1; this.at = new THREE.Vector3(1e9, 0, 0); }
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; const cap = (this.lite ? [1, 1.7, 2.5] : [1.4, 2.4, 3.8])[this.quality] * 1e6; // tope de puntos: en 4K no se nota la diferencia y sí el peso
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.75 : 2, Math.sqrt(cap / (w * h))) * this.scale);
    this.renderer.setSize(w, h, false); if (this.post) { const b = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.post.resize(b.x, b.y); } this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  // Calidad según el equipo. Cada escalón suelta primero los efectos más caros y al final algo de resolución.
  // Se mide el promedio, no cuadros sueltos, y nunca se sube y baja en bucle: cada cambio también cuesta un tirón
  get steps() { return !this.post ? [[0, 1], [0, .86, 1], [0, .74, 1]] : this.fixed ? [[0, 1], [1, 1], [1, 1, 1], [2, 1, 1], [2, .86, 1], [2, .76, 1]] : [[0, 1], [1, 1], [1, 1, 1], [2, 1, 1], [2, .86, 1], [2, .72, 1]]; } // [efectos, resolución, sombra y bordes livianos]
  thin(on) { // sombra de la mitad de puntos y suavizado de bordes x2
    const m = this.sun.shadow, n = [1024, 2048, 4096][this.quality] / (on ? 2 : 1); if (m.mapSize.x !== n) { m.mapSize.setScalar(n); m.map?.dispose(); m.map = null; } const A = this.post?.main, q = on ? 2 : this.quality > 1 ? 4 : 2; if (A && A.samples !== q) { A.samples = q; A.dispose(); }
  }
  step(n) { const L = this.steps; this.lv = Math.max(0, Math.min(L.length - 1, n)); const [cut, k, thin] = L[this.lv]; if (this.post) this.post.cut = cut; this.thin?.(!!thin); if (k !== this.scale) { this.scale = k; this.resize(); } }
  adapt(ms) {
    const A = this.ad ??= { n: 0, t: 0, skip: 90, good: 0, top: 0, from: 0 }; if (ms > 200 || A.lock) return; if (A.skip > 0) { A.skip--; return; }
    A.t += Math.min(ms, 60); if (++A.n < 80) return; const m = A.t / A.n; A.t = A.n = 0; const last = this.steps.length - 1;
    if (m > 19.6) { A.good = 0; if (A.rise) { A.top = this.lv + 1; A.rise = false; } if (!this.lv) A.from = m;
      if (this.lv < last) { this.step(this.lv + 1); A.skip = 25; this.onStep?.(this.lv); return; }
      // Ni en el último escalón mejoró: la pantalla va a 30 Hz o el límite es el procesador. Se devuelve la nitidez y no se insiste
      A.lock = true; if (A.from && m > A.from * .9) { this.step(Math.min(1, last)); this.onStep?.(this.lv); } else if (m > 34) this.onSlow?.(); return; }
    A.rise = false; if (m < 17.4 && this.lv > A.top && ++A.good > 9) { A.good = 0; A.rise = true; this.step(this.lv - 1); A.skip = 25; this.onStep?.(this.lv); }
  }
  // Descarga y prepara un mapa sin mostrarlo: sirve para adelantar la ciudad a la que se va
  // `soft`: se prepara por partes, sin interrumpir a quien está manejando
  load(T, onBytes, soft) { if (!this.tracks.has(T.id)) this.tracks.set(T.id, this.#build(T, onBytes, soft).catch((e) => { this.tracks.delete(T.id); throw e; })); return this.tracks.get(T.id); }
  async #build(T, onBytes, soft) {
    const hurry = () => this.hurry === T.id, rest = () => soft && !hurry() ? new Promise((k) => requestAnimationFrame(() => setTimeout(k))) : null;
    {
      const [map, buf] = await Promise.all([T.city ? T.link ? new CityMap(T.id) : fetch(`${BASE}planos/${T.id}.json`).then((r) => r.ok ? r.json() : null).catch(() => null).then((P) => new CityMap(T.id, P)) : TrackMap.load(`${BASE}tracks/${T.id}.map.bin`, T.line, onBytes), fetchBytes(`${BASE}tracks/${T.glb ?? T.id}.glb`, onBytes), this.quality && T.city ? loadPhotos(BASE) : null]);
      await rest(); const g = await parse(buf); await rest(); const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), mats = new Map();
      const used = new Set(); g.traverse((m) => m.isMesh && used.add(m.material));
      for (const o of used) {
          const soft = o.transparent;
          const fine = this.quality && T.city ? real(o) : null; mats.set(o, fine ? fine : T.city && CITY_MAT[o.name] ? CITY_MAT[o.name](o) : o.name === 'glow' ? new THREE.MeshBasicMaterial({ name: 'glow', vertexColors: true, toneMapped: false }) : o.name === 'water' ? new THREE.MeshStandardMaterial({ name: 'water', vertexColors: true, roughness: .16, metalness: .25 }) : new THREE.MeshLambertMaterial({ name: o.name, map: o.map, color: o.color, vertexColors: o.vertexColors, side: o.side, transparent: soft, alphaTest: o.alphaTest || (soft ? 0.02 : 0), depthWrite: !soft, polygonOffset: soft, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
          if (o.map) o.map.anisotropy = aniso;
          // La luz horneada en los vértices viene en sRGB: sin corregir, la pista queda casi negra
          if (T.baked) mats.get(o).onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= pow(vColor.rgb, vec3(.45)) * 1.55;'); };
        
        await rest();
      }
      g.traverse((m) => {
        if (!m.isMesh) return;
        const o = m.material;
        m.material = mats.get(o); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
        m.castShadow = !T.baked && !/road|ground|arena|kerb|paint|glow|water|snow|^ice|grass|sand|asphalt|asp_n|conc|^(sign|pool|cerro|noche|aviso)$|MountainsPalette$|MiscTrack\.?002/.test(o.name);
      });
      let cull = null; if (T.city) { const M = []; g.traverse((m) => m.isMesh && M.push(m)); const B = soft ? await calmly(batching(M), hurry) : batch(M); for (const m of M) m.parent.remove(m); g.add(...B); await rest(); cull = new Culler(map, B); await rest(); }
      const list = g.userData.trees ?? g.children.find((q) => q.userData.trees)?.userData.trees, trees = list?.length ? new Trees(list, !this.quality) : null; if (trees) g.add(trees.group);
      // Texturas a la tarjeta gráfica desde ya, de a una, y no en el primer cuadro en que aparecen
      for (const m of mats.values()) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[k]?.image && !m[k].isDataArrayTexture) { this.renderer.initTexture(m[k]); await rest(); }
      return ({ group: g, map, trees, cull, lit: [...mats.values()].filter((m) => m.userData.lit), glow: [...mats.values()].filter((m) => m.name === 'glow') });
    }
  }
  async setTrack(T, onBytes) {
    this.hurry = T.id; // ya se está esperando: lo que falte se termina sin pausas
    const t = await this.load(T, onBytes); this.tracks.delete(T.id); this.tracks.set(T.id, Promise.resolve(t));
    // Se conservan los tres mapas más recientes; los demás liberan memoria
    for (const [id, q] of [...this.tracks].slice(0, -3)) { this.tracks.delete(id); q.then(({ group, trees }) => { trees?.dispose(); if (trees) group.remove(trees.group); group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); if (!m.material.map?.userData.keep) m.material.map?.dispose(); m.material.emissiveMap?.dispose(); m.material.dispose(); } }); }).catch(() => {}); }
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
    const night = id === 'night', S = this.sky.material.uniforms; S.night.value = night ? 1 : 0; S.cover.value = { bogo: .44, andes: .5, medellin: .54, cali: .6, linea: .42, valle: .56, tokio: .5, losangeles: .66, dubai: .74 }[T.id] ?? .52; shared.nightK.value = { day: 0, sunset: .55, night: 1.15 }[id]; shared.dayK.value = { day: 1, sunset: .55, night: .06 }[id]; shared.wet.value = this.quality && T.city && night ? (T.id === 'tokio' ? 1 : .8) : 0;
    for (const l of this.lamps) l.visible = id !== 'day' && !!T.city && !T.link; const G = this.track?.map.garages ?? []; shared.dry.value.forEach((v, i) => G[i] ? v.set(G[i].x, G[i].z, G[i].hx, G[i].hz) : v.set(1e6, 1e6, 1, 1)); if (this.at) this.at.set(1e9, 0, 0); CarView.env = null;
    this.scene.fog = new THREE.Fog(hor, ...T.fog); this.sun.color.set(A.sun ?? T.sunColor); this.sun.intensity = T.sunPower * A.power;
    this.hemi.color.set(A.fill ?? hor); this.hemi.groundColor.set(gnd); this.hemi.intensity = T.ambient * A.ambient;
    if (this.post) { const K = LOOKS[id]; this.sun.intensity *= K.sun; this.hemi.intensity *= K.fill; } // luz con más contraste: el acabado de cine la comprime
    this.#hdri(id); this.#environment(gnd, A.env);
  }
  // Cielo HDRI fotográfico: da la luz y los reflejos; se baja aparte y entra cuando llega
  #hdri(id) {
    const U = this.sky.material.uniforms, set = (t) => { U.hdr.value = t; const A = U.a.value.clone().lerp(U.b.value, .5); U.gain.value.copy(A).multiplyScalar(1.15); const u = { day: .055, sunset: .6, night: .28 }[id]; U.turn.value = u - Math.atan2(this.sunDir.z, this.sunDir.x) / 6.28319; };
    if (!this.quality) return; const q = this.skies[id]; if (q?.isTexture) return set(q); U.hdr.value = null; this.#sky(id, set);
  }
  #sky(id, set) {
    if (set) this.setSky = set; if (this.skies[id]) return;
    this.skies[id] = new HDRLoader().loadAsync(`${BASE}sky/${id}.hdr`).then((t) => { t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; this.skies[id] = t; this.renderer.initTexture(t); if (this.ambience === id) { this.setSky(t); this.#environment(...this.envArgs); if (this.at) this.at.set(1e9, 0, 0); } }).catch(() => { delete this.skies[id]; });
  }
  #environment(gnd, level) { // reflejos de la carrocería a partir del cielo de cada pista
    this.envArgs = [gnd, level]; const U = this.sky.material.uniforms; U.useHdr.value = U.hdr.value ? 1 : 0; const s = new THREE.Scene(), sky = this.sky.clone(); sky.scale.setScalar(0.02); s.add(sky);
    const f = new THREE.Mesh(new THREE.CircleGeometry(45, 24), new THREE.MeshBasicMaterial({ color: gnd })); f.rotation.x = -Math.PI / 2; f.position.y = -2; f.material.color.multiplyScalar(0.55); s.add(f);
    const pm = this.pmE ??= new THREE.PMREMGenerator(this.renderer), rt = pm.fromScene(s, 0.01, 0.1, 100);
    this.env?.dispose(); this.env = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = level; U.useHdr.value = 0;
  }
  // Instancia independiente de un auto; geometría y materiales se comparten entre copias
  async newCar(id, onBytes) {
    if (!this.protos.has(id)) this.protos.set(id, fetchBytes(`${BASE}models/${id}.glb`, onBytes).then(parse).then((g) => { finish(g, this.quality > 0); return g; }));
    try { return new CarView((await this.protos.get(id)).clone(true)); } catch (e) { this.protos.delete(id); throw e; }
  }
  // Rival en línea: modelo liviano (public/lite) con dos materiales compartidos por todos. Se preparan de a uno para no trabar
  newLite(id) { return this.line = (this.line ?? Promise.resolve()).catch(() => {}).then(async () => {
    this.lites ??= new Map(); if (!this.lites.has(id)) { const g = await parse(await fetchBytes(`${BASE}lite/${id}.glb`)); this.liteM ??= liteMats(); g.traverse((m) => { if (m.isMesh) m.material = this.liteM[m.material.name] ?? this.liteM.lite; }); this.lites.set(id, g); }
    const v = new CarView(this.lites.get(id).clone(true)); v.lite = true; if (!this.liteOk) { this.liteOk = true; const r = this.renderer; if (this.post) r.setRenderTarget(this.post.main); const p = r.compileAsync(v.group, this.camera, this.scene); r.setRenderTarget(null); await p; } await new Promise((k) => setTimeout(k, 60)); return v; }); }
  async setCar(id, onBytes) {
    if (!this.cars.has(id)) this.cars.set(id, this.newCar(id, onBytes));
    this.want = id;
    let v; try { v = await this.cars.get(id); } catch (e) { this.cars.delete(id); throw e; }
    if (this.want !== id) return this.car;
    if (this.car) this.scene.remove(this.car.group);
    this.car = v; v.group.add(this.head, this.head.target); this.scene.add(v.group); return v;
  }
  // Deja listos los sombreadores de la ciudad a la que se va, con las luces que tendrá al llegar. Sin esto se compilan
  // en el primer cuadro y el juego se congela varios segundos, sobre todo en Windows.
  async warm(T, amb) {
    const t = await this.load(T, undefined, true), hurry = () => this.hurry === T.id, nap = () => hurry() ? null : new Promise((k) => setTimeout(k, 30)), S = new THREE.Scene(), n = amb === 'night'; this.#sky(amb);
    const add = (l, on) => { const c = l.clone(); c.visible = on; S.add(c); return c; }; add(this.sun, true); add(this.hemi, true); add(this.head, n); for (const l of this.lamps) add(l, amb !== 'day' && !!T.city && !T.link); S.environment = this.scene.environment; S.fog = this.scene.fog; S.updateMatrixWorld();
    // Un mismo material da programas distintos según la malla: por instancias, por zonas y según sus atributos
    const seen = new Set(), L = [], more = this.scene.children.filter((q) => q !== this.track?.group && !q.isLight); for (const g of [t.group, ...more]) g.traverse((m) => { if (!m.isMesh && !m.isPoints && !m.isSprite) return; const G = m.geometry, k = [m.isBatchedMesh, m.isInstancedMesh, !!m.instanceColor, m.receiveShadow, ...Object.keys(G?.attributes ?? {}), G?.attributes.color?.itemSize].join(); let fresh = false; for (const q of [m.material].flat()) if (q && !seen.has(q.uuid + k)) { seen.add(q.uuid + k); fresh = true; } if (fresh) L.push(m); });
    const r = this.renderer, C = this.camera.clone(); for (const m of L) { if (hurry()) return; const kids = m.children, v = m.visible, a = r.getRenderTarget(); m.children = []; m.visible = true; if (this.post) r.setRenderTarget(this.post.main); let p; try { p = r.compileAsync(m, C, S); } finally { r.setRenderTarget(a); m.children = kids; m.visible = v; } await Promise.race([p, new Promise((k) => setTimeout(k, 4000))]); await nap(); }
  }
  // Lo mismo para algo que está por aparecer en el lugar actual
  ready(g) { const r = this.renderer, a = r.getRenderTarget(); if (this.post) r.setRenderTarget(this.post.main); const p = r.compileAsync(g, this.camera, this.scene); r.setRenderTarget(a); return p; }
  // Prepara los sombreadores antes de mostrar, para el mismo destino en que se va a dibujar
  async compile() { const r = this.renderer; if (this.post) r.setRenderTarget(this.post.main); const p = r.compileAsync(this.scene, this.camera); r.setRenderTarget(null); await p; }
  render(at) {
    this.#scene(at);
    this.sky.position.copy(this.camera.position);
    if (!this.post) return this.renderer.render(this.scene, this.camera);
    const n = this.ambience === 'night', E = LOOKS[this.ambience]; this.post.render(this.scene, this.camera, { wet: shared.wet.value, dry: shared.dry.value, expo: E.expo, bloom: E.bloom, night: n ? 1 : 0, blur: this.calm ? 0 : .6 * Math.min(1, 1 / 60 / (this.dt || 1 / 60)), car: this.car?.group.matrixWorld, vol: this.#volume(n) });
  }
  #volume(n) {
    if (this.quality < 2) return null; const V = this.vol ??= { sh: null, shM: this.sun.shadow.matrix, sunD: new THREE.Vector3(), sunC: new THREE.Color(), headP: new THREE.Vector3(), headD: new THREE.Vector3(), headK: 0, lamps: Array.from({ length: 8 }, () => new THREE.Vector4()) };
    V.sh = this.sun.shadow.map?.depthTexture ?? null; V.sunD.copy(this.sunDir); V.sunC.copy(this.sun.color).multiplyScalar(this.sun.intensity * { day: .12, sunset: .26, night: .4 }[this.ambience]); V.headK = n && this.car ? 1 : 0; if (V.headK) { this.car.group.localToWorld(V.headP.set(0, .7, 2.1)); V.headD.set(0, -.06, 1).transformDirection(this.car.group.matrixWorld); }
    const N = this.lamps[0]?.visible ? this.nearLamps ?? [] : []; V.lamps.forEach((v, i) => { const q = N[i]; q ? v.set(q[1].x + Math.sin(q[1].yaw) * 2.1, 7.1, q[1].z + Math.cos(q[1].yaw) * 2.1, (n ? 1 : .35) * (1 - THREE.MathUtils.smoothstep(Math.sqrt(q[0]), 38, 60))) : v.set(0, 0, 0, 0); }); return V;
  }
  #scene(at) {
    const now = performance.now() / 1000, dt = Math.min(.1, now - (this.last ?? now)); this.last = now; this.dt = dt; shared.time.value = now % 3600; const cull = this.track?.cull; this.camera.updateMatrixWorld(); cull?.update(this.camera, this.reach + 12); this.track?.trees?.update(dt, this.camera, cull);
    // La sombra avanza por pasos de un punto de su mapa: así no tiembla
    const s = this.sun, cell = this.reach * 2 / s.shadow.mapSize.x, z = this.sunDir, x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), p = new THREE.Vector3().addScaledVector(x, Math.round(at.dot(x) / cell) * cell).addScaledVector(y, Math.round(at.dot(y) / cell) * cell).addScaledVector(z, at.dot(z)); s.target.position.copy(p); s.position.copy(p).addScaledVector(z, 210);
    const L = this.track?.map.lamps; if (this.lamps[0]?.visible && L && (this.lampT -= dt) <= 0) { this.lampT = .15; const N = L.map((l) => [(l.x - at.x) ** 2 + (l.z - at.z) ** 2, l]).filter((q) => q[0] < 3600).sort((a, b) => a[0] - b[0]).slice(0, 8); this.nearLamps = N; this.lamps.forEach((o, i) => { const q = N[i]; if (!q) { o.intensity = 0; return; } const [d, l] = q; o.position.set(l.x + Math.sin(l.yaw) * 2.1, 7.1, l.z + Math.cos(l.yaw) * 2.1); o.intensity = 150 * (1 - THREE.MathUtils.smoothstep(Math.sqrt(d), 24, 52)); }); }
    if (this.probe && this.post?.cut < 1) this.#reflect(at);
  }
  // Reflejos del entorno real en la carrocería: una cara del cubo por cuadro, y al completar las seis se actualiza
  #reflect(at) {
    const r = this.renderer; if (this.face < 0) { const t = performance.now(), d = this.at.distanceTo(at); if (d < 7 || d < 400 && t - (this.shot ?? 0) < 1400) return; this.shot = t; this.odd = false; this.at.copy(at); this.probe.position.set(at.x, at.y + 1.3, at.z); this.probe.coordinateSystem = r.coordinateSystem; this.probe.updateCoordinateSystem(); this.probe.updateMatrixWorld(true); this.face = 0; }
    if (this.odd = !this.odd) return; // una cara cada dos cuadros
    if (this.face < 6) { const v = this.car?.group.visible, c = this.probe.children[this.face], a = r.shadowMap.autoUpdate, S = this.sky.position.clone(); if (this.car) this.car.group.visible = false; this.others.visible = false; this.sky.position.copy(this.probe.position); r.shadowMap.autoUpdate = false; this.cube.texture.generateMipmaps = false; const H = this.sky.material.uniforms; H.useHdr.value = H.hdr.value ? 1 : 0; r.setRenderTarget(this.cube, this.face); r.render(this.scene, c); H.useHdr.value = 0; r.setRenderTarget(null); r.shadowMap.autoUpdate = a; this.sky.position.copy(S); this.others.visible = true; if (this.car) this.car.group.visible = v; this.face++; return; }
    this.face = -1; const old = this.live; this.live = this.pm.fromCubemap(this.cube.texture); CarView.env = this.live.texture; CarView.level = LOOKS[this.ambience].car; this.old?.dispose(); this.old = old;
  }
}

// Jerarquía: grupo (posición, rumbo, pendiente) → chasis (balanceo) / rueda (dirección → giro)
class CarView {
  static night = false; static env = null; static level = 1;
  constructor(g) {
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.group.add(this.body); this.wheels = [];
    g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = !m.material.transparent; } });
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
    // Sombra de contacto bajo el auto
    this.blob = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({ map: blob(), color: '#000', transparent: true, depthWrite: false, opacity: .6, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); this.blob.position.y = .075; this.blob.renderOrder = 3; this.blob.layers.set(1); this.group.add(this.blob);
    this.mats = new Set(); this.group.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) this.mats.add(m.material); }); this.fx = { acc: 0, last: [null, null, null, null] };
    this.roll = 0; this.pitch = 0; this.vr = 0; this.vp = 0;
  }
  update(p, car, map, dt) {
    const g = this.group, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), h = (f, s) => { const v = map.height(p.x + sy * f + cy * s, p.z + cy * f - sy * s, p.y); return !map.deep ? map.floor ? map.floor(p.x + sy * f + cy * s, p.z + cy * f - sy * s, p.y) : v : car.air ? p.y : Math.min(p.y + .5, Math.max(p.y - .5, v)); };
    const fl = h(1.3, 0.75), fr = h(1.3, -0.75), rl = h(-1.3, 0.75), rr = h(-1.3, -0.75);
    g.position.set(p.x, Math.max((fl + fr + rl + rr) / 4, p.y - 0.02), p.z);
    g.rotation.set(-Math.atan2(fl + fr - rl - rr, 5.2), p.yaw, Math.atan2(fl + rl - fr - rr, 3));
    // Suspensión: resorte amortiguado contra las aceleraciones
    const spring = (x, v, t) => { v += ((t - x) * 90 - v * 11) * dt; return [x + v * dt, v]; };
    [this.roll, this.vr] = spring(this.roll, this.vr, THREE.MathUtils.clamp(car.ay * 0.0055, -0.075, 0.075));
    [this.pitch, this.vp] = spring(this.pitch, this.vp, THREE.MathUtils.clamp(-car.ax * 0.0055, -0.05, 0.07));
    this.body.rotation.set(this.pitch, 0, this.roll); this.body.position.y = car.offroad ? Math.sin(p.x * 3.1 + p.z * 2.3) * 0.012 * Math.min(1, car.speed / 10) : 0;
    if (this.env !== CarView.env) { const was = !!this.env, now = !!CarView.env; this.env = CarView.env; for (const m of this.mats) { m.userData.ei ??= m.envMapIntensity; m.envMap = this.env; m.envMapIntensity = now ? m.userData.ei * CarView.level : m.userData.ei; if (was !== now) m.needsUpdate = true; } } this.blob.visible = !car.air;
    const b = car.reverse ? 0 : Math.max(car.brake, car.hand * .7); for (const l of this.lights) l.material.opacity = Math.max(b * .95, CarView.night ? .4 : 0); for (const l of this.lamps) l.visible = CarView.night;
    for (const w of this.wheels) { if (w.front) w.steer.rotation.y = car.steer; w.spin.rotation.x = car.wheelAng * (w.front ? 1 : 1.0); }
  }
}

const liteMats = () => { const lite = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .38, roughness: 1, envMapIntensity: 1.15 }); lite.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vColor.a,.12,1.);'); }; lite.customProgramCacheKey = () => 'lite'; return { lite, vidrio: new THREE.MeshStandardMaterial({ color: '#0b1013', metalness: 0, roughness: .05, envMapIntensity: 1.6 }) }; };
const blobGeo = new THREE.PlaneGeometry(2.25, 4.9).rotateX(-Math.PI / 2); let blobTex;
function blob() { if (blobTex) return blobTex; const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), d = x.createImageData(64, 128), s = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }; for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) d.data[(j * 64 + i) * 4 + 3] = 255 * s(1, .52, Math.abs(i - 31.5) / 32) * s(1, .7, Math.abs(j - 63.5) / 64); x.putImageData(d, 0, 0); return blobTex = new THREE.CanvasTexture(c); }
let glowTex;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.18, '#ffffffb0'); g.addColorStop(.5, '#ffffff30'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowTex = new THREE.CanvasTexture(c);
}
