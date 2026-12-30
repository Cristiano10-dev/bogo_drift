import * as THREE from 'three';
import { CARS, TRACKS, CITY, CITIES } from './data.js';
import { World } from './world.js';
import { Car, STEP, ASSIST } from './physics.js';
import { Progress, Bot, bump, touch, clockText } from './race.js';
import { DriftScore, gradeOf } from './score.js';
import { Fx } from './fx.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { ROAD } from './map.js';
import { Crowd } from './crowd.js';
import { Replay } from './replay.js';
import { Air } from './air.js';
import { Parked } from './parked.js';
import { Retos, LEYENDAS, TURNOS, HUMOS, NEONES, TITULOS, premios, aspecto, falta, avance } from './retos.js';
import { Pasada, Marcas, estrellas, ESTRELLAS } from './zonas.js';
import { PintaZonas } from './pintazonas.js';
import { Ladeo, SENS, esCelular } from './ladeo.js';
import { Neones, neonDe, humoDe, colorDe } from './neon.js';
import { Letreros } from './letrero.js';
import { Tanques } from './tanque.js';
import { Pump, KOFI } from './estaciones.js';
import { donors, code, nick, HOMES, FACES, INKS, INKN, MOVES } from './donantes.js';
import { noZoom } from './zoom.js';
import { metrics } from './metrics.js';
import { Items, KINDS } from './items.js';
import { Duel } from './duel.js';
import { Pickups } from './pickups.js';
import { Nav, along, point, salida } from './nav.js';
import { CityChart } from './chart.js';
import { Ranking } from './ranking.js';
import { Scenes, Radio, before, after } from './scenes.js';
import { Story, RACES, CHAPTERS, CLASSES, CREW, START, END, info, inClass, money } from './story.js';
import { Cine } from './cine.js';
import { Chat, Historial, hora, VER, GUARDA, clean as cleanText, FRASES } from './chat.js';
import { Net, cleanCode, cleanName } from './net.js';

const $ = (i) => document.getElementById(i), fmt = (n) => Math.round(n).toLocaleString('es-CO'), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
noZoom(); try { metrics(); } catch (e) { console.warn('métricas', e); }
const RAD = 180 / Math.PI, MODES = [{ id: 'free', name: 'Libre', note: 'Ciudad Bogo, en línea' }, { id: 'story', name: 'Historia', note: 'Gana y compra autos', laps: 3 }, { id: 'timed', name: '90 seg', note: 'Suma puntos', secs: 90 }, { id: 'race', name: 'Carrera', note: 'Contra rivales', laps: 3 }];
const laps = () => tale() ? story.at.laps : track.laps ?? mode.laps; // los circuitos largos se corren a una vuelta
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('bogo-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bogo-' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } } };

const story = new Story(store), tale = () => mode.id === 'story', carOf = (id) => CARS.findIndex((c) => c.id === id); const retos = new Retos(store, {
  meta: (m) => { news(`Meta cumplida: ${m.t}. +300 de experiencia`, 'hot'); sound.chime([0, 4, 7, 12], 'triangle', .2, .1); },
  gana: (p) => premioUi(p), sube: (n, L) => { news(`Subiste al nivel ${n}${L.length ? `. Ganaste: ${L.map((q) => q.t).join(', ')}` : ''}`, 'hot'); sound.chime([7, 12, 16, 19], 'triangle', .2, .1); retoUi(); }, turno: () => { retoUi(); if (screen === 'play') news(`Empezó el reto ${TURNOS[retos.t.k].de}: ganas ${CARS[carOf(retos.auto)].name}`, 'hot'); },
}); let wasTale = false, jump = false;
let items = null;
const lite = matchMedia('(pointer:coarse)').matches;
const quality = store.get('gfx', lite ? 1 : 2), world = new World($('view'), lite, quality), fx = new Fx(world.scene), pickups = new Pickups(world.scene), crowd = new Crowd(world.scene, !quality), replay = new Replay(), air = new Air(world.scene, quality), parked = new Parked(world.scene, world), tanques = new Tanques(world.scene, quality), letreros = new Letreros(world.scene), pinta = new PintaZonas(world.scene), pasada = new Pasada(), pump = new Pump(), sound = new Sound(), score = new DriftScore();
// Los celulares sólo dejan sonar lo que nace en un toque: el audio se abre en el primero y se retoma si el sistema lo pausó
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { if (sound.ctx?.state !== 'running') sound.start(); }, true);
let vozOn = store.get('voz', true) !== false; const sub = (who, text) => { $('subWho').textContent = who; $('subText').textContent = text; $('escena').classList.toggle('on', !!text); }, scenes = new Scenes({ world, crowd, sound, ui: sub, voice: () => vozOn }), radio = new Radio(sound, sub, () => vozOn);
tanques.prep = (g) => world.ready(g); parked.load().catch((e) => console.error('estacionados', e)); const cast = crowd.load(import.meta.env.BASE_URL).catch((e) => console.error('público', e));
// Si la calidad se eligió a mano se respeta; si el equipo no alcanza, se avisa una vez
world.fixed = store.get('gfx', null) !== null; { const k = 'nivel' + quality + (world.fixed ? 'f' : ''); world.step(store.get(k, 0)); world.onStep = (n) => store.set(k, n); } world.onSlow = () => news('Tu equipo va justo. Puedes bajar Gráficos en Ayuda de drift', 'bad');
// El modo libre es la ciudad: siempre se empieza ahí, con un auto al azar. Las demás pistas quedan para 90 seg, carrera y salas privadas
let pista = TRACKS.find((t) => t.id === store.get('track')) ?? TRACKS[0], track = CITY, mode = MODES[0], carIdx = 0;
const cityOn = () => mode.id === 'free' && (!net.active || net.city), ownCar = () => Math.max(0, CARS.findIndex((c) => c.id === store.get('car') && retos.tiene(c.id)));
let fixed = store.get('cityCar', null); if (!CARS.some((c) => c.id === fixed) || !retos.tiene(fixed)) fixed = null; // auto elegido para la ciudad; null = al azar en cada entrada
const cityCar = () => fixed ? CARS.findIndex((c) => c.id === fixed) : luck();
const luck = () => { let i; do i = Math.floor(Math.random() * CARS.length); while (i === carIdx || !retos.tiene(CARS[i].id) || lite && SIZE[CARS[i].id] > 2.2e6); return i; };
let screen = 'load', paused = false, map, car, view, clock = 0, camMode = 0, hintT = 0, over = false, hold = 0, endAt = 0, boot = true;
const COLORS = ['#f0381b', '#3f8cff', '#ffc21a', '#35c46a', '#c46bff', '#ff8a3c', '#38d0d6', '#ff6fa8'], IDLE = { steer: 0, throttle: 0, brake: 0, hand: 0 };
const tint = new THREE.Color(), dust = new THREE.Color();
const show = (s) => { screen = s; document.body.dataset.screen = s; };

// ---------- Carga ----------
const SIZE = { one1: 1.73e6, noire: 1.26e6, centenario: 1.38e6, svj: 0.78e6, sian: 2.68e6, p1gtr: 1.68e6, countach: 0.79e6, demon: 0.88e6, delta: 3.55e6, evo190: 1.13e6, sx180: 2.75e6, sl300: 0.48e6, chaser: 1.46e6, r33: 1.04e6, evo3: 0.20e6, evox: 0.52e6, eclipse: 0.99e6, a90p: 0.55e6, a90: 4.52e6, r35n: 1.96e6, datsun240k: 1.09e6, civicr: 1.85e6, civic22: 0.72e6, g80: 4.53e6, m4comp: 5.92e6, m340: 2.31e6, boss302: 2.17e6, mustang: 1.75e6, zl1: 0.96e6, camaross: 0.79e6, chal70: 2.80e6, c8w: 1.69e6, c4s: 1.10e6, lp700: 1.00e6, losangeles: 7.48e6, dubai: 7.34e6, desierto: 1.29e6, pacifico: .73e6, oriente: .73e6, bogo: 11.38e6, medellin: 11.82e6, cali: 9.87e6, linea: 1.44e6, valle: 1.44e6, tokio: 10.92e6, andes: 1.43e6, mar: .73e6, regreso: .73e6, cougar: 7.63e6, uluru: 3.46e6, sakura: 5.81e6, puerto: 3.67e6, nevado: 3.14e6, ciudad: 1.64e6, canon: 1.59e6, bosque: 2.65e6, monalisa: 1.74e6, ae86: 2.86e6, jzx100: 0.62e6, s15: 3.22e6, supra: 3.18e6, supra_tuned: 1.83e6, supra_ff: 0.57e6, r34: 0.77e6, rx7: 0.69e6, fc: 0.55e6, s14: 0.18e6, p930: 0.54e6, nsx: 0.59e6, mx5: 0.39e6, civic: 1.38e6, wrx: 0.20e6, challenger: 0.81e6, cedric: 0.52e6, e30: 1.30e6, e30s: 1.25e6, e36s: 1.62e6, e34: 0.72e6, e39: 0.92e6, e92: 1.75e6, f22: 1.75e6, m4: 1.38e6, g82: 1.17e6, m4csl: 1.00e6, evo6: 1.33e6, rwb: 2.10e6, camaro: 1.22e6, gt500: 1.07e6, charger: 2.73e6, f40: 0.76e6, c8: 1.95e6, r34v: 1.30e6, satsuma: 2.39e6 };
async function loadTrack() {
  show('load'); $('loadText').textContent = track.city ? `Entrando a ${track.name}` : `Cargando ${track.name}`; mark();
  let got = 0; const all = SIZE[track.id] + SIZE[CARS[carIdx].id], on = (n) => { got += n; $('loadBar').style.width = Math.min(98, got / all * 100) + '%'; };
  try {
    const [m] = await Promise.all([world.setTrack(track, on), pickCar(carIdx, on)]);
    ground(m); car = new Car(specNow(), map, assistNow()); prog = new Progress(map, laps() ?? 3); for (const e of rivals.views.values()) e.drop(); rivals.views.clear(); toStart();
    if (map.deep) way.nav = new Nav(map).ready();
    await world.compile();
    menuUi(); show('menu'); roomUi(); if (later) { later = false; return loadTrack(); } if (boot) { boot = false; invite(); } if (pending) { const m = pending; pending = null; go(m); }
  } catch (e) { console.error(e); $('loadText').textContent = 'No se pudo cargar la pista. Revisa la conexión y recarga la página.'; }
}
// Lo que depende del mapa: ítems, público, minimapa, metas y ambiente
const mark = () => { document.body.dataset.place = track.id; document.body.dataset.town = track.city ? 'on' : ''; world.ambience = ambNow(); };
function ground(m) { map = m; items = map.items ? new Items(map.items) : null; pickups.build(items); crowd.build(map); parked.build(map); tanques.build(map, world.ambience); letreros.build(map, world.ambience); pinta.build(map, world.ambience); pasada.clear(); coronas(); pump.reset(); replay.clear(); dress(); air.dress(track, world.ambience); fx.clear(); GOALS.splice(0, GOALS.length, ...(map.goals ?? [])); PLACES.splice(0, PLACES.length, ...(map.places ?? [])); mini.build(); setupUi(); }
const specNow = () => retos.spec(CARS[carIdx]); // un legendario repetido llega mejorado
async function pickCar(i, on) {
  carIdx = (i + CARS.length) % CARS.length; if (tale()) story.use(CARS[carIdx].id); else if (!cityOn()) store.set('car', CARS[carIdx].id); if (net.active && net.players[net.slot]?.car !== CARS[carIdx].id) net.setCar(CARS[carIdx].id); if (screen === 'menu') { menuUi(); roomUi(); }
  const v = await world.setCar(CARS[carIdx].id, on); view = v; if (car) { car.spec = specNow(); }
}
const place = (n) => { replay.clear(); repAsk = null; car.reset(n.x, n.z, n.yaw, n.y); prev = snap(); view?.fx.last.fill(null); camPos = null; for (const r of net.remotes.values()) r.touch = {}; };
const shift = (n, o) => ({ x: n.x + Math.cos(n.yaw) * o, z: n.z - Math.sin(n.yaw) * o, yaw: n.yaw });
const toStart = () => { // parrilla: dos por fila para que nadie aparezca encima de otro
  if (map.deep) { const far = (s) => Math.min(99, ...[...net.remotes.values()].map((r) => r.pos ? Math.hypot(r.pos.x - s.x, r.pos.z - s.z) : 99)); place([...map.spawns].sort(() => Math.random() - .5).sort((a, b) => (far(b) > 7) - (far(a) > 7))[0]); return; }
  const L = map.line, s = net.active ? net.slot : bots.length ? 3 : 0, n = map.nearest(...L[(L.length - (s >> 1) * 4) % L.length]), o = net.active || bots.length ? (s % 2 ? -2.1 : 2.1) : 0;
  place(shift(n, o)); prog.reset(car.x, car.z);
};
function respawn() { bank(score.finish('fin')); if (map.deep) { place(map.nearest(car.x, car.z)); return; } if (mode.laps) { place(map.nearest(...map.line[prog.i])); return; } let i = map.nearest(car.x, car.z).i, k = 0; const L = map.line; while (map.surface(...L[i]) !== ROAD && k++ < L.length) i = (i + 1) % L.length; place(map.nearest(...L[i])); }

// ---------- Garaje ----------
const bestKey = () => `best-${track.id}`, best = () => store.get(bestKey(), { drift: 0, timed: 0 });
function menuUi() {
  const c = CARS[carIdx]; $('carName').textContent = c.name + (retos.nv(c.id) > 1 ? ' ' + 'I'.repeat(retos.nv(c.id)) : ''); retoUi(); $('modes').querySelectorAll('input').forEach((i) => { i.checked = i.value === mode.id; }); const azar = cityOn() && !fixed, T = tale(), own = T && info(c.id); document.body.dataset.mode = mode.id; $('carKind').innerHTML = T ? `Clase ${CLASSES[own.cls]} <u>Concesionario</u>` : azar ? 'Te tocó al azar <u>Elegir auto</u>' : `${c.leg ? 'Legendario' : `${carIdx + 1} de ${CARS.length - LEYENDAS.length}`} <u>Ver todos</u>`;
  $('autoBtn').innerHTML = `<img src="${thumb(c.id)}" alt="" width="54" height="27"><span>${azar ? 'Al azar' : c.name}<small>${azar ? 'Uno distinto cada vez que entras' : T ? `Clase ${CLASSES[own.cls]}. ${story.cars.length === 1 ? 'Tu único auto' : `Tienes ${story.cars.length} autos`}` : c.kind}</small></span><b>›</b>`; $('trackLab').textContent = T ? 'Carrera' : 'Lugar'; $('trackBtn').innerHTML = `${outline(track.line)}<span>${T ? story.at.title : track.name}<small>${T ? `${track.name}, ${story.at.laps === 1 ? '1 vuelta' : `${story.at.laps} vueltas`}` : track.place}</small></span><b>›</b>`; taleUi(); markCar();
  const B = bars(specNow());
  if (!$('stats').children.length) $('stats').innerHTML = B.map(([n]) => `<div><dt>${n}</dt><dd><i></i></dd></div>`).join('');
  $('stats').querySelectorAll('i').forEach((e, i) => { e.style.width = clamp(B[i][1], .08, 1) * 100 + '%'; });
  const b = best(); $('record').textContent = T ? '' : b.drift ? `Mejor drift aquí: ${fmt(b.drift)}${b.timed ? `. Mejor en 90 segundos: ${fmt(b.timed)}` : ''}${b.race ? `. Mejor carrera: ${clockText(b.race)}` : ''}` : 'Todavía no tienes récord en esta pista.';
}
const markCar = () => document.querySelectorAll('#cars button').forEach((b) => b.classList.toggle('on', b.dataset.id === (cityOn() && !fixed ? '' : CARS[carIdx].id)));
const thumb = (id) => `${import.meta.env.BASE_URL}thumbs/${id}.webp`;
const outline = (l) => { const x = l.map((p) => p[0]), y = l.map((p) => p[1]), a = Math.min(...x) - 14, b = Math.min(...y) - 14; return `<svg viewBox="${a} ${b} ${Math.max(...x) - a + 14} ${Math.max(...y) - b + 14}" aria-hidden="true"><path d="M${l.map((p) => p.join(' ')).join('L')}Z" vector-effect="non-scaling-stroke" style="stroke-width:3"/></svg>`; };
const radios = (el, name, list, cur, cb) => { el.insertAdjacentHTML('beforeend', list.map((o) => `<label><input type="radio" name="${name}" value="${o.id}" ${o === cur ? 'checked' : ''}>${o.line ? outline(o.line) : ''}${o.name}<small>${o.place ?? o.note}</small></label>`).join('')); el.addEventListener('change', (e) => cb(list.find((o) => o.id === e.target.value))); };
radios($('tracks'), 'track', TRACKS, pista, (t) => { $('trackBox').close(); pista = t; store.set('track', t.id); if (net.host) net.setup(pista.id, mode.id); goTo(); });
// Lleva a donde toca según modo y sala: la ciudad, la pista elegida o la que manda la sala
function goTo(room) {
  const T = tale(), swap = T !== wasTale, w = cityOn() ? track.city && !track.link ? track : CITY : room ?? (T ? TRACKS.find((t) => t.id === story.at.track) : pista); if (w === track && !swap && world.ambience === ambNow()) { menuUi(); return; }
  if (screen === 'play') garage(); const was = track; track = w; wasTale = T; if (T) carIdx = carOf(story.car); else if (w.city) carIdx = cityCar(); else if (was.city || swap) carIdx = ownCar(); if (screen !== 'load') loadTrack(); else later = true;
}
radios($('modes'), 'mode', MODES, mode, (m) => { mode = m; if (net.host) net.setup(pista.id, mode.id); goTo(); roomUi(); });
// Lo que la persona elige a mano vale en todos los modos; «Al azar» en la ciudad sortea en cada entrada
function choose(i) { i = (i + CARS.length) % CARS.length; if (cityOn()) { fixed = CARS[i].id; store.set('cityCar', fixed); store.set('car', fixed); } pickCar(i); }
const step = (d) => { if (!tale()) { let i = carIdx; do i = (i + d + CARS.length) % CARS.length; while (!retos.tiene(CARS[i].id)); choose(i); return; } const L = story.cars; if (L.length < 2) { openCars(); return; } pickCar(carOf(L[(L.indexOf(story.car) + d + L.length) % L.length])); };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
// Selectores con miniatura
const openCars = () => { carsUi(); markCar(); $('carBox').showModal(); $('cars').querySelector('.on')?.scrollIntoView({ block: 'center' }); }, allCars = () => '<button type="button" data-id=""><i class="dado" aria-hidden="true">?</i><span>Al azar<small>Que decida la suerte</small></span></button>' + `<h3>Legendarios<small>Se ganan en los retos de la mañana, la tarde y la noche. Tienes ${Object.keys(retos.mios).length} de ${LEYENDAS.length}</small></h3>` + LEYENDAS.map((id) => { const c = CARS[carOf(id)], v = retos.nv(id); return `<button type="button" data-id="${id}" class="leg${v ? '' : ' candado'}"><img src="${thumb(id)}" alt="" loading="lazy" width="300" height="150"><span>${c.name}<small>${v ? `${c.kind}. Nivel ${'I'.repeat(v)}` : id === retos.auto && !retos.listo ? 'En juego ahora' : 'Por ganar'}</small></span></button>`; }).join('') + '<h3>Todos los autos</h3>' + CARS.filter((c) => !c.leg).map((c) => `<button type="button" data-id="${c.id}"><img src="${thumb(c.id)}" alt="" loading="lazy" width="300" height="150"><span>${c.name}<small>${c.kind}</small></span></button>`).join('');
$('cars').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (tale()) { if (story.owns(b.dataset.id)) { $('carBox').close(); pickCar(carOf(b.dataset.id)); } else openBuy(b.dataset.id); return; } if (b.dataset.id && !retos.tiene(b.dataset.id)) { $('carBox').close(); openReto(); return; } $('carBox').close(); if (b.dataset.id) choose(CARS.findIndex((c) => c.id === b.dataset.id)); else { if (cityOn()) { fixed = null; store.set('cityCar', null); } pickCar(luck()); } };
carsUi(); $('carKind').onclick = $('autoBtn').onclick = openCars; $('trackBtn').onclick = () => tale() ? openStory() : $('trackBox').showModal();
document.querySelectorAll('.close').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
$('go').onclick = () => { if (cityOn()) enterCity(); else if (tale()) startTale(); else if (!net.active) go({ left: mode.secs ?? 0, hold: 0 }); else if (net.host) net.start(mode.secs); else if (raceOn && mode.id === 'free') go({ left: 0, hold: 0 }); };

