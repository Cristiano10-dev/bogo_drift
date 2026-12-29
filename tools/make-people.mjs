// Prepara el público: 12 personas de vinish.dev (CC BY 4.0) en 3 niveles de detalle con un esqueleto común.
// Uso: node tools/make-people.mjs <carpeta con los GLB>  →  public/gente/gente.bin, ropa.webp y cara.webp
// Formato: JSON con { n, lods: [[inicio, vértices, triángulos] …] } y después los datos de cada malla (ver src/people.js)
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

await MeshoptSimplifier.ready;
const dir = process.argv[2], io = new NodeIO().registerExtensions(ALL_EXTENSIONS), layers = new Map([['liso', await sharp({ create: { width: 256, height: 256, channels: 3, background: '#fff' } }).raw().toBuffer()]]), faces = [], CLOTH = /flannel|hoodie|polo|tee_|cardigan|sweater|puffer|track_purple|jacket|dress|stripe/i, parts = [], head = []; let ref = null, off = 0;
const files = fs.readdirSync(dir).filter((q) => q.endsWith('.glb')).sort();
for (const [id, f] of files.entries()) {
  const root = (await io.read(`${dir}/${f}`)).getRoot(), ib = root.listSkins()[0].getInverseBindMatrices().getArray(), bind = Array.from({ length: 17 }, (_, i) => [-ib[i * 16 + 12], -ib[i * 16 + 13], -ib[i * 16 + 14]]); ref ??= bind; const tall = bind[0][1] / ref[0][1], lods = [[], [], []];
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    const m = p.getMaterial(), n = m.getName(), T = m.getBaseColorTexture(), [P0, N0, U0, J, W] = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map((k) => p.getAttribute(k)), count = P0.getCount(), pos = new Float32Array(count * 3), V = []; let layer = 0;
    if (/^Face/.test(n)) { layer = 200; faces[id] = await sharp(T.getImage()).removeAlpha().resize(512, 256, { fit: 'fill' }).raw().toBuffer(); } else if (T) { if (!layers.has(n)) layers.set(n, await sharp(T.getImage()).removeAlpha().resize(256, 256, { fit: 'fill' }).raw().toBuffer()); layer = [...layers.keys()].indexOf(n); }
    const col = m.getBaseColorFactor(), cloth = CLOTH.test(n) ? 1 : 0;
    // Dos huesos por punto, llevados todos al esqueleto de la primera persona
    for (let i = 0; i < count; i++) { const v = P0.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []), k = [0, 1, 2, 3].sort((a, b) => w[b] - w[a]), s = w[k[0]] + w[k[1]] || 1, a = w[k[0]] / s, b = 1 - a, A = j[k[0]], B = j[k[1]], q = [0, 1, 2].map((c) => ((v[c] - bind[A][c]) / tall + ref[A][c]) * a + ((v[c] - bind[B][c]) / tall + ref[B][c]) * b); pos.set(q, i * 3); V.push({ q, n: N0.getElement(i, []), u: U0 ? U0.getElement(i, []) : [0, 0], h: [A, B, Math.round(a * 255), layer], c: [...col.slice(0, 3), cloth] }); }
    const idx = new Uint32Array(p.getIndices().getArray()), tri = idx.length / 3;
    [[.36, .02], [.12, .06], [.034, .2]].forEach(([r, e], l) => { if (l === 2 && /Button|Steel|Strap|Glasses|Tie/.test(n)) return; const want = Math.max(l === 2 ? 12 : 24, Math.round(tri * r)) * 3; let I = tri * 3 <= want ? idx : MeshoptSimplifier.simplify(idx, pos, 3, want, e)[0]; if (l === 2 && I.length > want * 1.8) I = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, want, .3)[0]; lods[l].push([V, I]); });
  }
  head.push(lods.map((L) => { const P = [], N = [], U = [], H = [], C = [], I = []; for (const [V, idx] of L) { const map = new Map(); for (const i of idx) { if (!map.has(i)) { map.set(i, P.length / 3); const v = V[i]; P.push(...v.q); N.push(...v.n.map((x) => Math.round(x * 127)), 0); U.push(...v.u); H.push(...v.h); C.push(...v.c.map((x) => Math.round(Math.sqrt(Math.min(1, x)) * 255))); } I.push(map.get(i)); } } const nv = P.length / 3, B = Buffer.concat([Buffer.from(new Int16Array(P.map((x) => Math.round(x * 14000))).buffer), Buffer.alloc((4 - nv * 6 % 4) % 4), Buffer.from(new Int8Array(N).buffer), Buffer.from(new Float32Array(U).buffer), Buffer.from(new Uint8Array(H).buffer), Buffer.from(new Uint8Array(C).buffer), Buffer.from(new Uint16Array(I).buffer), Buffer.alloc((4 - I.length * 2 % 4) % 4)]); parts.push(B); const o = [off, nv, I.length / 3]; off += B.length; return o; }));
}
const J = Buffer.from(JSON.stringify({ capas: layers.size, bind: ref.map((v) => v.map((x) => +x.toFixed(4))), gente: head })), pad = Buffer.alloc((4 - J.length % 4) % 4, 32), H = Buffer.alloc(4); H.writeUInt32LE(J.length + pad.length); fs.mkdirSync('public/gente', { recursive: true }); fs.writeFileSync('public/gente/gente.bin', Buffer.concat([H, J, pad, ...parts]));
const strip = (L, w, h, f, q) => sharp(Buffer.concat(L), { raw: { width: w, height: h * L.length, channels: 3 } }).webp({ quality: q }).toFile(`public/gente/${f}.webp`); await strip([...layers.values()], 256, 256, 'ropa', 82); await strip(faces, 512, 256, 'cara', 88);
fs.writeFileSync('public/gente/LICENCIA.txt', 'Personas: "Casual People", de vinish.dev (https://vinish.dev/free-3d-models/), licencia CC BY 4.0\nhttps://creativecommons.org/licenses/by/4.0/\nCambios: mallas simplificadas en tres niveles, texturas reducidas y esqueleto unificado (tools/make-people.mjs).\n');
console.log('capas', layers.size, 'triángulos', head.map((h) => h.map((q) => q[2]).join('/')).join(' '), 'bytes', ['gente.bin', 'ropa.webp', 'cara.webp'].map((f) => fs.statSync('public/gente/' + f).size).join('+'));
