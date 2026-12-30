// Versión liviana de cada auto para los demás jugadores: un cuerpo con color por vértice, un vidrio y cuatro ruedas (6 dibujos en vez de ~46).
// Uso: node tools/make-lite.mjs [id …]   Lee public/models/*.glb y escribe public/lite/*.glb
import fs from 'node:fs';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { finish } from '../src/paint.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree; THREE.Mesh.prototype.raycast = acceleratedRaycast;
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), DIR = 'public/models/', OUT = 'public/lite/', BODY = 9000, GLASS = 500, WHEEL = 420; fs.mkdirSync(OUT, { recursive: true });
const lin = (v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, clamp = (v) => Math.min(1, Math.max(0, v));
// Reduce una sopa de triángulos cuidando silueta y color
function thin(P, N, C, tris) {
  const n = P.length / 3, key = new Map(), idx = new Uint32Array(n), p = [], a = []; for (let i = 0; i < n; i++) { const k = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]].map((v) => Math.round(v * 2000)).join() + '|' + [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]].map((v) => Math.round(v * 4)).join() + '|' + [0, 1, 2, 3].map((q) => Math.round(C[i * 4 + q] * 24)).join(); let j = key.get(k); if (j === undefined) { j = p.length / 3; key.set(k, j); p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); a.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2], C[i * 4], C[i * 4 + 1], C[i * 4 + 2], C[i * 4 + 3]); } idx[i] = j; }
  let I = idx.filter((_, i) => { const t = i - i % 3; return idx[t] !== idx[t + 1] && idx[t + 1] !== idx[t + 2] && idx[t] !== idx[t + 2]; }); const pos = new Float32Array(p), att = new Float32Array(a);
  if (I.length / 3 > tris) { [I] = MeshoptSimplifier.simplifyWithAttributes(I, pos, 3, att, 7, [.35, .35, .35, 1, 1, 1, .2], null, tris * 3, .05, ['Prune', 'Permissive']); if (I.length / 3 > tris * 1.25) [I] = MeshoptSimplifier.simplifySloppy(I, pos, 3, null, tris * 3, .06); }
  const map = new Map(), oI = [], oP = [], oN = [], oC = []; for (const i of I) { let j = map.get(i); if (j === undefined) { j = map.size; map.set(i, j); oP.push(...pos.subarray(i * 3, i * 3 + 3)); const l = Math.hypot(att[i * 7], att[i * 7 + 1], att[i * 7 + 2]) || 1; oN.push(att[i * 7] / l, att[i * 7 + 1] / l, att[i * 7 + 2] / l); oC.push(...att.subarray(i * 7 + 3, i * 7 + 7).map(clamp)); } oI.push(j); } return { I: oI, P: oP, N: oN, C: oC };
}
async function make(id) {
  const doc = await io.read(DIR + id + '.glb'); await doc.transform(dequantize()); const root = doc.getRoot(), tex = new Map(), mats = new Map();
  for (const t of root.listTextures()) { const { data, info } = await sharp(t.getImage()).resize(512, 512, { fit: 'fill', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); tex.set(t, { d: data, w: info.width, h: info.height }); }
  const mat = (m) => { if (!mats.has(m)) { const c = m?.getBaseColorFactor() ?? [1, 1, 1, 1], q = new THREE.MeshStandardMaterial({ color: new THREE.Color(c[0], c[1], c[2]), metalness: m?.getMetallicFactor() ?? 0, roughness: m?.getRoughnessFactor() ?? .6 }); q.name = m?.getName() ?? ''; q.opacity = c[3]; q.transparent = m?.getAlphaMode() === 'BLEND'; if (m?.getBaseColorTexture()) q.map = new THREE.Texture(); q.userData.t = tex.get(m?.getBaseColorTexture()); q.userData.mask = m?.getAlphaMode() === 'MASK'; mats.set(m, q); } return mats.get(m); };
  // El mismo acabado que usa el juego decide qué es pintura, llanta, rin o vidrio
  const G = new THREE.Group(); for (const s of root.listScenes()[0].listChildren()) { const top = new THREE.Group(); top.name = s.getName(); top.userData = s.getExtras(); G.add(top); const walk = (n) => { for (const p of n.getMesh()?.listPrimitives() ?? []) { const M = new THREE.Matrix4().fromArray(n.getWorldMatrix()), g = new THREE.BufferGeometry(), get = (k, w) => { const a = p.getAttribute(k); if (!a) return null; const o = new Float32Array(a.getCount() * w), v = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let j = 0; j < w; j++) o[i * w + j] = v[j] ?? 1; } return new THREE.BufferAttribute(o, w); }; g.setAttribute('position', get('POSITION', 3)); const nn = get('NORMAL', 3); if (nn) g.setAttribute('normal', nn); const uv = get('TEXCOORD_0', 2), co = get('COLOR_0', 4); if (uv) g.setAttribute('uv', uv); if (co) g.setAttribute('color', co); const I = p.getIndices(); g.setIndex(I ? [...I.getArray()] : [...Array(g.attributes.position.count).keys()]); if (!nn) g.computeVertexNormals(); g.applyMatrix4(M); g.computeBoundsTree(); const m = new THREE.Mesh(g, mat(p.getMaterial())); m.userData.t = m.material.userData; top.add(m); } n.listChildren().forEach(walk); }; walk(s); }
  finish(G, false); const out = new Document(), buf = out.createBuffer(), scene = out.createScene(); const mk = { lite: out.createMaterial('lite').setMetallicFactor(.4).setRoughnessFactor(.4), vidrio: out.createMaterial('vidrio').setBaseColorFactor([.004, .006, .008, 1]) }; let tris = 0;
  for (const top of G.children) {
    const wheel = top.name.startsWith('wheel_'), S = { lite: { P: [], N: [], C: [] }, vidrio: { P: [], N: [], C: [] } };
    top.traverse((o) => { if (!o.isMesh) return; const m = o.material, g = o.geometry, t = o.userData.t.t, a = g.attributes, lamp = /head|brake|light|lamp|lens|tail|signal|decal|G_/i.test(m.name), glass = m.transparent && !lamp && !m.map && !wheel; if (m.transparent && !glass && m.opacity < .35 && !m.map) return; const D = S[glass ? 'vidrio' : 'lite'], I = g.index.array;
      for (let k = 0; k < I.length; k += 3) { const px = []; let skip = false; for (let q = 0; q < 3; q++) { const i = I[k + q]; let c = [m.color.r, m.color.g, m.color.b]; if (t && a.uv) { const u = a.uv.getX(i), v = a.uv.getY(i), X = Math.min(t.w - 1, Math.floor((u - Math.floor(u)) * t.w)), Y = Math.min(t.h - 1, Math.floor((v - Math.floor(v)) * t.h)), e = (Y * t.w + X) * 4; c = c.map((w, z) => w * lin(t.d[e + z] / 255)); if ((o.userData.t.mask || m.transparent) && t.d[e + 3] < 90) skip = true; } if (a.color) c = [c[0] * a.color.getX(i), c[1] * a.color.getY(i), c[2] * a.color.getZ(i)]; px.push(c); } if (skip) continue; for (let q = 0; q < 3; q++) { const i = I[k + q]; D.P.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); D.N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); D.C.push(...px[q], Math.max(.12, m.roughness)); } } });
    const node = out.createNode(top.name).setExtras(top.userData); scene.addChild(node); const mesh = out.createMesh(top.name);
    for (const k of ['lite', 'vidrio']) { if (!S[k].P.length) continue; const r = thin(S[k].P, S[k].N, S[k].C, wheel ? WHEEL : k === 'lite' ? BODY : GLASS); if (!r.I.length) continue; tris += r.I.length / 3; const A = (ty, a) => out.createAccessor().setType(ty).setArray(a).setBuffer(buf), p = out.createPrimitive().setMaterial(mk[k]).setAttribute('POSITION', A('VEC3', new Float32Array(r.P))).setAttribute('NORMAL', A('VEC3', new Float32Array(r.N))).setIndices(A('SCALAR', new Uint32Array(r.I))); if (k === 'lite') p.setAttribute('COLOR_0', A('VEC4', new Float32Array(r.C))); mesh.addPrimitive(p); }
    node.setMesh(mesh);
  }
  await out.transform(prune({ keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write(OUT + id + '.glb', out); console.log(id, tris, 'triángulos', (fs.statSync(OUT + id + '.glb').size / 1024).toFixed(0), 'KB');
}
const ids = process.argv.slice(2); for (const id of ids.length ? ids : fs.readdirSync(DIR).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4))) await make(id);
