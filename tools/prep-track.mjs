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
  // Pistas de TORCS (convertidas con torcs2glb.py). El asfalto manda sobre el terreno: hay túneles.
  nevado: { scale: 1.15, cell: 0.5, torcs: true, asphalt: /^road|^concrete2/, kerb: /$^/, off: /^snow|^ice|cliff|rockwall/, ignore: /tree|arbor|SEATS|background/i, mask: /$^/ },
  ciudad: { scale: 1.15, cell: 0.5, torcs: true, reach: 700, asphalt: /asphalt|tr_road/, kerb: /$^/, off: /grass|sand/, ignore: /tr_spec|barr1|arbor|tree/i, mask: /$^/ },
  canon: { scale: 1.15, cell: 0.5, torcs: true, asphalt: /^road|^asp_n|asconcr|asasphr/, kerb: /$^/, off: /grass|sand|gconcrete|rockg/, ignore: /tree|arbor/i, mask: /$^/ },
  bosque: { scale: 1.15, cell: 0.5, torcs: true, asphalt: /^road0[13]|road_edge|^concrete/, kerb: /$^/, off: /grass|sand|road02/, ignore: /tree|arb|lave/i, mask: /$^/ },
};
const [, , id, src, out] = process.argv, C = CFG[id];
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src), root = doc.getRoot(), scene = root.listScenes()[0];
await doc.transform(dequantize());
if (C.scale !== 1) { const w = doc.createNode('root').setScale([C.scale, C.scale, C.scale]); scene.listChildren().forEach((n) => w.addChild(n)); scene.addChild(w); }

