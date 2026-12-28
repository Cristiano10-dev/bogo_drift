// Salas en línea de igual a igual (WebRTC con PeerJS). Quien crea la sala reenvía los mensajes a los demás.
import { CARS, TRACKS } from './data.js';
import { relay, RELAYS } from './relay.js';

export const MAX_PLAYERS = 4;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', PRE = 'bogo-drift-', DELAY = 110, DELAY_SLOW = 220;
const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map((b) => ABC[b % ABC.length]).join('');
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const cleanName = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14) || 'Piloto';
const okCar = (id) => CARS.some((c) => c.id === id) ? id : CARS[0].id;

// Estado de un auto: 14 números. Lo que llega de la red se valida antes de usarse.
const KEYS = ['x', 'z', 'yaw', 'vx', 'vz', 'steer', 'slide', 'spin', 'hand', 'brake', 'offroad', 'live', 'total', 'fin'];
export const pack = (seq, t, c, live, total, fin = 0) => [seq, Math.round(t), ...[c.x, c.z, c.yaw, c.vx, c.vz, c.steer, c.slide, c.spin, c.hand, c.reverse ? 0 : c.brake, c.offroad].map((v) => Math.round(v * 1000) / 1000), Math.round(live), Math.round(total), Math.round(fin * 100) / 100];
export function unpack(a) {
  if (!Array.isArray(a) || a.length !== KEYS.length + 2 || !a.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e10)) return null;
  const s = { seq: a[0], t: a[1] }; KEYS.forEach((k, i) => { s[k] = a[i + 2]; }); return s;
}

