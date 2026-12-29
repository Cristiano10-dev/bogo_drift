// Modo historia: un auto prestado, cinco capítulos y un concesionario. Sólo reglas y guardado; la pantalla está en main.js.
// Aquí el garaje es propio: lo que se compra o se gana no cambia los autos de Libre, 90 seg ni Carrera.
import { CARS } from './data.js';

// ---------- Clases y precios: salen del rendimiento real de cada auto ----------
export const CLASSES = ['D', 'C', 'B', 'A', 'S'];
const TOP = [31, 50, 61, 72, 101], PRICE = [[4000, 9500], [11000, 27000], [32000, 65000], [78000, 150000], [170000, 420000]];
export const rating = (c) => Math.round(((c.power - 7.9) / 5.1 * .42 + (c.top - 48) / 32 * .28 + (c.grip - 1.18) / .3 * .2 + (c.turn - .8) / .42 * .1) * 100);
const byId = new Map(CARS.map((c) => { const r = rating(c), k = TOP.findIndex((t) => r <= t); return [c.id, { id: c.id, spec: c, rating: r, cls: k }]; }));
for (let k = 0; k < 5; k++) { const L = [...byId.values()].filter((c) => c.cls === k), a = Math.min(...L.map((c) => c.rating)), b = Math.max(...L.map((c) => c.rating)), [p, q] = PRICE[k], u = k < 2 ? 500 : k < 4 ? 1000 : 5000; for (const c of L) c.price = Math.round((p + (q - p) * (c.rating - a) / (b - a || 1)) / u) * u; }
export const info = (id) => byId.get(id);
export const inClass = (k) => [...byId.values()].filter((c) => c.cls === k).sort((a, b) => a.price - b.price);
export const money = (n) => `$${Math.round(n).toLocaleString('es-CO')}`;

