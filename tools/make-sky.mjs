// Recorta el cielo de un HDRI (mitad superior) a 512×128 y lo guarda en public/sky. Uso: node tools/make-sky.mjs <carpeta>
// Originales de Poly Haven (CC0): blouberg_sunrise_2, venice_sunset y moonless_golf, a 1k
import fs from 'node:fs';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
const W = 512, H = 128, dir = process.argv[2];
for (const [id, n] of [['day', 'blouberg_sunrise_2_1k'], ['sunset', 'venice_sunset_1k'], ['night', 'moonless_golf_1k']]) {
  const b = fs.readFileSync(`${dir}/${n}.hdr`), l = new HDRLoader(); l.type = THREE.FloatType; const { width: w, height: h, data: d } = l.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), px = new Float32Array(W * H * 3); let sum = 0;
  // Se usa del cenit a 13° sobre el horizonte: por debajo hay casas y árboles
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) s += Math.min(60, d[(Math.min(h - 1, Math.floor((y + j / 2) / H * h * .427)) * w + Math.floor((x + i / 2) / W * w)) * 4 + c]) / 4; px[(y * W + x) * 3 + c] = s; sum += s; }
  const k = W * H * 3 / sum, o = Buffer.alloc(W * H * 4); for (let i = 0; i < W * H; i++) { const c = [0, 1, 2].map((q) => px[i * 3 + q] * k), m = Math.max(...c); if (m < 1e-9) continue; const e = Math.ceil(Math.log2(m) + 1e-9), f = 256 / 2 ** e; c.forEach((v, q) => { o[i * 4 + q] = Math.min(255, v * f); }); o[i * 4 + 3] = e + 128; }
  fs.writeFileSync(`public/sky/${id}.hdr`, Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`), o])); console.log(id, o.length);
}
