// Avatar del dueño del juego: figura caricaturizada modelada por código, con esqueleto simple para posar. Atiende en las estaciones
import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
// En calidad Media o Básica va con materiales y rizos más livianos
const HQ = (() => { try { const g = JSON.parse(localStorage.getItem('bogo-gfx')); if (g !== null) return g > 1; } catch { /* sin almacenamiento */ } return !matchMedia('(pointer:coarse)').matches; })();
const M = (color, rough = .7, { sheen, sheenColor, sheenRoughness, ...o } = {}) => HQ ? new THREE.MeshPhysicalMaterial({ color, roughness: rough, ...(sheen ? { sheen, sheenColor } : {}), ...(sheenRoughness ? { sheenRoughness } : {}), ...o }) : new THREE.MeshStandardMaterial({ color, roughness: rough, ...o });
const mat = {
  skin: M('#c8967a', .55, { sheen: .5, sheenColor: new THREE.Color('#ffb08a'), sheenRoughness: .5 }), hair: M('#17110e', .5, { sheen: .6, sheenColor: new THREE.Color('#5a4030'), sheenRoughness: .4 }), beard: M('#1c1411', .8),
  tee: M('#ecebe6', .9, { sheen: .35, bumpMap: cloth(46, .05), bumpScale: 5 }), gold: M('#e2b765', .22, { metalness: 1 }), silver: M('#dfe3e6', .2, { metalness: 1 }), white: M('#fbfaf6', .25), iris: M('#4a2c1a', .2), black: M('#0c0908', .15), lip: M('#a8685a', .5), boot: M('#b8803f', .82, { sheen: .5, sheenColor: new THREE.Color('#ffd9a0') }), sole: M('#8a5a2b', .9), dial: M('#fafafa', .2), lens: M('#fff3e4', .05, { transparent: true, opacity: .13, envMapIntensity: 2.2, depthWrite: false }), tooth: M('#fffdf8', .3), mouth: M('#4a1712', .7),
};
const mesh = (g, m, p) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; p?.add(x); return x; };
const ball = (p, m, r, pos, sc = [1, 1, 1], seg = 28) => { const b = mesh(new THREE.SphereGeometry(r, seg, seg * .7 | 0), m, p); b.position.copy(pos); b.scale.set(...sc); return b; };
const tube = (p, m, pts, r, closed = false, seg = 40) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, 10, closed), m, p);