// Reproduce a un rival con un pequeño retraso para interpolar entre paquetes
export class Remote {
  constructor(p) { Object.assign(this, p); this.buf = []; this.off = Infinity; this.live = 0; this.total = 0; this.fin = 0; }
  push(s, now) {
    const last = this.buf.at(-1); if (last && s.seq <= last.seq) return;
    if (last && s.t < last.t) this.buf = [];
    this.off = Math.min(this.off + 0.2, now - s.t); // desfase de reloj + latencia mínima
    this.buf.push(s); if (this.buf.length > 30) this.buf.shift(); this.live = s.live; this.total = s.total; this.fin = s.fin;
  }
  sample(now) {
    const B = this.buf; if (!B.length) return null;
    const t = now - this.off - (this.slow ? DELAY_SLOW : DELAY); while (B.length > 2 && B[1].t <= t) B.shift();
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
  reset() { this.peer = null; this.hubs = []; this.code = ''; this.host = false; this.me = null; this.players = []; this.remotes = new Map(); this.conns = new Map(); this.seq = 0; this.track = null; this.mode = null; this.race = null; }
  get slow() { return [...this.conns.values()].some((c) => c.slow); }
  get active() { return !!this.code; }
  get slot() { return Math.max(0, this.players.findIndex((p) => p.id === this.me)); }

  async #open(id) {
    const { Peer } = await import('peerjs'); if (import.meta.env?.VITE_NODIRECT) throw new Error('directo desactivado'); const srv = import.meta.env?.VITE_PEER, o = { debug: 0 };
    if (srv) { const [host, port] = srv.split(':'); Object.assign(o, { host, port: +port || 443, path: '/', secure: !port || port === '443' }); }
    return new Promise((ok, no) => {
      const p = new Peer(id, o), t = setTimeout(() => { p.destroy(); no(new Error('server')); }, 8000);
      p.once('open', () => { clearTimeout(t); ok(p); });
      p.on('error', (e) => { if (!p.open || !this.peer) { clearTimeout(t); p.destroy(); no(e); } });
    });
  }
  async create({ name, car, track, mode }) {
    this.leave(); let code = newCode(), p = null;
    try { for (let i = 0; !p; i++) { try { p = await this.#open(PRE + code); } catch (e) { if (e.type !== 'unavailable-id' || i > 3) throw e; code = newCode(); } } } catch (e) { console.warn('directo:', e.type ?? e.message); }
    // El anfitrión atiende a la vez por conexión directa y por relevo; cada invitado usa la que le funcione
    const topic = PRE + code, from = new Map(), hubs = [], tries = RELAYS.map((u) => {
      const box = {}; return relay(u, `${topic}/h`, { topic: `${topic}/all`, msg: { t: 'bye' } }, (m) => {
        const id = String(m?.f ?? '').slice(0, 40); if (!id || !box.r || this.code !== code) return;
        if (m.m?.t === 'bye') { this.#gone(id); from.delete(id); return; }
        let c = from.get(id); if (!c) { if (from.size > 12) return; c = { slow: true, open: true, send: (x) => box.r.publish(`${topic}/${id}`, x), close: () => { c.open = false; } }; from.set(id, c); }
        this.#guest(id, c, m.m);
      }, () => { for (const id of from.keys()) this.#gone(id); }).then((r) => { box.r = r; if (this.code && this.code !== code) return r.close(); hubs.push(r); return r; });
    });
    // Con conexión directa la sala abre ya y los relevos se suman al llegar; sin ella hace falta al menos uno
    const any = Promise.any(tries); any.catch(() => {}); if (!p) { try { await any; } catch { throw new Error('server'); } }
    this.reset(); Object.assign(this, { peer: p, hubs, code, host: true, me: p?.id ?? 'host', track, mode, players: [{ id: p?.id ?? 'host', name: cleanName(name), car }] });
    if (p) {
      p.on('connection', (c) => { const l = { get open() { return c.open; }, send: (m) => c.send(m), close: () => c.close() }, gone = () => this.#gone(c.peer); c.on('data', (m) => this.#guest(c.peer, l, m)); c.on('close', gone); c.on('error', gone); c.on('iceStateChanged', (x) => { if (x === 'failed') gone(); }); });
      p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => this.peer === p && !p.destroyed && p.reconnect(), 1500); });
    }
    this.on.room();
  }
  #guest(id, c, m) {
    if (!m || typeof m !== 'object') return;
    const pl = this.players.find((p) => p.id === id);
    if (m.t === 'hello' && !pl) {
      if (this.players.length >= MAX_PLAYERS) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; }
      this.conns.set(id, c); this.players.push({ id, name: cleanName(m.name), car: okCar(m.car) }); this.#sync();
      const r = this.race; if (r && this.mode !== 'race') { const left = r.endAt ? (r.endAt - performance.now()) / 1000 : 0; if (!r.endAt || left > 8) c.send({ t: 'start', left: r.endAt ? Math.min(left, 90) : 0, hold: 0 }); }
    } else if (m.t === 'car' && pl) { pl.car = okCar(m.car); this.#sync(); } else if (m.t === 's' && pl) this.#state(id, m.s, true);
  }
  #gone(id) { if (!this.conns.delete(id)) return; this.players = this.players.filter((p) => p.id !== id); this.#sync(); }

  // Primero se intenta directo; si en 5 s no abre, se pasa al relevo
  async join(code, me, step = () => {}) {
    this.leave(); let why;
    try { return await this.#direct(code, me); } catch (e) { if (e.type === 'full') throw e; why = e; console.warn('directo:', e.type ?? e.message); }
    step('La conexión directa no abrió. Probando por relevo');
    for (const u of RELAYS) { try { return await this.#relayed(u, code, me); } catch (e) { if (e.type === 'full') throw e; console.warn('relevo:', e.message); if (e.type === 'silent' && why.type !== 'peer-unavailable') why = e; } }
    throw why;
  }
  async #direct(code, me) {
    const p = await this.#open();
    return new Promise((ok, no) => {
      const c = p.connect(PRE + code, { reliable: false, serialization: 'json' }), h = this.#link(code, p.id, { slow: false, get open() { return c.open; }, send: (m) => c.send(m), close() {} }, () => { clearTimeout(t); this.peer = p; ok(); }, (k) => { clearTimeout(t); p.destroy(); no(Object.assign(new Error(k), { type: k })); });
      const t = setTimeout(() => h.gone('timeout'), 5500);
      p.on('error', (e) => h.fail(e.type)); c.on('open', () => c.send({ t: 'hello', ...me })); c.on('data', h.data); c.on('close', () => h.gone('timeout')); c.on('iceStateChanged', (s) => { if (s === 'failed') h.gone('timeout'); });
    });
  }
  async #relayed(url, code, me) {
    const id = 'r' + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''), topic = PRE + code; let h, r;
    // Dos escuchas: mensajes para mí y aviso general de cierre
    const data = (m) => m?.t === 'bye' ? h?.gone('silent') : h?.data(m);
    r = await relay(url, `${topic}/${id}`, { topic: `${topic}/h`, msg: { f: id, m: { t: 'bye' } } }, data, () => h?.gone('silent'));
    let r2; try { r2 = await relay(url, `${topic}/all`, { topic: `${topic}/x`, msg: 0 }, data, () => {}); } catch { r2 = null; }
    return new Promise((ok, no) => {
      const l = { slow: true, open: true, send: (m) => r.publish(`${topic}/h`, { f: id, m }), close() { r.close(); r2?.close(); } };
      const t = setTimeout(() => h.gone('silent'), 6000);
      h = this.#link(code, id, l, () => { clearTimeout(t); this.hubs = [r, ...(r2 ? [r2] : [])]; ok(); }, (k) => { clearTimeout(t); l.close(); no(Object.assign(new Error(k), { type: k })); });
      l.send({ t: 'hello', ...me });
    });
  }
  // Lado invitado, igual para los dos caminos
  #link(code, id, c, ok, no) {
    let done = false, dead = false;
    const fail = (k) => { if (done || dead) return; dead = true; no(k); };
    const gone = (k) => { if (!done) return fail(k); if (!dead && this.conns.get('host') === c) { dead = true; this.leave(); this.on.closed('Se cerró la sala o se perdió la conexión con quien la creó.'); } };
    const data = (m) => {
      if (dead || !m || typeof m !== 'object') return;
      if (m.t === 'full') return fail('full');
      if (m.t === 'room' && Array.isArray(m.players)) {
        const T = TRACKS.find((q) => q.id === m.track); if (!T) return;
        if (!done) { this.reset(); Object.assign(this, { code, me: id }); this.conns.set('host', c); }
        this.track = T.id; this.mode = ['timed', 'race'].includes(m.mode) ? m.mode : 'free';
        this.players = m.players.slice(0, MAX_PLAYERS).map((q) => ({ id: String(q?.id), name: cleanName(q?.name), car: okCar(q?.car) }));
        const first = !done; done = true; if (first) ok(); this.#remotes(); this.on.room();
      } else if (!done) return;
      else if (m.t === 'start') this.on.start({ left: Math.min(90, Math.max(0, +m.left || 0)), hold: Math.min(5, Math.max(0, +m.hold || 0)) });
      else if (m.t === 's') this.#state(String(m.id), m.s, false);
    };
    return { data, fail, gone };
  }
  #remotes() {
    for (const p of this.players) if (p.id !== this.me) { const r = this.remotes.get(p.id); if (r) { r.name = p.name; r.car = p.car; } else this.remotes.set(p.id, new Remote(p)); }
    for (const id of this.remotes.keys()) if (!this.players.some((p) => p.id === id)) this.remotes.delete(id);
  }
  #sync() { this.#remotes(); this.#all({ t: 'room', track: this.track, mode: this.mode, players: this.players }); this.on.room(); }
  // Por relevo se envía la mitad de estados para no saturarlo
  #all(m, except) { for (const [id, c] of this.conns) { if (id === except || !c.open) continue; if (c.slow && m.t === 's' && (m.s[0] & 1)) continue; c.send(m); } }
  #state(id, raw, relay) { const s = unpack(raw), r = this.remotes.get(id); if (!s || !r) return; r.slow = this.slow; r.push(s, performance.now()); if (relay) this.#all({ t: 's', id, s: raw }, id); }
  setup(track, mode) { if (!this.host) return; this.track = track; this.mode = mode; this.race = null; this.#sync(); }
  setCar(car) { if (!this.active) return; if (this.host) { this.players[0].car = car; this.#sync(); } else this.#all({ t: 'car', car }); }
  start(secs) { const hold = this.mode === 'free' ? 0 : 3; this.race = { endAt: secs ? performance.now() + (secs + hold) * 1000 : 0 }; this.#all({ t: 'start', left: secs || 0, hold }); this.on.start({ left: secs || 0, hold }); }
  send(car, live, total, fin) { if (!this.conns.size) return; const s = pack(++this.seq, performance.now(), car, live, total, fin); this.#all(this.host ? { t: 's', id: this.me, s } : { t: 's', s }); }
  leave() { const p = this.peer, h = this.hubs, c = [...this.conns.values()]; this.reset(); if (h.length) for (const x of h) x.close(); else c.forEach((x) => x.slow && x.close()); p?.destroy(); }
}