// ---------- Retos del turno, nivel de piloto y premios ----------
const neones = new Neones(world.scene), humo = new THREE.Color(), miLook = () => aspecto(retos.look), ROM = ['', 'I', 'II', 'III']; let premioT = 0, retoT = 0, ultimo = null;
function retoUi() {
  const c = CARS[carOf(retos.auto)], T = TURNOS[retos.t.k], v = retos.nv(c.id), ya = retos.listo, b = $('retoBtn'); if (tale()) { b.hidden = true; } else { b.hidden = false; const h = `<img src="${thumb(c.id)}" alt="" width="54" height="27"><span>${ya ? `Reto ${T.de} cumplido` : `Reto ${T.de}`}<small>${ya ? `El próximo empieza en ${falta(retos.queda)}` : `Gana: ${c.name}. Llevas ${retos.hechas} de 3`}</small></span><b>›</b>`; if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } b.classList.toggle('listo', ya); }
  const n = `Nivel ${retos.nivel.n}`; if ($('nivelTop').textContent !== n) $('nivelTop').textContent = n; if (!$('retoBox').open) return;
  $('retoBox').style.setProperty('--leg', c.leg); $('retoH').textContent = `Reto ${T.de}`; $('retoImg').src = thumb(c.id); $('retoAuto').textContent = c.name; $('retoQue').textContent = ya ? 'Ganaste' : v ? 'Ya lo tienes. Mejóralo' : 'Cumple las tres metas y gana'; $('retoNota').textContent = ya ? `Nivel ${ROM[v]}` : v >= 3 ? 'Está al máximo: ganas 2.500 de experiencia' : v ? `Sube a nivel ${ROM[v + 1]}: más potencia y velocidad` : c.kind;
  const H = retos.metas.map((m, j) => `<li class="${retos.p[j] >= m.v ? 'ya' : ''}"><p>${m.t}<span>${retos.p[j] >= m.v ? 'Cumplida' : avance(m, retos.p[j])}</span></p><i><u style="transform:scaleX(${Math.min(1, retos.p[j] / m.v)})"></u></i></li>`).join(''); if ($('retoMetas').dataset.h !== H) { $('retoMetas').dataset.h = H; $('retoMetas').innerHTML = H; }
  $('retoFin').textContent = ya ? `El próximo reto empieza en ${falta(retos.queda)}, con otro auto.` : `Termina en ${falta(retos.queda)}. Hay tres al día: a las 5 a. m., a las 12 m. y a las 6 p. m. El auto se sortea en cada uno.`; $('retoIr').textContent = ya && screen === 'menu' ? 'Usarlo ahora' : screen === 'menu' ? 'Vamos por él' : 'Seguir';
}
function openReto() { retos.revisa(); if (!$('retoBox').open) $('retoBox').showModal(); retoUi(); }
$('retoBtn').onclick = openReto; $('retoBtn2').onclick = openReto; $('retoCol').onclick = () => { $('retoBox').close(); if (screen === 'menu' && !tale()) openCars(); else openNivel(); };
$('retoIr').onclick = () => { $('retoBox').close(); if (screen !== 'menu') return; if (retos.listo) { ultimo = null; if (!tale()) choose(carOf(retos.auto)); } else if (!net.active) $('go').click(); };
// Aviso en plena partida; al volver al garaje se ofrece usarlo
function premioUi(p) { const c = CARS[carOf(p.id)]; ultimo = p.id; $('premioImg').src = thumb(p.id); $('premioT').textContent = p.nuevo ? `¡Ganaste: ${c.name}!` : p.tope ? '¡Reto cumplido!' : `${c.name} sube a nivel ${ROM[p.lv]}`; $('premioN').textContent = p.nuevo ? 'Te espera en el garaje. Es tuyo para siempre en este equipo.' : p.tope ? '+2.500 de experiencia' : 'Más potencia, velocidad y agarre'; $('premio').hidden = false; premioT = 8; joyT = Math.max(joyT, 3); sound.chime([0, 4, 7, 12, 16, 19, 24], 'triangle', .26, .1); if (carIdx === carOf(p.id) && car) car.spec = specNow(); retoUi(); }
function openNivel() {
  const N = retos.nivel, sig = premios.find((p) => p.lv > N.n); $('nivelH').textContent = `Piloto nivel ${N.n}`; $('nivelBar').style.transform = `scaleX(${N.a ? Math.min(1, N.de / N.a) : 1})`; $('nivelN').textContent = `Te faltan ${fmt(N.a - N.de)} de experiencia para el nivel ${N.n + 1}. Se gana con drifts, metas y duelos.${sig ? ` Próximo premio: ${sig.t}, en el nivel ${sig.lv}.` : ''}`;
  for (const [k, L] of [['humo', HUMOS], ['neon', NEONES], ['titulo', TITULOS]]) { const f = $(k + 'Set'); f.querySelectorAll('label').forEach((e) => e.remove()); f.insertAdjacentHTML('beforeend', L.map((p, i) => `<label><input type="radio" name="e-${k}" value="${i}" ${retos.estilo[k] === i ? 'checked' : ''} ${retos.puede(k, i) ? '' : 'disabled'}>${p.c ? `<i style="background:${p.c === 'arco' ? 'conic-gradient(#f33,#fc3,#3f6,#3cf,#a4f,#f33)' : p.c}"></i>` : ''}${p.n}${retos.puede(k, i) ? '' : ` <small>Nivel ${p.lv}</small>`}</label>`).join('')); f.onchange = (e) => { retos.viste(k, +e.target.value); if (net.city) net.setCar(CARS[carIdx].id); }; } if (!$('nivelBox').open) $('nivelBox').showModal();
}
$('nivelTop').onclick = openNivel;
// Zonas de drift: marcador mientras se cruza y resultado al salir
let zonaFin = null, zonaT = 0;
function zonaStep(dt, live) {
  const Z = map.zonas, el = $('zona'), t = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; }, fin = zonaFin; zonaFin = null; if (zonaT > 0 && (zonaT -= dt) <= 0 && !pasada.z) el.hidden = true;
  if (!Z?.length || !live || paused || mode.id !== 'free' || duel.st === 'race' || duel.st === 'wait' || trip.busy) { if (pasada.z || pasada.antes) { pasada.clear(); if (zonaT <= 0) el.hidden = true; } return; }
  const e = pasada.step(dt, Z, { x: car.x, y: car.y ?? 0, z: car.z, vivo: score.active ? score.points : 0, mult: items?.mult ?? 1, fin }), stars = (p) => '★'.repeat(estrellas(p)) + '☆'.repeat(3 - estrellas(p));
  if (e?.t === 'entra') { el.hidden = false; el.className = ''; zonaT = 0; sound.chime([7, 12], 'triangle', .16, .07); t('zN', `Zona ${e.z.n}`); }
  if (e?.t === 'corta') { el.hidden = false; el.className = 'fin'; t('zP', '0'); t('zE', ''); t('zR', e.why === 'tiempo' ? 'Se acabó el tiempo. Cruza la zona de punta a punta' : 'Te saliste. Cruza la zona de punta a punta'); zonaT = 3; }
  if (e?.t === 'sale') {
    const c = map.id, i = e.z.i, p = e.puntos, n = nameOf(net.me) === 'Tú' ? store.get('name', 'Piloto') : nameOf(net.me), a = estrellas(marcas.mia(c, i)), q = marcas.anota(c, i, p, cleanName(n)), g = q.corona || q.primera && p > 0; el.hidden = false; el.className = 'fin' + (g ? ' gana' : ''); t('zP', fmt(p)); t('zE', stars(p)); zonaT = g ? 7 : 4.5;
    t('zR', !p ? 'Entra derrapando para sumar' : q.corona ? `¡La corona es tuya! Superaste a ${q.rey.n || 'Piloto'}` : q.primera ? '¡Estrenaste la corona de esta zona!' : q.mejora ? `Nueva marca tuya. Puesto ${q.puesto} de ${q.de}` : `Tu marca es ${fmt(q.antes)}${q.rey ? `. Corona: ${fmt(q.rey.p)}` : '. La corona es tuya'}`);
    if (estrellas(p)) retos.pasa('zona'); if (q.mejora) { retos.suma(100 * (estrellas(p) - a) + (q.corona ? 300 : 0)); net.mark(); coronas(); if ($('rankBox').open) rankUi(); } if (g) { joyT = Math.max(joyT, 3); sound.chime([0, 4, 7, 12, 16, 19], 'triangle', .24, .09); net.shout({ v: 3, z: i, p, k: Math.floor(Math.random() * 1e6) }); } else sound.chime(p ? [4, 7, 12] : [4, 0], 'triangle', .16, .09);
  }
  if (pasada.z) { const z = pasada.z, r = marcas.rey(map.id, z.i), p = pasada.puntos; t('zP', fmt(p)); t('zE', stars(p)); t('zR', r ? `Corona: ${r.id === rank.me ? 'tuya' : r.n || 'Piloto'}, ${fmt(r.p)}` : 'Corona libre'); $('zB').style.transform = `scaleX(${clamp((pasada.lado ? z.len - pasada.s : pasada.s) / z.len, 0, 1)})`; }
}
let ruta = 0, sitioT = 0;
// Cada cuadro en juego: distancia, velocidad, lugares y colores propios
function retoStep(dt, live) {
  if (premioT > 0 && (premioT -= dt) <= 0) $('premio').hidden = true; if ((retoT -= dt) <= 0) { retoT = 3; retos.revisa(); if (screen === 'menu' || $('retoBox').open) retoUi(); }
  if (live && !paused) { ruta += car.speed * dt; if (ruta > 50) { retos.pasa('km', ruta / 1000); ruta = 0; } if (!car.air) retos.pasa('kmh', car.speed * 3.6); if (map.deep && !map.link && (sitioT -= dt) <= 0) { sitioT = .4; const V = map.hill.view; if (V && Math.hypot(car.x - V.x, car.z - V.z) < V.r && Math.abs(car.y - V.y) < 4) retos.pasa('mirador'); for (const q of PLACES) if (Math.hypot(car.x - q.x, car.z - q.z) < 26 && Math.abs((car.y ?? 0) - (q.y ?? 0)) < 5) retos.lugar(`${track.id}:${q.n}`); } }
  const L = [{ id: 'yo', group: view?.group, color: neonDe(miLook(), CARS[carIdx].id) }]; for (const [id, e] of rivals.views) if (e.view) L.push({ id, group: e.view.group, color: neonDe(lookDe(id), e.car) }); neones.update(dt, L, { day: .55, sunset: .9, night: 1.25 }[world.ambience] ?? .8);
}
const looks = new Map(); function lookDe(id) { const p = net.players.find((q) => q.id === id); if (!p?.look) return null; let e = looks.get(id); if (e?.a !== p.look) { if (looks.size > 60) looks.clear(); looks.set(id, e = { a: p.look, v: aspecto(p.look) }); } return e.v; }
const humoNow = (look) => { const c = humoDe(look); return c ? colorDe(c, neones.t, humo).multiplyScalar(world.smoke) : tint; };

