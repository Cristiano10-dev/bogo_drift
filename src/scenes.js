// Escenas de la historia: los personajes hablan junto al auto, con cámara de cine, música y subtítulos. También la radio en carrera.
import * as THREE from 'three';
import LINES from './voces.json';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), BASE = import.meta.env.BASE_URL;
// Quién actúa cada papel: número del modelo en public/gente y color de la ropa
export const CAST = { Chucho: { m: 5 }, 'Toño': { m: 3, tint: '#c8332c' }, Mara: { m: 6 }, Kenji: { m: 0 }, 'La Ingeniera': { m: 9, tint: '#2b2f36' }, 'El Fantasma': { m: 1, tint: '#17191d' }, Nico: { m: 1, tint: '#17191d' } };
export const before = (r) => LINES[r.n ? r.id : 'prologo'], after = (r) => r.n === 19 ? [...LINES.final.filter((l) => l.who === 'Nico'), ...LINES.final.filter((l) => l.who !== 'Nico'), ...LINES.final2] : r.boss ? LINES[r.id + 'b'] : null, RADIO = LINES;
// Tiempo en pantalla: lo que dura la voz, o lo que toma leerla
export const lasts = (l) => l.d ? l.d + .55 : 1.4 + l.t.length * .062;
const mood = (L) => L.some((l) => /El Fantasma|Toño|Kenji|Ingeniera/.test(l.who)) && !L.some((l) => l.p === 'triste') ? 'tension' : 'triste';

export class Scenes {
  constructor({ world, crowd, sound, ui, voice }) { Object.assign(this, { world, crowd, sound, ui, voice, on: false }); this.blobs = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, '#000b'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.visible = false; world.scene.add(m); return m; }); }
  // Reproduce una lista de frases junto al auto en `at`; `rival`: auto del jefe estacionado al lado. Termina sola o al saltarla
  async play(L, { at, map, rival, end = false }) {
    if (this.on || !L?.length) return; this.on = true; this.map = map; this.at = at; this.t = 0; this.i = -1; this.L = L; this.end = end;
    const f = V(Math.sin(at.yaw), 0, Math.cos(at.yaw)), s = V(f.z, 0, -f.x), pt = (a, b) => { const p = V(at.x, 0, at.z).addScaledVector(f, a).addScaledVector(s, b); p.y = map.height(p.x, p.z); return p; }; Object.assign(this, { f, s, pt });
    this.side = map.dist(at.x + s.x * 4, at.z + s.z * 4) >= map.dist(at.x - s.x * 4, at.z - s.z * 4) ? 1 : -1; const names = [...new Set(L.map((l) => l.who === 'El Fantasma' ? 'Nico' : l.who))];
    this.actors = names.map((n, k) => { const p = pt(3.1 + k * .5, this.side * (names.length > 1 ? k ? -1.05 : .55 : .5)); return { n, ...CAST[n], x: p.x, y: p.y, z: p.z, yaw: at.yaw + this.side * (k ? .28 : -.16), clip: 'quieta', t: Math.random() * 3, k: 0 }; });
    document.body.dataset.scene = 'on'; this.ui('', ''); this.sound.start(); this.sound.music(mood(L)); this.clips = L.map((l) => l.f && this.voice() ? this.sound.load(`${BASE}voces/${l.f}.mp3`).catch(() => null) : null);
    if (rival) this.world.newCar(rival).then((v) => { if (!this.on) return; this.rival = v; const p = pt(-.6, -this.side * 3.1); this.rp = { x: p.x, y: p.y, z: p.z, yaw: at.yaw + this.side * .3 }; this.world.scene.add(v.group); }).catch(() => {});
    const done = new Promise((r) => { this.done = r; }); this.#next(); return done;
  }
  async #next() {
    this.stopVoice?.(); this.stopVoice = null; const i = ++this.i, l = this.L[i]; if (!l) { this.#close(); return; } this.t = 0; this.wait = true; this.shot = this.#pick(i, l);
    const b = await this.clips[i]; if (!this.on || this.i !== i) return; this.wait = false; this.t = 0; this.len = l.d && !b ? 1.4 + l.t.length * .062 : lasts(l); this.ui(l.who === 'Chucho' ? 'Don Chucho' : l.who, l.t); if (b) this.stopVoice = this.sound.say(b);
    for (const a of this.actors) { const me = a.n === l.who || a.n === 'Nico' && l.who === 'El Fantasma'; a.clip = me ? l.p : 'quieta'; }
  }
  next() { if (this.on && !this.wait && this.t > .25) this.#next(); }
  skip() { if (this.on) this.#close(); }
  #close() { this.stopVoice?.(); this.stopVoice = null; this.on = false; this.sound.music(null); delete document.body.dataset.scene; this.crowd.stage(null); for (const b of this.blobs) b.visible = false; if (this.rival) { this.world.scene.remove(this.rival.group); this.rival = null; } this.done?.(); }
  // Planos: abierto con el auto, medio, contrapicado y cerrado. Lo más triste se cuenta de cerca
  #pick(i, l) {
    const a = this.actors.find((q) => q.n === l.who) ?? this.actors[0], F = V(Math.sin(a.yaw), 0, Math.cos(a.yaw)), S = V(F.z, 0, -F.x), P = V(a.x, a.y, a.z), sd = this.side, o = (f, s, y) => P.clone().addScaledVector(F, f).addScaledVector(S, s).add(V(0, y, 0)), tall = innerWidth < innerHeight ? 1.25 : 1;
    const K = { abierto: [o(5.4 * tall, -sd * 1.9, 1.25), o(4.3 * tall, -sd * 1.2, 1.35), V(P.x, P.y + 1.0, P.z), 42], medio: [o(2.5 * tall, sd * .75, 1.5), o(2.2 * tall, sd * .5, 1.52), V(P.x, P.y + 1.32, P.z), 38], bajo: [o(2.7 * tall, -sd * 1.3, .75), o(2.5 * tall, -sd * .7, .85), V(P.x, P.y + 1.2, P.z), 42], perfil: [o(1.5 * tall, sd * 1.25, 1.5), o(1.25 * tall, sd * 1.35, 1.52), V(P.x, P.y + 1.44, P.z), 34], cerca: [o(1.75 * tall, -sd * .55, 1.56), o(1.45 * tall, -sd * .4, 1.56), V(P.x, P.y + 1.46, P.z), 34] };
    return K[i === 0 && this.L.length > 1 || this.end && i === this.L.length - 1 ? 'abierto' : l.p === 'triste' ? i % 2 ? 'cerca' : 'perfil' : ['medio', 'bajo', 'cerca'][i % 3]];
  }
  frame(dt) {
    if (!this.on) return; const cam = this.world.camera; if (!this.wait) this.t += dt; this.life = (this.life ?? 0) + dt; const [a, b, look, fov] = this.shot, k = Math.min(1, this.t / Math.max(3, this.len ?? 3)), e = k * k * (3 - 2 * k), w = this.life;
    if (cam.view) cam.clearViewOffset(); cam.position.lerpVectors(a, b, e); cam.position.x += Math.sin(w * .9) * .012; cam.position.y += Math.sin(w * 1.3 + 1) * .01; const y = this.map.height(cam.position.x, cam.position.z) + .25; if (cam.position.y < y) cam.position.y = y; cam.up.set(0, 1, 0); cam.fov = fov; cam.updateProjectionMatrix(); const tall = innerWidth < innerHeight; cam.lookAt(look.x, look.y - (tall ? .16 : .1), look.z);
    if (this.rival) { const z = { ...this.rp, vx: 0, vz: 0, ax: 0, ay: 0, speed: 0, offroad: 0, brake: 0, hand: 0, reverse: false, steer: .3, wheelAng: 0, slide: 0, spin: 0, slipF: 0 }; this.rival.update(z, z, this.map, Math.min(dt, .033)); }
    this.actors.forEach((q, i) => { q.t += dt; const m = this.blobs[i]; m.visible = true; m.position.set(q.x, q.y + .02, q.z); }); this.crowd.stage(this.actors, this.world); if (!this.wait && this.t > this.len) this.#next();
  }
}