// ---------- Capítulos: tres carreras y un jefe. `pace`: velocidad en recta (m/s) a la que ruedan los rivales ----------
const R = (track, amb, laps, prize, cars, pace, skill, title, who, text) => ({ track, amb, laps, prize, cars, pace, skill, title, who, text });
export const START = 'mx5', MENTOR = 'Don Chucho';
export const CHAPTERS = [
  { name: 'El taller de la 7 de Agosto', boss: 'Toño', races: [
    R('puerto', 'day', 2, 2000, ['civic22', 'cedric', 'satsuma'], 27, .86, 'La primera vuelta', MENTOR, 'Este Miata lleva años juntando polvo en mi taller. Te lo dejo si me demuestras que sabes manejar. Hoy corren en el puerto.'),
    R('sakura', 'sunset', 2, 2500, ['ae86', 'civic', 'datsun240k'], 27.5, .88, 'Los de la montaña', MENTOR, 'Allá arriba nadie frena por ti. Suelta la cola antes de la curva, no en la mitad.'),
    R('uluru', 'day', 2, 3000, ['e30s', 'civic', 'ae86'], 28, .9, 'Tierra roja', MENTOR, 'Guarda la plata que ganes. Con lo que tengas al final del capítulo te alcanza para un auto de verdad.'),
    R('cougar', 'sunset', 3, 5500, ['e30s', 'ae86', 'datsun240k'], 28.5, .92, 'El reto de Toño', 'Toño', '¿Con eso piensas correr? Mi M3 no pierde en este bosque desde hace un año. Si me ganas, te abro la puerta de la clase C.'),
  ] },
  { name: 'La noche es de los puertos', boss: 'Mara', races: [
    R('puerto', 'night', 3, 6500, ['s14', 'eclipse', 'fc'], 29, .9, 'Luces apagadas', MENTOR, 'Ya hablan de ti en los talleres. En la clase C los autos empujan más: dosifica el gas a la salida.'),
    R('canon', 'sunset', 1, 7500, ['e30', 'e34', 's15'], 29.5, .92, 'Entre las rocas', MENTOR, 'Es una sola vuelta, pero larga. El que se afana en la primera curva no llega a la última.'),
    R('sakura', 'night', 3, 8500, ['e36s', 'boss302', 'chaser'], 30, .93, 'Cerezos a oscuras', MENTOR, 'Mara te está mirando desde la baranda. Quiere saber si vales la pena.'),
    R('ciudad', 'night', 1, 17000, ['chaser', 'e36s', 'jzx100'], 30.5, .95, 'El reto de Mara', 'Mara', 'La ciudad de noche es mía. Llega primero y te presento a la gente que sí corre en serio.'),
  ] },
  { name: 'Nombre propio', boss: 'Kenji', races: [
    R('bosque', 'day', 1, 18000, ['wrx', 'nsx', 'm340'], 31, .93, 'Campo abierto', MENTOR, 'Clase B. Aquí ya no te saludan, te miden. Haz que se acuerden de tu nombre.'),
    R('uluru', 'sunset', 3, 21000, ['rx7', 'evo6', 'e92'], 31.5, .95, 'El desierto no perdona', MENTOR, 'El calor cansa las llantas y la cabeza. Si te sales, vuelve con calma.'),
    R('nevado', 'day', 1, 24000, ['evox', 'wrx', 'supra'], 32, .96, 'Paso Nevado', MENTOR, 'En la nieve de la banquina no hay agarre. Mantente en el asfalto y vas a ganar.'),
    R('sakura', 'sunset', 3, 45000, ['evo6', 'p930', 'rx7'], 32.5, .98, 'El reto de Kenji', 'Kenji', 'He bajado esta montaña mil veces. Muéstrame una sola curva que no haya visto.'),
  ] },
  { name: 'Las grandes ligas', boss: 'La Ingeniera', races: [
    R('cougar', 'day', 3, 45000, ['m4', 'camaross', 'r33'], 33, .96, 'Invitación cerrada', MENTOR, 'Nunca pensé verte aquí. Clase A: el que gana, vive de esto.'),
    R('ciudad', 'sunset', 1, 50000, ['gt500', 'g82', 'supra_tuned'], 33.5, .97, 'Hora pico', MENTOR, 'Dicen que La Ingeniera ajusta sus autos viendo tus carreras. Que vea algo bueno.'),
    R('canon', 'day', 1, 56000, ['r34', 'rwb', 'f22'], 34, .98, 'Pared contra pared', MENTOR, 'El cañón castiga al que mira la roca. Mira la salida.'),
    R('bosque', 'sunset', 1, 105000, ['g80', 'r34v', 'f40'], 34.5, 1, 'El reto de La Ingeniera', 'La Ingeniera', 'Medí cada una de tus curvas. Según mis cuentas, hoy pierdes por ocho décimas.'),
  ] },
  { name: 'La leyenda', boss: 'El Fantasma', races: [
    R('nevado', 'night', 1, 110000, ['m4csl', 'c8', 'zl1'], 35, .98, 'Sin público', MENTOR, 'Clase S. Los que corren aquí no salen en las fotos.'),
    R('puerto', 'night', 3, 120000, ['c4s', 'a90p', 'm4comp'], 35.5, 1, 'Volver al puerto', MENTOR, 'Aquí empezaste con mi Miata. Mira en qué andas ahora.'),
    R('uluru', 'night', 3, 135000, ['r35n', 'c8w', 'zl1'], 36, 1.01, 'Arena y neón', MENTOR, 'Una más y te lo encuentras. Nadie le ha visto la cara a El Fantasma.'),
    R('sakura', 'night', 3, 300000, ['lp700', 'r35n', 'c8w'], 36.5, 1.03, 'El último reto', 'El Fantasma', 'Todos los que llegaron hasta acá querían ser yo. Tú corres distinto. Demuéstralo.'),
  ] },
];
export const CREW = ['Lina', 'Beto', 'Yuri', 'Caro', 'Memo', 'Sofi', 'Nando', 'Pipe', 'Dani'];
export const RACES = CHAPTERS.flatMap((c, k) => c.races.map((r, i) => ({ ...r, id: `${k + 1}-${i + 1}`, ch: k, i, boss: i === 3, n: k * 4 + i })));
export const END = 'El Fantasma se quitó el casco: era Don Chucho. «Ese Miata fue mío cuando empecé. Ahora la leyenda eres tú».';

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
