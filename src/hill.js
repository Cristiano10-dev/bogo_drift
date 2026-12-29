// Carreteras con altura: subidas de montaña al oriente de cada ciudad y vías que unen ciudades.
// Una carretera es una línea de puntos; de ella salen la física (altura y barandas) y el relieve del modelo.
const CELL = 24, key = (i, j) => (i + 200) * 4096 + j + 2048;
// Perfil de subida: plano al salir y al llegar, con la pendiente entrando y saliendo suave
export const climb = (top, a = 50, tail = 22, ease = 60) => (s, len) => { const L = len - tail - a, u = Math.max(0, Math.min(L, s - a)), k = 1 / (L - ease); return top * (u < ease ? u * u / (2 * ease) * k : u > L - ease ? 1 - (L - u) ** 2 / (2 * ease) * k : (u - ease / 2) * k); };
// Reutiliza el trazado de una montaña en otra ciudad: la corre y, si se pide, la refleja
export const moved = (raw, dx, dz = 0, flip = 1) => raw.map(([x, z]) => [x + dx, z * flip + dz]);
export function makeHill({ raw, half = 8.5, edge = -1e9, y, natural, pads = [], sheer = false }) {
  const p = [], n = raw.length, at = (i) => raw[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3); for (let k = 0; k < m; k++) { const t = k / m, f = (q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); p.push({ x: f(0), z: f(1) }); } }
  p.push({ x: raw[n - 1][0], z: raw[n - 1][1] }); let s = 0; p.forEach((q, i) => { if (i) s += Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z); q.s = s; });
  p.forEach((q, i) => { q.y = y(q.s, s); const c = p[Math.min(i + 1, p.length - 1)], d = p[Math.max(i - 1, 0)]; q.yaw = Math.atan2(c.x - d.x, c.z - d.z); }); pads = pads.map((q) => ({ ...q, y: q.y ?? (Math.hypot(q.x - p[0].x, q.z - p[0].z) < Math.hypot(q.x - p.at(-1).x, q.z - p.at(-1).z) ? p[0].y : p.at(-1).y) }));
  const cells = new Map(); p.forEach((q, i) => { if (i === p.length - 1) return; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = key(Math.floor(q.x / CELL) + a, Math.floor(q.z / CELL) + b); cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); } });
  // Punto del eje más cercano (hasta ~24 m): distancia, altura e índice
  const near = (x, z) => { let b = null; for (const i of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) { const a = p[i], q = p[i + 1], dx = q.x - a.x, dz = q.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (!b || d < b.d) b = { d, y: a.y + (q.y - a.y) * t, i }; } return b; };
  // Espacio libre dentro de la vía o una explanada (negativo = detrás de la baranda)
  const room = (x, z) => { const q = near(x, z); let r = Math.max(edge + 1 - x, q ? half - q.d : -99); for (const v of pads) r = Math.max(r, v.r - Math.hypot(x - v.x, z - v.z)); return r; };
  const ground = (x, z) => {
    if (x <= edge) return 0; const q = near(x, z); for (const v of pads) if (Math.hypot(x - v.x, z - v.z) < v.r + 1) return v.y; if (q && q.d < half + 1) return q.y; if (sheer) return natural(x, z);
    let w = 1 / 1500, h = natural(x, z) * w; const add = (d, yy) => { if (d > 95) return; const k = 1 / Math.max(.05, d) ** 2 * (1 - d / 95) ** 2; w += k; h += yy * k; }; for (let i = 0; i < p.length; i += 2) { const d = Math.hypot(x - p[i].x, z - p[i].z); if (d < 104) add(d - half - 1, p[i].y); } for (const v of pads) add(Math.hypot(x - v.x, z - v.z) - v.r - 1, v.y); if (edge > -1e8) add((x - edge) * .8, 0); return h / w;
  };
  return { path: p, length: s, half, edge, pads, view: pads[0], gate: raw[0][1], near, room, ground, natural, sheer };
}
// Relieve de fondo: ladera que sube hacia el oriente, colinas sueltas y una cordillera al final
const noise = (x, z) => Math.sin(x * .017 + 1) * Math.cos(z * .013) * .5 + Math.sin(x * .037 + z * .029) * .3 + Math.sin(z * .06 + 2) * Math.sin(x * .051) * .2;
export const slope = (edge, bells = [], rise = 122, back = 230) => (x, z) => { const u = Math.max(0, x - edge), e = Math.min(1, u / 90), far = Math.max(0, x - edge - 519); let h = e * ((u < 470 ? rise * (u / 470) ** 1.75 : rise + (u - 470) * .42) + noise(x, z) * (u < 470 ? 9 : 18)) + Math.min(back, far * .55) * (1 + noise(z, x) * .5) * (.55 + .45 * Math.min(1, Math.abs(z - 20) / 320)); for (const [a, b, r, q, t] of bells) h += Math.exp(-(((x - a) / r) ** 2 + ((z - b) / q) ** 2)) * t; return h; };
export const hills = (base, amp) => (x, z) => base + amp * (noise(x * .8, z * .8) + .6 * noise(z * .37 + 90, x * .41) + .25);
