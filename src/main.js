import * as THREE from 'three';
import { CARS, TRACKS } from './data.js';
import { World } from './world.js';
import { Car, STEP } from './physics.js';
import { DriftScore } from './score.js';
import { Fx } from './fx.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { ROAD } from './map.js';

const $ = (i) => document.getElementById(i), fmt = (n) => Math.round(n).toLocaleString('es-CO'), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RAD = 180 / Math.PI, MODES = [{ id: 'free', name: 'Libre', note: 'Sin límite de tiempo' }, { id: 'timed', name: '90 segundos', note: 'Suma todo lo que puedas', secs: 90 }];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('bogo-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bogo-' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } } };

const lite = matchMedia('(pointer:coarse)').matches;
const world = new World($('view'), lite), fx = new Fx(world.scene), sound = new Sound(), score = new DriftScore();
let track = TRACKS.find((t) => t.id === store.get('track')) ?? TRACKS[0], carIdx = Math.max(0, CARS.findIndex((c) => c.id === store.get('car'))), mode = MODES.find((m) => m.id === store.get('mode')) ?? MODES[0];
let screen = 'load', paused = false, map, car, view, clock = 0, camMode = 0, hintT = 0, over = false;
const tint = new THREE.Color(), dust = new THREE.Color();
const show = (s) => { screen = s; document.body.dataset.screen = s; };

// ---------- Carga ----------
const SIZE = { cougar: 7.7e6, uluru: 3.5e6, ae86: 2.9e6, jzx100: .62e6, monalisa: 1.74e6, s15: 3.2e6, supra: 3.2e6, supra_tuned: 1.8e6, supra_ff: .57e6 };
async function loadTrack() {
  show('load'); $('loadText').textContent = `Cargando ${track.name}`;
  let got = 0; const all = SIZE[track.id] + SIZE[CARS[carIdx].id], on = (n) => { got += n; $('loadBar').style.width = Math.min(98, got / all * 100) + '%'; };
  try {
    const [m] = await Promise.all([world.setTrack(track, on), pickCar(carIdx, on)]);
    map = m; tint.set(track.smoke); dust.set(track.sky[2]); fx.clear(); car = new Car(CARS[carIdx], map); toStart(); mini.build();
    await world.renderer.compileAsync(world.scene, world.camera);
    menuUi(); show('menu');
  } catch (e) { console.error(e); $('loadText').textContent = 'No se pudo cargar la pista. Revisa la conexión y recarga la página.'; }
}
async function pickCar(i, on) {
  carIdx = (i + CARS.length) % CARS.length; store.set('car', CARS[carIdx].id); if (screen === 'menu') menuUi();
  const v = await world.setCar(CARS[carIdx].id, on); view = v; if (car) { car.spec = CARS[carIdx]; }
}
const place = (n) => { car.reset(n.x, n.z, n.yaw); prev = snap(); fx.last.fill(null); camPos = null; };
const toStart = () => place(map.nearest(...map.line[0]));
function respawn() { bank(score.finish('fin')); let i = map.nearest(car.x, car.z).i, k = 0; const L = map.line; while (map.surface(...L[i]) !== ROAD && k++ < L.length) i = (i + 1) % L.length; place(map.nearest(...L[i])); }

// ---------- Garaje ----------
const bestKey = () => `best-${track.id}`, best = () => store.get(bestKey(), { drift: 0, timed: 0 });
function menuUi() {
  const c = CARS[carIdx]; $('carName').textContent = c.name; $('carKind').textContent = `${carIdx + 1} de ${CARS.length}`;
  const bars = [['Potencia', (c.power - 7) / 4.6], ['Velocidad', (c.top - 42) / 30], ['Agarre', (c.grip - 1.05) / .37], ['Agilidad', (c.turn - .7) / .5]];
  if (!$('stats').children.length) $('stats').innerHTML = bars.map(([n]) => `<div><dt>${n}</dt><dd><i></i></dd></div>`).join('');
  $('stats').querySelectorAll('i').forEach((e, i) => { e.style.width = clamp(bars[i][1], .08, 1) * 100 + '%'; });
  const b = best(); $('record').textContent = b.drift ? `Mejor drift aquí: ${fmt(b.drift)}${b.timed ? `. Mejor en 90 segundos: ${fmt(b.timed)}` : ''}` : 'Todavía no tienes récord en esta pista.';
}
const radios = (el, name, list, cur, cb) => { el.insertAdjacentHTML('beforeend', list.map((o) => `<label><input type="radio" name="${name}" value="${o.id}" ${o === cur ? 'checked' : ''}>${o.name}<small>${o.place ?? o.note}</small></label>`).join('')); el.addEventListener('change', (e) => cb(list.find((o) => o.id === e.target.value))); };
radios($('tracks'), 'track', TRACKS, track, (t) => { track = t; store.set('track', t.id); loadTrack(); });
radios($('modes'), 'mode', MODES, mode, (m) => { mode = m; store.set('mode', m.id); });
$('prev').onclick = () => pickCar(carIdx - 1); $('next').onclick = () => pickCar(carIdx + 1);
$('go').onclick = start;

