// Convierte un GLB de auto en una versión lista para el juego:
// metros, frente = +Z, suelo = y0, ruedas separadas (wheel_FL/FR/RL/RR), geometría oculta eliminada.
// Uso: node tools/prep-car.mjs entrada.glb salida.glb '{"length":4.6,"fwd":1,"tris":80000}'
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough, dequantize, weld, simplifyPrimitive, prune, dedup, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import draco3d from 'draco3dgltf';

const [, , src, dst, optJson = '{}'] = process.argv;
const o = { length: 4.6, fwd: 1, tris: 80000, tex: 1024, calipers: /caliper/i, ...JSON.parse(optJson) };
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(src);
// Autos CAD: colores planos en spec/gloss con valores sRGB sin linealizar. metalRough() los dejaría blancos.
const flat = new Map();
for (const m of doc.getRoot().listMaterials()) {
  const e = m.getExtension('KHR_materials_pbrSpecularGlossiness');
  if (!e || e.getDiffuseTexture() || e.getSpecularGlossinessTexture()) continue;
  const d = e.getDiffuseFactor(), sp = e.getSpecularFactor(), metal = Math.max(d[0], d[1], d[2]) < 0.03 && Math.max(...sp) > 0.05;
  const lin = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  flat.set(m, { c: [...(metal ? sp : d.slice(0, 3)).map(lin), d[3]], m: metal ? 0.35 : 0, r: Math.max(0.28, 1 - e.getGlossinessFactor() * 0.75) });
}
await doc.transform(metalRough(), dequantize());
const root = doc.getRoot();
root.listExtensionsUsed().filter((e) => e.extensionName === 'KHR_draco_mesh_compression').forEach((e) => e.dispose());
for (const [m, v] of flat) m.setBaseColorTexture(null).setMetallicRoughnessTexture(null).setBaseColorFactor(v.c).setMetallicFactor(v.m).setRoughnessFactor(v.r).setEmissiveFactor([0, 0, 0]).setExtension('KHR_materials_ior', null).setDoubleSided(true);

// 1. Hornear todo a espacio mundo, una sopa de triángulos por material
const groups = new Map();
const applyM = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
const invT = (m) => { // cofactores = inversa transpuesta (salvo escala), correcta también con espejos
  const [a, b, c, , d, e, f, , g, h, i] = m;
  return [e * i - f * h, f * g - d * i, d * h - e * g, 0, c * h - b * i, a * i - c * g, b * g - a * h, 0, b * f - c * e, c * d - a * f, a * e - b * d, 0, 0, 0, 0, 1];
};
root.listScenes()[0].traverse((node) => {
  const mesh = node.getMesh(); if (!mesh) return;
  const M = node.getWorldMatrix();
  const det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]);
  const N = invT(M);
  for (const p of mesh.listPrimitives()) {
    if (p.getMode() !== 4) continue;
    const mat = p.getMaterial();
    if (!groups.has(mat)) groups.set(mat, { P: [], N: [], U: [], C: [], hasC: false });
    const g = groups.get(mat);
    const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), col = p.getAttribute('COLOR_0'), idx = p.getIndices();
    if (col) g.hasC = true;
    const n = idx ? idx.getCount() : pos.getCount(), v = [], w = [], t = [], c = [];
    for (let k = 0; k + 2 < n; k += 3) for (const q of det < 0 ? [0, 2, 1] : [0, 1, 2]) {
      const i = idx ? idx.getScalar(k + q) : k + q;
      pos.getElement(i, v); g.P.push(...applyM(M, v[0], v[1], v[2], 1));
      if (nor) { nor.getElement(i, w); const s = det < 0 ? -1 : 1, r = applyM(N, w[0] * s, w[1] * s, w[2] * s, 0), l = Math.hypot(...r) || 1; g.N.push(r[0] / l, r[1] / l, r[2] / l); } else g.N.push(0, 1, 0);
      if (uv) { uv.getElement(i, t); g.U.push(t[0], t[1]); } else g.U.push(0, 0);
      if (col) { col.getElement(i, c); g.C.push(c[0], c[1], c[2], c[3] ?? 1); } else g.C.push(1, 1, 1, 1);
    }
  }
});

