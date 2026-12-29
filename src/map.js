// Mapa físico de la pista: altura, tipo de superficie y distancia a obstáculos en una rejilla regular.
export const ROAD = 1, KERB = 2, OFF = 3, PARK = 4; // PARK: pasto o arena donde también se puntúa

const STEP = .9; // más que esto entre dos puntos vecinos es una pared, no una pendiente

export class TrackMap {
  constructor(buf, line) {
    const h = new Float32Array(buf, 0, 7);
    [this.w, this.h, this.cell, this.x0, this.z0, this.y0] = h;
    const n = this.w * this.h;
    this.hgt = new Uint16Array(buf, 28, n); this.surf = new Uint8Array(buf, 28 + n * 2, n); this.dst = new Uint8Array(buf, 28 + n * 3, n);
    this.line = smooth(line.map(([x, z]) => [this.x0 + x * this.cell, this.z0 + z * this.cell]));
  }
  static async load(url, line, onBytes) {
    const buf = await fetchBytes(url, onBytes);
    const ds = new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')));
    return new TrackMap(await ds.arrayBuffer(), line);
  }
  #lerp(a, x, z) {
    let u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell;
    u = Math.min(this.w - 1.001, Math.max(0, u)); v = Math.min(this.h - 1.001, Math.max(0, v));
    const i = u | 0, j = v | 0, k = j * this.w + i; u -= i; v -= j;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + this.w] * (1 - u) + a[k + this.w + 1] * u) * v;
  }
  height(x, z) { return this.y0 + this.#lerp(this.hgt, x, z) / 200; }
  // Piso para algo que está a la altura `y`: detrás de una pared el mapa guarda el techo o la montaña, y eso no se pisa
  floor(x, z, y) { const h = this.height(x, z); return Math.abs(h - y) > STEP ? y : h; }
  // Hasta dónde llega la vista entre dos puntos sin meterse en el terreno (0 a 1), en pasos cortos
  reach(x0, y0, z0, x1, y1, z1) { const n = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .4)); for (let i = 1; i <= n; i++) { const k = i / n; if (this.height(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k) > y0 + (y1 - y0) * k + .15) return Math.max(0, (i - 2) / n); } return 1; }
  dist(x, z) { return this.#lerp(this.dst, x, z) * 0.04; }
  surface(x, z) {
    const i = Math.round((x - this.x0) / this.cell), j = Math.round((z - this.z0) / this.cell);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.surf[j * this.w + i];
  }
  // Punto del eje más cercano: índice, distancia y rumbo
  nearest(x, z) {
    let b = 0, d = Infinity; const L = this.line;
    for (let i = 0; i < L.length; i++) { const e = (L[i][0] - x) ** 2 + (L[i][1] - z) ** 2; if (e < d) { d = e; b = i; } }
    const n = L[(b + 1) % L.length];
    return { i: b, d: Math.sqrt(d), x: L[b][0], z: L[b][1], yaw: Math.atan2(n[0] - L[b][0], n[1] - L[b][1]) };
  }
}

function smooth(p) { // Catmull-Rom cerrada, ~2 m entre puntos
  const out = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]], m = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2);
    for (let k = 0; k < m; k++) { const t = k / m, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); out.push([f(0), f(1)]); }
  }
  return out;
}

export async function fetchBytes(url, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
  if (!r.body || !onBytes) return r.arrayBuffer();
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}