// ---------- Modo historia: capítulos, plata y concesionario ----------
const bars = (c) => [['Potencia', (c.power - 7) / 6], ['Velocidad', (c.top - 42) / 38], ['Agarre', (c.grip - 1.05) / .43], ['Agilidad', (c.turn - .65) / .57]];
function taleUi() {
  const T = tale(); $('saldo').hidden = !T; if (!T) return; $('plata').textContent = money(story.money); $('avance').textContent = story.done ? 'Historia completa' : `Capítulo ${story.at.ch + 1}, carrera ${story.at.i + 1} de 4`;
}
// Vitrina: en la historia, por clase y con precio; en los demás modos, todos los autos
function carsUi() {
  const T = tale(); $('carBox').querySelector('h2').innerHTML = T ? `Concesionario<small>Tienes ${money(story.money)}</small>` : 'Elige tu auto'; if (!T) { const k = 'todos' + JSON.stringify(retos.mios) + retos.t.i + retos.listo; if ($('cars').dataset.k !== k) { $('cars').innerHTML = allCars(); $('cars').dataset.k = k; } return; }
  $('cars').dataset.k = 'historia'; const card = (c) => { const s = story.status(c.id); return `<button type="button" data-id="${c.id}" class="${s}"><img src="${thumb(c.id)}" alt="" loading="lazy" width="300" height="150"><span>${c.spec.name}<small>${s === 'mio' ? 'Es tuyo' : money(c.price)}</small></span></button>`; };
  $('cars').innerHTML = `<h3>Tu garaje</h3>${story.cars.map((id) => card(info(id))).join('')}` + CLASSES.map((n, k) => { const L = inClass(k).filter((c) => !story.owns(c.id)); return L.length ? `<h3>Clase ${n}<small>${k > story.level ? `Se abre al ganarle a ${CHAPTERS[k - 1].boss}` : 'A la venta'}</small></h3>${L.map(card).join('')}` : ''; }).join('');
}
let wish = null;
function openBuy(id) {
  const c = wish = info(id), s = story.status(id); $('buyName').textContent = c.spec.name; $('buyImg').src = thumb(id); $('buyStats').innerHTML = bars(c.spec).map(([n, v]) => `<div><dt>${n}</dt><dd><i style="width:${clamp(v, .08, 1) * 100}%"></i></dd></div>`).join('');
  $('buyNote').textContent = s === 'cerrado' ? `Clase ${CLASSES[c.cls]}, ${money(c.price)}. Para poder comprarlo tienes que ganarle a ${CHAPTERS[c.cls - 1].boss}.` : s === 'caro' ? `Clase ${CLASSES[c.cls]}, ${money(c.price)}. Tienes ${money(story.money)}: te faltan ${money(c.price - story.money)}.` : `Clase ${CLASSES[c.cls]}. Te quedan ${money(story.money - c.price)} después de comprarlo.`;
  $('buyGo').hidden = s !== 'venta'; $('buyGo').textContent = `Comprar por ${money(c.price)}`; $('buyBox').showModal();
}
$('buyGo').onclick = () => { if (!wish || !story.buy(wish.id)) return; $('buyBox').close(); $('carBox').close(); sound.start(); sound.chime([0, 4, 7, 12, 16], 'triangle', .22, .1); pickCar(carOf(wish.id)); wish = null; }; $('buyNo').onclick = () => $('buyBox').close();
function openStory() {
  $('storyNote').textContent = story.done ? END : `Llevas ${story.wins} de ${RACES.length} carreras. Sólo ganar paga; repetir una ganada paga la mitad.`; $('storyReset').textContent = 'Empezar de cero'; delete $('storyReset').dataset.sure;
  $('chapters').innerHTML = CHAPTERS.map((c, k) => `<section class="${k > story.level ? 'cerrado' : ''}"><h3>${k + 1}. ${c.name}<small>Autos hasta clase ${CLASSES[k]}</small></h3><ol>${RACES.filter((r) => r.ch === k).map((r) => `<li><button type="button" data-n="${r.n}" class="${story.won(r) ? 'ganada' : ''}${r === story.at ? ' on' : ''}" ${story.open(r) ? '' : 'disabled'}><span>${r.title}<small>${TRACKS.find((t) => t.id === r.track).name}</small></span><b>${story.won(r) ? `Ganada. Repetir: ${money(story.prize(r))}` : story.open(r) ? money(r.prize) : 'Cerrada'}</b></button></li>`).join('')}</ol></section>`).join(''); { // escenas ya vistas: se repiten en la pista donde estés, sin tocar el avance
    const L = RACES.flatMap((r) => [[r.id, r.n ? r.title : 'Las llaves del Miata', before(r)], [r.id + 'b', r.n === RACES.length - 1 ? 'El final' : `Lo que contó ${CHAPTERS[r.ch].boss}`, after(r)]]).filter(([k, , l]) => l && (seen.has(k) || RACES.some((r) => story.won(r) && (r.id === k || r.id + 'b' === k)))); $('escH').hidden = !L.length; $('escenas').innerHTML = L.map(([k, n]) => `<button type="button" data-k="${k}">${n}</button>`).join('');
  } $('storyBox').showModal(); $('chapters').querySelector('.on')?.scrollIntoView({ block: 'center' });
}
$('chapters').onclick = (e) => { const b = e.target.closest('button'); if (!b || !story.select(RACES[+b.dataset.n])) return; $('storyBox').close(); goTo(); roomUi(); };
$('escenas').onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (!k) return; const r = RACES.find((q) => k.startsWith(q.id)); $('storyBox').close(); act(k, k.endsWith('b') ? after(r) : before(r), { rival: rivalOf(r), end: k === '5-4b' }); };
$('storyReset').onclick = () => { const b = $('storyReset'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Se borran tu plata y tus autos. Toca otra vez para confirmar'; return; } story.restart(); seen.clear(); store.set('historia-vistas', []); $('storyBox').close(); if (track.id === story.at.track) pickCar(carOf(story.car)); goTo(); roomUi(); };
// La escena sale la primera vez; al repetir la carrera se va directo a la parrilla
const seen = new Set(store.get('historia-vistas', [])), spotNow = () => ({ x: car.x, z: car.z, yaw: car.yaw }), rivalOf = (r) => r.boss ? r.cars[0] : null;
async function act(key, L, o = {}) { if (!L || scenes.on) return; document.activeElement?.blur(); await Promise.race([cast, new Promise((k) => setTimeout(k, 5000))]); await scenes.play(L, { at: spotNow(), map, ...o }); camPos = null; seen.add(key); store.set('historia-vistas', [...seen]); }
async function startTale() {
  const r = story.at; if (!story.fits(CARS[carIdx].id)) { openCars(); return; } if (scenes.on) return; radio.warm(); if (!story.won(r) && !seen.has(r.id)) await act(r.id, before(r), { rival: rivalOf(r) }); if (screen === 'menu' && tale()) go({ left: 0, hold: 0 });
}
async function leave() { // del resultado al garaje, pasando por la escena del jefe vencido
  const r = story.at, L = jump && tale() ? after(r) : null; if (!L) { garage(); return; } $('result').close(); fin = 0; over = true; paused = false; hold = 0; bots = []; rivals.clear(); fx.clear(); stopReplay(); radio.reset(); toStart(); show('menu'); await act(r.id + 'b', L, { rival: rivalOf(r), end: r.n === RACES.length - 1 }); garage();
}
$('escSkip').onclick = (e) => { e.stopPropagation(); scenes.skip(); }; $('escena').onclick = () => scenes.next();

// ---------- Ranking de duelos ----------
const rank = new Ranking(store, cleanName), marcas = new Marcas(store, cleanName, rank.me); let rankZ = false, rankI = 0;
const coronas = () => { if (map?.zonas?.length) pinta.crown(map.zonas.map((z) => marcas.rey(map.id, z.i))); }, conZonas = () => (map?.zonas?.length ? map : null);
function zonasUi(m) { // tabla de una zona de la ciudad actual
  const Z = m.zonas, z = Z[rankI] ?? Z[0], T = marcas.top(m.id, z.i), at = T.findIndex((q) => q.id === rank.me) + 1, H = Z.map((q) => `<button type="button" data-i="${q.i}" aria-pressed="${q === z}">${q.n}</button>`).join(''); if ($('rzona').dataset.h !== H) { $('rzona').dataset.h = H; $('rzona').innerHTML = H; }
  const row = (q, i) => { const tr = document.createElement('tr'); [`${i}.º`, q.n || 'Piloto', fmt(q.p)].forEach((v, k) => { const td = document.createElement('td'); td.textContent = v; if (k === 1 && i === 1) td.className = 'rey'; tr.append(td); }); if (q.id === rank.me) tr.className = 'me'; return tr; }, L = T.slice(0, 20).map((q, i) => row(q, i + 1)); if (at > 20) L.push(row(T[at - 1], at)); if (!L.length) { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 3; td.textContent = 'La corona está libre. Sé la primera persona en marcar aquí.'; tr.append(td); L.push(tr); }
  $('rankHead').innerHTML = '<th scope="col">Puesto</th><th scope="col">Piloto</th><th scope="col">Puntos</th>'; $('rankRows').replaceChildren(...L); $('rankMine').textContent = at ? `${track.name}, ${z.n}: vas en el puesto ${at} de ${T.length}, con ${'★'.repeat(estrellas(T[at - 1].p)) || 'cero estrellas'}.` : `${track.name}, ${z.n}: todavía no tienes marca. Estrellas a los ${ESTRELLAS.map(fmt).join(', ')} puntos.`;
}
$('pDuelos').onclick = () => { rankZ = false; rankUi(); }; $('pZonas').onclick = () => { rankZ = true; rankUi(); }; $('rzona').onclick = (e) => { const b = e.target.closest('button'); if (b) { rankI = +b.dataset.i; rankUi(); $('rzona').querySelector(`[data-i="${rankI}"]`)?.focus(); } };
function rankUi() {
  const m = conZonas(), Z = rankZ && !!m; $('pZonas').hidden = !m; $('pDuelos').setAttribute('aria-pressed', !Z); $('pZonas').setAttribute('aria-pressed', Z); $('rzona').hidden = !Z; if (Z) { zonasUi(m); return; } $('rankHead').innerHTML = ['Puesto', 'Piloto', 'Ganados', 'Perdidos'].map((t) => `<th scope="col">${t}</th>`).join('');
  const T = rank.top(), me = rank.mine, at = rank.place(), row = (r, i) => { const tr = document.createElement('tr'); for (const v of [`${i}.º`, r.n || 'Piloto', r.w, r.l]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } if (r.id === rank.me) tr.className = 'me'; return tr; };
  const L = T.slice(0, 20).map((r, i) => row(r, i + 1)); if (at > 20) L.push(row(me, at)); if (!L.length) { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 4; td.textContent = 'Todavía nadie ha ganado un duelo. Entra a Bogo y reta a otro piloto.'; tr.append(td); L.push(tr); }
  $('rankRows').replaceChildren(...L); $('rankMine').textContent = me.w + me.l ? `Vas en el puesto ${at} de ${T.length}: ${me.w} ${me.w === 1 ? 'ganado' : 'ganados'} y ${me.l} ${me.l === 1 ? 'perdido' : 'perdidos'}.` : 'Aún no has corrido ningún duelo.';
}
async function openRank() {
  if ($('rankBox').open) return; if (screen === 'play') input.clear(); rankUi(); $('rankBox').showModal(); if (net.online) { $('rankNote').textContent = 'Se actualiza en vivo.'; return; }
  $('rankNote').textContent = 'Buscando resultados nuevos…'; const n = got; await net.peek(map?.vias && !map.link ? map.id : undefined); $('rankNote').textContent = got > n ? 'Tabla al día.' : 'Esto es lo que tiene guardado tu equipo. Se completa al entrar a Bogo.';
}
let got = 0; $('rankBtn').onclick = $('rankBtn2').onclick = openRank; $('rankClose').onclick = () => $('rankBox').close(); $('rankBox').addEventListener('keydown', (e) => { if (e.code === 'KeyT') { e.preventDefault(); e.stopPropagation(); $('rankBox').close(); } });
const score1 = (won) => { const m = rank.result(won, nameOf(net.me)); net.sign(); if ($('rankBox').open) rankUi(); return m; };

// ---------- Duelos: se reta a quien esté cerca y gana quien llegue primero a la meta ----------
const GOALS = [], PLACES = []; // los del mapa actual
const nameOf = (id) => id === net.me ? net.players[0]?.name ?? 'Tú' : net.players.find((p) => p.id === id)?.name, heard = new Set(); let foe = null, lastGoal = -1;
function news(text, kind = '') { const li = document.createElement('li'); li.className = kind; li.textContent = text; $('news').append(li); while ($('news').children.length > 3) $('news').firstChild.remove(); setTimeout(() => li.remove(), 7000); }
const duel = new Duel((to, m) => net.tell(to, m), {
  start({ slot, rival, start: [x, z, yaw, y], goal }) {
    bank(score.finish('fin')); place({ ...shift({ x, z, yaw }, slot ? -2.6 : 2.6), y }); hold = 4; paused = false; $('pause').close(); sound.chime([0, 0, 7], 'square', .1, .14); hintT = 0;
    if (!slot) net.shout({ v: 1, b: rival, g: GOALS.indexOf(goal) }); news(`${nameOf(rival)} y tú: el primero en llegar a ${goal.n}`, 'hot');
  },
  end({ won, rival, goal, time, why }) {
    const n = nameOf(rival) ?? 'tu rival', q = why === 'quit' || why === 'left'; hintT = 0; hold = 0;
    const mine = score1(won), tally = mine.w === 1 ? 'Es tu primera victoria' : `Llevas ${mine.w} victorias`;
    if (!won) { news(why === 'quit' ? `Abandonaste el duelo. Gana ${n}` : why === 'time' ? 'Se acabó el tiempo del duelo' : `${n} te ganó en ${goal.n}`, 'bad'); sound.chime([4, 0, -5], 'triangle', .2, .16); return; }
    score.bonus(3000); retos.suma(500); hud.bump = .5; sound.chime([0, 4, 7, 12, 16], 'triangle', .22, .1); news(q ? `Ganaste: ${n} abandonó. ${tally}. +3.000` : `¡Le ganaste a ${n}! ${goal.n} en ${clockText(time)}. ${tally}. +3.000`, 'hot');
    const w = { v: 2, b: rival, g: GOALS.indexOf(goal), t: Math.round(time * 10) / 10, q: q ? 1 : 0, n: mine.w, k: Math.floor(Math.random() * 1e6) }; net.shout(w); setTimeout(() => net.shout(w), 900);
  },
  note(t) { news(`${foe?.name ?? 'El otro piloto'}: ${t.toLowerCase()}`); },
}, GOALS);
function challenge() {
  if (duel.st === 'asked') { duel.accept(); return; } if (!foe || duel.st !== 'idle' || !net.online) return;
  const p = map.nearest(car.x, car.z), far = GOALS.map((g, i) => [i, Math.hypot(g.x - p.x, g.z - p.z)]).filter(([i, d]) => i !== lastGoal && d > 260 && d < 1300).map(([i]) => i); lastGoal = far[Math.floor(Math.random() * far.length)];
  way.nav = way.nav?.map === map ? way.nav : new Nav(map); const q = salida(map, way.nav, car, GOALS[lastGoal]) ?? p; // de frente a la ruta
  duel.ask(foe.id, [q.x, q.z, q.yaw, q.y ?? 0].map((v) => Math.round(v * 100) / 100), lastGoal); sound.chime([7, 12]);
}
$('duelYes').onclick = () => { challenge(); $('duelYes').blur(); }; $('duelNo').onclick = () => { duel.quit(); $('duelNo').blur(); };
function duelUi() {
  const on = screen === 'play' && !!net.city; foe = null; if (on && duel.st === 'idle') { let b = 17; for (const r of net.remotes.values()) if (r.pos && Math.abs(r.pos.y - car.y) < 2.5) { const d = Math.hypot(r.pos.x - car.x, r.pos.z - car.z); if (d < b) { b = d; foe = r; } } }
  const who = nameOf(duel.rival) ?? '', key = document.body.classList.contains('touch') ? '' : ' (E)', no = document.body.classList.contains('touch') ? '' : ' (Q)', S = !on ? null : duel.st === 'asked' ? [`${who} te reta a llegar primero a ${duel.goal.n}`, 'Aceptar' + key, 'Rechazar' + no] : duel.st === 'asking' ? [`Esperando a ${who}. Meta: ${duel.goal.n}`, '', 'Cancelar' + no] : duel.racing ? null : foe ? [`${foe.name} está cerca`, 'Retar a duelo' + key, ''] : null;
  $('duel').hidden = !S; const t = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; e.hidden = !v; }; if (S) { t('duelText', S[0]); t('duelYes', S[1]); t('duelNo', S[2]); }
  const G = on ? way.goal : null; $('goal').hidden = !G; if (!G || !way.path) return;
  const w = point(way.path, way.pos.s + Math.max(16, way.pos.d * 1.5)), a = Math.atan2(w.x - car.x, w.z - car.z), cam = world.camera.getWorldDirection(new THREE.Vector3()), d = way.left, D = Math.hypot(G.x - car.x, G.z - car.z), r = net.remotes.get(duel.rival)?.pos, e = r ? Math.hypot(G.x - r.x, G.z - r.z) : 1e9;
  $('goalArrow').style.transform = `rotate(${(Math.atan2(cam.x, cam.z) - a) * RAD}deg)`; t('goalName', G.n); t('goalInfo', !duel.racing ? `${Math.round(d)} m por la ruta` : duel.st === 'wait' ? 'Llegaste. Esperando el resultado' : `${Math.round(d)} m. ${clockText(duel.time)}. ${D <= e ? 'Vas primero' : 'Vas segundo'}`);
}
// ---------- Ruta: a la meta del duelo o al lugar elegido en el mapa ----------
const way = {
  to: null, path: null, pos: { s: 0, d: 0 }, wait: 0, nav: null,
  set(p) { this.to = p; this.path = null; this.wait = 0; if (p) this.update(1); },
  get goal() { return duel.racing ? duel.goal : this.to; },
  get left() { return this.path ? Math.max(0, this.path.at(-1).s - this.pos.s) : 0; },
  update(dt) {
    const g = map?.deep ? this.goal : null; this.wait -= dt; if (!g) { this.path = null; return; } const y = car.air ? map.height(car.x, car.z, car.y) : car.y;
    if (this.path?.g === g) this.pos = along(this.path, car.x, y, car.z);
    if (this.path?.g !== g || this.pos.d > 24 && this.wait <= 0) { this.wait = 1.2; this.nav = this.nav?.map === map ? this.nav : new Nav(map); const r = this.nav.route({ x: car.x, y, z: car.z }, g); this.path = r ?? [{ x: car.x, y, z: car.z, s: 0 }, { ...g, s: Math.hypot(g.x - car.x, g.z - car.z) }]; this.path.g = g; this.pos = along(this.path, car.x, y, car.z); }
    if (!duel.racing && Math.hypot(g.x - car.x, g.z - car.z) < 14 && Math.abs(g.y - car.y) < 3) { news(`Llegaste a ${g.n}`, 'hot'); sound.chime([0, 7, 12]); this.set(null); }
  },
};
const chart = new CityChart($('bigMap'), (p) => pickPlace(p));
function pickPlace(p) {
  if (duel.racing) { $('mapNote').textContent = 'En un duelo la ruta va a la meta.'; return; }
  way.set(p); chart.draw(); placesUi();
}
function placesUi() {
  const g = way.goal; $('mapNote').textContent = duel.racing ? `Duelo hacia ${g.n}` : g ? `Ruta a ${g.n}: ${Math.round(way.left)} m` : 'Toca un lugar para trazar la ruta. También sirve cualquier punto del mapa.'; $('mapClear').hidden = !way.to || duel.racing;
  const L = far.sort((a, b) => a[1] - b[1]); $('places').replaceChildren(...L.map(([p, d]) => { const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small'); b.textContent = p.n; s.textContent = `${Math.round(d)} m`; b.append(s); b.classList.toggle('on', p === g); b.onclick = () => pickPlace(p); li.append(b); return li; }));
}
let far = []; // metros por la ruta desde donde está el auto
function openMap() { if (screen !== 'play' || !map.deep || paused || $('mapBox').open) return; input.clear(); way.nav = way.nav?.map === map ? way.nav : new Nav(map); const o = { x: car.x, y: car.air ? map.height(car.x, car.z, car.y) : car.y, z: car.z }; const exits = map.link ? [] : map.portals.map((p) => ({ n: `Salida a ${CITIES.find((c) => c.id === p.to).name}`, x: p.x, z: p.z, y: 0 })); far = [...PLACES, ...exits].map((p) => [p, way.nav.route(o, p)?.at(-1).s ?? 0]); $('mapBox').querySelector('h2').textContent = `Mapa de ${track.name}`; $('mapBox').showModal(); chart.open({ map, car, items, way, city: (id) => CITIES.find((c) => c.id === id).name, players: () => [...net.remotes.values()].filter((r) => r.pos).map((r) => ({ x: r.pos.x, z: r.pos.z, n: r.name, c: colorOf(r.id) })) }); placesUi(); }
$('mapBtn').onclick = () => { openMap(); $('mapBtn').blur(); }; $('mapClear').onclick = () => { way.set(null); chart.draw(); placesUi(); }; $('mapBox').addEventListener('keydown', (e) => { if (e.code === 'KeyM') { e.preventDefault(); e.stopPropagation(); $('mapBox').close(); } });

// ---------- Estación «Tinto y Tanque»: turbo gratis al parar y la invitación a apoyar el juego ----------
const TAZA = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 14h23c0 13-4 19-11.5 19S5 27 5 14Z" fill="currentColor"/><path d="M28 17h3a5 5 0 0 1 0 10h-4" fill="none" stroke="currentColor" stroke-width="3"/><path class="vapor" d="M11 10c-2-3 2-4 0-7M17 10c-2-3 2-4 0-7M23 10c-2-3 2-4 0-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M16.5 28c-6-4-4-9 0-6 4-3 6 2 0 6Z" fill="#f0381b"/></svg>';
for (const [id, t] of [['kofiEnd', 'Invítanos un tinto en Ko-fi'], ['kofiGas', 'Invitar un tinto en Ko-fi']]) { $(id).href = KOFI; $(id).innerHTML = `${TAZA}<span>${t}</span>`; }
let tankHide = false; $('tankNo').onclick = () => { tankHide = true; $('tankNo').blur(); };
function tankUi(dt) {
  const on = screen === 'play' && !!map.stations?.length && !duel.racing && !trip.busy, e = on ? pump.step(dt, map.stations, car.x, car.y ?? 0, car.z, car.speed) : null; if (!on) { $('tanque').hidden = true; return; }
  if (e === 'llega') { tankHide = false; sound.chime([7, 12]); } if (e === 'lleno') { retos.pasa('tanque'); items.on.set('turbo', 15); items.on.set('x2', Math.max(items.on.get('x2') ?? 0, 30)); sound.chime([0, 4, 7, 12, 16], 'triangle', .22, .09); joyT = Math.max(joyT, 2.4); }
  const s = pump.at; $('tanque').hidden = !s || tankHide || trip.ask; if (!s) return; const full = pump.done, t = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
  t('tankText', !full ? car.speed > 3.2 ? 'Frena para tanquear' : 'Tanqueando…' : 'Tanque lleno'); t('tankNote', full ? e === 'lleno' || items.has('turbo') ? 'Te regalamos turbo y drift x2. Si te gusta el juego, invítanos un tinto y sal en el juego: arma tu personaje en Dona, en el menú.' : 'Vuelve en un minuto por más turbo. Mientras tanto, ¿nos invitas un tinto?' : 'Tinto y Tanque: turbo gratis para todos'); $('tankBar').style.transform = `scaleX(${pump.ratio})`; $('tanque').classList.toggle('full', full);
}
// ---------- Dona y sal en el juego: el personaje se arma junto al auto y su código viaja en el mensaje de Ko-fi ----------
const fan = { on: false, t: 0, d: { face: 0, ink: 1, move: 0, city: 'cali', name: '', ...store.get('fan', {}) } }; donors(import.meta.env.BASE_URL).then((L) => { crowd.settle(L); letreros.names(L.map((d) => d.name)); });
$('donaBtn').innerHTML = `${TAZA}<span>Dona y sal en el juego</span>`; $('dGo').innerHTML = `${TAZA}<span>Copiar código y donar</span>`; $('dGo').href = KOFI;
$('dInk').insertAdjacentHTML('beforeend', INKS.map((c, i) => `<label title="${INKN[i]}"><input type="radio" name="tinta" value="${i}" aria-label="${INKN[i]}"><i style="background:${c ?? 'conic-gradient(#c8332c,#e0a62a,#2f8f5d,#2a5fb8,#c8332c)'}"></i></label>`).join('')); $('dCity').innerHTML = HOMES.map(([id, n]) => `<option value="${id}">${n}</option>`).join(''); $('dMove').innerHTML = MOVES.map(([, n], i) => `<option value="${i}">${n}</option>`).join('');
function fanUi() {
  const d = fan.d; d.face = clamp(d.face | 0, 0, FACES.length - 1); d.ink = clamp(d.ink | 0, 0, INKS.length - 1); d.move = clamp(d.move | 0, 0, MOVES.length - 1); if (!HOMES.some(([id]) => id === d.city)) d.city = 'cali'; store.set('fan', d);
  $('dFace').textContent = `Personaje ${d.face + 1} de ${FACES.length}`; $('dCity').value = d.city; $('dMove').value = d.move; for (const i of $('dInk').querySelectorAll('input')) i.checked = +i.value === d.ink; const ok = !!nick(d.name); $('dCode').textContent = ok ? code(d) : 'Escribe tu nombre'; $('dCopy').disabled = !ok; $('dGo').classList.toggle('off', !ok);
}
const fanFace = (k) => { fan.d.face = (fan.d.face + k + FACES.length) % FACES.length; fanUi(); }, fanMsg = (t) => { $('dMsg').textContent = t; };
async function fanCopy() { const c = code(fan.d); try { await navigator.clipboard.writeText(c); fanMsg('Código copiado. Pégalo en el mensaje de tu donación.'); } catch { fanMsg('Copia el código y pégalo en el mensaje de tu donación.'); } }
function fanOpen(on) { if (on && (screen !== 'menu' || scenes.on)) return; fan.on = on; $('dona').hidden = !on; $('menu').querySelector('.race').hidden = on; document.body.dataset.dona = on ? 'on' : 'off'; if (on) { $('dName').value = fan.d.name; fanMsg('Al donar, pega este código en el mensaje de Ko-fi.'); fanUi(); $('dona').scrollTop = 0; $('donaNo').focus({ preventScroll: true }); } else { crowd.stage(null); scenes.blobs[0].visible = false; $('fans').replaceChildren(); $('donaBtn').focus({ preventScroll: true }); } }
$('donaBtn').onclick = $('donaTop').onclick = () => fanOpen(true); $('donaNo').onclick = () => fanOpen(false); $('dPrev').onclick = () => fanFace(-1); $('dNext').onclick = () => fanFace(1); $('dCopy').onclick = fanCopy; $('dName').oninput = (e) => { fan.d.name = nick(e.target.value); fanUi(); }; $('dCity').onchange = (e) => { fan.d.city = e.target.value; fanUi(); }; $('dMove').onchange = (e) => { fan.d.move = +e.target.value; fanUi(); }; $('dInk').onchange = (e) => { fan.d.ink = +e.target.value; fanUi(); };
$('dGo').onclick = (e) => { if (!nick(fan.d.name)) { e.preventDefault(); fanMsg('Primero escribe el nombre que saldrá en el juego.'); $('dName').focus(); return; } fanCopy(); };
// Dónde se para el personaje mientras se arma: al lado del auto con más espacio
function fanSpot(p) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), at = (k) => ({ x: p.x + s * .9 + c * 2 * k, z: p.z + c * .9 - s * 2 * k }), a = at(1), b = at(-1), q = map.dist(a.x, a.z, p.y ?? 0) >= map.dist(b.x, b.z, p.y ?? 0) ? a : b; return { ...q, y: map.height(q.x, q.z, (p.y ?? 0) + .3), yaw: p.yaw }; }
function fanStage(dt, p) { fan.t += dt; const d = fan.d, at = fan.at = fanSpot(p), m = scenes.blobs[0]; m.visible = true; m.position.set(at.x, at.y + .02, at.z); crowd.stage([{ ...at, yaw: at.yaw + .1, m: FACES[d.face], clip: MOVES[d.move][0], tint: INKS[d.ink], t: fan.t }], world, .55); }
// Nombres sobre las personas que apoyaron, sólo de cerca
const fanV = new THREE.Vector3();
function fanTags() {
  const box = $('fans'), c = world.camera.position, L = fan.on ? fan.at ? [{ ...fan.at, name: nick(fan.d.name) || 'Tu nombre' }] : [] : screen === 'play' && !shot ? (crowd.named ?? []).filter((q) => !q.rag && q.d < 1100).sort((a, b) => a.d - b.d).slice(0, 5) : []; while (box.children.length > L.length) box.lastChild.remove();
  const put = []; L.forEach((q, i) => { const e = box.children[i] ?? box.appendChild(document.createElement('div')); if (e.dataset.n !== q.name) { e.dataset.n = q.name; const s = document.createElement('small'); s.textContent = 'Apoya Bogo Drift'; e.replaceChildren(q.name, s); } fanV.set(q.x + (q.ox ?? 0), (q.y ?? 0) + (q.clip === 'brinca' ? 2.1 : 1.9), q.z + (q.oz ?? 0)); const near = Math.hypot(fanV.x - c.x, fanV.z - c.z); fanV.project(world.camera); const X = (fanV.x + 1) / 2 * innerWidth, Y = (1 - fanV.y) / 2 * innerHeight, on = fanV.z < 1 && Math.abs(fanV.x) < 1.05 && Math.abs(fanV.y) < 1.05 && !put.some(([a, b]) => Math.abs(a - X) < 118 && Math.abs(b - Y) < 34); if (on) put.push([X, Y]); e.hidden = !on; if (on) { e.style.opacity = fan.on ? 1 : clamp((33 - near) / 8, 0, 1); e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; } });
}
// ---------- Viajes: en cada salida se pregunta y, si se acepta, se maneja hasta la otra ciudad ----------
const trip = { ask: null, far: true, busy: false, no: null };
function tripUi() {
  let q = null; if (screen === 'play' && map.portals && !trip.busy && !duel.racing) for (const p of map.portals) { const d = Math.hypot(p.x - car.x, p.z - car.z); if (d < (p.arrive ? 20 : 17)) q = p; if (d < 48 && trip.no === p) q = q === p ? null : q; else if (trip.no === p) trip.no = null; }
  if (map.link && Math.hypot(car.x - map.portals[trip.from].x, car.z - map.portals[trip.from].z) > 130) trip.moved = true;
  if (q?.arrive) { if (trip.from === q.end && !trip.moved) q = null; else { travel(CITIES.find((c) => c.id === q.to), (m) => m.entry(map0.id)); return; } }
  if (q !== trip.ask) { trip.ask = q; if (q) { const T = CITIES.find((c) => c.id === q.to), R = CITIES.find((c) => c.id === q.link); $('tripText').textContent = `¿Quieres ir a ${T.name}?`; $('tripNote').textContent = `Se llega manejando por ${/^(Puente|Alto)/.test(R.name) ? 'el' : 'la'} ${R.name}.`; const k = document.body.classList.contains('touch'); $('tripYes').textContent = k ? 'Sí, vamos' : 'Sí, vamos (E)'; $('tripNo').textContent = k ? 'Ahora no' : 'Ahora no (Q)'; sound.chime([0, 4, 7]); } }
  $('trip').hidden = !trip.ask;
}
let map0 = null; // de dónde se viene
function tripGo() { const p = trip.ask; if (!p) return false; travel(CITIES.find((c) => c.id === p.link), (m) => m.starts[p.end], p.end); return true; }
function tripStay() { if (!trip.ask) return false; trip.no = trip.ask; trip.ask = null; $('trip').hidden = true; return true; }
$('tripYes').onclick = () => { tripGo(); $('tripYes').blur(); }; $('tripNo').onclick = () => { tripStay(); $('tripNo').blur(); };
// Deja que la pantalla de carga alcance a dibujarse antes de un trabajo pesado
const painted = () => new Promise((k) => { const t = setTimeout(k, 120); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); k(); })); });
// Dibuja los primeros cuadros detrás de la pantalla de carga: ahí se sube todo a la tarjeta gráfica
async function prime() { if (map.deep) way.nav = new Nav(map).ready(); for (let i = 0; i < 2; i++) { parked.next = crowd.next = 0; view.update(snap(), car, map, 0); camera(snap(), .016, car); crowd.update(.016, world, [], 0); parked.update(.016, world.camera, world.track?.cull); tanques.update(.016, world.camera, null, null); world.render(view.group.position); await painted(); } last = performance.now(); acc = 0; }
async function travel(T, spot, end = null) {
  if (trip.busy) return; trip.busy = true; trip.ask = null; $('trip').hidden = true; bank(score.finish('fin')); duel.quit(); duel.clear(); way.set(null); for (const d of document.querySelectorAll('dialog[open]')) d.close(); stopReplay(); input.clear();
  const old = track, keep = items ? [...items.on] : [], me = net.players[0]?.name ?? cleanName(store.get('name', '')); map0 = map; show('load'); $('loadBar').style.width = '4%'; $('loadText').textContent = T.link ? `Saliendo por ${/^(Puente|Alto)/.test(T.name) ? 'el' : 'la'} ${T.name}` : `Llegando a ${T.name}`; let got = 0; const all = SIZE[T.id];
  try {
    await painted(); track = T; mark(); const m = await world.setTrack(T, (n) => { got += n; $('loadBar').style.width = Math.min(98, got / all * 100) + '%'; }); net.leave(); rivals.clear(); ground(m); car.map = map; for (const [k, v] of keep) items.on.set(k, v); prog = new Progress(map, 3); place(spot(map)); await painted(); await world.compile(); await prime();
    trip.from = end; trip.moved = false; net.enter({ name: me, car: CARS[carIdx].id }, T.id); hud.reset(); show('play'); $('hint').textContent = T.link ? `Sigue la carretera hasta ${CITIES.find((c) => c.id === map.portals[1 - end].to).name}. Vale derrapar todo el camino.` : `Bienvenido a ${T.name}. Abre el mapa para ver sus lugares.`; hintT = 7;
    if (T.link) { const g = map.portals[1 - end], C2 = CITIES.find((c) => c.id === g.to); way.set({ n: C2.name, x: g.x, z: g.z, y: g.y, link: 1 }); setTimeout(() => { if (track === T) world.warm(C2, C2.amb ? store.get('amb-' + C2.id, C2.amb) : amb).catch((e) => console.warn('preparar', e)); }, 2500); } else { news(`Llegaste a ${T.name}`, 'hot'); if (old.link) retos.pasa('viaje'); sound.chime([0, 4, 7, 12]); }
  } catch (e) { console.error(e); track = old; mark(); world.setTrack(old).then((m) => { ground(m); car.map = map; place(map.nearest(car.x, car.z)); show('play'); news('No se pudo cargar el viaje. Revisa la conexión.', 'bad'); }).catch(() => { $('loadText').textContent = 'No se pudo cargar. Recarga la página.'; }); }
  trip.busy = false;
}

