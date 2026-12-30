// Personas que apoyaron el juego en Ko-fi y ahora viven en él. La lista está en public/donantes.txt, un código por línea.
// El código se arma en el menú (Dona y sal en el juego), viaja en el mensaje de Ko-fi y se copia a la lista después de revisarlo.
import { K } from './plan.js';

export const HOMES = [['bogo', 'Bogo'], ['medellin', 'Medellín'], ['cali', 'Cali'], ['tokio', 'Tokio'], ['losangeles', 'Los Ángeles'], ['dubai', 'Dubái']];
export const FACES = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]; // el 5 es Don Chucho
export const INKS = [null, '#c8332c', '#e9e4d8', '#2a5fb8', '#e0a62a', '#2b2f36', '#2f8f5d', '#d9708f', '#6b4db0', '#d8702a', '#4f9fbe'], INKN = ['Original', 'Rojo', 'Blanco', 'Azul', 'Amarillo', 'Negro', 'Verde', 'Rosado', 'Morado', 'Naranja', 'Celeste'];
export const MOVES = [['aplaude', 'Aplaude'], ['brinca', 'Brinca'], ['punio', 'Puño arriba'], ['celular', 'Graba'], ['cruzada', 'Brazos cruzados'], ['habla', 'Conversa']];
export const nick = (s) => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
// BOGO-cali-3-5-1-Ana María
export const code = (d) => `BOGO-${d.city}-${d.face}-${d.ink}-${d.move}-${nick(d.name)}`;
export function parse(line) {
  const m = /^\s*BOGO-([a-z]+)-(\d{1,2})-(\d{1,2})-(\d)-(.+?)\s*$/i.exec(line); if (!m) return null; const d = { city: m[1].toLowerCase(), face: +m[2], ink: +m[3], move: +m[4], name: nick(m[5]) };
  return HOMES.some(([id]) => id === d.city) && d.face < FACES.length && d.ink < INKS.length && d.move < MOVES.length && d.name ? d : null;
}
export const list = (text) => String(text).split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).map(parse).filter(Boolean);
// Dónde se para cada quien: primero en las estaciones, repartidos, y después alrededor del punto de encuentro
export function homes(map, L) {
  const mine = L.filter((d) => d.city === map.id), S = map.stations ?? [], P = [], out = [], ok = (x, z) => map.dist(x, z, 0) > .7 && map.vias.edge(x, z) > .9 && map.height(x, z, 0) < .05 && !P.some((q) => Math.hypot(q.x - x, q.z - z) < 1.15) && !map.spawns.some((q) => Math.hypot(q.x - x, q.z - z) < 4) && !S.some((s) => s.bays.some(([a, b]) => Math.hypot(a - x, b - z) < 3.4)); if (!mine.length) return out;
  const push = (x, z, yaw) => { if (ok(x, z)) P.push({ x, z, yaw }); };
  for (const [u, v] of [[3.1, -3.9], [-2.4, -3.8], [6.6, -3.6], [-6.8, -3.7], [8.4, -1.4], [-8.4, -1.2], [8.9, 1.6], [-8.9, 1.4]]) for (const s of S) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); push(s.x + c * u + n * v, s.z - n * u + c * v, s.yaw - u * .06); }
  if (P.length < mine.length) { const a = map.spawns, X = a.reduce((t, q) => t + q.x / a.length, 0), Z = a.reduce((t, q) => t + q.z / a.length, 0); for (let r = 20 * K; r < 130 * K && P.length < mine.length; r += 2.4) for (let i = 0, n = Math.floor(r * 2.4); i < n && P.length < mine.length; i++) { const t = i / n * 6.283; push(X + Math.cos(t) * r, Z + Math.sin(t) * r, Math.atan2(-Math.cos(t), -Math.sin(t))); } }
  mine.forEach((d, i) => { if (P[i]) out.push({ ...P[i], y: 0, m: FACES[d.face], ink: INKS[d.ink], clip: MOVES[d.move][0], name: d.name }); }); return out;
}
let got; export const donors = (base) => got ??= fetch(`${base}donantes.txt`, { cache: 'no-cache' }).then((r) => r.ok ? r.text() : '').then(list).catch(() => []);
