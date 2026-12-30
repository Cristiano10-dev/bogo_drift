// Retos del día: tres turnos (mañana, tarde y noche), cada uno con tres metas y un auto legendario en juego.
// El turno sale del reloj del equipo y el sorteo sale del turno: todo el mundo juega por el mismo auto al mismo tiempo.
// No toca pantalla ni red. Guarda en el navegador: reto en curso, legendarios ganados, experiencia y estilo.
import { CARS } from './data.js';

export const LEYENDAS = CARS.filter((c) => c.leg).map((c) => c.id), TOPE = 3; // nivel máximo de un legendario
export const TURNOS = [{ n: 'mañana', de: 'de la mañana', h: 5 }, { n: 'tarde', de: 'de la tarde', h: 12 }, { n: 'noche', de: 'de la noche', h: 18 }];
// La noche va de 6 p. m. a 5 a. m.: la madrugada es del turno que empezó el día anterior
export function turno(ms) {
  const d = new Date(ms), h = d.getHours(), k = h < 5 || h >= 18 ? 2 : h < 12 ? 0 : 1, day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (h < 5 ? 1 : 0)), i = Math.round(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 864e5) * 3 + k;
  const fin = new Date(day.getFullYear(), day.getMonth(), day.getDate() + (k === 2 ? 1 : 0), [12, 18, 5][k]).getTime(); return { i, k, fin };
}
const azar = (s) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const baraja = (L, r) => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
// Se reparten los doce en orden al azar antes de volver a empezar, para que ninguno tarde semanas en salir
function ronda(b) { const L = baraja(LEYENDAS, azar(b * 7919 + 13)); return L; }
export function sorteo(i) { const n = LEYENDAS.length, b = Math.floor(i / n), L = ronda(b), p = ronda(b - 1).at(-1); if (L[0] === p) [L[0], L[1]] = [L[1], L[0]]; return L[i - b * n]; }

const mil = (v) => Math.round(v).toLocaleString('es-CO');
// v: meta según el turno. suma: acumula; si no, vale la mejor marca
export const METAS = {
  puntos: { v: [150000, 300000, 500000], suma: 1, t: (v) => `Suma ${mil(v)} puntos de drift` },
  drift: { v: [10000, 20000, 40000], t: (v) => `Haz un solo drift de ${mil(v)} puntos` },
  largo: { v: [7, 9, 12], t: (v) => `Sostén un drift ${v} segundos`, u: 's' },
  limpios: { v: [3, 4, 5], racha: 1, t: (v) => `Enlaza ${v} drifts de más de 5.000 puntos sin chocar ni trompear` },
  lados: { v: [2, 3, 4], t: (v) => `Cambia de lado ${v} veces en un mismo drift` },
  km: { v: [5, 7, 10], suma: 1, t: (v) => `Recorre ${v} km`, u: 'km' },
  mirador: { v: [1, 1, 1], suma: 1, t: () => 'Sube hasta el mirador de la ciudad' },
  lugares: { v: [2, 3, 4], suma: 1, t: (v) => `Visita ${v} lugares marcados en el mapa` },
  viaje: { v: [1, 1, 1], suma: 1, t: () => 'Llega a otra ciudad por carretera' },
  tanque: { v: [1, 1, 1], suma: 1, t: () => 'Tanquea en Tinto y Tanque' },
  objetos: { v: [5, 7, 10], suma: 1, t: (v) => `Recoge ${v} objetos en la ciudad` },
  zona: { v: [2, 3, 4], suma: 1, t: (v) => `Completa ${v} zonas de drift con al menos una estrella` },
  kmh: { v: [130, 145, 160], t: (v) => `Pasa de ${v} km/h`, u: 'km/h' },
};
const GRUPOS = [['puntos', 'drift'], ['largo', 'limpios', 'lados'], ['km', 'mirador', 'lugares', 'viaje', 'tanque', 'objetos', 'kmh']];
const CON_ZONAS = 62454; // turno desde el que se sortean metas de zonas (31 de diciembre de 2026): el reto que ya estaba en curso no cambia
export function metas(i, k) { const r = azar(i * 104729 + 7); return GRUPOS.map((G, j) => { if (j === 2 && i >= CON_ZONAS) G = [...G, 'zona', 'zona']; const id = G[Math.floor(r() * G.length)], v = METAS[id].v[k]; return { id, v, t: METAS[id].t(v) }; }); }