// ---------- Repeticiones: después de un choque fuerte o un gran drift, sólo en Libre ----------
let repOn = store.get('rep', true) !== false, repLast = -99, joyT = 0, shot = null;
function wantReplay(kind, back, key, slow, text) { if (repOn && map.deep && mode.id === 'free' && !repAsk && !replay.clip) repAsk = { at: performance.now() + key * 1000, kind, back, key, slow, text }; }
function tryReplay(now) {
  if (!repAsk || now < repAsk.at) return; const q = repAsk; if (screen !== 'play' || paused || trip.busy || duel.st !== 'idle' || document.querySelector('dialog[open]') || now / 1000 - repLast < 14) { repAsk = null; return; }
  if (score.active && q.kind === 'choque' && score.points > 1500) return; repAsk = null; if (!replay.start(q.back, q.key, q.slow)) return; cine.reset(); input.clear(); $('repText').textContent = q.text; document.body.dataset.rep = 'on'; sound.chime([12, 5], 'sine', .12, .12);
}
function stopReplay() { repAsk = null; shot = null; if (!replay.clip) return; replay.stop(); repLast = performance.now() / 1000; camPos = null; cine.reset(); view.fx.last.fill(null); delete document.body.dataset.rep; input.clear(); }
addEventListener('pointerdown', () => { if (replay.clip) stopReplay(); }, true); addEventListener('keydown', (e) => { if (replay.clip && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); stopReplay(); } }, true);