function denim() { // azul lavado con desgaste arena en muslos
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#57697a'; x.fillRect(0, 0, 256, 512);
  for (const [X, Y, r, col, a] of [[0, 150, 120, '#c4b495', .95], [256, 150, 120, '#c4b495', .95], [0, 330, 95, '#a7a493', .75], [256, 330, 95, '#a7a493', .75], [128, 200, 95, '#8d9293', .6], [64, 30, 70, '#2f4358', .85], [192, 30, 70, '#2f4358', .85], [70, 250, 60, '#37495c', .6], [186, 250, 60, '#37495c', .6], [128, 500, 90, '#8b979c', .5]]) { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(0, 0, 256, 512); }
  x.globalAlpha = 1; for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '10,20,35'},${rnd(.02, .1)})`; x.fillRect(rnd(0, 256), rnd(0, 512), 1, rnd(2, 7)); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function cloth(folds, weave) { // relieve: pliegues suaves + trama
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); x.lineCap = 'round';
  for (let i = 0; i < folds; i++) { const X = rnd(0, n), Y = rnd(0, n), a = rnd(-.5, .5) + (rnd() > .5 ? 1.5 : .3), l = rnd(60, 210), w = rnd(8, 26); for (const [o, col] of [[0, '255,255,255'], [w * .8, '0,0,0']]) { x.filter = `blur(${w * .5}px)`; x.strokeStyle = `rgba(${col},${rnd(.12, .32)})`; x.lineWidth = w; x.beginPath(); x.moveTo(X + o, Y); x.quadraticCurveTo(X + Math.cos(a) * l * .5 + rnd(-24, 24) + o, Y + Math.sin(a) * l * .5, X + Math.cos(a) * l + o, Y + Math.sin(a) * l); x.stroke(); } }
  x.filter = 'none'; for (let y = 0; y < n; y += 2) { x.fillStyle = `rgba(0,0,0,${weave})`; x.fillRect(0, y, n, 1); x.fillRect(y, 0, 1, n); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function crosses() { // tres cruces de brazos abiertos, dibujo propio
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const one = (X, Y, s) => { x.save(); x.translate(X, Y); x.scale(s, s); x.beginPath(); for (let k = 0; k < 4; k++) { const L = k === 2 ? 62 : 42; x.moveTo(-5, 0); x.quadraticCurveTo(-7, -L * .6, -17, -L); x.lineTo(0, -L - 9); x.lineTo(17, -L); x.quadraticCurveTo(7, -L * .6, 5, 0); x.rotate(Math.PI / 2); } x.fillStyle = '#8d9196'; x.strokeStyle = '#17181a'; x.lineWidth = 6; x.lineJoin = 'round'; x.stroke(); x.fill(); x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fillStyle = '#d9dcdf'; x.fill(); x.lineWidth = 3; x.stroke(); x.restore(); };
  one(130, 70, .95); one(74, 150, .95); one(186, 158, .95); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Cáscara sobre la cabeza que sólo sobresale donde la máscara lo pide: bordes limpios para barba y rapado
function shell(rad, mask, lift, m, p) {
  const g = new THREE.SphereGeometry(1, HQ ? 96 : 56, HQ ? 72 : 42), a = g.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = mask(v.x, v.y, v.z), n = (Math.sin(v.x * 61 + v.y * 37) * Math.sin(v.y * 53 + v.z * 47)) * .008 * k; head(v, rad).multiplyScalar(.985 + lift * k + n); a.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return mesh(g, m, p);
}
const head = (v, r) => { const jaw = ss(-v.y, -.1, .9); v.set(v.x * (1 - jaw * .13), v.y * 1.1, v.z * (1 - jaw * .04) + (v.z > 0 ? jaw * .05 : 0)); return v.multiplyScalar(r); };

export class Muneco {
  constructor() {
    const G = this.group = new THREE.Group(); this.hips = new THREE.Group(); this.hips.position.y = .8; G.add(this.hips); this.torso = new THREE.Group(); this.hips.add(this.torso);
    this.#legs(); this.#body(); this.#head(); this.#arms(); this.t = 0; this.pose = structuredClone(POSES.cruzado); this.apply(); this.#compact();
  }
  // Une las piezas que no se mueven entre sí: de más de cien dibujos a unas decenas
  #compact() {
    const live = new Set([...this.arms.flatMap((A) => [A.up, A.lo, A.el, A.sl, A.cap, A.hand, A.watch]), this.mouth, ...this.eyes, ...this.lids, ...this.brows, this.headG, ...this.legs].filter(Boolean)); this.group.updateMatrixWorld(true);
    for (const root of [this.torso, this.headG, ...this.legs]) {
      const by = new Map(), inv = root.matrixWorld.clone().invert(), walk = (o) => { for (const c of [...o.children]) { if (live.has(c)) continue; if (c.isMesh && !c.isInstancedMesh && !c.children.length) { const k = c.material; by.has(k) ? by.get(k).push(c) : by.set(k, [c]); } walk(c); } }; walk(root);
      for (const [m, L] of by) { if (L.length < 2) continue; const G = L.map((c) => { let g = c.geometry.clone(); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g.applyMatrix4(inv.clone().multiply(c.matrixWorld)); }), x = new THREE.Mesh(mergeGeometries(G), m); x.castShadow = L[0].castShadow; x.receiveShadow = true; for (const c of L) c.removeFromParent(); root.add(x); }
    }
  }
  #legs() {
    const jean = M('#ffffff', .9, { map: denim(), bumpMap: cloth(60, .16), bumpScale: 6 }); this.legs = [];
    for (const s of [1, -1]) {
      const L = new THREE.Group(); this.hips.add(L); L.position.set(.105 * s, .03, 0);
      const pr = [[.135, 0], [.138, -.1], [.128, -.26], [.115, -.4], [.121, -.54], [.139, -.66], [.143, -.69], [.12, -.692]].map(([r, y]) => new THREE.Vector2(r, y)), g = new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(48), 36), a = g.attributes.position;
      for (let i = 0; i < a.count; i++) { const y = a.getY(i), w = Math.sin(y * 48 + a.getX(i) * 14) * .0045 * ss(-y, .35, .69) + Math.sin(y * 70 + a.getZ(i) * 20) * .002; a.setX(i, a.getX(i) * (1 + w * 6)); a.setZ(i, a.getZ(i) * (1 + w * 7)); } g.computeVertexNormals(); mesh(g, jean, L);
      const B = new THREE.Group(); L.add(B); B.position.set(0, -.715, .045); ball(B, mat.boot, .1, V(0, -.012, .085), [.96, .68, 1.2]); ball(B, mat.boot, .1, V(0, .02, -.03), [.92, .95, 1.05]); const mid = mesh(new THREE.CapsuleGeometry(.082, .1, 8, 24), mat.boot, B); mid.rotation.x = 1.25; mid.position.set(0, .012, .04); const so = mesh(new THREE.CapsuleGeometry(.098, .13, 6, 24), mat.sole, B); so.rotation.x = Math.PI / 2; so.scale.set(1, 1, .26); so.position.set(0, -.066, .02);
      for (let k = 0; k < 3; k++) tube(B, mat.sole, [V(-.045, .068 - k * .004, .045 + k * .03), V(0, .083 - k * .008, .05 + k * .03), V(.045, .068 - k * .004, .045 + k * .03)], .006, false, 10);
      this.legs.push(L);
    }
    ball(this.hips, jean, .17, V(0, .03, 0), [1.42, .7, .95]);
  }
  #body() {
    const pr = [[.0, -.075], [.2, -.078], [.232, -.07], [.236, -.02], [.226, .1], [.222, .24], [.224, .36], [.205, .45], [.15, .505], [.09, .528], [.075, .53]].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(70), 72), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), th = Math.atan2(x, z), f = Math.sin(th * 7 + y * 9) * .005 * ss(-y, -.25, .07) + Math.sin(th * 3 + y * 22) * .003; a.setX(i, x * (1.12 + f * 4)); a.setZ(i, z * (.78 + f * 4)); } g.computeVertexNormals();
    const t = this.tee = mesh(g, mat.tee, this.torso); t.updateMatrixWorld(true);
    const col = mesh(new THREE.TorusGeometry(.088, .013, 12, 40), mat.tee, this.torso); col.rotation.x = Math.PI / 2 - .12; col.position.set(0, .525, .004); col.scale.set(1.08, .95, 1);
    const inv = new THREE.Mesh(g); inv.updateMatrixWorld(true); const dm = new THREE.MeshPhysicalMaterial({ map: crosses(), transparent: true, polygonOffset: true, polygonOffsetFactor: -6, roughness: .6 }); mesh(new DecalGeometry(inv, V(.115, .335, .17), new THREE.Euler(0, .32, 0), V(.15, .15, .2)), dm, this.torso).castShadow = false;
    const neck = mesh(new THREE.CylinderGeometry(.068, .082, .2, 28), mat.skin, this.torso); neck.position.set(0, .575, 0);
    // Cadena: eslabones sobre el pecho
    const rc = new THREE.Raycaster(), on = (x, y, z) => { rc.set(V(x * 1.0, y, 1), V(0, 0, -1)); const h = rc.intersectObject(t)[0]; return V(x, y, h && z > .05 ? h.point.z + .007 : z); }; const c = new THREE.CatmullRomCurve3([V(-.092, .54, -.02), on(-.098, .5, .08), on(-.082, .455, .1), on(-.05, .405, .1), on(0, .378, .1), on(.05, .405, .1), on(.082, .455, .1), on(.098, .5, .08), V(.092, .54, -.02)]); for (let i = 0; i <= 54; i++) { const k = mesh(new THREE.TorusGeometry(.0078, .0031, 6, 12), mat.silver, this.torso); k.position.copy(c.getPointAt(i / 54)); k.lookAt(k.position.clone().add(c.getTangentAt(i / 54))); k.rotateY(Math.PI / 2); k.rotateX(i % 2 ? .9 : -.5); }
  }
  #head() {
    const H = this.headG = new THREE.Group(); H.position.set(0, .835, .012); this.torso.add(H); const R = .235;
    { const g = new THREE.SphereGeometry(1, 72, 54), a = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < a.count; i++) { head(v.fromBufferAttribute(a, i), R); a.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); mesh(g, mat.skin, H); }
    for (const s of [1, -1]) { ball(H, mat.skin, .05, V(.232 * s, -.02, -.01), [.5, 1.05, .8]); ball(H, mat.lip, .026, V(.249 * s, -.02, .003), [.35, 1, .7]); }
    ball(H, mat.silver, .009, V(.252, -.07, .012)); // arete
    ball(H, mat.skin, .034, V(0, -.035, .246), [.95, .85, .95]); ball(H, mat.skin, .021, V(.024, -.043, .236), [1, .8, 1]); ball(H, mat.skin, .021, V(-.024, -.043, .236), [1, .8, 1]); tube(H, mat.skin, [V(0, .045, .222), V(0, .0, .238), V(0, -.035, .248)], .018, false, 14);
    // Barba: patilla, mejilla baja, bigote y mentón, con hueco para la boca
    shell(R, (x, y, z) => { const th = Math.abs(Math.atan2(x, z)), cut = .5 - th * .2 + Math.max(0, .5 - th) * -.12, low = ss(-y, cut, cut + .09), back = 1 - ss(th, 1.45, 1.62), side = ss(th, 1.2, 1.32) * (1 - ss(th, 1.42, 1.55)) * ss(-y, -.2, -.05), mo = 1 - ss(Math.hypot(x / .27, (y + .43) / .1), .75, 1.05); return Math.max(low * back, side) * (1 - mo * .98); }, .058, mat.beard, H);
    for (const s of [1, -1]) { const b = tube(H, mat.beard, [V(.004 * s, -.075, .243), V(.035 * s, -.077, .238), V(.07 * s, -.1, .218), V(.08 * s, -.13, .203)], .0155, false, 18); b.scale.z = 1; }
    // Boca que se puede abrir
    this.mouth = new THREE.Group(); this.mouth.position.set(0, -.112, .231); H.add(this.mouth); this.inner = ball(this.mouth, mat.mouth, .034, V(0, 0, -.004), [1.15, .1, .35]); this.teeth = ball(this.mouth, mat.tooth, .028, V(0, .008, .0), [1.05, .1, .35]);
    this.smile = tube(this.mouth, mat.lip, [V(-.046, .012, -.006), V(-.02, -.005, .007), V(.012, -.006, .008), V(.05, .02, -.008)], .0075, false, 20);
    // Ojos, párpados y cejas
    this.eyes = []; this.lids = []; this.brows = [];
    for (const s of [1, -1]) {
      const E = new THREE.Group(); E.position.set(.083 * s, .03, .207); E.rotation.y = .2 * s; H.add(E); ball(E, mat.white, .042, V(0, 0, 0), [1.1, .92, .6]); const P = new THREE.Group(); E.add(P); ball(P, mat.iris, .0235, V(0, 0, .018), [1, 1, .5]); ball(P, mat.black, .0135, V(0, 0, .0245), [1, 1, .5]); ball(P, new THREE.MeshBasicMaterial({ color: '#fff' }), .0048, V(.007, .009, .031)); this.eyes.push(P);
      const lid = mesh(new THREE.SphereGeometry(.0455, 28, 14, 0, 6.284, 0, Math.PI / 2), mat.skin, E); lid.scale.set(1.12, .97, .7); lid.rotation.x = -.55; this.lids.push(lid);
      const br = tube(H, mat.hair, [V(.032 * s, .092, .234), V(.078 * s, .107, .224), V(.128 * s, .093, .195)], .0105, false, 18); this.brows.push(br);
      // Gafas doradas de doble puente
      const fr = []; for (let k = 0; k < 40; k++) { const t = k / 40 * Math.PI * 2, n = 3.1, c = Math.cos(t), q = Math.sin(t), X = Math.sign(c) * Math.abs(c) ** (2 / n) * .068, Y = Math.sign(q) * Math.abs(q) ** (2 / n) * .057, d = Y < 0 ? 1 - Y * -1.2 * (c * s < 0 ? 1 : .2) : 1; fr.push(V(.087 * s + X * d, .022 + Y, .262 - Math.abs(.087 * s + X) ** 2 * 1.5)); }
      tube(H, mat.gold, fr, .0052, true, 90); const sh = new THREE.Shape(fr.map((p) => new THREE.Vector2(p.x, p.y))), lg = new THREE.ShapeGeometry(sh), la = lg.attributes.position; for (let i = 0; i < la.count; i++) la.setZ(i, .262 - la.getX(i) ** 2 * 1.5); lg.computeVertexNormals(); mesh(lg, mat.lens, H).castShadow = false;
      tube(H, mat.gold, [V(.154 * s, .045, .227), V(.2 * s, .046, .19), V(.238 * s, .036, .06), V(.243 * s, .02, -.02)], .0048, false, 24);
    }
    tube(H, mat.gold, [V(-.024, .064, .262), V(0, .067, .264), V(.024, .064, .262)], .0045, false, 8); tube(H, mat.gold, [V(-.021, .032, .262), V(0, .041, .266), V(.021, .032, .262)], .0045, false, 8);
    // Rizos: base rapada y cientos de aros sobre la coronilla, más largos arriba
    const line = (th) => th < .85 ? .55 - th * .08 : th < 1.25 ? .48 - (th - .85) * .75 : th < 1.95 ? .18 : Math.max(-.42, .18 - (th - 1.95) * 1.1); const zone = (x, y, z) => { const th = Math.abs(Math.atan2(x, z)); return ss(y, line(th), line(th) + .09); };
    shell(R, zone, .07, mat.hair, H); const N = HQ ? 620 : 430, v = V(0, 0, 0), rings = [[.026, .0098], [.021, .0088], [.031, .0105]].map(([a, b]) => new THREE.TorusGeometry(HQ ? a : a * 1.18, HQ ? b : b * 1.15, HQ ? 6 : 4, HQ ? 12 : 8)), I = rings.map((g) => { const m = new THREE.InstancedMesh(g, mat.hair, N); m.count = 0; m.castShadow = true; H.add(m); return m; }), D = new THREE.Object3D();
    for (let i = 0; i < N * 1.9 && I.every((m) => m.count < N); i++) { const y = 1 - i / (N * 1.9) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.39996; v.set(Math.cos(th) * r, y, Math.sin(th) * r); const k = zone(v.x, v.y, v.z); if (k < .45) continue; const top = ss(v.y, .3, .85), up = 1.03 + rnd(0, .035) + top * rnd(.06, .27) * (1 + .25 * Math.sin(th * 3)); head(v, R).multiplyScalar(up); D.position.copy(v); D.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); D.scale.setScalar(rnd(.7, .95) + top * .32); D.updateMatrix(); const m = I[i % 3]; m.setMatrixAt(m.count++, D.matrix); }
  }
  #arms() {
    this.arms = [1, -1].map((s) => {
      const A = { s, up: mesh(new THREE.CylinderGeometry(.043, .051, 1, 24), mat.skin, this.torso), lo: mesh(new THREE.CylinderGeometry(.0335, .045, 1, 24), mat.skin, this.torso), el: ball(this.torso, mat.skin, .045, V(0, 0, 0)), sl: null, hand: new THREE.Group(), f: [] };
      const pr = [[.055, 0], [.092, .012], [.094, .05], [.09, .13], [.084, .2], [.083, .24], [.074, .242]].map(([r, y]) => new THREE.Vector2(r, y)), g = new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(30), 32); A.sl = mesh(g, mat.tee, this.torso); mat.tee.side = THREE.DoubleSide; A.cap = ball(this.torso, mat.tee, .087, V(0, 0, 0), [1, .95, .92]);
      const H = A.hand; this.torso.add(H); ball(H, mat.skin, .036, V(0, 0, 0), [1, .9, .8]); ball(H, mat.skin, .046, V(0, .048, 0), [.95, 1.08, .52]); // la mano apunta a +Y, palma a +Z
      for (let k = 0; k < 5; k++) { const th = k === 4, F = new THREE.Group(), K = new THREE.Group(), ln = th ? .036 : [.043, .049, .046, .037][k], r = th ? .0135 : .0118; H.add(F); F.position.set(th ? -.037 * s : (k - 1.5) * -.0225 * -s * -1, th ? .032 : .088 - Math.abs(k - 1.2) * .004, th ? .006 : 0); const a = mesh(new THREE.CapsuleGeometry(r, ln, 5, 12), mat.skin, F); a.position.y = ln / 2; F.add(K); K.position.y = ln + .004; const b = mesh(new THREE.CapsuleGeometry(r * .95, ln * .8, 5, 12), mat.skin, K); b.position.y = ln * .42; A.f.push([F, K]); }
      if (s === 1) { const w = A.watch = new THREE.Group(); this.torso.add(w); const band = mesh(new THREE.TorusGeometry(.039, .0085, 10, 32), mat.silver, w); band.rotation.x = Math.PI / 2; band.scale.set(1, .92, 2.0); const d = mesh(new THREE.CylinderGeometry(.03, .032, .014, 32), mat.silver, w); d.rotation.x = Math.PI / 2; d.position.z = -.043; const f = mesh(new THREE.CylinderGeometry(.024, .024, .003, 32), mat.dial, w); f.rotation.x = Math.PI / 2; f.position.z = -.0515; for (const [l, r] of [[.018, .6], [.012, -1.2]]) { const n = mesh(new THREE.BoxGeometry(.003, l, .002), mat.black, w); n.position.set(Math.sin(r) * l / 2, Math.cos(r) * l / 2, -.0535); n.rotation.z = -r; } }
      return A;
    });
  }
  // Coloca huesos según la pose actual
  apply() {
    const P = this.pose, Y = V(0, 1, 0), q = new THREE.Quaternion(), put = (m, a, b) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); m.scale.y = l; };
    this.arms.forEach((A, i) => {
      const p = P.arms[i], s = A.s, S = V(.222 * s, .425, 0), W = V(...p.w), pole = V(...p.e), U = .235, L = .225; let d = W.clone().sub(S), l = Math.min(d.length(), U + L - .004); d.normalize(); W.copy(S).addScaledVector(d, l); const a = (U * U - L * L + l * l) / (2 * l), h = Math.sqrt(Math.max(0, U * U - a * a)), n = pole.addScaledVector(d, -pole.dot(d)).normalize(), E = S.clone().addScaledVector(d, a).addScaledVector(n, h);
      put(A.up, S, E); put(A.lo, E, W); A.up.rotateX(Math.PI); A.lo.rotateX(0); A.el.position.copy(E); const dir = E.clone().sub(S).normalize(); A.sl.position.copy(S); A.sl.quaternion.setFromUnitVectors(Y, dir); A.cap.position.copy(S).addScaledVector(dir, .012);
      const u = V(...p.d).normalize(), z = V(...p.n); z.addScaledVector(u, -z.dot(u)).normalize(); const x = u.clone().cross(z); A.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, u, z)); A.hand.position.copy(W).addScaledVector(u, .012);
      A.f.forEach(([F, K], k) => { const c = p.f[k]; if (k === 4) { F.rotation.set(c * .7, 0, (.75 - c * .5) * s); K.rotation.set(c * .8, 0, -.1 * s); } else { F.rotation.set(c * 1.5, 0, (k - 1.5) * -.07 * (1 - c) * -s * -1 * (p.sp ?? 1)); K.rotation.x = c * 1.65; } });
      if (A.watch) { const f = W.clone().sub(E).normalize(); A.watch.position.copy(W).addScaledVector(f, -.045); const zz = z.clone().addScaledVector(f, -z.dot(f)).normalize(); A.watch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.clone().cross(zz), f, zz)); }
    });
    const H = P.head; this.headG.rotation.set(H[0], H[1], H[2]); this.torso.rotation.set(...P.torso); this.hips.position.set(P.hip[0], .8 + P.hip[1], 0); this.hips.rotation.y = P.hip[2] ?? 0; this.legs.forEach((L, i) => L.rotation.set(P.legs[i][0], P.legs[i][1], P.legs[i][2]));
    for (const e of this.eyes) { e.position.set(P.look[0] * .014, P.look[1] * .011, 0); } const o = P.open; this.inner.scale.set(1.15, .1 + o * .75, .35); this.teeth.scale.set(1.05, .1 + o * .3, .35); this.teeth.position.y = .006 + o * .014; this.inner.visible = this.teeth.visible = o > .04; this.smile.scale.set(1 + P.grin * .25, 1 + P.grin * 1.3, 1); this.smile.visible = o < .25; this.brows.forEach((b, i) => { b.position.y = P.brow[i] * .02; });
    this.lids.forEach((l) => { l.rotation.x = -.62 + (P.lid ?? 0) + (P.blink ?? 0) * 1.45; });
  }
  // Mezcla dos poses y añade vida: respiración, parpadeo y vaivén
  animate(a, b, k, t) {
    const L = (x, y) => Array.isArray(x) ? x.map((v, i) => L(v, y[i])) : typeof x === 'object' ? Object.fromEntries(Object.keys(x).map((q) => [q, L(x[q], y[q] ?? x[q])])) : x + (y - x) * k; const p = L({ lid: 0, ...POSES[a] }, { lid: 0, ...POSES[b] });
    const br = Math.sin(t * 2.1); p.arms.forEach((m) => { m.w[1] += br * .003; }); p.head[0] += br * .012; p.head[2] += Math.sin(t * 1.3) * .018; p.torso[2] += Math.sin(t * 1.3) * .01; const c = (t + 1.1) % 2.9; p.blink = c < .15 ? Math.sin(c / .15 * Math.PI) : 0; this.pose = p; this.apply();
  }
}
const base = { head: [0, 0, 0], torso: [0, 0, 0], hip: [0, 0, 0], legs: [[0, .12, .07], [0, -.12, -.07]], look: [0, 0], open: 0, grin: 0, brow: [0, 0] };
const fist = [.95, .95, .95, .95, .9], flat = [.08, .06, .08, .12, .15];
export const POSES = {
  nooo: { ...base, head: [-.16, .05, .1], look: [0, .2], brow: [1, 1], open: .35, torso: [-.05, .06, 0], arms: [{ w: [.235, .6, .1], e: [1, .15, .1], d: [-.8, .5, -.1], n: [-.7, -.4, -.4], f: [.25, .2, .2, .25, .3] }, { w: [-.235, .6, .1], e: [-1, .15, .1], d: [.8, .5, -.1], n: [.7, -.4, -.4], f: [.25, .2, .2, .25, .3] }] },
  duro: { ...base, lid: .5, head: [.07, -.12, .06], look: [.15, .1], brow: [-.55, .25], grin: .45, arms: [{ w: [-.1, .255, .235], e: [1, -.9, .5], d: [-1, .12, -.12], n: [0, .1, -1], f: [.2, .18, .2, .25, .3] }, { w: [.095, .215, .275], e: [-1, -.9, .5], d: [1, .25, -.25], n: [0, .1, -1], f: [.2, .18, .2, .25, .2] }] },
  suelto: { ...base, lid: .5, head: [.1, .1, -.04], brow: [-.5, -.3], grin: .3, legs: [[0, .15, .12], [0, -.15, -.12]], arms: [{ w: [.33, -.03, .05], e: [1, .1, -.8], d: [.1, -1, .12], n: [-1, 0, .1], f: [.45, .5, .55, .6, .4] }, { w: [-.33, -.03, .05], e: [-1, .1, -.8], d: [-.1, -1, .12], n: [1, 0, .1], f: [.45, .5, .55, .6, .4] }] },
  cruzado: { ...base, head: [-.05, 0, .03], brow: [.1, .5], arms: [{ w: [-.1, .255, .235], e: [1, -.9, .5], d: [-1, .12, -.12], n: [0, .1, -1], f: [.2, .18, .2, .25, .3] }, { w: [.095, .215, .275], e: [-1, -.9, .5], d: [1, .25, -.25], n: [0, .1, -1], f: [.2, .18, .2, .25, .2] }] },
  rombo: { ...base, head: [-.04, .28, -.06], look: [.6, .4], open: .35, brow: [.5, .3], torso: [0, .04, 0], arms: [{ w: [.11, .1, .27], e: [1, -.6, -.1], d: [-.85, -.1, .5], n: [-.4, .1, -.9], f: [.12, .1, .12, .16, .1], sp: 1.6 }, { w: [-.11, .1, .27], e: [-1, -.6, -.1], d: [.85, -.1, .5], n: [.4, .1, -.9], f: [.12, .1, .12, .16, .1], sp: 1.6 }] },
  senala: { ...base, head: [-.02, -.05, .08], open: .75, grin: 1, brow: [.8, .6], torso: [.03, -.18, 0], arms: [{ w: [.27, .02, .1], e: [1, -.2, -.8], d: [-.5, -.8, .4], n: [-.6, 0, -.8], f: fist }, { w: [-.1, .37, .43], e: [-1, -.7, 0], d: [.12, .1, 1], n: [0, -1, .1], f: [0, .95, .95, .95, .5] }] },
  pulgar: { ...base, head: [-.03, .1, -.08], open: .6, grin: 1, brow: [.4, .7], torso: [0, .1, 0], arms: [{ w: [.2, .3, .33], e: [1, -.8, -.2], d: [-.55, .15, .8], n: [-.85, 0, -.5], f: [.95, .95, .95, .95, -.35] }, { w: [-.27, .02, .1], e: [-1, -.2, -.8], d: [.5, -.8, .4], n: [.6, 0, -.8], f: fist }] },
  tanquea: { ...base, head: [.04, .42, .05], look: [.5, .1], open: .3, grin: 1, brow: [.5, .6], torso: [.06, -.08, 0], arms: [{ w: [.27, .02, .1], e: [1, -.2, -.8], d: [-.5, -.8, .4], n: [-.6, 0, -.8], f: fist }, { w: [-.12, .13, .4], e: [-1, -.5, -.2], d: [.1, -.12, 1], n: [.9, .1, 0], f: [.8, .8, .8, .8, .5] }] },
  listo: { ...base, head: [-.03, .3, .06], look: [.4, .1], open: .6, grin: 1, brow: [.8, .8], torso: [.03, -.05, 0], arms: [{ w: [.2, .3, .33], e: [1, -.8, -.2], d: [-.55, .15, .8], n: [-.85, 0, -.5], f: [.95, .95, .95, .95, -.35] }, { w: [-.12, .13, .4], e: [-1, -.5, -.2], d: [.1, -.12, 1], n: [.9, .1, 0], f: [.8, .8, .8, .8, .5] }] },
  presenta: { ...base, head: [-.02, .3, .05], look: [.4, 0], open: .5, grin: .8, brow: [.6, .5], torso: [0, .12, 0], arms: [{ w: [.47, .36, .16], e: [.3, -1, -.3], d: [.8, .45, .3], n: [-.1, .7, .7], f: flat }, { w: [-.27, .02, .1], e: [-1, -.2, -.8], d: [.5, -.8, .4], n: [.6, 0, -.8], f: fist }] },
};
