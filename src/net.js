// Salas en línea de igual a igual (WebRTC con PeerJS). Quien crea la sala reenvía los mensajes a los demás.
import { CARS, TRACKS } from './data.js';

export const MAX_PLAYERS = 4;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', PRE = 'bogo-drift-', DELAY = 110;
const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map((b) => ABC[b % ABC.length]).join('');
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const cleanName = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14) || 'Piloto';
const okCar = (id) => CARS.some((c) => c.id === id) ? id : CARS[0].id;

// Estado de un auto: 14 números. Lo que llega de la red se valida antes de usarse.
const KEYS = ['x', 'z', 'yaw', 'vx', 'vz', 'steer', 'slide', 'spin', 'hand', 'brake', 'offroad', 'live', 'total'];
export const pack = (seq, t, c, live, total) => [seq, Math.round(t), ...[c.x, c.z, c.yaw, c.vx, c.vz, c.steer, c.slide, c.spin, c.hand, c.reverse ? 0 : c.brake, c.offroad].map((v) => Math.round(v * 1000) / 1000), Math.round(live), Math.round(total)];
export function unpack(a) {
  if (!Array.isArray(a) || a.length !== KEYS.length + 2 || !a.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e10)) return null;
  const s = { seq: a[0], t: a[1] }; KEYS.forEach((k, i) => { s[k] = a[i + 2]; }); return s;
}

// Reproduce a un rival con un pequeño retraso para interpolar entre paquetes
export class Remote {
  constructor(p) { Object.assign(this, p); this.buf = []; this.off = Infinity; this.live = 0; this.total = 0; }
  push(s, now) {
    const last = this.buf.at(-1); if (last && s.seq <= last.seq) return;
    if (last && s.t < last.t) this.buf = [];
    this.off = Math.min(this.off + 0.2, now - s.t); // desfase de reloj + latencia mínima
    this.buf.push(s); if (this.buf.length > 30) this.buf.shift(); this.live = s.live; this.total = s.total;
  }
  sample(now) {
    const B = this.buf; if (!B.length) return null;
    const t = now - this.off - DELAY; while (B.length > 2 && B[1].t <= t) B.shift();
    const a = B[0], b = B[1] ?? a, out = { ...b };
    if (b !== a && t <= b.t) {
      if (Math.hypot(b.x - a.x, b.z - a.z) > 25) return out; // reaparición: salto directo
      const k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
      for (const q of ['x', 'z', 'vx', 'vz', 'steer', 'slide', 'spin', 'hand', 'brake']) out[q] = a[q] + (b[q] - a[q]) * k;
      out.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k;
    } else { const e = Math.min(0.25, Math.max(0, (t - b.t) / 1000)); out.x += b.vx * e; out.z += b.vz * e; }
    return out;
  }
}

export class Net {
  // on: { room(), start(msg), closed(texto) }
  constructor(on) { this.on = on; this.reset(); }
  reset() { this.peer = null; this.code = ''; this.host = false; this.me = null; this.players = []; this.remotes = new Map(); this.conns = new Map(); this.seq = 0; this.track = null; this.mode = null; this.race = null; }
  get active() { return !!this.code; }
  get slot() { return Math.max(0, this.players.findIndex((p) => p.id === this.me)); }