if (C.torcs) { // recorta al circuito más 70 m
  C.pts = JSON.parse(fs.readFileSync(src.replace(/\.glb$/, '.line.json'))).map((p) => p.map((v) => v * C.scale));
  const b = [1e9, 1e9, -1e9, -1e9]; scene.traverse((n) => { if (!n.getMesh() || !C.asphalt.test(n.getName())) return; const M = n.getWorldMatrix()[0], P = n.getMesh().listPrimitives()[0].getAttribute('POSITION'), v = []; for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); b[0] = Math.min(b[0], v[0] * M); b[1] = Math.min(b[1], v[2] * M); b[2] = Math.max(b[2], v[0] * M); b[3] = Math.max(b[3], v[2] * M); } });
  C.box = [b[0] - 70, b[1] - 70, b[2] + 70, b[3] + 70].map(Math.round);
}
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
      if (C.torcs) { const had = surf[k]; if (!had || (type < 3 && had === 3) || ((type < 3) === (had < 3) && y > hgt[k] && (type === 3 || y < hgt[k] + 2))) { hgt[k] = y; surf[k] = type; } else if (type < 3 && had < 3 && y < hgt[k] - 2) hgt[k] = y; continue; }
      if (y > hgt[k] + (type === 3 ? 0.03 : -0.03)) { hgt[k] = Math.max(y, hgt[k]); surf[k] = type; }
    }
});
for (let it = 0; it < 3; it++) { // rellenar rendijas
  const h2 = hgt.slice();
  for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const k = z * W + x; if (hgt[k] !== NO) continue; let s = 0, n = 0, t = 0; for (const d of [-1, 1, -W, W]) if (hgt[k + d] !== NO) { s += hgt[k + d]; n++; t = surf[k + d]; } if (n > 1) { h2[k] = s / n; surf[k] = t; } }
  hgt.set(h2);
}
if (C.torcs) { // encaja el eje del XML sobre el asfalto: primero grueso, luego fino, premiando ir por el centro
  const P = C.pts, st = Math.max(1, Math.floor(P.length / 160)), road = (x, z) => { const i = Math.round((x - X0) / C.cell), j = Math.round((z - Z0) / C.cell); return i >= 0 && j >= 0 && i < W && j < H && surf[j * W + i] === 1 ? 1 : 0; };
  const mid = (x, z) => road(x, z) * (1 + road(x + 3, z) + road(x - 3, z) + road(x, z + 3) + road(x, z - 3)); let best = [-1];
  for (const sg of [-1, 1]) { const score = (dx, dz, f) => { let s = 0; for (let i = 0; i < P.length; i += st) s += f(P[i][0] + dx, sg * P[i][1] + dz); return s; }, xs = P.map((p) => p[0]), ys = P.map((p) => sg * p[1]), x0 = X0 - Math.min(...xs), z0 = Z0 - Math.min(...ys); let c = [-1];
    for (let dx = x0; dx < x0 + (C.reach ?? 200); dx += 3) for (let dz = z0; dz < z0 + (C.reach ?? 200); dz += 3) { const s = score(dx, dz, road); if (s > c[0]) c = [s, dx, dz]; }
    let g = [-1]; for (let dx = c[1] - 6; dx <= c[1] + 6; dx += .5) for (let dz = c[2] - 6; dz <= c[2] + 6; dz += .5) { const s = score(dx, dz, mid); if (s > g[0]) g = [s, dx, dz]; } if (c[0] > best[0]) best = [c[0], g[1], g[2], sg]; }
  const line = P.slice(0, -1).filter((_, i) => i % 3 === 0).map(([x, y]) => [x + best[1], best[3] * y + best[2]]), on = P.filter(([x, y]) => road(x + best[1], best[3] * y + best[2])).length / P.length;
  const out2 = 'src/lines.js', prev = (await import('../src/lines.js')).default; prev[id] = line.map(([x, z]) => [Math.round((x - X0) / C.cell * 10) / 10, Math.round((z - Z0) / C.cell * 10) / 10]);
  fs.writeFileSync(out2, `// Generado por tools/make-tracks.mjs y tools/prep-track.mjs\nexport default ${JSON.stringify(prev)};\n`); console.log('  eje sobre asfalto', (on * 100).toFixed(1) + '%', 'lado', best[3]);
  const near = new Uint8Array(W * H), R = 45 / C.cell; for (const [x, z] of line) { const a = Math.round((x - X0) / C.cell), c = Math.round((z - Z0) / C.cell); for (let j = Math.max(0, c - R); j <= Math.min(H - 1, c + R); j += 1) for (let i = Math.max(0, a - R); i <= Math.min(W - 1, a + R); i++) if ((i - a) ** 2 + (j - c) ** 2 < R * R) near[j * W + i] = 1; }
  for (let k = 0; k < W * H; k++) if (!near[k]) { hgt[k] = NO; surf[k] = 0; }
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
// Las de TORCS se recortan a la zona transitable
let cx0 = 0, cz0 = 0, cw = W, ch = H; if (C.torcs) { let a = W, b = H, c = 0, d = 0; for (let k = 0; k < W * H; k++) if (surf[k]) { const x = k % W, z = (k / W) | 0; a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } cx0 = Math.max(0, a - 6); cz0 = Math.max(0, b - 6); cw = Math.min(W, c + 7) - cx0; ch = Math.min(H, d + 7) - cz0; }
const head = new Float32Array([cw, ch, C.cell, X0 + cx0 * C.cell, Z0 + cz0 * C.cell, mnY, 0]), Hi = new Uint16Array(cw * ch), Di = new Uint8Array(cw * ch), Su = new Uint8Array(cw * ch);
for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const k = (j + cz0) * W + i + cx0, o = j * cw + i; Su[o] = surf[k]; Hi[o] = hgt[k] === NO ? 0 : Math.min(65535, Math.round((hgt[k] - mnY) * (C.torcs ? 50 : 200)) * (C.torcs ? 4 : 1)); Di[o] = Math.min(255, Math.sqrt(dist[k]) * C.cell / 0.04); }
if (C.torcs) { const { default: L } = await import(`../src/lines.js?${Date.now()}`); L[id] = L[id].map(([x, z]) => [Math.round((x - cx0) * 10) / 10, Math.round((z - cz0) * 10) / 10]); fs.writeFileSync('src/lines.js', `// Generado por tools/make-tracks.mjs y tools/prep-track.mjs\nexport default ${JSON.stringify(L)};\n`); }
const raw = Buffer.concat([head, Hi, Su, Di].map((a) => Buffer.from(a.buffer)));
fs.writeFileSync(`${out}/${id}.map.bin`, zlib.gzipSync(raw, { level: 9 }));

if (process.env.DEBUG_PNG) {
  const px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) { const c = solid[i] ? [230, 40, 60] : [[0, 0, 0], [90, 90, 100], [240, 240, 240], [120, 160, 80]][surf[i]], s = .6 + .4 * Math.min(1, Math.sqrt(dist[i]) * C.cell / 2.4); for (let j = 0; j < 3; j++) px[i * 3 + j] = c[j] * s; }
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
