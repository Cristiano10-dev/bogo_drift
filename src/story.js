// Modo historia: el Miata de Nico, cinco capítulos y un concesionario. Sólo reglas y guardado; la pantalla está en main.js
// y lo que se dice, en voces.json (sale de tools/voces/guion.mjs).
// Aquí el garaje es propio: lo que se compra o se gana no cambia los autos de Libre, 90 seg ni Carrera.
import { CARS } from './data.js';

// ---------- Clases y precios: salen del rendimiento real de cada auto ----------
export const CLASSES = ['D', 'C', 'B', 'A', 'S'];
const TOP = [31, 50, 61, 72, 101], PRICE = [[4000, 9500], [11000, 27000], [32000, 65000], [78000, 150000], [170000, 420000]];
export const rating = (c) => Math.round(((c.power - 7.9) / 5.1 * .42 + (c.top - 48) / 32 * .28 + (c.grip - 1.18) / .3 * .2 + (c.turn - .8) / .42 * .1) * 100);
const byId = new Map(CARS.filter((c) => !c.leg).map((c) => { const r = rating(c), k = TOP.findIndex((t) => r <= t); return [c.id, { id: c.id, spec: c, rating: r, cls: k }]; }));
for (let k = 0; k < 5; k++) { const L = [...byId.values()].filter((c) => c.cls === k), a = Math.min(...L.map((c) => c.rating)), b = Math.max(...L.map((c) => c.rating)), [p, q] = PRICE[k], u = k < 2 ? 500 : k < 4 ? 1000 : 5000; for (const c of L) c.price = Math.round((p + (q - p) * (c.rating - a) / (b - a || 1)) / u) * u; }
export const info = (id) => byId.get(id);
export const inClass = (k) => [...byId.values()].filter((c) => c.cls === k).sort((a, b) => a.price - b.price);
export const money = (n) => `$${Math.round(n).toLocaleString('es-CO')}`;

// ---------- Capítulos: tres carreras y un jefe. `pace`: velocidad en recta (m/s) a la que ruedan los rivales ----------
const R = (track, amb, laps, prize, cars, pace, skill, title) => ({ track, amb, laps, prize, cars, pace, skill, title });
export const START = 'mx5';
export const CHAPTERS = [
  { name: 'El Miata de Nico', boss: 'Toño', races: [
    R('puerto', 'day', 2, 2000, ['civic22', 'cedric', 'satsuma'], 27, .86, 'La primera vuelta'),
    R('sakura', 'sunset', 2, 2500, ['ae86', 'civic', 'datsun240k'], 27.5, .88, 'Los de la montaña'),
    R('uluru', 'day', 2, 3000, ['e30s', 'civic', 'ae86'], 28, .9, 'Tierra roja'),
    R('cougar', 'sunset', 3, 5500, ['e30s', 'ae86', 'datsun240k'], 28.5, .92, 'El reto de Toño'),
  ] },
  { name: 'La que lo esperó', boss: 'Mara', races: [
    R('puerto', 'night', 3, 6500, ['s14', 'eclipse', 'fc'], 29, .9, 'Luces apagadas'),
    R('canon', 'sunset', 1, 7500, ['e30', 'e34', 's15'], 29.5, .92, 'Entre las rocas'),
    R('sakura', 'night', 3, 8500, ['e36s', 'boss302', 'chaser'], 30, .93, 'Cerezos a oscuras'),
    R('ciudad', 'night', 1, 17000, ['chaser', 'e36s', 'jzx100'], 30.5, .95, 'El reto de Mara'),
  ] },
  { name: 'La séptima curva', boss: 'Kenji', races: [
    R('bosque', 'day', 1, 18000, ['wrx', 'nsx', 'm340'], 31, .93, 'Campo abierto'),
    R('uluru', 'sunset', 3, 21000, ['rx7', 'evo6', 'e92'], 31.5, .95, 'El desierto no perdona'),
    R('nevado', 'day', 1, 24000, ['evox', 'wrx', 'supra'], 32, .96, 'Paso Nevado'),
    R('sakura', 'sunset', 3, 45000, ['evo6', 'p930', 'rx7'], 32.5, .98, 'El reto de Kenji'),
  ] },
  { name: 'La misma firma', boss: 'La Ingeniera', races: [
    R('cougar', 'day', 3, 45000, ['m4', 'camaross', 'r33'], 33, .96, 'Invitación cerrada'),
    R('ciudad', 'sunset', 1, 50000, ['gt500', 'g82', 'supra_tuned'], 33.5, .97, 'Hora pico'),
    R('canon', 'day', 1, 56000, ['r34', 'rwb', 'f22'], 34, .98, 'Pared contra pared'),
    R('bosque', 'sunset', 1, 105000, ['g80', 'r34v', 'f40'], 34.5, 1, 'El reto de La Ingeniera'),
  ] },
  { name: 'El Fantasma del Sakura', boss: 'El Fantasma', races: [
    R('nevado', 'night', 1, 110000, ['m4csl', 'c8', 'zl1'], 35, .98, 'Sin público'),
    R('puerto', 'night', 3, 120000, ['c4s', 'a90p', 'm4comp'], 35.5, 1, 'Volver al puerto'),
    R('uluru', 'night', 3, 135000, ['r35n', 'c8w', 'zl1'], 36, 1.01, 'Arena y neón'),
    R('sakura', 'night', 3, 300000, ['lp700', 'r35n', 'c8w'], 36.5, 1.03, 'El último reto'),
  ] },
];
export const CREW = ['Lina', 'Beto', 'Yuri', 'Caro', 'Memo', 'Sofi', 'Nando', 'Pipe', 'Dani'];
export const RACES = CHAPTERS.flatMap((c, k) => c.races.map((r, i) => ({ ...r, id: `${k + 1}-${i + 1}`, ch: k, i, boss: i === 3, n: k * 4 + i })));
export const END = 'Nico volvió a casa. Y el Miata, al taller de la 7 de Agosto.';