  async #open(id) {
    const { Peer } = await import('peerjs'), srv = import.meta.env?.VITE_PEER, o = { debug: 0 };
    if (srv) { const [host, port] = srv.split(':'); Object.assign(o, { host, port: +port || 443, path: '/', secure: !port || port === '443' }); }
    return new Promise((ok, no) => {
      const p = new Peer(id, o), t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 12000);
      p.once('open', () => { clearTimeout(t); ok(p); });
      p.on('error', (e) => { if (!p.open || !this.peer) { clearTimeout(t); p.destroy(); no(e); } });
    });
  }
  async create({ name, car, track, mode }) {
    let p, code;
    for (let i = 0; !p; i++) { code = newCode(); try { p = await this.#open(PRE + code); } catch (e) { if (e.type !== 'unavailable-id' || i > 3) throw e; } }
    this.reset(); Object.assign(this, { peer: p, code, host: true, me: p.id, track, mode, players: [{ id: p.id, name: cleanName(name), car }] });
    p.on('connection', (c) => this.#guest(c)); p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => this.peer === p && !p.destroyed && p.reconnect(), 1500); });
    this.on.room();
  }
  #guest(c) {
    c.on('data', (m) => {
      if (!m || typeof m !== 'object') return;
      const pl = this.players.find((p) => p.id === c.peer);
      if (m.t === 'hello' && !pl) {
        if (this.players.length >= MAX_PLAYERS) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; }
        this.conns.set(c.peer, c); this.players.push({ id: c.peer, name: cleanName(m.name), car: okCar(m.car) }); this.#sync();
        const r = this.race; if (r && !r.over) { const left = r.endAt ? (r.endAt - performance.now()) / 1000 : 0; if (!r.endAt || left > 8) c.send({ t: 'start', left: r.endAt ? Math.min(left, 90) : 0, hold: 0 }); }
      } else if (m.t === 'car' && pl) { pl.car = okCar(m.car); this.#sync(); } else if (m.t === 's' && pl) this.#state(c.peer, m.s, true);
    });
    const gone = () => { if (!this.conns.delete(c.peer)) return; this.players = this.players.filter((p) => p.id !== c.peer); this.#sync(); };
    c.on('close', gone); c.on('error', gone); c.on('iceStateChanged', (s) => { if (s === 'failed') gone(); });
  }
  async join(code, { name, car }) {
    const p = await this.#open();
    return new Promise((ok, no) => {
      let done = false; const fail = (k) => { if (done) return; done = true; clearTimeout(t); p.destroy(); no(Object.assign(new Error(k), { type: k })); };
      const t = setTimeout(() => fail('timeout'), 15000), c = p.connect(PRE + code, { reliable: false, serialization: 'json' });
      p.on('error', (e) => fail(e.type)); c.on('open', () => c.send({ t: 'hello', name, car }));
      c.on('data', (m) => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'full') return fail('full');
        if (m.t === 'room' && Array.isArray(m.players)) {
          const T = TRACKS.find((q) => q.id === m.track); if (!T) return;
          if (!done) { this.reset(); Object.assign(this, { peer: p, code, me: p.id }); this.conns.set('host', c); }
          this.track = T.id; this.mode = m.mode === 'timed' ? 'timed' : 'free';
          this.players = m.players.slice(0, MAX_PLAYERS).map((q) => ({ id: String(q?.id), name: cleanName(q?.name), car: okCar(q?.car) })); this.#remotes(); this.on.room();
          if (!done) { done = true; clearTimeout(t); ok(); }
        } else if (!done) return;
        else if (m.t === 'start') this.on.start({ left: Math.min(90, Math.max(0, +m.left || 0)), hold: Math.min(5, Math.max(0, +m.hold || 0)) });
        else if (m.t === 's') this.#state(String(m.id), m.s, false);
      });
      const gone = () => { if (!done) return fail('peer-unavailable'); if (this.peer === p) { this.leave(); this.on.closed('Se cerró la sala o se perdió la conexión con quien la creó.'); } };
      c.on('close', gone); c.on('iceStateChanged', (s) => { if (s === 'failed') gone(); });
    });
  }
  #remotes() {
    for (const p of this.players) if (p.id !== this.me) { const r = this.remotes.get(p.id); if (r) { r.name = p.name; r.car = p.car; } else this.remotes.set(p.id, new Remote(p)); }
    for (const id of this.remotes.keys()) if (!this.players.some((p) => p.id === id)) this.remotes.delete(id);
  }
  #sync() { this.#remotes(); this.#all({ t: 'room', track: this.track, mode: this.mode, players: this.players }); this.on.room(); }
  #all(m, except) { for (const [id, c] of this.conns) if (id !== except && c.open) c.send(m); }
  #state(id, raw, relay) { const s = unpack(raw), r = this.remotes.get(id); if (!s || !r) return; r.push(s, performance.now()); if (relay) this.#all({ t: 's', id, s: raw }, id); }
  setup(track, mode) { if (!this.host) return; this.track = track; this.mode = mode; this.race = null; this.#sync(); }
  setCar(car) { if (!this.active) return; if (this.host) { this.players[0].car = car; this.#sync(); } else this.#all({ t: 'car', car }); }
  start(secs) { const hold = secs ? 3 : 0; this.race = { endAt: secs ? performance.now() + (secs + hold) * 1000 : 0 }; this.#all({ t: 'start', left: secs || 0, hold }); this.on.start({ left: secs || 0, hold }); }
  send(car, live, total) { const s = pack(++this.seq, performance.now(), car, live, total); this.#all(this.host ? { t: 's', id: this.me, s } : { t: 's', s }); }
  leave() { const p = this.peer; this.reset(); p?.destroy(); }
}