// ---------- Partida ----------
function enterCity() { const name = cleanName($('cName').value || store.get('name', '') || `Piloto ${Math.floor(Math.random() * 900 + 100)}`); store.set('name', name); $('cName').value = $('pName').value = name; rank.name(name); marcas.name(name); net.enter({ name, car: CARS[carIdx].id }, track.id); go({ left: 0, hold: 0 }); }
let repAsk = null, later = false, raceOn = false, pending = null, bots = [], prog = null, raceT = 0, raceAt = 0, fin = 0;
const NAMES = ['Kenji', 'Mara', 'Toño'], SKILL = [1.02, .97, .92];
function makeBots() { // tres rivales con autos distintos al tuyo
  rivals.clear(); bots = []; if (!mode.laps || net.active) return;
  if (tale()) { taleBots(); return; }
  const pool = CARS.filter((c, i) => i !== carIdx && !c.leg && (!lite || SIZE[c.id] < 2e6)).sort(() => Math.random() - .5), L = map.line;
  bots = NAMES.map((name, k) => { const b = new Bot(pool[k % pool.length], map, SKILL[k], laps(), name); b.id = 'bot' + k; b.place(shift(map.nearest(...L[(L.length - (k >> 1) * 4) % L.length]), k % 2 ? -2.1 : 2.1), [1.4, -1.4, .4][k]); b.old = { ...b.car }; b.live = b.total = 0; return b; });
}
function taleBots() { // rivales fijos de cada carrera; en celular, los modelos pesados se cambian por otro de su clase
  const r = story.at, L = map.line, used = new Set([...r.cars, START, story.car]), pick = (id) => { if (!lite || SIZE[id] < 2.5e6) return id; const o = inClass(r.ch).find((c) => SIZE[c.id] < 2e6 && !used.has(c.id)); if (!o) return id; used.add(o.id); return o.id; };
  bots = r.cars.map((id, k) => { const b = new Bot(info(pick(id)).spec, map, r.skill + (r.boss ? [.04, -.02, -.05] : [.03, 0, -.05])[k], r.laps, r.boss && !k ? CHAPTERS[r.ch].boss : CREW[(r.n * 2 + k) % CREW.length], r.pace); b.id = 'bot' + k; b.place(shift(map.nearest(...L[(L.length - (k >> 1) * 4) % L.length]), k % 2 ? -2.1 : 2.1), [1.4, -1.4, .4][k]); b.old = { ...b.car }; b.live = b.total = 0; return b; });
}
function go(m) {
  if (screen === 'load') { pending = { ...m, at: performance.now() }; return; }
  if (m.at && m.left) { const w = (performance.now() - m.at) / 1000, late = Math.max(0, w - m.hold); m = { hold: Math.max(0, m.hold - w), left: Math.max(1, m.left - late) }; } // descuenta lo que tardó la carga
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  raceOn = true; hold = m.hold; endAt = net.active && mode.secs ? performance.now() + (m.left + m.hold) * 1000 : 0; if (mode.laps && !net.active) hold = 3; raceT = fin = 0; raceAt = net.active ? performance.now() + hold * 1000 : 0; for (const r of net.remotes.values()) { r.prog = r.seen = null; r.fin = 0; }
  makeBots(); radio.reset();
  sound.start(); document.activeElement?.blur(); score.reset(); way.set(null); items?.reset(); fx.clear(); toStart(); clock = m.left; over = false; paused = false; hintT = 9; hud.reset(); show('play');
  $('hint').textContent = track.city && ladeo.on ? 'Mantén Gas y ladea el celular como un timón. Ladéalo con fuerza para derrapar. Toca el timón para centrarlo.' : track.city ? `${document.body.classList.contains('touch') ? 'Toca el minimapa' : 'Pulsa M'} para abrir el mapa y elegir a dónde ir. Recoge ítems y acércate a otro piloto para retarlo.` : ladeo.on ? 'Mantén Gas y ladea el celular. Con fuerza, suelta la cola hacia ese lado.' : document.body.classList.contains('touch') ? 'Mantén Gas y dobla. Un toque a Mano suelta la cola; sigue doblando para sostener el drift.' : 'Acelera con ↑ o W y dobla con ← →. Un toque a Espacio suelta la cola; sigue doblando para sostener el drift.';
}
function garage() { radio.reset(); if (score.active) bank(score.finish('fin')); over = true; $('pause').close(); $('result').close(); paused = false; hold = 0; bots = []; rivals.clear(); toStart(); fx.clear(); stopReplay(); if (track.city) { duel.quit(); duel.clear(); $('news').replaceChildren(); net.leave(); rivals.clear(); pickCar(cityCar()); if (track.link) { track = CITIES.find((c) => c.id === map.portals[trip.from ?? 0].to); loadTrack(); return; } } if (jump) { jump = false; story.advance(); } show('menu'); if (tale()) goTo(); else menuUi(); roomUi(); $('premio').hidden = true; if (ultimo && !tale()) { ultimo = null; openReto(); } }
// ---------- Celular: siempre en horizontal y, si se quiere, manejar ladeándolo ----------
const cel = esCelular(), ladeo = new Ladeo(); let manejo = cel && store.get('manejo', 'botones') === 'ladear' ? 'ladear' : 'botones', oye = false; ladeo.sens = SENS[store.get('sens', 'media')] ? store.get('sens', 'media') : 'media'; ladeo.centro = clamp(+store.get('centro', 0) || 0, -25, 25); if (cel) document.body.classList.add('celular', 'touch');
// El marco (src/marco.js) mantiene la imagen acostada; aquí sólo se le pregunta cómo está girada y se le pide fijarla
const marco = () => { try { return parent !== self ? parent.marco : null; } catch { return null; } }, giroNow = () => marco()?.angulo() ?? ((globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0) + 360) % 360;
const mide = (e) => { if (ladeo.on) ladeo.mide(e.beta, e.gamma, giroNow()); };
// El sensor pide permiso en iPhone, y sólo desde un toque: por eso se llama al elegirlo y otra vez al entrar a jugar
async function sensor(nuevo = false) {
  if (!cel || manejo !== 'ladear') return; const no = (t) => { manejo = 'botones'; if (nuevo) store.set('manejo', manejo); ladeo.on = false; manejoUi(t); if (screen === 'play') news(t, 'bad'); };
  try { if (typeof DeviceOrientationEvent === 'undefined') throw 0; if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') { no('Falta tu permiso para usar el movimiento. Tócalo de nuevo y acepta.'); return; } } catch { no('Este navegador no deja usar el movimiento del celular. Abre el juego en Chrome o Safari.'); return; }
  ladeo.on = true; if (!oye) { oye = true; addEventListener('deviceorientation', mide); } manejoUi(); setTimeout(() => { if (ladeo.on && ladeo.crudo === null) no('Tu celular no entrega el movimiento. Seguimos con los botones.'); }, 2500);
}
function manejoUi(t) {
  if (!cel) return; $('todaBtn').hidden = !marco()?.falta(); const L = manejo === 'ladear'; document.body.classList.toggle('ladeo', L && ladeo.on); $('timon').hidden = !(L && ladeo.on); $('manejoName').textContent = L ? 'Ladear' : 'Botones'; $('ladeoSec').hidden = !L; for (const i of $('manejo').querySelectorAll('input')) i.checked = i.value === manejo;
  $('manejoN').textContent = t ?? (L ? 'Ladea el celular como un timón. Si lo ladeas con fuerza mientras aceleras, el carro suelta la cola hacia ese lado.' : 'Flechas para girar, y pedales para acelerar y frenar.');
}
$('todaBtn').onclick = () => { $('setup').close(); marco()?.llena(); }; const centrar = () => { if (ladeo.crudo === null) return; store.set('centro', Math.round(ladeo.centra() * 10) / 10); $('timon').classList.add('ok'); setTimeout(() => $('timon').classList.remove('ok'), 500); sound.chime([12], 'sine', .12); };
$('timon').onclick = () => { centrar(); $('timon').blur(); }; $('centrar').onclick = () => { centrar(); $('manejoN').textContent = 'Listo: esa posición es el centro.'; };
if (cel) $('go').addEventListener('click', () => { marco()?.fija(); sensor(); if (manejo === 'botones' && !store.get('vioLadeo', false)) { store.set('vioLadeo', true); setTimeout(() => news('Nuevo: maneja ladeando el celular. Actívalo en Manejo, en el menú.', 'hot'), 6000); } }); $('resume').addEventListener('click', () => sensor());
function pause(p) { if (screen !== 'play' || over) return; paused = p; if (p) { input.clear(); $('pause').showModal(); } else $('pause').close(); }
function finish() {
  bank(score.finish('fin')); over = true; paused = true; input.clear(); const b = best(), rec = score.total > (b.timed || 0); if (rec) store.set(bestKey(), { ...b, timed: score.total });
  $('rTotal').textContent = fmt(score.total); $('rStats').innerHTML = [['Drifts', score.count], ['Mejor drift', fmt(score.best)], ['Récord en 90 segundos', fmt(Math.max(b.timed || 0, score.total))]].map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join('');
  board(); $('again').hidden = net.active && !net.host;
  $('result').querySelector('h2').textContent = rec && score.total ? 'Nuevo récord' : 'Se acabó el tiempo'; $('result').showModal();
}
$('pause').addEventListener('close', () => { if (screen === 'play' && !over) paused = false; }); $('result').addEventListener('cancel', (e) => e.preventDefault());
function finishRace() {
  fin = raceT; bank(score.finish('fin')); over = true; input.clear(); const pos = standings().findIndex((e) => e.me) + 1, b = best(), T = tale(), rec = !T && (!b.race || fin < b.race); $('rTale').hidden = !T; $('exit2').textContent = 'Volver al garaje'; $('exit2').className = ''; if (T) { taleEnd(pos); return; } if (rec) store.set(bestKey(), { ...b, race: fin });
  $('rTotal').textContent = clockText(fin); $('rStats').innerHTML = [['Mejor vuelta', clockText(prog.bestLap)], ['Puntos de drift', fmt(score.total)], ['Récord de carrera aquí', clockText(rec ? fin : b.race)]].map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join('');
  board(); $('again').hidden = net.active && !net.host; $('result').querySelector('h2').textContent = pos === 1 ? 'Ganaste la carrera' : `Llegaste en el puesto ${pos}`; $('result').showModal();
}
function taleEnd(pos) {
  const r = story.at, w = story.finish(r, pos, score.total), S = [['Mejor vuelta', clockText(prog.bestLap)], ['Puntos de drift', fmt(score.total)]]; $('rTotal').textContent = w.won ? `+${money(w.prize + w.bonus)}` : clockText(fin); if (w.won) S.unshift(['Premio', money(w.prize)], ['Bono por derrapar', money(w.bonus)], ['Tiempo', clockText(fin)]); S.push(['Tu saldo', money(story.money)]); $('rStats').innerHTML = S.map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join('');
  $('rTale').textContent = w.end ? END : w.chapter ? `Le ganaste a ${CHAPTERS[r.ch].boss}. Se abrió la clase ${CLASSES[r.ch + 1]} en el concesionario, y tiene algo que contarte.` : w.won ? 'Plata en el bolsillo. Pasa por el concesionario cuando quieras.' : `Sólo gana plata el primero. ${r.boss ? `${CHAPTERS[r.ch].boss} te espera para la revancha.` : 'Inténtalo otra vez, o repite una carrera ganada para ahorrar.'}`;
  radio.last = -99; radio.say(w.won ? 'gana' : 'pierde', performance.now() / 1000, 0); board(); jump = !!w.first; $('again').hidden = !!w.first; $('exit2').className = w.first ? 'main' : ''; $('exit2').textContent = w.first && !w.end ? 'Seguir la historia' : 'Volver al garaje'; $('result').querySelector('h2').textContent = w.end ? 'Eres la leyenda' : w.chapter ? 'Capítulo ganado' : w.won ? 'Ganaste la carrera' : `Llegaste en el puesto ${pos}`; if (w.won) { joyT = 2.6; sound.chime([0, 4, 7, 12, 16], 'triangle', .22, .1); } $('result').showModal();
}
const standings = () => [{ id: net.me ?? 'me', name: net.active ? net.players[net.slot]?.name ?? 'Tú' : 'Tú', me: true, fin, prog }, ...bots.map((b) => ({ id: b.id, name: b.name, fin: b.finish, prog: b.prog })), ...[...net.remotes.values()].map((r) => ({ id: r.id, name: r.name, fin: r.fin, prog: r.prog }))].sort((a, b) => (a.fin || 1e9) - (b.fin || 1e9) || (b.prog?.dist ?? -1e9) - (a.prog?.dist ?? -1e9));

// ---------- Ayuda de drift y ambiente ----------
const AIDS = [{ id: 'full', name: 'Asistida', note: 'El auto contravolantea y cuida el ángulo por ti. Tú decides cuánto cerrar con la dirección y el gas.' }, { id: 'custom', name: 'Ajustable', note: 'Mezcla a tu gusto cuánta ayuda recibes en cada cosa.' }, { id: 'manual', name: 'Manual', note: 'Sin ayudas: suelta la cola con freno de mano o gas, contravolantea hacia el lado contrario y dosifica el gas. Si no corriges, trompeas.' }];
const PARTS = [['counter', 'Contravolante automático', 'Gira las ruedas hacia donde viaja el auto'], ['angle', 'Control del ángulo', 'Sostiene el derrape y evita los trompos'], ['speed', 'Conservar velocidad', 'Recupera parte de lo que se pierde de costado']];
const AMBS = [{ id: 'day', name: 'Día' }, { id: 'sunset', name: 'Atardecer' }, { id: 'night', name: 'Noche' }];
let aid = AIDS.some((a) => a.id === store.get('aid')) ? store.get('aid') : 'full', custom = { counter: .5, angle: .6, speed: .6, ...store.get('custom', {}) }, amb = AMBS.some((a) => a.id === store.get('amb')) ? store.get('amb') : 'day';
function assistNow() { return aid === 'custom' ? custom : ASSIST[aid]; }
function dress() { tint.set(track.smoke).multiplyScalar(world.smoke); dust.set(track.sky[2]).multiplyScalar(world.smoke); }
function setupUi() {
  const A = AIDS.find((a) => a.id === aid), v = assistNow(); $('assistName').textContent = A.name; const am = track.amb ? store.get('amb-' + track.id, track.amb) : amb; $('ambName').textContent = AMBS.find((a) => a.id === am).name; for (const i of document.querySelectorAll('[name=amb]')) i.checked = i.value === am; $('assistNote').textContent = A.note;
  for (const [k] of PARTS) { const i = $('s-' + k); i.disabled = aid !== 'custom'; i.value = Math.round(v[k] * 100); $('v-' + k).textContent = `${i.value} %`; } if (car) car.assist = v;
}
const trio = (id, name, list, cur, cb) => { $(id).innerHTML = list.map((o) => `<label><input type="radio" name="${name}" value="${o.id}" ${o.id === cur ? 'checked' : ''}>${o.name}</label>`).join(''); $(id).onchange = (e) => { cb(e.target.value); setupUi(); }; };
trio('assist', 'aid', AIDS, aid, (v) => { aid = v; store.set('aid', v); }); trio('amb', 'amb', AMBS, amb, (v) => { if (track.amb) store.set('amb-' + track.id, v); else { amb = v; store.set('amb', v); } world.light(track, v); dress(); air.dress(track, v); tanques.light(v); letreros.light(v); pinta.light(v); });
$('sliders').innerHTML = PARTS.map(([k, n, d]) => `<label for="s-${k}">${n}<span id="v-${k}"></span><small>${d}</small><input type="range" id="s-${k}" min="0" max="100" step="5"></label>`).join('');
$('sliders').oninput = (e) => { custom = { ...custom, [e.target.id.slice(2)]: e.target.value / 100 }; store.set('custom', custom); setupUi(); };
const ambNow = () => tale() ? story.at.amb : track.amb ? store.get('amb-' + track.id, track.amb) : amb;
world.ambience = ambNow(); setupUi(); trio('repSet', 'rep', [{ id: 'si', name: 'Sí' }, { id: 'no', name: 'No' }], repOn ? 'si' : 'no', (v) => { repOn = v === 'si'; store.set('rep', repOn); }); trio('manejo', 'manejo', [{ id: 'botones', name: 'Con botones' }, { id: 'ladear', name: 'Ladeando el celular' }], manejo, (v) => { manejo = v; store.set('manejo', v); ladeo.on = false; manejoUi(); sensor(true); }); trio('sensSet', 'sens', [{ id: 'suave', name: 'Suave' }, { id: 'media', name: 'Media' }, { id: 'rapida', name: 'Rápida' }], ladeo.sens, (v) => { ladeo.sens = v; store.set('sens', v); }); manejoUi(); trio('vozSet', 'voz', [{ id: 'si', name: 'Sí' }, { id: 'no', name: 'No' }], vozOn ? 'si' : 'no', (v) => { vozOn = v === 'si'; store.set('voz', vozOn); }); trio('gfx', 'gfxq', [{ id: '2', name: 'Alta' }, { id: '1', name: 'Media' }, { id: '0', name: 'Básica' }], String(quality), (v) => { store.set('gfx', +v); $('gfxNote').hidden = +v === quality; }); document.querySelectorAll('.setup').forEach((b) => { b.onclick = () => $('setup').showModal(); }); $('setupClose').onclick = () => { $('setup').close(); if (store.get('gfx', quality) !== quality) location.reload(); };
$('pauseBtn').onclick = () => pause(true); $('resume').onclick = () => pause(false); const again = () => { if (net.city) { go({ left: 0, hold: 0 }); return; } if (net.active && !net.host) return; if (net.active) net.start(mode.secs); else go({ left: mode.secs ?? 0, hold: 0 }); };
$('respawn').onclick = () => { pause(false); respawn(); }; $('restart').onclick = again; $('exit').onclick = garage; $('exit2').onclick = leave; $('again').onclick = again;
$('mute').onclick = () => { sound.mute(!sound.muted); $('mute').textContent = sound.muted ? 'Activar sonido' : 'Silenciar'; };
$('keys').innerHTML = [['W / ↑', 'Acelerar'], ['S / ↓', 'Frenar y reversa'], ['A D / ← →', 'Doblar'], ['Espacio', 'Freno de mano'], ['R', 'Volver a la pista'], ['C', 'Cambiar cámara (la última es de cine)'], ['M', 'Abrir el mapa de Bogo y elegir ruta'], ['T', 'Ver el ranking de duelos'], ['N', 'Silenciar'], ['E', 'Retar o aceptar un duelo'], ['Q', 'Rechazar o abandonar el duelo'], ['Enter', 'Escribir en el chat'], ['Mando', 'Gatillos, stick izquierdo y A']].map(([k, t]) => `<b>${k}</b><span>${t}</span>`).join('');
$('credits').onclick = () => $('creditsBox').showModal(); $('creditsClose').onclick = () => $('creditsBox').close();
$('creditList').innerHTML = [...CARS, ...TRACKS].filter((c) => !c.own).map((c) => `<li><a href="${c.url}" target="_blank" rel="noopener">${c.name}</a><br>${c.author}, ${c.license}</li>`).join('');
addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); sound.update(car, false); } });
const input = new Input((code, e) => {
  if (scenes.on) { if (code === 'Escape') scenes.skip(); else if (code === 'Space' || code === 'Enter') { e?.preventDefault(); scenes.next(); } return; }
  if (screen === 'menu' && fan.on) { if (code === 'Escape') fanOpen(false); else if (/^Arrow(Left|Right)$/.test(code) && !['radio', 'text', 'select-one'].includes(document.activeElement?.type)) fanFace(code === 'ArrowLeft' ? -1 : 1); return; }
  if (screen === 'menu') { if (code === 'ArrowLeft' && !['radio', 'text'].includes(document.activeElement?.type)) step(-1); if (code === 'ArrowRight' && !['radio', 'text'].includes(document.activeElement?.type)) step(1); if (code === 'Enter' && document.activeElement === document.body) $('go').click(); return; }
  if (code === 'Escape' || code === 'KeyP') { e?.preventDefault(); pause(!paused); } // sin preventDefault, la misma pulsación cierra el diálogo
  if (paused) return;
  if (code === 'Enter' && chatOn()) { e?.preventDefault(); chatOpen(true); return; } if (code === 'KeyE' && !tripGo()) challenge(); if (code === 'KeyQ' && !tripStay()) duel.quit(); if (code === 'KeyR') respawn(); if (code === 'KeyC') nextCam(); if (code === 'KeyM') openMap(); if (code === 'KeyT') openRank(); if (code === 'KeyN') $('mute').click();
});