// ---------- Partida guardada ----------
const FRESH = () => ({ v: 1, money: 0, cars: [START], car: START, won: [] });
export class Story {
  constructor(store) { this.store = store; this.s = clean(store.get('historia', null)); this.at = this.next ?? RACES.at(-1); }
  #save() { this.store.set('historia', this.s); }
  get money() { return this.s.money; } get car() { return this.s.car; } get cars() { return this.s.cars; } get wins() { return this.s.won.length; }
  get next() { return RACES[this.s.won.length] ?? null; } // la primera sin ganar
  get done() { return this.s.won.length >= RACES.length; }
  get level() { return Math.min(4, Math.floor(this.s.won.length / 4)); } // clase más alta que se puede comprar y correr
  won(r) { return r.n < this.s.won.length; } open(r) { return r.n <= this.s.won.length; }
  owns(id) { return this.s.cars.includes(id); }
  prize(r) { return this.won(r) ? Math.round(r.prize * .5 / 100) * 100 : r.prize; } // repetir paga la mitad
  select(r) { if (!this.open(r)) return false; this.at = r; return true; }
  // Qué autos sirven en la carrera elegida: hasta la clase del capítulo
  fits(id, r = this.at) { return info(id).cls <= r.ch; }
  use(id) { if (!this.owns(id)) return false; this.s.car = id; this.#save(); return true; }
  status(id) { const c = info(id); return this.owns(id) ? 'mio' : c.cls > this.level ? 'cerrado' : c.price > this.s.money ? 'caro' : 'venta'; }
  buy(id) { if (this.status(id) !== 'venta') return false; this.s.money -= info(id).price; this.s.cars.push(id); this.s.car = id; this.#save(); return true; }
  // Sólo ganar paga. El drift suma un bono de hasta el 40 % del premio
  finish(r, pos, points) {
    if (pos !== 1) return { won: false, prize: 0, bonus: 0 };
    const first = !this.won(r), prize = this.prize(r), bonus = Math.round(Math.min(.4, Math.max(0, points) / 25000) * prize / 100) * 100; this.s.money += prize + bonus; if (first) this.s.won.push(r.id); this.#save();
    return { won: true, first, prize, bonus, chapter: first && r.boss, end: first && this.done };
  }
  advance() { this.at = this.next ?? this.at; }
  restart() { this.s = FRESH(); this.at = this.next; this.#save(); }
}
function clean(d) {
  if (!d || d.v !== 1 || !Array.isArray(d.cars) || !Array.isArray(d.won)) return FRESH();
  const cars = [...new Set([START, ...d.cars.filter((id) => byId.has(id))])]; let n = 0; while (n < RACES.length && d.won[n] === RACES[n].id) n++;
  return { v: 1, money: Number.isFinite(d.money) && d.money > 0 ? Math.floor(d.money) : 0, cars, car: cars.includes(d.car) ? d.car : START, won: RACES.slice(0, n).map((r) => r.id) };
}