// Un legendario repetido sube de nivel: más potencia, velocidad y agarre
export const mejora = (spec, lv = 1) => lv < 2 ? spec : { ...spec, power: spec.power * (1 + .025 * (lv - 1)), top: spec.top * (1 + .025 * (lv - 1)), grip: spec.grip * (1 + .012 * (lv - 1)), lv };

// ---------- Nivel de piloto ----------
const base = (n) => 250 * n * (n - 1); // experiencia total para llegar al nivel n
export const NIVEL = 50, nivel = (xp) => { let n = 1; while (n < NIVEL && xp >= base(n + 1)) n++; return { n, de: xp - base(n), a: base(n + 1) - base(n) }; };
export const HUMOS = [{ n: 'Normal', lv: 1 }, { n: 'Cielo', lv: 2, c: '#6cc4ff' }, { n: 'Rosado', lv: 5, c: '#ff6fb5' }, { n: 'Lima', lv: 8, c: '#a5f04a' }, { n: 'Dorado', lv: 12, c: '#ffc21a' }, { n: 'Arcoíris', lv: 18, c: 'arco' }];
export const NEONES = [{ n: 'Sin neón', lv: 1 }, { n: 'Verde', lv: 4, c: '#2bff7a' }, { n: 'Morado', lv: 7, c: '#a04bff' }, { n: 'Dorado', lv: 10, c: '#ffb81a' }, { n: 'Arcoíris', lv: 15, c: 'arco' }];
export const TITULOS = [{ n: 'Sin título', lv: 1 }, { n: 'Piloto de barrio', lv: 3 }, { n: 'Alma de la noche', lv: 6 }, { n: 'Realeza del derrape', lv: 9 }, { n: 'Leyenda de la 26', lv: 14 }, { n: 'Mito del asfalto', lv: 20 }];
const TIPOS = { humo: HUMOS, neon: NEONES, titulo: TITULOS }, NOMBRE = { humo: 'Humo', neon: 'Neón', titulo: 'Título' };
export const premios = Object.entries(TIPOS).flatMap(([k, L]) => L.map((p, i) => ({ ...p, k, i, t: `${NOMBRE[k]} «${p.n}»` }))).filter((p) => p.lv > 1).sort((a, b) => a.lv - b.lv);
// Lo que otros ven de un piloto: [nivel, humo, neón, título]. Lo que llega de la red se valida
export function aspecto(a) { if (!Array.isArray(a) || a.length !== 4 || !a.every((v) => Number.isInteger(v) && v >= 0 && v <= NIVEL) || a[0] < 1) return null; const [lv, h, n, t] = a, ok = (L, i) => L[i] && L[i].lv <= lv ? i : 0; return { lv, humo: ok(HUMOS, h), neon: ok(NEONES, n), titulo: ok(TITULOS, t) }; }