// ---------- Partida ----------
function start() {
  sound.start(); document.activeElement?.blur(); score.reset(); fx.clear(); toStart(); clock = mode.secs ?? 0; over = false; paused = false; hintT = 9; hud.reset(); show('play');
  $('hint').textContent = document.body.classList.contains('touch') ? 'Mantén Gas y dobla. Un toque a Mano suelta la cola; sigue doblando para sostener el drift.' : 'Acelera con ↑ o W y dobla con ← →. Un toque a Espacio suelta la cola; sigue doblando para sostener el drift.';
}
function garage() { if (score.active) bank(score.finish('fin')); $('pause').close(); $('result').close(); paused = false; toStart(); fx.clear(); menuUi(); show('menu'); }
function pause(p) { if (screen !== 'play' || over) return; paused = p; if (p) { input.clear(); $('pause').showModal(); } else $('pause').close(); }
function finish() {
  bank(score.finish('fin')); over = true; paused = true; input.clear(); const b = best(), rec = score.total > (b.timed || 0); if (rec) store.set(bestKey(), { ...b, timed: score.total });
  $('rTotal').textContent = fmt(score.total); $('rStats').innerHTML = [['Drifts', score.count], ['Mejor drift', fmt(score.best)], ['Récord en 90 segundos', fmt(Math.max(b.timed || 0, score.total))]].map(([a, v]) => `<dt>${a}</dt><dd>${v}</dd>`).join('');
  $('result').querySelector('h2').textContent = rec && score.total ? 'Nuevo récord' : 'Se acabó el tiempo'; $('result').showModal();
}
$('pause').addEventListener('close', () => { if (screen === 'play' && !over) paused = false; }); $('result').addEventListener('cancel', (e) => e.preventDefault());
$('pauseBtn').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('restart').onclick = () => { $('pause').close(); start(); }; $('exit').onclick = $('exit2').onclick = garage; $('again').onclick = () => { $('result').close(); start(); };
$('mute').onclick = () => { sound.mute(!sound.muted); $('mute').textContent = sound.muted ? 'Activar sonido' : 'Silenciar'; };
$('keys').innerHTML = [['W / ↑', 'Acelerar'], ['S / ↓', 'Frenar y reversa'], ['A D / ← →', 'Doblar'], ['Espacio', 'Freno de mano'], ['R', 'Volver a la pista'], ['C', 'Cambiar cámara'], ['Mando', 'Gatillos, stick izquierdo y A']].map(([k, t]) => `<b>${k}</b><span>${t}</span>`).join('');
$('credits').onclick = () => $('creditsBox').showModal(); $('creditsClose').onclick = () => $('creditsBox').close();
$('creditList').innerHTML = [...CARS, ...TRACKS].map((c) => `<li><a href="${c.url}" target="_blank" rel="noopener">${c.name}</a><br>${c.author}, ${c.license}</li>`).join('');
addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); sound.update(car, false); } });
const input = new Input((code, e) => {
  if (screen === 'menu') { if (code === 'ArrowLeft' && document.activeElement?.type !== 'radio') pickCar(carIdx - 1); if (code === 'ArrowRight' && document.activeElement?.type !== 'radio') pickCar(carIdx + 1); if (code === 'Enter' && document.activeElement === document.body) start(); return; }
  if (code === 'Escape' || code === 'KeyP') { e?.preventDefault(); pause(!paused); } // sin preventDefault, la misma pulsación cierra el diálogo
  if (paused) return;
  if (code === 'KeyR') respawn(); if (code === 'KeyC') { camMode = (camMode + 1) % 3; camPos = null; } if (code === 'KeyM') $('mute').click();
});

