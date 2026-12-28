// Prepara una pista: GLB visual optimizado + mapa físico (altura, superficie, distancia a obstáculos).
// Uso: node tools/prep-track.mjs <cougar|uluru> entrada.glb carpeta_salida
import fs from 'node:fs';
import zlib from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, weld, prune, dedup, flatten, join, textureCompress, meshopt, clearNodeTransform } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const CFG = {
  cougar: {
    scale: 1, cell: 0.5, box: [-104, -322, 400, 157],
    asphalt: /roadmd|road05|slab64|roadmdc/, kerb: /kerb55/, off: /grass88|grasstrs|slabtograss|cliff|Untitled2/,
    ignore: /treewall|shrub|bush|grasses|plants|tree|skid|decal|leccy|light|_n[._]|_n_|text/i,
    mask: /treewall|shrub|bush|grasses|plants|tree/i,
  },
  uluru: {
    scale: 100, cell: 0.5, box: [-240, -175, 275, 185],
    asphalt: /^Road_road|^Asphalt/, kerb: /^kerbs/i, off: /^Sands/,
    ignore: /advground|uluru - start|Uluru_mountain|Character|Flag/i, mask: /$^/,
  },
};
const [, , id, src, out] = process.argv, C = CFG[id];
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src), root = doc.getRoot(), scene = root.listScenes()[0];
await doc.transform(dequantize());
if (C.scale !== 1) { const w = doc.createNode('root').setScale([C.scale, C.scale, C.scale]); scene.listChildren().forEach((n) => w.addChild(n)); scene.addChild(w); }

const [X0, Z0, X1, Z1] = C.box, W = Math.round((X1 - X0) / C.cell) + 1, H = Math.round((Z1 - Z0) / C.cell) + 1, NO = -1e9;
const hgt = new Float32Array(W * H).fill(NO), surf = new Uint8Array(W * H), solid = new Uint8Array(W * H);
const tris = (re, fn) => scene.traverse((n) => {
  const m = n.getMesh(); if (!m || !re(n.getName())) return;
  const M = n.getWorldMatrix(), v = [];
  for (const p of m.listPrimitives()) {
    const P = p.getAttribute('POSITION'), I = p.getIndices(), c = I ? I.getCount() : P.getCount();
    for (let i = 0; i + 2 < c; i += 3) {
      const t = [0, 1, 2].map((k) => { P.getElement(I ? I.getScalar(i + k) : i + k, v); return [M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14]]; });
      fn(...t, n.getName());
    }
  }
});
const nm = (s) => s.replace(/^cougarct\d+_DFF[._]?/, '');
const isGround = (s) => C.asphalt.test(nm(s)) || C.kerb.test(nm(s)) || C.off.test(nm(s));

