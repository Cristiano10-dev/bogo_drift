"""Convierte una pista de TORCS (.acc/.ac + texturas) a GLB y calcula su eje desde el XML.
Uso: python3 tools/torcs2glb.py carpeta_pista carpeta_texturas_comunes salida.glb"""
import sys, os, re, io, json, struct, math
from PIL import Image

src, common, out = sys.argv[1:4]
name = os.path.basename(src.rstrip('/'))
f = open(next(p for p in (f'{src}/{name}.acc', f'{src}/{name}.ac') if os.path.exists(p)), errors='replace')
groups = {}
def tok(l): return l.split()
tex, verts, loc = None, [], [(0, 0, 0)]
line = f.readline()
for line in f:
    k = line.split(None, 1); c = k[0] if k else ''
    if c == 'OBJECT': tex, verts = None, []
    elif c == 'texture':
        m = re.match(r'texture\s+"?([^"\s]+)"?\s*(\w*)', line)
        if m and m[1] != 'empty_texture_no_mapping' and m[2] in ('', 'base'): tex = m[1]
    elif c == 'numvert':
        verts = [tuple(map(float, f.readline().split()[:3])) for _ in range(int(k[1]))]
    elif c == 'SURF':
        kind = int(k[1], 16) & 15; l = f.readline().split()
        if l[0] == 'mat': l = f.readline().split()
        refs = [f.readline().split() for _ in range(int(l[1]))]
        r = [(int(a[0]), float(a[1]), float(a[2])) for a in refs]
        T = [(r[i], r[i + 1], r[i + 2]) if i % 2 == 0 else (r[i + 1], r[i], r[i + 2]) for i in range(len(r) - 2)] if kind == 4 else [(r[0], r[i], r[i + 1]) for i in range(1, len(r) - 1)]
        if kind in (1, 2) or not tex: continue
        g = groups.setdefault(tex, [])
        for t in T:
            if len({a[0] for a in t}) == 3: g.append([(verts[a[0]], a[1], a[2]) for a in t])

blob, views, accs, meshes, nodes, mats, texs, imgs = bytearray(), [], [], [], [], [], [], []
def view(b):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}); blob.extend(b); return len(views) - 1
def acc(rows, t):
    accs.append({'bufferView': view(b''.join(struct.pack(f'<{len(r)}f', *r) for r in rows)), 'componentType': 5126, 'count': len(rows), 'type': t, **({'min': [min(r[i] for r in rows) for i in range(3)], 'max': [max(r[i] for r in rows) for i in range(3)]} if t == 'VEC3' else {})}); return len(accs) - 1
info = []
for tex, tris in groups.items():
    p = next((q for d in (src, common) for q in (f'{d}/{tex}',) if os.path.exists(q)), None)
    if not p or not tris: print('  sin textura', tex, len(tris)); continue
    im = Image.open(p); im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
    alpha = im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] < 128
    if not alpha: im = im.convert('RGB')
    b = io.BytesIO(); im.save(b, 'PNG'); imgs.append({'bufferView': view(b.getvalue()), 'mimeType': 'image/png'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    stem = re.sub(r'\W+', '_', os.path.splitext(tex)[0])
    mats.append({'name': stem, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}, **({'alphaMode': 'MASK', 'alphaCutoff': .4} if alpha else {})})
    P, N, U, area = [], [], [], 0
    for t in tris:
        a, c, d = (v[0] for v in t); u = [c[i] - a[i] for i in range(3)]; w = [d[i] - a[i] for i in range(3)]
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; l = math.hypot(*n) or 1; area += abs(n[1]) / 2; n = [x / l for x in n]
        flip = n[1] < 0 and abs(n[1]) > .3  # el suelo siempre mira hacia arriba
        for v in (t if not flip else (t[0], t[2], t[1])): P.append(v[0]); N.append([-x for x in n] if flip else n); U.append((v[1], 1 - v[2]))
    meshes.append({'name': stem, 'primitives': [{'attributes': {'POSITION': acc(P, 'VEC3'), 'NORMAL': acc(N, 'VEC3'), 'TEXCOORD_0': acc(U, 'VEC2')}, 'material': len(mats) - 1}]}); nodes.append({'mesh': len(meshes) - 1, 'name': stem}); info.append((round(area), len(tris), stem, 'A' if alpha else ''))
while len(blob) % 4: blob.append(0)
j = json.dumps({'asset': {'version': '2.0', 'generator': 'torcs2glb'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{'wrapS': 10497, 'wrapT': 10497, 'magFilter': 9729, 'minFilter': 9987}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}).encode()
j += b' ' * (-len(j) % 4)
open(out, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(j) + len(blob)) + struct.pack('<I', len(j)) + b'JSON' + j + struct.pack('<I', len(blob)) + b'BIN\0' + blob)

# Eje: rectas y curvas del XML, en metros, con origen arbitrario (prep-track lo encaja sobre el asfalto)
x = open(f'{src}/{name}.xml', errors='replace').read(); x = re.sub(r'(?s)<!--.*?-->', '', x); x = x[x.index('Track Segments'):]
pts, X, Y, A = [(0, 0)], 0., 0., 0.
starts = [m.start() for m in re.finditer(r'<section\s+name="[^"]*">', x)][0:]
for i, a in enumerate(starts):
    s = x[a:starts[i + 1] if i + 1 < len(starts) else len(x)]; t = re.search(r'name="type"\s+val="(\w+)"', s)
    if not t or t[1] not in ('str', 'lft', 'rgt'): continue
    v = lambda k, d=None: float(m[1]) if (m := re.search(rf'name="{k}"[^>]*?val="([-\d.]+)"', s)) else d
    if t[1] == 'str':
        L = v('lg'); n = max(1, round(L / 4))
        for _ in range(n): X += math.cos(A) * L / n; Y += math.sin(A) * L / n; pts.append((X, Y))
    else:
        arc = math.radians(v('arc')) if 'unit="deg"' in s[s.index('name="arc"'):][:60] or v('arc') > 7 else v('arc'); r0 = v('radius'); r1 = v('end radius', r0); n = max(2, round(arc * (r0 + r1) / 2 / 3)); sg = 1 if t[1] == 'lft' else -1; R = [r0 + (r1 - r0) * (q + .5) / n for q in range(n)]; L = arc / sum(1 / r for r in R)  # tramos de igual longitud, como TORCS
        for r in R: d = L / r; A += sg * d / 2; X += math.cos(A) * L; Y += math.sin(A) * L; A += sg * d / 2; pts.append((X, Y))
json.dump(pts, open(os.path.splitext(out)[0] + '.line.json', 'w'))
print(name, 'tris', sum(i[1] for i in info), 'largo', round(sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))), 'm, cierre', round(math.dist(pts[0], pts[-1]), 1), 'm')
for i in sorted(info, reverse=True)[:26]: print('  ', *i)