// ---------- HUD ----------
const bank = (ev) => {
  if (ev?.type !== 'end' || !ev.counted) return;
  const li = document.createElement('li'), why = ev.reason === 'choque' ? 'Choque' : ev.reason === 'trompo' ? 'Trompo' : ev.grade;
  if (ev.reason !== 'fin') li.className = 'bad'; li.innerHTML = `<b>+${fmt(ev.points)}</b><span>${why}, ${ev.time.toFixed(1)} s, ${Math.round(ev.maxAngle)}° máx.</span>`;
  $('log').replaceChildren(li); setTimeout(() => li.remove(), 2100); hud.bump = .5; sound.bank(ev.points);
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
      t('pts', fmt(score.points)); t('mult', `x${score.mult.toFixed(1)}`); t('ang', `${Math.round(score.angle)}°`); t('secs', `${score.time.toFixed(1)} s`);
      // El número se ensancha y se inclina con el ángulo del auto
      this.w += (58 + score.angle * 1.5 - this.w) * Math.min(1, dt * 9); const s = $('pts').style; s.fontStretch = `${Math.round(clamp(this.w, 55, 150))}%`; s.transform = `skewX(${(clamp(car.beta, -.9, .9) * 15).toFixed(1)}deg)`;
      const a = clamp(car.beta * RAD / 60, -1, 1) * 50; const g = $('arc').style; g.strokeDasharray = `${Math.abs(a)} 200`; g.strokeDashoffset = -(a > 0 ? 50 - a : 50);
    } else this.w = 60;
    t('kmh', String(Math.round(car.speed * 3.6))); t('gear', car.reverse ? 'R' : String(car.gear)); $('rpm').style.transform = `scaleX(${car.rpm.toFixed(3)})`; $('rpm').parentElement.classList.toggle('red', car.rpm > .88);
    if (mode.secs) { clock = Math.max(0, clock); t('clock', `${Math.floor(clock / 60)}:${String(Math.ceil(clock) % 60).padStart(2, '0')}`); $('clock').classList.toggle('low', clock < 11); } else t('clock', '');
    hintT -= dt; $('hint').style.opacity = hintT > 0 ? 1 : 0; mini.draw();
  },
};
const mini = {
  build() {
    const L = map.line, xs = L.map((p) => p[0]), zs = L.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, k = this.k = 188 / Math.max(w, h);
    this.f = (x, z) => [16 + (x - x0) * k + (188 - w * k) / 2, 16 + (z - z0) * k + (188 - h * k) / 2];
    const c = this.bg = document.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'); g.lineJoin = 'round';
    for (const [s, lw] of [['#14181d', 13], ['#f6f2ea', 8]]) { g.beginPath(); L.forEach((p) => g.lineTo(...this.f(...p))); g.closePath(); g.strokeStyle = s; g.lineWidth = lw; g.stroke(); }
  },
  draw() { const g = $('mini').getContext('2d'); g.clearRect(0, 0, 220, 220); g.drawImage(this.bg, 0, 0); const [x, y] = this.f(car.x, car.z); g.save(); g.translate(x, y); g.rotate(-car.yaw); g.beginPath(); g.moveTo(0, 13); g.lineTo(8, -8); g.lineTo(-8, -8); g.closePath(); g.fillStyle = '#f0381b'; g.strokeStyle = '#14181d'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); },
};