// 2. Normalizar escala, orientación y origen
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (const g of groups.values()) for (let i = 0; i < g.P.length; i++) { const a = i % 3; mn[a] = Math.min(mn[a], g.P[i]); mx[a] = Math.max(mx[a], g.P[i]); }
const sc = o.length / (mx[2] - mn[2]), cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, f = o.fwd;
for (const g of groups.values()) for (let i = 0; i < g.P.length; i += 3) {
  g.P[i] = (g.P[i] - cx) * sc * f; g.P[i + 1] = (g.P[i + 1] - mn[1]) * sc; g.P[i + 2] = (g.P[i + 2] - cz) * sc * f;
  g.N[i] *= f; g.N[i + 2] *= f;
}

// Repintado por zonas: unifica tramas de carbono modeladas pieza a pieza (parpadean de lejos)
for (const { box, to, from } of o.paint ?? []) {
  const dstMat = [...groups.keys()].find((m) => m?.getName() === to), D = groups.get(dstMat);
  for (const [mat, g] of groups) {
    if (mat === dstMat || !from.includes(mat?.getName())) continue;
    const out = { P: [], N: [], U: [], C: [], hasC: g.hasC }, nT = g.P.length / 9;
    for (let t = 0; t < nT; t++) {
      const c = [0, 1, 2].map((a) => (g.P[t * 9 + a] + g.P[t * 9 + 3 + a] + g.P[t * 9 + 6 + a]) / 3); c[0] = Math.abs(c[0]);
      const T = c.every((v, a) => v > box[0][a] && v < box[1][a]) ? D : out;
      for (let j = 0; j < 9; j++) { T.P.push(g.P[t * 9 + j]); T.N.push(g.N[t * 9 + j]); }
      for (let j = 0; j < 6; j++) T.U.push(g.U[t * 6 + j]);
      for (let j = 0; j < 12; j++) T.C.push(g.C[t * 12 + j]);
    }
    groups.set(mat, out);
  }
}

// 3. Componentes conexas por material
const comps = [];
for (const [mat, g] of groups) {
  const nT = g.P.length / 9, ids = new Map(), par = [];
  const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const vid = new Int32Array(nT * 3);
  for (let i = 0; i < nT * 3; i++) {
    const k = `${Math.round(g.P[i * 3] * 4000)},${Math.round(g.P[i * 3 + 1] * 4000)},${Math.round(g.P[i * 3 + 2] * 4000)}`;
    let q = ids.get(k); if (q === undefined) { q = par.length; ids.set(k, q); par.push(q); } vid[i] = q;
  }
  for (let t = 0; t < nT; t++) { const a = find(vid[t * 3]); par[find(vid[t * 3 + 1])] = a; par[find(vid[t * 3 + 2])] = a; }
  const by = new Map();
  for (let t = 0; t < nT; t++) {
    const r = find(vid[t * 3]);
    let c = by.get(r); if (!c) by.set(r, c = { mat, g, tris: [], mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9] });
    c.tris.push(t);
    for (let j = 0; j < 9; j++) { const a = j % 3, x = g.P[t * 9 + j]; if (x < c.mn[a]) c.mn[a] = x; if (x > c.mx[a]) c.mx[a] = x; }
  }
  comps.push(...by.values());
}

// 4. Detectar llantas: componentes casi circulares apoyadas en el suelo, una por cuadrante
const wheels = {};
for (const q of ['FL', 'FR', 'RL', 'RR']) {
  const front = q[0] === 'F', left = q[1] === 'L';
  let best = null;
  for (const c of comps) {
    const dy = c.mx[1] - c.mn[1], dz = c.mx[2] - c.mn[2], x = (c.mn[0] + c.mx[0]) / 2, z = (c.mn[2] + c.mx[2]) / 2;
    if (dy < 0.45 || dy > 0.85 || Math.abs(dy - dz) > 0.09 * dy || c.mn[1] > 0.14 || c.mx[0] - c.mn[0] > 0.5) continue;
    if (front !== z > 0 || left !== x > 0 || Math.abs(x) < 0.45) continue;
    if (!best || dy > best.r * 2) best = { r: dy / 2, y: (c.mn[1] + c.mx[1]) / 2, z, x0: c.mn[0], x1: c.mx[0] };
  }
  if (!best && o.wheels) { const w = o.wheels[front ? 'F' : 'R'], s = left ? 1 : -1; best = { r: w.r, y: w.y, z: w.z, x0: left ? w.x0 : -w.x1, x1: left ? w.x1 : -w.x0 }; }
  if (!best) { console.error('SIN RUEDA', q, src); process.exit(1); }
  best.x = (best.x0 + best.x1) / 2; wheels[q] = best;
}
console.log(src.split('/').pop(), Object.entries(wheels).map(([k, w]) => `${k} r${w.r.toFixed(3)} x${w.x.toFixed(2)}[${w.x0.toFixed(2)},${w.x1.toFixed(2)}] y${w.y.toFixed(2)} z${w.z.toFixed(2)}`).join(' | '));