// ---------- En línea ----------
const colorOf = (id) => id.startsWith('bot') ? COLORS[+id[3] + 1] : COLORS[Math.max(0, net.players.findIndex((p) => p.id === id)) % COLORS.length];
const row = (p, val) => { const li = document.createElement('li'); li.style.setProperty('--c', colorOf(p.id)); const b = document.createElement('b'); b.textContent = p.name; li.append(b); if (val !== undefined) { const s = document.createElement('span'); s.textContent = val; li.append(s); } return li; };
let barH = 0;
function board() {
  const on = net.active && net.players.length > 1; let list = !on ? [] : net.players.map((p) => ({ p, v: p.id === net.me ? score.total : net.remotes.get(p.id)?.total ?? 0 })).sort((a, b) => b.v - a.v).map(({ p, v }) => { const li = row(p, fmt(v)); if (p.id === net.me) li.className = 'me'; return li; });
  if (mode.laps && screen === 'play') list = standings().map((e) => { const li = row(e, e.fin ? clockText(e.fin) : `V${Math.min(laps(), e.prog?.lap ?? 1)}`); if (e.me) li.className = 'me'; return li; });
  list.forEach((l, i) => { l.dataset.n = i + 1; }); // arriba al centro: los primeros, siempre tú, y cuántos más hay
  const max = innerWidth < 1000 ? 4 : 6, me = list.findIndex((l) => l.className === 'me'), top = list.length <= max ? list : me < max ? list.slice(0, max) : [...list.slice(0, max - 1), list[me]], more = list.length - top.length, end = document.createElement('li'); end.className = 'mas'; end.textContent = `+${more}`; $('board').replaceChildren(...top, ...(more ? [end] : [])); const h = top.length ? $('board').offsetHeight + 6 : 0; if (h !== barH) { barH = h; document.body.style.setProperty('--bar', h + 'px'); }
  if ($('result').open || over) $('rBoard').replaceChildren(...list.slice(0, 8).map((l) => l.cloneNode(true)));
}
function roomUi() {
  const on = net.active && !net.city, guest = on && !net.host; $('room').hidden = !on; $('online').hidden = on || tale(); for (const i of document.querySelectorAll('[name=mode]')) i.disabled = on && i.value === 'story'; $('roomCode').textContent = net.code; $('people').replaceChildren(...net.players.map((p) => row(p)));
  $('modes').disabled = guest; $('trackBtn').disabled = guest || cityOn(); document.body.dataset.city = cityOn() ? 'on' : 'off'; $('restart').hidden = guest;
  $('go').disabled = guest && !(raceOn && mode.id === 'free'); $('go').textContent = tale() ? !story.fits(CARS[carIdx].id) ? `Usa un auto clase ${CLASSES[story.at.ch]} o menor` : `Correr por ${money(story.prize(story.at))}` : !guest ? on ? 'Salir todos' : cityOn() ? `Entrar a ${track.name}` : 'Salir a pista' : $('go').disabled ? 'Espera a que inicie la sala' : 'Entrar a pista';
}
const net = new Net({
  room() {
    if (net.city) { board(); return; }
    if (net.host) goTo(); else { // la sala manda en pista y modo
      const T = TRACKS.find((t) => t.id === net.track), M = MODES.find((m) => m.id === net.mode);
      if (T !== track || M !== mode) raceOn = false;
      mode = M; for (const i of document.querySelectorAll('[name=track],[name=mode]')) i.checked = i.value === T.id || i.value === M.id;
      goTo(T);
    }
    roomUi(); board();
  },
  start(m) { go(m); roomUi(); },
  direct(id, m) { if (m?.rk) { this.rows(m.rk); return; } if (m?.ch) { chatLlega(id, m.ch); return; } if (Array.isArray(m?.zk)) { this.marks(m.zk[0], m.zk[1]); return; } if (screen !== 'play') return; const was = duel.st; duel.heard(id, m); if (was === 'idle' && duel.st === 'asked') sound.chime([12, 7, 12], 'square', .1); },
  left(id) { duel.gone(id); },
  mark: (c) => marcas.fila(c), marks(c, L) { if (marcas.merge(c, L) && c === map?.id) { coronas(); if ($('rankBox').open && rankZ) rankUi(); } },
  row: () => rank.row, look: () => retos.look, met(id) { setTimeout(() => { const t = rank.pack(30); if (t.length) net.tell(id, { rk: t }); const z = net.place && marcas.pack(net.place, 25); if (z?.length) net.tell(id, { zk: [net.place, z] }); }, 400 + Math.random() * 900); const s = net.place; setTimeout(() => { if (net.place !== s || !net.remotes.has(id)) return; const L = charla.mios(salaDe(), Date.now()); if (L.length) net.tell(id, { ch: L }); }, 2800 + Math.random() * 900); },
  rows(list) { got++; if (rank.merge(list) && $('rankBox').open) rankUi(); },
  // Lo que ve toda la ciudad: quién compite y quién ganó
  news(id, w) {
    if (w.v === 3) { const z = map.zonas?.[w.z], n = nameOf(id), k = `z${id}${w.k}`; if (!z || !n || screen !== 'play' || heard.has(k) || !Number.isInteger(w.p) || w.p < 1 || w.p > 250000) return; heard.add(k); if (heard.size > 200) heard.clear(); news(`${n} se llevó la corona de ${z.n} con ${fmt(w.p)}`, 'hot'); sound.chime([0, 7]); return; }
    const g = GOALS[w.g], a = nameOf(id), b = nameOf(w.b); if (!g || !a || !b || id === w.b || screen !== 'play') return;
    if (w.v === 1) { if (w.b !== net.me) news(`${a} y ${b} compiten hacia ${g.n}`); return; }
    const k = `${id}${w.k}`; if (w.v !== 2 || heard.has(k) || !Number.isFinite(w.t) || w.b === net.me) return; heard.add(k); if (heard.size > 200) heard.clear(); const c = Number.isInteger(w.n) && w.n > 1 && w.n < 1e5 ? `. Lleva ${w.n} victorias` : ''; news((w.q ? `${a} le ganó a ${b} por abandono` : `${a} le ganó a ${b}. ${g.n} en ${clockText(Math.min(999, Math.max(0, w.t)))}`) + c, 'hot'); sound.chime([0, 7]);
  },
  chat(p, m, q) { const t = chat.heard(p, m, q, performance.now()); if (t && screen === 'play') { chatAdd(p, t, q); rivals.say(p.id, t); } },
  closed(text) { rivals.clear(); raceOn = false; if (screen === 'play') garage(); goTo(); roomUi(); $('onlineMsg').textContent = text; if (!$('onlineBox').open) $('onlineBox').showModal(); },
});
setInterval(() => { if (net.active && car && screen === 'play') net.send(car, score.points, score.total, fin); }, 50);
const rivals = {
  views: new Map(),
  clear() { for (const v of this.views.values()) v.drop(); this.views.clear(); $('tags').replaceChildren(); },
  // Un auto por rival: se carga según el modelo que eligió y se quita al salir
  slot(r) {
    const id = r.car?.spec?.id ?? r.car; let e = this.views.get(r.id); if (e?.car === id) return e; e?.drop();
    const tag = document.createElement('div'), pts = document.createElement('small'); tag.append(r.name, pts); tag.style.setProperty('--c', colorOf(r.id)); tag.hidden = true; $('tags').append(tag);
    e = { car: id, view: null, tag, pts, wheel: 0, gone: false, drop() { this.gone = true; if (this.view) world.others.remove(this.view.group); tag.remove(); } }; this.views.set(r.id, e);
    // Modelo completo sólo en carreras de pocos autos y en calidad Alta; en la ciudad y en equipos modestos, el liviano
    (net.city || quality < 2 ? world.newLite(id) : world.newCar(id)).then((v) => { if (e.gone) return; v.group.visible = false; e.view = v; world.others.add(v.group); }).catch((x) => console.error(x));
    return e;
  },
  update(now, dt, rep) {
    for (const [id, e] of this.views) if (!net.remotes.has(id) && !bots.some((b) => b.id === id)) { e.drop(); this.views.delete(id); }
    for (const b of bots) b.sample = () => ({ ...b.car, ...lerp(b.old, b.car, clamp(acc / STEP, 0, 1)), brake: b.car.reverse ? 0 : b.car.brake });
    const crew = Math.max(1, (this.close ?? 0) / 3); this.close = 0; // con muchos derrapando juntos se reparte el humo
    for (const r of [...net.remotes.values(), ...bots]) {
      const e = this.slot(r), s = rep ? rep.others[r.id] && { ...rep.others[r.id] } : r.sample(now); if (s && mode.laps && !r.finish && net.active) { r.prog ??= new Progress(map, laps()); if (!r.seen) { r.prog.reset(s.x, s.z); } r.seen = r.prog; r.prog.update(s.x, s.z); } if (s && r.body && Math.hypot(s.x - r.body.x, s.z - r.body.z) > 8) r.touch = {}; r.body = s && net.active ? { x: s.x, y: s.y, z: s.z, yaw: s.yaw, vx: s.vx, vz: s.vz } : null; r.pos = screen === 'play' ? s : null; if (!e.view) continue; const D = r.pos ? Math.hypot(s.x - world.camera.position.x, s.z - world.camera.position.z) : 1e9, near = D < (e.view.group.visible ? 270 : 250); e.view.group.visible = near; if (!near) continue; { const c = quality > 0 && D < 34; if (e.shade !== c) { e.shade = c; e.view.group.traverse((m) => { if (m.isMesh && m !== e.view.blob) m.castShadow = c; }); } }
      const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), vf = s.vx * sy + s.vz * cy, k = Math.min(1, dt * 8);
      e.ax = (e.ax ?? 0) + (((vf - (e.vf ?? vf)) / Math.max(dt, .004)) - (e.ax ?? 0)) * k; e.vf = vf; const yr = Math.atan2(Math.sin(s.yaw - (e.yaw ?? s.yaw)), Math.cos(s.yaw - (e.yaw ?? s.yaw))) / Math.max(dt, .004); e.yaw = s.yaw; e.ay = (e.ay ?? 0) + (clamp(yr * vf, -12, 12) - (e.ay ?? 0)) * k;
      e.wheel += (s.hand > .6 ? 0 : (vf + s.spin * 12) / .31) * dt; Object.assign(s, { y: map.deep ? s.y : map.height(s.x, s.z), air: map.deep && s.y - map.height(s.x, s.z, s.y) > .4, speed: Math.hypot(s.vx, s.vz), wheelAng: e.wheel, slipF: 0, ax: e.ax, ay: e.ay, reverse: false });
      e.view.update(s, s, map, dt); if (D < 75) { this.close++; fx.emit(dt / crew, s, e.view, map, humoNow(lookDe(r.id)), dust); } else e.view.fx.last.fill(null);
    }
  },
  // Globo de texto sobre el auto de quien habla
  say(id, t) { const e = this.views.get(id); if (!e) return; e.bub?.remove(); const b = e.bub = document.createElement('q'); b.textContent = t; e.tag.prepend(b); setTimeout(() => { b.remove(); }, 6000); },
  tags() {
    const v = new THREE.Vector3(), c = world.camera;
    for (const [id, e] of this.views) {
      const r = net.remotes.get(id) ?? bots.find((b) => b.id === id), g = e.view?.group; let on = !!(r?.pos && g?.visible); if (on) { v.copy(g.position); v.y += 1.9; const d = v.distanceTo(c.position); v.project(c); on = v.z < 1 && d < 160 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; }
      e.tag.hidden = !on; if (!on) continue; e.tag.style.opacity = mode.id === 'free' && r.touch?.ghost > 0 ? .5 : 1; const pid = net.city ? net.players.find((p) => p.id === id)?.pid : null, pl = pid ? rank.place(pid) : 0; e.pts.textContent = [pl > 0 && pl < 4 ? `${pl}.º del ranking` : '', ...(lookDe(id) ? [`Nivel ${lookDe(id).lv}`, lookDe(id).titulo ? TITULOS[lookDe(id).titulo].n : ''] : []), r.live > 15 ? fmt(r.live) : ''].filter(Boolean).join(' · '); e.tag.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
    }
  },
};
// ---------- Chat ----------
const chat = new Chat(store), chatOn = () => net.active && screen === 'play' && chat.on && !tale(), charla = new Historial(store), salaDe = () => net.city ? 'ciudad:' + net.place : net.code; const chatDe = new Map(); let salaVista = '', podaT = 0;
$('chatFast').replaceChildren(...FRASES.map((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { chatSend(t); chatOpen(false); }; return b; }));
function chatRow(m, now) {
  const li = document.createElement('li'), b = document.createElement('button'), h = document.createElement('time'); b.type = 'button'; b.textContent = m.n; b.disabled = !!m.me; h.textContent = hora(m.t); li.dataset.t = m.t; li.dataset.k = m.me ? '' : m.k; if (m.c) li.style.setProperty('--c', m.c); b.onclick = () => chatMenu(li, { pid: m.k, name: m.n }); li.append(b, ' ' + m.x + ' ', h);
  const left = VER - (now - m.t); if (left > 0) setTimeout(() => li.classList.add('old'), left); else li.classList.add('old'); $('chatLog').append(li);
}
function chatAdd(p, text, q, me = false) {
  const L = $('chatLog'), leyendo = !$('chatBox').hidden && L.scrollHeight - L.scrollTop - L.clientHeight > 60, now = Date.now(); chatRow(charla.add({ s: salaDe(), n: p.name, k: chat.key(p), x: text, i: q, c: colorOf(p.id), me: me ? 1 : 0 }, now), now); if (!leyendo || me) L.scrollTop = 1e6; // si está leyendo lo anterior, no se le mueve
  if (!me) { sound.chime([19], 'sine', .05); if ($('chatBox').hidden) $('chatDot').hidden = false; }
}
// Lo que otro piloto escribió en esta ciudad antes de que uno llegara. Se acepta una vez por minuto de cada quien
function chatLlega(id, list) {
  const p = net.players.find((q) => q.id === id), now = Date.now(); if (!p?.pid || !net.city || !chat.on || chat.mute.has(p.pid) || now - (chatDe.get(id) ?? 0) < 60000) return; chatDe.set(id, now); if (chatDe.size > 200) chatDe.clear();
  if (!charla.merge(list, { s: salaDe(), n: p.name, k: p.pid, c: colorOf(id) }, now) || !salaVista) return; const L = $('chatLog'), fin = L.scrollHeight - L.scrollTop; salaVista = ''; chatPast(); if (!$('chatBox').hidden) L.scrollTop = L.scrollHeight - fin;
}
// Al entrar a la ciudad o a una sala se muestra lo conversado ahí; lo de más de 30 minutos se va
function chatPast() { const now = Date.now(), s = salaDe(); if (s !== salaVista) { salaVista = s; $('chatLog').replaceChildren(); for (const m of charla.of(s, now)) if (!chat.mute.has(m.k) || m.me) chatRow(m, now); $('chatLog').scrollTop = 1e6; } if (now - podaT > 20000) { podaT = now; for (const li of [...$('chatLog').children]) if (now - li.dataset.t > GUARDA) li.remove(); } }
function chatMenu(li, p) { if (li.querySelector('.callar')) { li.querySelector('.callar').remove(); return; } const b = document.createElement('button'); b.type = 'button'; b.className = 'callar'; b.textContent = `Silenciar a ${p.name}`; b.onclick = () => { chat.silence(p); charla.drop(p.pid); for (const q of [...$('chatLog').children]) if (q.dataset.k === String(p.pid)) q.remove(); const n = document.createElement('li'); n.dataset.t = Date.now(); n.textContent = `Ya no verás mensajes de ${p.name}`; $('chatLog').append(n); setTimeout(() => n.classList.add('old'), 6000); }; li.append(b); }
function chatSend(t) { const x = cleanText(t); if (!x || !chatOn()) return false; if (!chat.mine.ok(performance.now())) { $('chatNote').textContent = 'Vas muy rápido. Espera un momento.'; return false; } chatAdd({ id: net.me, name: net.players[net.slot]?.name ?? 'Tú' }, x, net.say(x), true); return true; }
function chatOpen(v) { if (v && (!chatOn() || paused)) return; $('chatBox').hidden = !v; $('chat').classList.toggle('open', v); document.body.classList.toggle('chateando', v); if (v) { input.clear(); $('chatNote').textContent = net.city ? `Lo ve quien esté en ${track.name} o llegue en los próximos 30 minutos. No compartas datos personales.` : 'Lo ve tu sala. Aquí quedan los últimos 30 minutos.'; $('chatDot').hidden = true; $('chatLog').scrollTop = 1e6; $('chatIn').focus({ preventScroll: true }); } else { $('chatIn').blur(); $('chatLog').scrollTop = 1e6; } }
function chatUi() { const on = chatOn(); if ($('chat').hidden === on) { $('chat').hidden = $('chatBtn').hidden = !on; if (!on) { chatOpen(false); if (!net.active) { $('chatLog').replaceChildren(); salaVista = ''; chat.reset(); } } } if (on) chatPast(); }
$('chatForm').onsubmit = (e) => { e.preventDefault(); if (!$('chatIn').value.trim()) { chatOpen(false); return; } if (chatSend($('chatIn').value)) { $('chatIn').value = ''; chatOpen(false); } }; $('chatIn').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') chatOpen(false); };
$('chatBtn').onclick = () => { chatOpen($('chatBox').hidden); $('chatBtn').blur(); }; $('chatOff').onclick = () => { chat.toggle(false); chatOpen(false); news('Chat apagado. Se enciende en Ayuda de drift.'); chatSet(); }; $('chatFree').onclick = () => { chat.free(); $('chatFree').textContent = 'Listo, ya los oyes a todos'; };
const chatSet = () => trio('chatSet', 'chat', [{ id: 'si', name: 'Encendido' }, { id: 'no', name: 'Apagado' }], chat.on ? 'si' : 'no', (v) => chat.toggle(v === 'si')); chatSet();
const WHY = { 'peer-unavailable': 'No existe una sala con ese código. Revisa que siga abierta y que ambos usen la misma versión del juego.', full: 'La sala ya tiene 4 jugadores.', timeout: 'No se pudo conectar ni directo ni por relevo. Desactiven VPN o bloqueadores y vuelvan a intentar.', silent: 'Llegamos al servidor, pero la sala no respondió. Revisa el código y que quien la creó tenga el juego abierto.', server: 'No se pudo llegar a los servidores de salas. Revisa internet, VPN o bloqueadores.' };
async function connect(fn, msg) {
  const name = cleanName($('pName').value), b = $('onlineForm').querySelectorAll('button'); store.set('name', name); $('onlineMsg').textContent = msg; b.forEach((x) => { x.disabled = true; });
  try { await fn({ name, car: CARS[carIdx].id }); $('onlineMsg').textContent = ''; $('onlineBox').close(); } catch (e) { console.warn(e.type ?? e.message); $('onlineMsg').textContent = WHY[e.type ?? e.message] ?? 'No se pudo llegar al servidor de salas. Dentro de la página de Claude no está permitido.'; }
  b.forEach((x) => { x.disabled = false; });
}
function invite() { const c = cleanCode(location.hash.match(/^#sala-([a-z]{5})$/i)?.[1]); if (c && !net.active) { $('pCode').value = c; $('onlineMsg').textContent = `Te invitaron a la sala ${c}. Pulsa Entrar.`; $('onlineBox').showModal(); } }
$('pName').value = $('cName').value = store.get('name', ''); addEventListener('hashchange', invite);
$('online').onclick = () => { $('onlineMsg').textContent = ''; $('onlineBox').showModal(); }; $('onlineClose').onclick = () => $('onlineBox').close();
$('create').onclick = () => { if (tale()) mode = MODES.find((m) => m.id === 'race'); connect((me) => net.create({ ...me, track: pista.id, mode: mode.id }), 'Creando sala'); };
$('onlineForm').onsubmit = (e) => { e.preventDefault(); const c = cleanCode($('pCode').value); if (c.length < 5) { $('onlineMsg').textContent = 'El código tiene 5 letras.'; return; } connect((me) => net.join(c, me, (t) => { $('onlineMsg').textContent = t; }), 'Entrando a la sala'); };
$('leave').onclick = () => { net.leave(); rivals.clear(); raceOn = false; goTo(); roomUi(); board(); };
$('copy').onclick = async () => { const u = `${location.href.split('#')[0]}#sala-${net.code}`; try { await navigator.clipboard.writeText(u); $('copy').textContent = 'Copiado'; } catch { $('copy').textContent = 'Dicta el código'; } setTimeout(() => { $('copy').textContent = 'Invitar'; }, 1800); };
addEventListener('pagehide', () => net.leave());

// ---------- HUD ----------
const bank = (ev) => {
  if (ev?.type === 'end') { retos.drift(ev); zonaFin = ev.reason; }
  if (ev?.type !== 'end' || !ev.counted) return;
  const li = document.createElement('li'), why = ev.reason === 'choque' ? 'Choque' : ev.reason === 'trompo' ? 'Trompo' : ev.grade;
  if (ev.reason !== 'fin') li.className = 'bad'; li.innerHTML = `<b>+${fmt(ev.points)}</b><span>${why}, ${ev.time.toFixed(1)} s, ${Math.round(ev.maxAngle)}° máx.</span>`;
  $('log').replaceChildren(li); setTimeout(() => li.remove(), 2100); hud.bump = .5; sound.bank(ev.points);
  if (ev.points >= 4000 && tale() && ev.reason === 'fin' && !fin) radio.say('drift', performance.now() / 1000);
  if (ev.points >= 2500) joyT = Math.max(joyT, 2.4); if (ev.reason === 'fin' && ev.points >= 8000) wantReplay('drift', Math.min(6.5, ev.time + 1.4), 2.4, .5, `${gradeOf(ev.points)}: ${fmt(ev.points)} puntos`);
  const b = best(); if (ev.points > b.drift) store.set(bestKey(), { ...b, drift: ev.points });
};
const hud = {
  shown: 0, bump: 0, w: 60,
  reset() { this.shown = 0; $('log').replaceChildren(); $('bestLine').textContent = ''; },
  update(dt) {
    const t = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
    this.shown += (score.total - this.shown) * Math.min(1, dt * 7); if (score.total - this.shown < 1) this.shown = score.total; t('total', fmt(this.shown));
    this.bump -= dt; $('total').parentElement.classList.toggle('bump', this.bump > 0); if (score.best) t('bestLine', `Mejor drift ${fmt(score.best)}`);
    const L = $('live').classList; L.toggle('on', score.active && score.points > 15); L.toggle('gap', score.gap > 0); L.toggle('wall', score.wall);
    if (score.active) {
      t('pts', fmt(score.points)); t('mult', `x${(score.mult * (items?.mult ?? 1)).toFixed(1)}`); t('ang', `${Math.round(score.angle)}°`); t('secs', `${score.time.toFixed(1)} s`);
      // El número se ensancha y se inclina con el ángulo del auto
      this.w += (58 + score.angle * 1.5 - this.w) * Math.min(1, dt * 9); const s = $('pts').style; s.fontStretch = `${Math.round(clamp(this.w, 55, 150))}%`; s.transform = `skewX(${(clamp(car.beta, -.9, .9) * 15).toFixed(1)}deg)`;
      const a = clamp(car.beta * RAD / 60, -1, 1) * 50; const g = $('arc').style; g.strokeDasharray = `${Math.abs(a)} 200`; g.strokeDashoffset = -(a > 0 ? 50 - a : 50);
    } else this.w = 60;
    t('kmh', String(Math.round(car.speed * 3.6))); t('gear', car.reverse ? 'R' : String(car.gear)); $('rpm').style.transform = `scaleX(${car.rpm.toFixed(3)})`; $('rpm').parentElement.classList.toggle('red', car.rpm > .88);
    if (mode.laps) { t('clock', clockText(raceT)); const st = standings(); t('lap', `Puesto ${st.findIndex((e) => e.me) + 1} de ${st.length}. Vuelta ${Math.min(laps(), prog.lap)} de ${laps()}`); if (prog.off > 32 && !fin) { t('hint', `Te saliste del circuito. ${document.body.classList.contains('touch') ? 'Toca Pausa y Volver a la pista' : 'Pulsa R para volver'}.`); hintT = .5; } $('clock').parentElement.classList.remove('low'); } else t('lap', map.deep ? map.where(car.x, car.z, car.y) : '');
    if (mode.secs) { clock = Math.max(0, clock); t('clock', `${Math.floor(clock / 60)}:${String(Math.ceil(clock) % 60).padStart(2, '0')}`); $('clock').parentElement.classList.toggle('low', clock < 11); } else if (!mode.laps) t('clock', !net.city ? '' : !net.online ? 'Conectando…' : net.players.length > 1 ? `${net.players.length} en la ciudad` : 'En línea');
    t('count', hold > 0 ? String(Math.ceil(hold)) : ''); this.bt = (this.bt ?? 0) - dt; if (this.bt < 0) { this.bt = .25; board(); }
    way.update(dt); duelUi(); tripUi(); tankUi(dt); if (items) { const F = [...items.on], ul = $('fx'); while (ul.children.length > F.length) ul.lastChild.remove(); F.forEach(([k, s], i) => { const li = ul.children[i] ?? ul.appendChild(document.createElement('li')), v = `${KINDS[k].name} ${Math.ceil(s)}`; if (li.textContent !== v) li.textContent = v; li.style.setProperty('--c', KINDS[k].color); li.style.setProperty('--p', s / KINDS[k].secs); }); }
    hintT -= dt; $('hint').style.opacity = hintT > 0 ? 1 : 0; if (this.alt = !this.alt) mini.draw();
  },
};
const mini = {
  build() {
    this.city = map.deep; if (map.deep) { // plano completo; al dibujar se recorta alrededor del auto
      const k = this.k = .46, B = map.box, H = map.hill; this.f = (x, z) => [(x - B.x0) * k, (z - B.z0) * k]; const c = this.bg = document.createElement('canvas'); c.width = (B.x1 - B.x0) * k; c.height = (B.z1 - B.z0) * k; const g = c.getContext('2d'), R = (q, col) => { const [a, b] = this.f(q.x0, q.z0), [d, e] = this.f(q.x1, q.z1); g.fillStyle = col; g.fillRect(a, b, d - a, e - b); }, D = (x, z, r, col) => { g.beginPath(); g.arc(...this.f(x, z), r * k, 0, 7); g.fillStyle = col; g.fill(); }, sq = (s) => ({ x0: s.x - s.hx, x1: s.x + s.hx, z0: s.z - s.hz, z1: s.z + s.hz });
      const sol = (s, c) => { g.save(); g.translate(...this.f(s.x, s.z)); g.rotate(-(s.a ?? 0)); g.fillStyle = c; g.fillRect(-s.hx * k, -s.hz * k, s.hx * 2 * k, s.hz * 2 * k); g.restore(); }, via = (v, c, m = 0) => { g.beginPath(); let on = 0; for (const p of v.path) { if (p.off) { on = 0; continue; } on ? g.lineTo(...this.f(p.x, p.z)) : g.moveTo(...this.f(p.x, p.z)); on = 1; } g.strokeStyle = c; g.lineWidth = (v.half * 2 + m) * k; g.lineCap = 'butt'; g.stroke(); };
      if (map.def.sea) R({ x0: B.x0, x1: map.lim.x0, z0: B.z0, z1: B.z1 }, '#2b6076'); if (map.vias) for (const s of map.solids) if (s.t === 'box' && s.y1 > 5 && /^f_|casa|villa/.test(s.k ?? '')) sol(s, '#262e37');
      R({ x0: map.link ? B.x0 : map.lim.x1, x1: B.x1, z0: B.z0, z1: B.z1 }, H.sheer ? '#2b6076' : '#2c4a33'); for (const r of map.roads) R(r, '#f6f2ea'); for (const s of map.solids) if (s.k === 'rio') R(sq(s), '#4a8f9a'); for (const p of map.parks) p.r ? D(p.x, p.z, p.r, p.isla ? '#5b9a55' : '#d9b27c') : R(p, p.sand ? '#d9b27c' : '#5b9a55'); if (map.vias) { for (const v of map.vias.rivers) via(v, '#4a8f9a'); for (const v of map.vias.streets) via(v, '#f6f2ea'); for (const v of map.vias.decks) { via(v, '#14181d', 5); via(v, '#ffd98a'); } }
      g.lineJoin = 'round'; for (const p of map.paths) { g.strokeStyle = '#d9d6cd'; if (p.t === 'rect') R(p, '#d9d6cd'); else { g.beginPath(); g.ellipse(...this.f(p.x, p.z), p.rx * k, p.rz * k, 0, 0, 7); g.lineWidth = p.w * k; g.stroke(); } } if (map.square) R(map.square, '#d8c49a'); for (const q of map.garages) R(sq(q), '#ffc21a');
      g.beginPath(); for (const p of H.path) g.lineTo(...this.f(p.x, p.z)); g.strokeStyle = '#f6f2ea'; g.lineWidth = H.half * 2 * k; g.stroke(); for (const v of H.pads) D(v.x, v.z, v.r, '#ffc21a'); for (const p of map.portals) D(p.x, p.z, 14, '#36c46a'); for (const z of map.zonas) { g.beginPath(); for (const p of z.P) g.lineTo(...this.f(p.x, p.z)); g.strokeStyle = '#ff2f8e'; g.lineWidth = z.half * 2 * k; g.lineCap = 'butt'; g.stroke(); } return;
    }
    const L = map.line, xs = L.map((p) => p[0]), zs = L.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, k = this.k = 188 / Math.max(w, h);
    this.f = (x, z) => [16 + (x - x0) * k + (188 - w * k) / 2, 16 + (z - z0) * k + (188 - h * k) / 2];
    const c = this.bg = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'); g.lineJoin = 'round';
    for (const [s, lw] of [['#14181d', 13], ['#f6f2ea', 8]]) { g.beginPath(); L.forEach((p) => g.lineTo(...this.f(...p))); g.closePath(); g.strokeStyle = s; g.lineWidth = lw; g.stroke(); }
  },
  // Ciudad: el auto al centro; lo que queda lejos se marca en el borde
  around() {
    const g = $('mini').getContext('2d'), [cx, cy] = this.f(car.x, car.z), dot = (x, z, r, col, edge) => { let [u, v] = this.f(x, z); u -= cx; v -= cy; const m = Math.max(Math.abs(u), Math.abs(v)); if (m > 100) { if (!edge) return; u *= 100 / m; v *= 100 / m; } g.beginPath(); g.arc(110 + u, 110 + v, r, 0, 7); g.fillStyle = col; g.fill(); if (r > 4) { g.lineWidth = 2.5; g.strokeStyle = '#14181d'; g.stroke(); } };
    g.save(); g.clearRect(0, 0, 220, 220); g.beginPath(); g.roundRect(0, 0, 220, 220, 18); g.clip(); g.fillStyle = '#14181dd9'; g.fillRect(0, 0, 220, 220); g.drawImage(this.bg, 110 - cx, 110 - cy); if (way.path) { g.beginPath(); const p = this.f(car.x, car.z); g.moveTo(110, 110); for (const q of way.path) if (q.s > way.pos.s) { const [u, v] = this.f(q.x, q.z); g.lineTo(110 + u - p[0], 110 + v - p[1]); } g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#1b6fff'; g.stroke(); }
    for (const s of map.stations ?? []) dot(s.x, s.z, 6, '#ff8a3c');
    for (const i of items.list) if (i.off <= 0) dot(i.x, i.z, 3.4, KINDS[i.k].color === '#ffffff' ? '#e24fa0' : KINDS[i.k].color); if (way.goal) dot(way.goal.x, way.goal.z, 10, '#f0381b', 1); for (const r of net.remotes.values()) if (r.pos) dot(r.pos.x, r.pos.z, 6.5, colorOf(r.id), 1);
    g.translate(110, 110); g.rotate(-car.yaw); g.beginPath(); g.moveTo(0, 13); g.lineTo(8, -8); g.lineTo(-8, -8); g.closePath(); g.fillStyle = '#f0381b'; g.strokeStyle = '#14181d'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore();
  },
  draw() { if (this.city) { this.around(); return; } const g = $('mini').getContext('2d'); g.clearRect(0, 0, 220, 220); g.drawImage(this.bg, 0, 0); const [x, y] = this.f(car.x, car.z); g.save(); g.translate(x, y); g.rotate(-car.yaw); g.beginPath(); g.moveTo(0, 13); g.lineTo(8, -8); g.lineTo(-8, -8); g.closePath(); g.fillStyle = '#f0381b'; g.strokeStyle = '#14181d'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore();
    for (const r of [...net.remotes.values(), ...bots]) if (r.pos) { g.beginPath(); g.arc(...this.f(r.pos.x, r.pos.z), 7, 0, 7); g.fillStyle = colorOf(r.id); g.fill(); g.stroke(); } },
};

// ---------- Cámara ----------
const CAMS = ['Cerca', 'Lejos', 'Desde el capó', 'Cinematográfica'], cine = new Cine();
function setCam(i) { camMode = i; camPos = null; cine.reset(); document.body.dataset.cam = i === 3 ? 'cine' : ''; store.set('cam', i); }
function nextCam() { setCam((camMode + 1) % CAMS.length); $('hint').textContent = `Cámara: ${CAMS[camMode]}`; hintT = 1.8; }
$('camBtn').onclick = () => { if (!paused && screen === 'play') nextCam(); $('camBtn').blur(); };
let camPos = null, camYaw = 0, look = new THREE.Vector3(), shake = 0, orbit = 0;
// Busca una sola vez por pista el ángulo sin nada entre la cámara y el auto (tribunas, torres, árboles)
const views = new Map(), ray = new THREE.Raycaster();
function clearView(p, at, d) {
  const key = `${track.id} ${Math.round(d / 2)} ${net.slot}`; if (views.has(key)) return views.get(key);
  let best = .72, top = -1; ray.far = d;
  for (const a of [.72, -.72, 1.15, -1.15, .35, -.35, 2.3, -2.3]) {
    let free = 0; for (const o of [-.3, 0, .3]) for (const side of [-1.6, 1.6]) {
      const y = p.yaw + a + o, from = new THREE.Vector3(p.x + Math.cos(y) * side, at.y + .8, p.z - Math.sin(y) * side), to = new THREE.Vector3(p.x + Math.sin(y) * d, at.y + .9 + d * .055, p.z + Math.cos(y) * d).sub(from);
      ray.set(from, to.normalize()); const h = ray.intersectObject(world.track.group, true)[0]; free += h ? h.distance / d : 1;
    }
    if (free > top + .05) { top = free; best = a; } if (top > 5.99) break;
  }
  views.set(key, best); return best;
}
function camera(p, dt, st = car) {
  const cam = world.camera, at = new THREE.Vector3(p.x, view.group.position.y, p.z);
  if (screen !== 'play') {
    // El auto queda centrado en el hueco libre que dejan los paneles; la cámara se mece despacio frente a él
    const W = innerWidth, H = innerHeight, tall = W < 861 && H > 520, pan = $('menu').querySelector('.race:not([hidden])').getBoundingClientRect(), on = screen === 'menu' && pan.width;
    const box = !on ? [0, 0, W, H] : tall ? [0, H * .13, W, pan.top] : [W * .1, 0, pan.left, H], cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2 + (tall ? 0 : H * -.02);
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) orbit += dt * .22; if (fan.on && fan.at) { const q = fan.at, tan = Math.tan(14 / RAD), d = clamp(Math.max(1.35 * H / (tan * (box[2] - box[0])), 1.35 * H / (tan * (box[3] - box[1]))), 3.4, 12), y = q.yaw + .12 + Math.sin(orbit) * .22; cam.position.set(q.x + Math.sin(y) * d, q.y + 1.35, q.z + Math.cos(y) * d); cam.position.y = Math.max(cam.position.y, map.height(cam.position.x, cam.position.z, q.y) + .4); cam.lookAt(q.x, q.y + 1.08, q.z); fov(28); cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); camPos = null; return; } const FOV = 30, d = clamp(5.9 * H / (2 * Math.tan(FOV / 2 / RAD) * (box[2] - box[0])), 7.5, 24), y = p.yaw + clearView(p, at, d) + Math.sin(orbit) * .3;
    cam.position.set(p.x + Math.sin(y) * d, at.y + .9 + d * .055, p.z + Math.cos(y) * d); cam.position.y = Math.max(cam.position.y, map.height(cam.position.x, cam.position.z, at.y) + .4);
    cam.lookAt(at.x, at.y + .6, at.z); fov(FOV); cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); camPos = null; return;
  }
  if (cam.view) cam.clearViewOffset();
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), b = car.speed > 4 && car.vf > 0 ? clamp(car.beta, -1, 1) : 0;
  if (camMode === 2 && !shot) { cam.position.set(p.x + sy * .55, at.y + 1.32, p.z + cy * .55); look.set(p.x + sy * 12, at.y + .7, p.z + cy * 12); cam.lookAt(look); fov(74); return; }
  if (camMode === 3 || shot) {
    const r = cine.step(map, { x: p.x, y: at.y, z: p.z, yaw: p.yaw, beta: st.beta, speed: st.speed, vf: st.vf }, dt), k = r.cut ? 1 : 1 - Math.exp(-dt * 9), T = performance.now() / 1000, n = Math.min(.03, .008 + car.speed * .0006) + shake * shake * .25; shake = Math.max(0, shake - dt * 2.6);
    cam.position.set(...r.pos); cam.position.x += Math.sin(T * 2.3) * n; cam.position.y += Math.sin(T * 3.1 + 1) * n; if (r.cut) look.set(...r.look); else look.lerp(new THREE.Vector3(...r.look), k); cam.lookAt(look); cam.rotateZ(Math.sin(T * 1.3) * n * .25);
    if (r.cut) { cam.fov = r.fov; cam.updateProjectionMatrix(); } else fov(r.fov, dt); return;
  }
  // Persecución: gira hacia donde viaja el auto, así el derrape se ve de costado
  const want = p.yaw + b * .62, far = camMode === 1, dist = (far ? 8.6 : 5.9) + car.speed * .028, hgt = far ? 3.1 : 2.05;
  if (!camPos) { camYaw = want; camPos = new THREE.Vector3(); camY = at.y; look.set(p.x, at.y + .9, p.z); }
  camYaw += Math.atan2(Math.sin(want - camYaw), Math.cos(want - camYaw)) * (1 - Math.exp(-dt * 6.5)); camY += (at.y - camY) * (1 - Math.exp(-dt * 9));
  // Bajo techo la cámara no atraviesa paredes: se acerca de golpe y se aleja despacio
  if (map.deep) { const k = map.sight(p.x, at.y + 1.2, p.z, p.x - Math.sin(camYaw) * dist, camY + hgt, p.z - Math.cos(camYaw) * dist); near = k < near ? k : near + (k - near) * (1 - Math.exp(-dt * 3)); } else { const k = Math.max(.22, map.reach(p.x, at.y + 1.2, p.z, p.x - Math.sin(camYaw) * dist, camY + hgt, p.z - Math.cos(camYaw) * dist)); near = k < near ? k : near + (k - near) * (1 - Math.exp(-dt * 3)); }
  camPos.set(p.x - Math.sin(camYaw) * dist * near, camY + 1.2 + (hgt - 1.2) * (.45 + .55 * near), p.z - Math.cos(camYaw) * dist * near); { const h = map.height(camPos.x, camPos.z, camPos.y - 1); if (map.deep || h < camPos.y + .6) camPos.y = Math.max(camPos.y, h + (map.deep || near > .5 ? 1 : .4)); }
  shake = Math.max(0, shake - dt * 2.6); const k = shake * shake * .35 + (car.offroad ? Math.min(.02, car.speed * .001) : 0);
  cam.position.copy(camPos).add(new THREE.Vector3((Math.random() - .5) * k, (Math.random() - .5) * k, (Math.random() - .5) * k));
  look.set(p.x + Math.sin(camYaw) * 3.2, camY + .95, p.z + Math.cos(camYaw) * 3.2); cam.lookAt(look); fov((innerWidth < innerHeight ? 74 : 58) + Math.min(16, car.speed * .34), dt);
}
let camY = 0, near = 1;
const fov = (v, dt = 1) => { const c = world.camera, n = c.fov + (v - c.fov) * Math.min(1, dt * 5); if (Math.abs(n - c.fov) > .01) { c.fov = n; c.updateProjectionMatrix(); } };