export class Retos {
  // on: { meta(m), gana({ id, lv, nuevo }), sube(n, premios), turno() }
  constructor(store, on = {}, now = () => Date.now()) {
    this.store = store; this.on = on; this.now = now; const g = store.get('leyendas', {}); this.mios = {}; for (const id of LEYENDAS) if (Number.isInteger(g?.[id]) && g[id] > 0) this.mios[id] = Math.min(TOPE, g[id]);
    const x = store.get('xp', 0); this.xp = Number.isFinite(x) && x > 0 ? Math.floor(x) : 0; this.estilo = { humo: 0, neon: 0, titulo: 0 }; const e = store.get('estilo', {}); for (const k in TIPOS) if (this.puede(k, e?.[k])) this.estilo[k] = e[k];
    this.premio = null; this.racha = 0; this.dirty = false; this.#abre(store.get('reto', null));
  }
  #abre(s) { this.t = turno(this.now()); this.auto = sorteo(this.t.i); this.metas = metas(this.t.i, this.t.k); const ok = s && s.i === this.t.i && Array.isArray(s.p) && s.p.length === 3; this.p = this.metas.map((m, j) => ok && Number.isFinite(s.p[j]) ? Math.max(0, Math.min(m.v, s.p[j])) : 0); this.listo = !!(ok && s.listo); this.vistos = new Set(ok && Array.isArray(s.vistos) ? s.vistos : []); this.racha = 0; }
  get hechas() { return this.metas.filter((m, j) => this.p[j] >= m.v).length; }
  get queda() { return Math.max(0, this.t.fin - this.now()); }
  get nivel() { return nivel(this.xp); }
  tiene(id) { return !LEYENDAS.includes(id) || !!this.mios[id]; }
  nv(id) { return this.mios[id] ?? 0; }
  spec(c) { return mejora(c, this.nv(c.id)); }
  puede(k, i) { return !!TIPOS[k]?.[i] && TIPOS[k][i].lv <= nivel(this.xp).n; }
  viste(k, i) { if (!this.puede(k, i)) return false; this.estilo[k] = i; this.store.set('estilo', this.estilo); return true; }
  get look() { return [this.nivel.n, this.estilo.humo, this.estilo.neon, this.estilo.titulo]; }
  // Se llama seguido: cambia de turno a la hora y guarda lo acumulado
  revisa() { if (turno(this.now()).i !== this.t.i) { this.#abre(null); this.#guarda(); this.on.turno?.(); return true; } if (this.dirty) this.#guarda(); return false; }
  #guarda() { this.dirty = false; this.store.set('reto', { i: this.t.i, p: this.p, listo: this.listo, vistos: [...this.vistos] }); this.store.set('xp', this.xp); }
  suma(n) { if (!(n > 0)) return; const a = this.nivel.n; this.xp += Math.round(n); this.dirty = true; const b = this.nivel.n; if (b > a) { this.#guarda(); this.on.sube?.(b, premios.filter((p) => p.lv > a && p.lv <= b)); } }
  // Algo pasó en el juego: avanza las metas de ese tipo
  pasa(id, v = 1) {
    if (this.listo || !(v > 0)) return; this.metas.forEach((m, j) => {
      if (m.id !== id || this.p[j] >= m.v) return; const M = METAS[id], q = Math.min(m.v, M.suma ? this.p[j] + v : Math.max(this.p[j], v)); if (q === this.p[j]) return; this.p[j] = q; this.dirty = true; if (q >= m.v) { this.#guarda(); this.on.meta?.(m); this.suma(300); }
    });
    if (this.hechas === 3) this.#gana();
  }
  // Un drift terminado: { points, time, links, reason, counted }
  drift(e) {
    if (!e?.counted) { if (e && e.reason !== 'fin') this.#corta(); return; } this.suma(e.points / 200); this.pasa('puntos', e.points); this.pasa('drift', e.points); this.pasa('largo', e.time); this.pasa('lados', e.links);
    if (e.reason !== 'fin') this.#corta(); else if (e.points >= 5000) this.pasa('limpios', ++this.racha);
  }
  #corta() { this.racha = 0; if (this.listo) return; this.metas.forEach((m, j) => { if (METAS[m.id].racha && this.p[j] < m.v && this.p[j]) { this.p[j] = 0; this.dirty = true; } }); }
  lugar(n) { if (this.vistos.has(n)) return; this.vistos.add(n); this.dirty = true; this.pasa('lugares', 1); }
  #gana() { this.listo = true; const id = this.auto, a = this.nv(id), lv = Math.min(TOPE, a + 1); this.mios[id] = lv; this.store.set('leyendas', this.mios); this.premio = { id, lv, nuevo: !a, tope: a === TOPE }; this.#guarda(); this.on.gana?.(this.premio); this.suma(a === TOPE ? 2500 : 1000); }
}
// «2 h 14 min», para la cuenta regresiva
export const falta = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };
export const avance = (m, p) => { const u = METAS[m.id].u, f = (v) => u === 'km' || u === 's' ? (Math.floor(v * 10) / 10).toLocaleString('es-CO') : mil(Math.floor(v)); return `${f(p)} de ${f(m.v)}${u ? ' ' + u : ''}`; };