const parts = { body: [], FL: [], FR: [], RL: [], RR: [] };
for (const c of comps) {
  let dest = 'body';
  if (o.wheels) { // malla única soldada: se corta por cilindro, triángulo a triángulo
    c.mat?.setDoubleSided(true);
    for (const t of c.tris) {
      const p = c.g.P, b = t * 9, X = (p[b] + p[b + 3] + p[b + 6]) / 3, Y = (p[b + 1] + p[b + 4] + p[b + 7]) / 3, Z = (p[b + 2] + p[b + 5] + p[b + 8]) / 3;
      const hit = Object.entries(wheels).find(([, w]) => X > w.x0 - 0.03 && X < w.x1 + 0.03 && Math.hypot(Y - w.y, Z - w.z) < w.r);
      parts[hit ? hit[0] : 'body'].push([c.g, c.mat, t]);
    }
    continue;
  }
  if (!o.calipers.test(c.mat?.getName() ?? '')) for (const [q, w] of Object.entries(wheels)) {
    if (c.mn[0] < w.x0 - 0.05 || c.mx[0] > w.x1 + 0.05) continue;
    const m = w.r * 1.03;
    if (c.mn[1] > w.y - m && c.mx[1] < w.y + m && c.mn[2] > w.z - m && c.mx[2] < w.z + m) { dest = q; break; }
  }
  for (const t of c.tris) parts[dest].push([c.g, c.mat, t]);
}

// 5. Eliminar triángulos nunca visibles (z-buffer por software desde muchas direcciones)
const dirs = [];
for (const el of [-0.12, 0.12, 0.45, 0.85, 1.25]) { const n = el > 1 ? 6 : 14; for (let i = 0; i < n; i++) { const a = (i + el) / n * 2 * Math.PI; dirs.push([Math.cos(el) * Math.cos(a), Math.sin(el), Math.cos(el) * Math.sin(a)]); } }
dirs.push([0.001, 1, 0]);
function cull(list) {
  const RES = 720, S = RES / 6, keep = new Uint8Array(list.length), Z = new Float32Array(RES * RES), T = new Float32Array(list.length * 9);
  list.forEach(([g, , t], i) => { for (let j = 0; j < 9; j++) T[i * 9 + j] = g.P[t * 9 + j]; });
  const blend = list.map(([, m]) => m && m.getAlphaMode() !== 'OPAQUE');
  const X = new Float32Array(9);
  for (const d of dirs) {
    const h = Math.hypot(d[0], d[2]), r = [d[2] / h, 0, -d[0] / h], u = [d[1] * r[2], d[2] * r[0] - d[0] * r[2], -d[1] * r[0]];
    const proj = (i) => { for (let k = 0; k < 3; k++) { const x = T[i * 9 + k * 3], y = T[i * 9 + k * 3 + 1] - 0.7, z = T[i * 9 + k * 3 + 2]; X[k * 3] = (x * r[0] + z * r[2]) * S + RES / 2; X[k * 3 + 1] = (x * u[0] + y * u[1] + z * u[2]) * S + RES / 2; X[k * 3 + 2] = x * d[0] + y * d[1] + z * d[2]; } };
    Z.fill(-1e9);
    for (let i = 0; i < list.length; i++) {
      if (blend[i]) continue; proj(i);
      const [ax, ay, az, bx, by, bz, qx, qy, qz] = X, D = (bx - ax) * (qy - ay) - (qx - ax) * (by - ay); if (Math.abs(D) < 1e-6) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, qx) - .5)), x1 = Math.min(RES - 1, Math.floor(Math.max(ax, bx, qx) - .5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, qy) - .5)), y1 = Math.min(RES - 1, Math.floor(Math.max(ay, by, qy) - .5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + .5 - ax, py = y + .5 - ay, b = (px * (qy - ay) - (qx - ax) * py) / D, c = ((bx - ax) * py - px * (by - ay)) / D;
        if (b < 0 || c < 0 || b + c > 1) continue;
        const z = az + b * (bz - az) + c * (qz - az), k = y * RES + x; if (z > Z[k]) Z[k] = z;
      }
    }
    for (let i = 0; i < list.length; i++) {
      if (keep[i]) continue; proj(i);
      for (let s = 0; s < 4; s++) {
        const m = (a) => s < 3 ? X[s * 3 + a] * .8 + (X[a] + X[3 + a] + X[6 + a]) / 15 : (X[a] + X[3 + a] + X[6 + a]) / 3;
        const x = m(0) | 0, y = m(1) | 0; if (x < 0 || y < 0 || x >= RES || y >= RES || m(2) > Z[y * RES + x] - 0.012) { keep[i] = 1; break; }
      }
    }
  }
  return list.filter((_, i) => keep[i]);
}
const before = Object.values(parts).reduce((a, p) => a + p.length, 0);
parts.body = cull(parts.body);
{ // las ruedas sólo se ocultan a sí mismas: giran y doblan
  for (const q of ['FL', 'FR', 'RL', 'RR']) parts[q] = cull(parts[q]);
}
const after = Object.values(parts).reduce((a, p) => a + p.length, 0);