// ---------- Bucle: física fija a 120 Hz e interpolación al dibujar ----------
let stepN = 0; const snap = () => ({ x: car.x, y: car.y, z: car.z, yaw: car.yaw }); let prev, acc = 0, last = 0;
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t });
function tick(dt) {
  // En línea la pausa no congela la partida: el auto queda sin acelerar y el reloj sigue
  const live = screen === 'play' && (!over || !!fin) && (!paused || net.active);
  acc += dt; const cmd = fin ? { ...IDLE, hand: 1 } : !live || paused || hold > 0 || replay.clip ? replay.clip ? { ...IDLE, hand: 1 } : IDLE : ladeo.aplica(input.read(), car, dt), go = !(hold > 0);
  if (live && mode.laps && raceAt) raceT = Math.max(0, (performance.now() - raceAt) / 1000);
  if (live && hold > 0) { hold = Math.max(0, hold - dt); if (!hold) hintT = Math.max(hintT, 6); }
  if (live && endAt) { clock = Math.min(mode.secs, (endAt - performance.now()) / 1000); if (clock <= 0) { finish(); return false; } }
  while (acc >= STEP) {
    acc -= STEP; if (!live) continue;
    prev = snap(); car.step(cmd, STEP);
    if (net.active && mode.id === 'free') for (const r of net.remotes.values()) { // sólo en Libre se choca con los demás; un roce suena pero no corta el drift
      const b = r.body; if (!b) continue; b.x += b.vx * STEP; b.z += b.vz * STEP; const v = touch(car, b, r.touch ??= {}, STEP); if (v < 1) continue;
      if (v > 9) car.hit = Math.max(car.hit, v); else { sound.crash(v * .8); shake = Math.min(1, .2 + v * .06); }
    }
    if (mode.laps) {
      if (go && !raceAt) raceT += STEP;
      for (const b of bots) { b.old = { x: b.car.x, y: b.car.y, z: b.car.z, yaw: b.car.yaw }; b.step(go, raceT, fin ? 0 : prog.dist - b.prog.dist); }
      bots.forEach((b, i) => { for (let j = 0; j < i; j++) bump(b.car, bots[j].car); }); // los rivales se separan entre ellos, pero a ti te atraviesan
      if (go && !fin && stepN++ % 4 === 0) { prog.update(car.x, car.z, raceT); if (prog.done) { finishRace(); break; } }
      if (fin) { car.hit = 0; continue; }
    }
    const rx = car.x - Math.sin(car.yaw) * 1.7, rz = car.z - Math.cos(car.yaw) * 1.7;
    if (car.hit > 9) { joyT = 2.6; wantReplay('choque', 4.6, 1.3, .2, '¡Qué estrellón!'); }
    if (car.hit > 6 && tale()) radio.say('golpe', performance.now() / 1000);
    if (car.hit > 3) air.burst(car.x + car.vx * .03 + Math.sin(car.yaw) * 1.4, (car.y ?? 0) + .35, car.z + car.vz * .03 + Math.cos(car.yaw) * 1.4, car.vx, car.vz, car.hit);
    if (car.hit > 2) { sound.crash(car.hit); shake = Math.min(1, .3 + car.hit * .07); }
    if (items) {
      const it = items.step(STEP, car.x, car.y, car.z); car.turbo = items.has('turbo'); if (it) { const K = KINDS[it.k]; if (K.points) { score.bonus(K.points); hud.bump = .5; } sound.chime(K.points ? [12, 16, 19] : [7, 12, 19]); retos.pasa('objetos'); const li = document.createElement('li'); li.innerHTML = `<b>${K.name}</b><span>${K.secs ? `${K.secs} segundos` : 'Directo a tu total'}</span>`; $('log').replaceChildren(li); setTimeout(() => li.remove(), 2100); }
      if (items.has('escudo')) car.hit = 0; // con escudo un golpe no corta el drift
    }
    bank(score.update(STEP, { boost: items?.mult ?? 1, speed: car.speed, beta: car.vf > -2 ? car.beta : 0, road: car.offroad < 1, hit: car.hit, wall: map.dist(rx, rz, car.y) - .8 })); car.hit = 0;
    if (car.land > 2.5) { sound.crash(car.land * .45); shake = Math.min(1, car.land * .09); } car.land = 0;
    if (mode.secs && !endAt && (clock -= STEP) <= 0) { finish(); break; }
  }
  return live;
}
// Medidor de fluidez: se abre la página con #fps al final
const gauge = /#fps/.test(location.hash) ? (() => { const e = document.createElement('div'); e.id = 'fps'; document.body.append(e); const g = world.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), gpu = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '').replace(/ANGLE \(|\)$/g, '').slice(0, 60); let n = 0, t = 0, w = 0, bad = 0; return (ms) => { n++; t += ms; w = Math.max(w, ms); if (ms > 50) bad++; if (t < 1000) return; const c = world.renderer.domElement; e.textContent = `${Math.round(n / t * 1000)} fps | peor cuadro ${Math.round(w)} ms | tirones ${bad} | escalón ${world.lv ?? 0} | ${c.width}x${c.height} | ${net.remotes.size + 1} jugadores | ${gpu}`; n = t = w = 0; }; })() : null;
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last, dt = Math.min(.1, ms / 1000); last = now; if (screen === 'load' || !car || !view) return;
  if (gauge) gauge(ms);
  if (screen === 'play' && duel.st !== 'idle') { duel.step(ms / 1000, car.x, car.y, car.z); if (duel.racing) hold = duel.hold; } // reloj real: un equipo lento no gana tiempo
  const live = tick(dt), p = live ? lerp(prev, snap(), acc / STEP) : snap();
  tryReplay(now); shot = replay.clip ? replay.step(Math.min(dt, .05)) : null; const E = shot ? shot.me : car, Q = shot ? shot.me : p, rt = dt * (shot?.rate ?? 1);
  view.update(Q, E, map, live || screen === 'menu' ? Math.min(rt, .033) : 0);
  if (live) fx.emit(rt, E, view, map, humoNow(miLook()), dust); zonaStep(dt, live); retoStep(dt, live);
  rivals.update(now, Math.min(rt, .033), shot);
  if (live && !shot && map.deep && mode.id === 'free') { const o = {}; for (const r of net.remotes.values()) if (r.pos) { const { x, y, z, yaw, vx, vz, steer, slide, spin, hand, brake, offroad } = r.pos; o[r.id] = { x, y, z, yaw, vx, vz, steer, slide, spin, hand, brake, offroad }; } const { vx, vz, beta, speed, vf, steer, wheelAng, slide, spin, hand, brake, slipF, ax, ay, offroad, rpm, throttle, gear, air, reverse } = car; replay.record(dt, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, vx, vz, beta, speed, vf, steer, wheelAng, slide, spin, hand, brake, slipF, ax, ay, offroad, rpm, throttle, gear, air, reverse }, o); }
  if (fan.on && screen !== 'menu') fanOpen(false); if (fan.on) { fanStage(dt, p); sound.crowd(0); } else if (map.deep) { joyT = Math.max(0, joyT - dt); const joy = joyT > 0 ? 1 : score.active ? Math.min(.85, score.points / 5000) : 0, near = crowd.update(dt, world, [E, ...[...net.remotes.values()].map((r) => r.pos).filter((q) => q && Math.hypot(q.x - E.x, q.z - E.z) < 90)], joy); sound.crowd(live ? Math.min(1, near / 60) * (.12 + joy) : 0); } else sound.crowd(0);
  if (shot?.done) stopReplay();
  if (live || screen === 'play' && net.active) { fx.update(rt, world.renderer.domElement.height); hud.update(dt); world.adapt(ms); }
  pickups.update(dt, world.camera, screen === 'play' && map.deep ? way.goal : null, screen === 'play' && map.deep ? way : null, map); sound.update(E, live); if (scenes.on) scenes.frame(dt); else if (!paused || net.active) camera(Q, dt, E);
  if (tale() && live && !fin) { const T = now / 1000; if (hold <= 0 && !radio.at.salida) radio.say('salida', T); radio.update(T, standings().findIndex((q) => q.me) + 1, prog.lap, laps()); } else if (radio.off && now / 1000 > radio.off) { radio.off = 0; sub('', ''); } if (ladeo.on) $('timon').firstElementChild.style.transform = `rotate(${(-ladeo.dir * 95).toFixed(0)}deg)`; rivals.tags(); fanTags(); chatUi(); parked.update(dt, world.camera, world.track?.cull); tanques.update(Math.min(dt, .05), world.camera, screen === 'play' ? car : null, pump); { const G = view.group.position, in0 = map.garages?.some((g) => Math.abs(G.x - g.x) < g.hx && Math.abs(G.z - g.z) < g.hz && G.y < g.n * 4.2 - 1); air.update(Math.min(rt, .05), world.camera, world.renderer.domElement.height, G.y, in0); } world.render(view.group.position);
}
window.bogo = { ladeo, retos, marcas, pasada, pinta, fan, pump, tanques, scenes, radio, story, crowd, replay, trip, travel: (id, end) => travel(CITIES.find((c) => c.id === id), (m) => end === undefined ? m.spawns[0] : m.starts[end], end), net, duel, way, chart, PLACES, get items() { return items; }, rivals, get bots() { return bots; }, get prog() { return prog; }, get car() { return car; }, get map() { return map; }, score, world, input, state: () => ({ screen, paused, clock }), skip: (s) => { clock -= s; } };
carIdx = cityCar(); setCam([0, 1, 2, 3].includes(store.get('cam')) ? store.get('cam') : 0); requestAnimationFrame(frame); loadTrack();