// Altura: proyección cenital de los triángulos de suelo, gana el más alto
tris(isGround, (a, b, c, name) => {
  const s = nm(name), type = C.asphalt.test(s) ? 1 : C.kerb.test(s) ? 2 : 3;
  const g = (p) => [(p[0] - X0) / C.cell, (p[2] - Z0) / C.cell], [ax, az] = g(a), [bx, bz] = g(b), [cx, cz] = g(c);
  const D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(D) < 1e-7) return;
  for (let z = Math.max(0, Math.ceil(Math.min(az, bz, cz) - .01)); z <= Math.min(H - 1, Math.max(az, bz, cz) + .01); z++)
    for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .01)); x <= Math.min(W - 1, Math.max(ax, bx, cx) + .01); x++) {
      const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / D, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / D;
      if (u < -.01 || v < -.01 || u + v > 1.01) continue;
      const y = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]), k = z * W + x;
      if (y > hgt[k] + (type === 3 ? 0.03 : -0.03)) { hgt[k] = Math.max(y, hgt[k]); surf[k] = type; }
    }
});
for (let it = 0; it < 3; it++) { // rellenar rendijas
  const h2 = hgt.slice();
  for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const k = z * W + x; if (hgt[k] !== NO) continue; let s = 0, n = 0, t = 0; for (const d of [-1, 1, -W, W]) if (hgt[k + d] !== NO) { s += hgt[k + d]; n++; t = surf[k + d]; } if (n > 1) { h2[k] = s / n; surf[k] = t; } }
  hgt.set(h2);
}
// Obstáculos: vacío, pendientes fuertes y cualquier objeto entre 25 cm y 1.5 m sobre el suelo
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const k = z * W + x;
  if (hgt[k] === NO || x < 3 || z < 3 || x > W - 4 || z > H - 4) { solid[k] = 1; continue; }
  const sx = (hgt[k + 1] - hgt[k - 1]) / (2 * C.cell), sz = (hgt[k + W] - hgt[k - W]) / (2 * C.cell);
  if (Math.hypot(sx, sz) > 0.85 && surf[k] === 3) solid[k] = 1;
}
let ob = 0;
tris((n) => !isGround(n) && !C.ignore.test(nm(n)), (a, b, c) => {
  const L = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]));
  const n = Math.min(400, Math.ceil(L / 0.3) + 1);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
    const u = i / n, v = j / n, p = [0, 1, 2].map((q) => a[q] + u * (b[q] - a[q]) + v * (c[q] - a[q]));
    const x = Math.round((p[0] - X0) / C.cell), z = Math.round((p[2] - Z0) / C.cell); if (x < 0 || z < 0 || x >= W || z >= H) continue;
    const k = z * W + x, d = p[1] - hgt[k]; if (d > 0.25 && d < 1.5) { solid[k] = 1; ob++; }
  }
});
// Transformada de distancia euclídea exacta (Felzenszwalb)
const dist = new Float32Array(W * H).map((_, i) => solid[i] ? 0 : 1e10);
const edt = (n, get, set) => {
  const f = Float64Array.from({ length: n }, (_, i) => get(i)), v = new Int32Array(n), z = new Float64Array(n + 1); let k = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); }
};
for (let x = 0; x < W; x++) edt(H, (i) => dist[i * W + x], (i, v) => { dist[i * W + x] = v; });
for (let z = 0; z < H; z++) edt(W, (i) => dist[z * W + i], (i, v) => { dist[z * W + i] = v; });

// Binario: cabecera 7×float32 + altura int16 (mm×5) + superficie u8 + distancia u8 (×0.04 m)
let mnY = 1e9; for (const h of hgt) if (h !== NO && h < mnY) mnY = h;
const head = new Float32Array([W, H, C.cell, X0, Z0, mnY, 0]), Hi = new Uint16Array(W * H), Di = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) { Hi[i] = hgt[i] === NO ? 0 : Math.min(65535, (hgt[i] - mnY) * 200); Di[i] = Math.min(255, Math.sqrt(dist[i]) * C.cell / 0.04); }
const raw = Buffer.concat([head, Hi, surf, Di].map((a) => Buffer.from(a.buffer)));
fs.writeFileSync(`${out}/${id}.map.bin`, zlib.gzipSync(raw, { level: 9 }));

if (process.env.DEBUG_PNG) {
  const px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) { const c = solid[i] ? [230, 40, 60] : [[0, 0, 0], [90, 90, 100], [240, 240, 240], [120, 160, 80]][surf[i]], s = .6 + .4 * Math.min(1, Di[i] / 60); for (let j = 0; j < 3; j++) px[i * 3 + j] = c[j] * s; }
  await sharp(px, { raw: { width: W, height: H, channels: 3 } }).png().toFile(process.env.DEBUG_PNG);
}

// GLB visual: vegetación con recorte alfa (sin ordenar), mallas unidas por material
scene.traverse((n) => { if (n.getMesh() && C.mask.test(nm(n.getName()))) n.getMesh().listPrimitives().forEach((p) => p.getMaterial().setAlphaMode('MASK').setAlphaCutoff(0.4)); });
await doc.transform(flatten()); root.listNodes().forEach((n) => clearNodeTransform(n));
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('TANGENT', null);
await doc.transform(dedup(), join({ keepNamed: false }), weld(), prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(`${out}/${id}.glb`, doc);
console.log(id, W, 'x', H, 'obst', ob, 'mallas', root.listMeshes().length, 'y0', mnY.toFixed(2));
