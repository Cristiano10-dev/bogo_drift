// Vía a La Calera: ascenso con curvas de herradura por los cerros hasta el mirador. Coordenadas reales del juego (metros).
// El mismo relieve sirve a la física y al modelo (tools/make-bogo.mjs).
export const EDGE = 381, HALF = 8.5, TOP = 120, GATE = -192; // borde oriental de la ciudad, media calzada, altura del mirador, entrada
export const VIEW = { x: 852, z: 22, r: 34 }; // mirador
const RAW = [[352, GATE], [384, GATE], [415, -194], [455, -206], [492, -250], [508, -320], [512, -385], [536, -432], [578, -440], [604, -400], [604, -330], [596, -255], [604, -185], [632, -145], [672, -150], [692, -195], [690, -270], [690, -350], [712, -400], [754, -408], [784, -372], [786, -300], [774, -225], [776, -150], [794, -85], [822, -30], [838, -2]];
export const PATH = (() => {
  const p = [], n = RAW.length, at = (i) => RAW[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3); for (let k = 0; k < m; k++) { const t = k / m, f = (q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); p.push({ x: f(0), z: f(1) }); } }
  p.push({ x: RAW[n - 1][0], z: RAW[n - 1][1] }); let s = 0; p.forEach((q, i) => { if (i) s += Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z); q.s = s; });
  const a = 50, b = s - 22, ease = 60; // plano al salir de la ciudad y al llegar; la pendiente entra y sale suave
  const g = (t) => { const L = b - a, u = Math.max(0, Math.min(L, t - a)), k = 1 / (L - ease); return u < ease ? u * u / (2 * ease) * k : u > L - ease ? 1 - (L - u) ** 2 / (2 * ease) * k : (u - ease / 2) * k; };
  p.forEach((q, i) => { q.y = TOP * g(q.s); const c = p[Math.min(i + 1, p.length - 1)], d = p[Math.max(i - 1, 0)]; q.yaw = Math.atan2(c.x - d.x, c.z - d.z); }); return p;
})();
export const LENGTH = PATH.at(-1).s;

const CELL = 24, cells = new Map(), key = (i, j) => i * 4096 + j + 2048;
PATH.forEach((q, i) => { if (i === PATH.length - 1) return; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = key(Math.floor(q.x / CELL) + a, Math.floor(q.z / CELL) + b); cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); } });
// Punto del eje más cercano (hasta ~24 m): distancia, altura e índice
export function near(x, z) {
  let b = null; for (const i of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
    const p = PATH[i], q = PATH[i + 1], dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - p.x - dx * t, z - p.z - dz * t); if (!b || d < b.d) b = { d, y: p.y + (q.y - p.y) * t, i };
  }
  return b;
}
// Espacio libre dentro de la vía o el mirador (negativo = detrás de la baranda)
export function room(x, z) { const n = near(x, z); return Math.max(EDGE + 1 - x, n ? HALF - n.d : -99, VIEW.r - Math.hypot(x - VIEW.x, z - VIEW.z)); }

const noise = (x, z) => Math.sin(x * .017 + 1) * Math.cos(z * .013) * .5 + Math.sin(x * .037 + z * .029) * .3 + Math.sin(z * .06 + 2) * Math.sin(x * .051) * .2, bell = (x, z, a, b, r, q) => Math.exp(-(((x - a) / r) ** 2 + ((z - b) / q) ** 2));
export const PEAK = { x: 640, z: 175 }; // Monserrate
export function natural(x, z) { const u = Math.max(0, x - EDGE), e = Math.min(1, u / 90), far = Math.max(0, x - 900); return e * ((u < 470 ? 122 * (u / 470) ** 1.75 : 122 + (u - 470) * .42) + noise(x, z) * (u < 470 ? 9 : 18)) + bell(x, z, PEAK.x, PEAK.z, 78, 88) * 118 + bell(x, z, 700, 430, 120, 130) * 90 + Math.min(230, far * .55) * (1 + noise(z, x) * .5) * (.55 + .45 * Math.min(1, Math.abs(z - 20) / 320)); }
export function ground(x, z) {
  if (x <= EDGE) return 0; const n = near(x, z), v = Math.hypot(x - VIEW.x, z - VIEW.z); if (v < VIEW.r + 1) return TOP; if (n && n.d < HALF + 1) return n.y;
  let w = 1 / 1500, s = natural(x, z) * w; const add = (d, y) => { if (d > 95) return; const k = 1 / Math.max(.05, d) ** 2 * (1 - d / 95) ** 2; w += k; s += y * k; };
  for (let i = 0; i < PATH.length; i += 2) { const p = PATH[i], d = Math.hypot(x - p.x, z - p.z); if (d < 104) add(d - HALF - 1, p.y); } add(v - VIEW.r - 1, TOP); add((x - EDGE) * .8, 0); return s / w;
}