// ---------- Radio: Don Chucho reacciona a la carrera ----------
export class Radio {
  constructor(sound, ui, voice) { Object.assign(this, { sound, ui, voice }); this.reset(); }
  reset() { this.last = -99; this.at = {}; this.pos = 0; this.off = 0; this.lap = 1; this.stop?.(); this.stop = null; this.ui('', ''); }
  warm() { if (this.voice()) for (const k in LINES) if (k.startsWith('r-') && LINES[k][0].f) this.sound.load(`${BASE}voces/${LINES[k][0].f}.mp3`).catch(() => {}); }
  // `gap`: segundos mínimos desde el último aviso; el mismo no se repite antes de 25 s
  async say(k, now, gap = 9) {
    if (now - this.last < gap || now - (this.at[k] ?? -99) < 25) return false; this.last = this.at[k] = now; const l = LINES['r-' + k][0], b = l.f && this.voice() ? await this.sound.load(`${BASE}voces/${l.f}.mp3`).catch(() => null) : null; this.stop?.(); this.ui('Don Chucho', l.t); this.off = now + (b ? l.d + .5 : lasts(l)); this.stop = b ? this.sound.say(b, true) : null; return true;
  }
  update(now, pos, lap, laps) {
    if (this.off && now > this.off) { this.off = 0; this.ui('', ''); } if (this.pos && pos !== this.pos) { if (pos === 1) this.say('primero', now); else if (pos > this.pos) this.say('pasaron', now, 14); } this.pos = pos; if (lap > this.lap && lap === laps) this.say('ultima', now, 3); this.lap = lap;
  }
}