// 6. Reconstruir documento
const scene = root.listScenes()[0];
root.listNodes().forEach((n) => n.dispose()); root.listMeshes().forEach((m) => m.dispose()); root.listAnimations().forEach((a) => a.dispose());
const buf = root.listBuffers()[0] ?? doc.createBuffer();
const midZ = (wheels.FL.z + wheels.RL.z) / 2;
for (const [name, list] of Object.entries(parts)) {
  const w = wheels[name], off = w ? [w.x, w.y, w.z] : [0, 0, midZ];
  const mesh = doc.createMesh(name), byMat = new Map();
  for (const e of list) { if (!byMat.has(e[1])) byMat.set(e[1], []); byMat.get(e[1]).push(e); }
  for (const [mat, es] of byMat) {
    const n = es.length * 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = es[0][0].hasC ? new Float32Array(n * 4) : null;
    es.forEach(([g, , t], i) => {
      for (let j = 0; j < 9; j++) { P[i * 9 + j] = g.P[t * 9 + j] - off[j % 3]; N[i * 9 + j] = g.N[t * 9 + j]; }
      for (let j = 0; j < 6; j++) U[i * 6 + j] = g.U[t * 6 + j];
      if (C) for (let j = 0; j < 12; j++) C[i * 12 + j] = g.C[t * 12 + j];
    });
    const acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const p = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', acc('VEC3', P)).setAttribute('NORMAL', acc('VEC3', N));
    if (mat?.getBaseColorTexture() || mat?.getNormalTexture() || mat?.getEmissiveTexture()) p.setAttribute('TEXCOORD_0', acc('VEC2', U));
    if (C) p.setAttribute('COLOR_0', acc('VEC4', C));
    mesh.addPrimitive(p);
  }
  const node = doc.createNode(w ? `wheel_${name}` : 'body').setMesh(mesh);
  if (w) node.setTranslation([w.x, w.y, w.z - midZ]).setExtras({ r: w.r, w: w.x1 - w.x0, c: [w.x, w.y, w.z - midZ] });
  scene.addChild(node);
}
// La transmisión obliga a un pase de render extra: se sustituye por transparencia simple
for (const m of root.listMaterials()) {
  if (m.getExtension('KHR_materials_transmission')) { m.setExtension('KHR_materials_transmission', null); m.setAlphaMode('BLEND'); const c = m.getBaseColorFactor(); c[3] = Math.min(c[3], 0.45); m.setBaseColorFactor(c); }
  m.setExtension('KHR_materials_specular', null);
}
await doc.transform(weld());
for (const mesh of root.listMeshes()) {
  const n = parts[mesh.getName()].length, isBody = mesh.getName() === 'body', goal = isBody ? o.tris * 0.7 : o.tris * 0.075;
  if (n > goal) for (const p of mesh.listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: goal / n, error: isBody ? o.error ?? 0.004 : 0.015 });
}
await doc.transform(prune({ keepExtras: true }), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [o.tex, o.tex], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
let final = 0; root.listMeshes().forEach((m) => m.listPrimitives().forEach((p) => final += p.getIndices().getCount() / 3));
await io.write(dst, doc);
console.log('  tris', before, '-> visibles', after, '-> final', final, '| ruedas', ['FL', 'FR', 'RL', 'RR'].map((q) => parts[q].length).join('/'));
