// Acabado de los autos: encuentra carrocería, vidrios, llantas y rines en cualquier modelo y les da materiales reales.
import * as THREE from 'three';

const lum = (c) => c.r * .3 + c.g * .59 + c.b * .11;
export function finish(root, full = true) {
  root.updateMatrixWorld(true); const body = [], wheels = []; for (const n of root.children) (n.name.startsWith('wheel_') ? wheels : body).push(n);
  const ray = new THREE.Raycaster(), hits = new Map(); let total = 0;
  const shoot = (o, d) => { ray.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); const h = ray.intersectObjects(body, true).find((q) => !q.object.material.transparent); if (h) { total++; hits.set(h.object.material, (hits.get(h.object.material) ?? 0) + 1); } };
  for (const z of [-1.75, -1.35, -.7, -.3, .1, .5, .8, 1.35, 1.75]) { for (const s of [-1, 1]) for (const y of [.5, .68, .8]) shoot([s * 3, y, z], [-s, 0, 0]); for (const x of [-.6, -.2, .2, .6]) shoot([x, 3, z], [0, -1, 0]); }
  const trim = /plast|trim|carb|rubber|glass|tire|tyre|interior|chrom|light|lamp|grill/i, order = [...hits].sort((a, b) => b[1] - a[1]), paint = new Set(); for (const [m, n] of order) if (n > total * .14 && !(trim.test(m.name) && !/S_(chrome|trim)/.test(m.name) && !m.map)) paint.add(m); if (!paint.size && order[0]) paint.add(order[0][0]);
  // Llantas: lo que toca el rayo cerca del borde de cada rueda
  const tyre = new Set(), rim = new Set(); for (const w of wheels) { const { r, c } = w.userData, s = Math.sign(c[0]) || 1; for (const [k, set] of [[.93, tyre], [.87, tyre], [.55, rim], [.4, rim]]) for (let a = 0; a < 6; a++) { const t = a * 1.047 + .3; ray.set(new THREE.Vector3(s * 3, c[1] + Math.sin(t) * r * k, c[2] + Math.cos(t) * r * k), new THREE.Vector3(-s, 0, 0)); const h = ray.intersectObject(w, true)[0]; if (h) set.add(h.object.material); } } for (const m of tyre) if (!(m.map || lum(m.color) < .06)) tyre.delete(m); for (const m of tyre) rim.delete(m);
  const std = (m, f) => { const n = m.clone(); f(n); return n; }, cache = [new Map(), new Map()];
  const lacquer = (m) => { if (!full) return std(m, (n) => { if (n.metalness > .6) n.metalness = .6; n.roughness = Math.min(n.roughness, .32); n.envMapIntensity = 1.2; }); const n = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(n, m); n.defines = { STANDARD: '', PHYSICAL: '' }; const dark = !m.map && lum(m.color) < .02; n.metalness = m.map ? Math.min(m.metalness, .35) : dark ? .2 : .5; n.metalnessMap = null; n.roughness = dark ? .3 : .42; n.roughnessMap = null; n.clearcoat = 1; n.clearcoatRoughness = .035; n.envMapIntensity = 1.15; n.userData.paint = true;
    // Escamas metálicas que brillan de cerca
    n.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=(modelMatrix*vec4(position,1.)).xyz*mat3(modelMatrix);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;\nfloat fh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 fp=floor(vOp*420.);float fk=smoothstep(9.,2.,length(vViewPosition))*.07;normal=normalize(normal+(vec3(fh(fp),fh(fp+7.),fh(fp+13.))-.5)*fk);}'); }; n.customProgramCacheKey = () => 'laca'; return n; };
  const conv = (m, wheel) => { const C = cache[wheel ? 1 : 0]; if (C.has(m)) return C.get(m); let n;
    if (m.transparent) n = std(m, (g) => { g.depthWrite = false; const lamp = /head|brake|light|lamp|lens|tail|signal|decal|G_/i.test(m.name); if (!lamp && (!m.map && lum(m.color) < .5 || /window/i.test(m.name))) { g.map = null; g.color.set('#0b1013'); g.opacity = Math.min(.82, Math.max(.5, m.opacity)); g.metalness = 0; g.roughness = .02; g.envMapIntensity = 1.7; } else { g.roughness = Math.min(g.roughness, .12); g.metalness = Math.min(g.metalness, .3); g.envMapIntensity = 1.4; } });
    else if (wheel && tyre.has(m)) n = std(m, (g) => { g.side = THREE.FrontSide; g.metalness = 0; g.metalnessMap = null; g.roughness = .86; g.envMapIntensity = .55; if (!m.map) g.color.set('#141517'); });
    else if (wheel && rim.has(m)) n = std(m, (g) => { if (!m.map && !m.metalnessMap) { if (lum(m.color) > .04) { g.metalness = Math.max(m.metalness, .85); g.roughness = Math.min(Math.max(m.roughness, .16), .3); } else g.roughness = Math.min(m.roughness, .35); } g.envMapIntensity = 1.25; });
    else if (!wheel && paint.has(m)) n = lacquer(m);
    // Lo demás: evita metales negros sin brillo y plásticos como espejo
    else n = std(m, (g) => { if (!m.map && !m.metalnessMap && lum(m.color) < .03) { g.metalness = Math.min(m.metalness, .15); g.roughness = Math.max(m.roughness, .48); if (lum(g.color) < .006) g.color.setScalar(.012); } else if (m.roughness < .06 && m.metalness < .5) g.roughness = .22; });
    C.set(m, n); return n; };
  for (const [set, w] of [[body, 0], [wheels, 1]]) for (const o of set) o.traverse((m) => { if (m.isMesh) m.material = conv(m.material, w); });
  return { paint: [...paint].map((m) => m.name), tyre: [...tyre].map((m) => m.name) };
}