// ---------- Cámara ----------
let camPos = null, camYaw = 0, look = new THREE.Vector3(), shake = 0, orbit = .7;
function camera(p, dt) {
  const cam = world.camera, at = new THREE.Vector3(p.x, view.group.position.y, p.z);
  if (screen !== 'play') {
    orbit += dt * .16; const portrait = innerWidth < 861, y = p.yaw + orbit, deck = $('menu').querySelector('.deck').offsetHeight, d = clamp(5.4 / Math.max(.32, 1 - (deck + 50) / innerHeight), 5.6, 13) * (portrait ? 1.0 : .78); cam.position.set(p.x + Math.sin(y) * d, at.y + 1.5, p.z + Math.cos(y) * d); cam.position.y = Math.max(cam.position.y, map.height(cam.position.x, cam.position.z) + .5);
    cam.lookAt(at.x, at.y + .55, at.z); fov(42); cam.setViewOffset(innerWidth, innerHeight, 0, deck / 2 - 20, innerWidth, innerHeight); camPos = null; return;
  }
  if (cam.view) cam.clearViewOffset();
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), b = car.speed > 4 && car.vf > 0 ? clamp(car.beta, -1, 1) : 0;
  if (camMode === 2) { cam.position.set(p.x + sy * .55, at.y + 1.32, p.z + cy * .55); look.set(p.x + sy * 12, at.y + .7, p.z + cy * 12); cam.lookAt(look); fov(74); return; }
  // Persecución: gira hacia donde viaja el auto, así el derrape se ve de costado
  const want = p.yaw + b * .62, far = camMode === 1, dist = (far ? 8.6 : 5.9) + car.speed * .028, hgt = far ? 3.1 : 2.05;
  if (!camPos) { camYaw = want; camPos = new THREE.Vector3(); camY = at.y; look.set(p.x, at.y + .9, p.z); }
  camYaw += Math.atan2(Math.sin(want - camYaw), Math.cos(want - camYaw)) * (1 - Math.exp(-dt * 6.5)); camY += (at.y - camY) * (1 - Math.exp(-dt * 9));
  camPos.set(p.x - Math.sin(camYaw) * dist, camY + hgt, p.z - Math.cos(camYaw) * dist); camPos.y = Math.max(camPos.y, map.height(camPos.x, camPos.z) + 1.0);
  shake = Math.max(0, shake - dt * 2.6); const k = shake * shake * .35 + (car.offroad ? Math.min(.02, car.speed * .001) : 0);
  cam.position.copy(camPos).add(new THREE.Vector3((Math.random() - .5) * k, (Math.random() - .5) * k, (Math.random() - .5) * k));
  look.set(p.x + Math.sin(camYaw) * 3.2, camY + .95, p.z + Math.cos(camYaw) * 3.2); cam.lookAt(look); fov((innerWidth < innerHeight ? 74 : 58) + Math.min(16, car.speed * .34), dt);
}
let camY = 0;
const fov = (v, dt = 1) => { const c = world.camera, n = c.fov + (v - c.fov) * Math.min(1, dt * 5); if (Math.abs(n - c.fov) > .01) { c.fov = n; c.updateProjectionMatrix(); } };

// ---------- Bucle: física fija a 120 Hz e interpolación al dibujar ----------
const snap = () => ({ x: car.x, y: car.y, z: car.z, yaw: car.yaw }); let prev, acc = 0, last = 0;
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t });
function tick(dt) {
  acc += dt; const live = screen === 'play' && !paused, cmd = live ? input.read() : null;
  while (acc >= STEP) {
    acc -= STEP; if (!live) continue;
    prev = snap(); car.step(cmd, STEP);
    const rx = car.x - Math.sin(car.yaw) * 1.7, rz = car.z - Math.cos(car.yaw) * 1.7;
    if (car.hit > 2) { sound.crash(car.hit); shake = Math.min(1, .3 + car.hit * .07); }
    bank(score.update(STEP, { speed: car.speed, beta: car.vf > -2 ? car.beta : 0, road: car.offroad < 1, hit: car.hit, wall: map.dist(rx, rz) - .8 })); car.hit = 0;
    if (mode.secs && (clock -= STEP) <= 0) { finish(); break; }
  }
  return live;
}
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last, dt = Math.min(.1, ms / 1000); last = now; if (screen === 'load' || !car || !view) return;
  const live = tick(dt), p = live ? lerp(prev, snap(), acc / STEP) : snap();
  view.update(p, car, map, live || screen === 'menu' ? Math.min(dt, .033) : 0);
  if (live) { fx.update(dt, car, view, map, tint, dust, world.renderer.domElement.height); hud.update(dt); world.adapt(ms); }
  sound.update(car, live); if (!paused) camera(p, dt); world.render(view.group.position);
}
window.bogo = { get car() { return car; }, get map() { return map; }, score, world, input, state: () => ({ screen, paused, clock }), skip: (s) => { clock -= s; } };
requestAnimationFrame(frame); loadTrack();
