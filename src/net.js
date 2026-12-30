// Salas en línea de igual a igual (WebRTC con PeerJS). Quien crea la sala reenvía los mensajes a los demás.
import { CARS, TRACKS } from './data.js';
import { relay, RELAYS } from './relay.js';

export const MAX_PLAYERS = 4;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', PRE = 'bogo-drift-', DELAY = 110, DELAY_SLOW = 220;
const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map((b) => ABC[b % ABC.length]).join('');
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const cleanName = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14) || 'Piloto';
const okCar = (id) => CARS.some((c) => c.id === id) ? id : CARS[0].id;

// Ciudad: una sala pública por mapa, sin anfitrión. Todos publican y escuchan el mismo tema en los relevos
const TABLE = 'bogo-drift-ciudad/tabla', ZONAS = 'bogo-drift-ciudad/zonas', CROWD = 15, okId = (s) => /^c[0-9a-f]{16}$/.test(s);
// Estado de un auto: 15 números. Lo que llega de la red se valida antes de usarse.
const KEYS = ['x', 'y', 'z', 'yaw', 'vx', 'vz', 'steer', 'slide', 'spin', 'hand', 'brake', 'offroad', 'live', 'total', 'fin'];
export const pack = (seq, t, c, live, total, fin = 0) => [seq, Math.round(t), ...[c.x, c.y ?? 0, c.z, c.yaw, c.vx, c.vz, c.steer, c.slide, c.spin, c.hand, c.reverse ? 0 : c.brake, c.offroad].map((v) => Math.round(v * 1000) / 1000), Math.round(live), Math.round(total), Math.round(fin * 100) / 100];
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
    // Cuánto conviene retrasarlo: lo que tardan los paquetes más el espacio entre ellos. Sube rápido y baja despacio
    const base = this.slow ? DELAY_SLOW : DELAY, need = Math.min(480, now - s.t - this.off + (last ? Math.min(200, s.t - last.t) : 0) + 25), L = this.lag ?? base; this.lag = Math.max(base, need > L ? L + (need - L) * .5 : L - 1.5);
    this.buf.push(s); if (this.buf.length > 30) this.buf.shift(); this.live = s.live; this.total = s.total; this.fin = s.fin;
  }
  // Cuando faltaron paquetes se adivinó la posición: al llegar los buenos se corrige de a poco y no de un salto
  #ease(o, now, guess) {
    const L = this.shown, dt = L ? Math.min(.1, (now - L.t) / 1000) : 0; if (L && dt > 0) { if (L.guess) { const x = L.x + o.vx * dt - o.x, z = L.z + o.vz * dt - o.z; this.ex = Math.hypot(x, z) < 9 ? { x, z } : null; } if (this.ex) { const k = Math.exp(-dt * 7); this.ex.x *= k; this.ex.z *= k; if (Math.hypot(this.ex.x, this.ex.z) < .01) this.ex = null; } }
    if (this.ex) { o.x += this.ex.x; o.z += this.ex.z; } this.shown = { x: o.x, z: o.z, t: now, guess };
  }
  sample(now) {
    const B = this.buf; if (!B.length) return null;
    this.see = (this.see ?? this.lag) + Math.max(-1.2, Math.min(1.2, this.lag - (this.see ?? this.lag))); // sin saltos en el tiempo
    const t = now - this.off - this.see; while (B.length > 2 && B[1].t <= t) B.shift();
    const a = B[0], b = B[1] ?? a, out = { ...b };
    if (b !== a && t <= b.t) {
      if (Math.hypot(b.x - a.x, b.z - a.z) > 25) { this.shown = this.ex = null; return out; } // reaparición: salto directo
      const k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
      for (const q of ['x', 'y', 'z', 'vx', 'vz', 'steer', 'slide', 'spin', 'hand', 'brake']) out[q] = a[q] + (b[q] - a[q]) * k;
      out.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k;
      this.#ease(out, now, false);
    } else { const e = Math.min(0.4, Math.max(0, (t - b.t) / 1000)); out.x += b.vx * e; out.z += b.vz * e; this.#ease(out, now, true); }
    return out;
  }
}

export class Net {
  // on: { room(), start(msg), closed(texto) } y en la ciudad { direct(de, msg), news(de, msg), left(id), met(id), rows(filas), row() }
  constructor(on) { this.on = on; this.reset(); }
  reset() { this.peer = null; this.hubs = []; this.code = ''; this.host = false; this.me = null; this.players = []; this.remotes = new Map(); this.conns = new Map(); this.seq = 0; this.track = null; this.mode = null; this.race = null; this.city = false; }
  get online() { return this.city && this.hubs.length > 0; }
  get slow() { return [...this.conns.values()].some((c) => c.slow); }
  get place() { return this.city ? this.plaza.split('/')[1] : ''; } // en qué ciudad se está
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
    } else if (m.t === 'car' && pl) { pl.car = okCar(m.car); this.#sync(); } else if (m.t === 'm' && pl && typeof m.m === 'string' && m.m.length < 400 && Number.isInteger(m.q)) { this.on.chat(pl, m.m, m.q); this.#all({ t: 'm', id, m: m.m, q: m.q }, id); } else if (m.t === 's' && pl) this.#state(id, m.s, true);
  }
  #gone(id) { if (!this.conns.delete(id)) return; this.players = this.players.filter((p) => p.id !== id); this.#sync(); }

  // Entra a la ciudad. Si un relevo se cae o no abre, se reintenta solo mientras se siga dentro
  enter({ name, car }, place = 'bogo') {
    this.leave(); const PLAZA = `bogo-drift-ciudad/${place}`; const id = 'c' + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    Object.assign(this, { code: 'BOGO', city: true, plaza: PLAZA, me: id, mode: 'free', players: [{ id, name: cleanName(name), car }], beat: 0, tick: 0, said: 0 }); this.on.room();
    const here = () => this.city && this.me === id, dial = async (u) => {
      for (let wait = 3000; here(); wait = Math.min(30000, wait * 1.6)) {
        try { let end; const cut = new Promise((k) => { end = k; }), r = await relay(u, [PLAZA, `${TABLE}/+`, `${ZONAS}/${place}/+`], { topic: PLAZA, msg: { i: id, bye: 1 } }, (m) => here() && this.#heard(m), () => end(), (x) => this.#again(x)); if (!here()) return r.close(); this.hubs.push(r); this.#hello(); this.sign(); this.on.room(); wait = 3000; await cut; if (!here()) return; this.hubs = this.hubs.filter((h) => h !== r); this.on.room(); } catch { /* sin este relevo */ }
        await new Promise((k) => setTimeout(k, wait * (.7 + Math.random() * .6)));
      }
    };
    for (const u of RELAYS) dial(u);
  }
  #cast(m) { for (const h of this.hubs) h.publish(this.plaza, { i: this.me, ...m }); }
  // Cada piloto deja su fila guardada en el relevo: el ranking se ve aunque no haya nadie conectado
  sign() { const r = this.on.row(); if (this.city && r[2] + r[3]) for (const h of this.hubs) h.publish(`${TABLE}/${r[0]}`, { row: r }, true); this.mark(); }
  // Marcas propias en las zonas de drift de esta ciudad
  mark() { const f = this.city && this.on.mark?.(this.place); if (f) for (const h of this.hubs) h.publish(`${ZONAS}/${this.place}/${f[0]}`, { z: [this.place, f] }, true); }
  // Trae la tabla sin entrar a la ciudad
  async peek(place = 'bogo') { await Promise.all(RELAYS.map(async (u) => { try { const r = await relay(u, [`${TABLE}/+`, `${ZONAS}/${place}/+`], { topic: `${TABLE}-x`, msg: 0 }, (m) => { if (m?.row) this.on.rows([m.row]); else if (Array.isArray(m?.z)) this.on.marks?.(m.z[0], [m.z[1]]); }, () => {}); await new Promise((k) => setTimeout(k, 2500)); r.close(); } catch { /* sin este relevo */ } })); }
  #hello() { const p = this.players[0], r = this.on.row(); this.said = performance.now(); this.#cast({ n: p.name, c: p.car, r: [r[0], r[2], r[3]], x: this.on.look?.() }); }
  // El mismo estado llega por cada relevo: sólo sirve el primero
  #again(x) { const q = /^\{"i":"(c[0-9a-f]{16})","s":\[(\d+)/.exec(x); if (!q) return false; const r = this.remotes.get(q[1]); if (!r || +q[2] > (r.buf.at(-1)?.seq ?? -1)) return false; r.seen = performance.now(); return true; }
  #heard(m) {
    if (m?.row) { this.on.rows([m.row]); return; } if (Array.isArray(m?.z)) { this.on.marks?.(m.z[0], [m.z[1]]); return; }
    const id = m?.i; if (typeof id !== 'string' || !okId(id) || id === this.me) return; const p = this.players.find((q) => q.id === id), now = performance.now();
    if (m.bye) { if (p) this.#left(id); return; }
    if (m.c !== undefined) {
      const name = cleanName(m.n), car = okCar(m.c); if (Array.isArray(m.r) && (p || this.players.length <= CROWD)) { this.on.rows([[m.r[0], name, m.r[1], m.r[2]]]); if (p) p.pid = m.r[0]; } if (p) p.look = m.x; if (p && p.name === name && p.car === car) { this.remotes.get(id).seen = now; return; } if (!p && this.players.length > CROWD) return;
      if (p) Object.assign(p, { name, car }); else { this.players.push({ id, name, car, pid: Array.isArray(m.r) ? m.r[0] : null, look: m.x }); this.on.met(id); if (now - this.said > 700) this.#hello(); } this.#remotes(); this.remotes.get(id).seen = now; this.on.room(); return;
    }
    if (m.to !== undefined) { if (m.to === this.me && p) this.on.direct(id, m.k); return; }
    if (m.m !== undefined) { if (p) this.on.chat(p, m.m, m.q); return; }
    if (m.w) { if (p && typeof m.w === 'object') this.on.news(id, m.w); return; }
    const r = this.remotes.get(id), s = r && unpack(m.s); if (!s || Math.abs(s.x) > 2600 || Math.abs(s.z) > 2600 || Math.abs(s.y) > 250) return; r.slow = true; r.seen = now; r.push(s, now);
  }
  tell(to, k) { if (this.city) this.#cast({ to, k }); }
  shout(w) { if (this.city) this.#cast({ w }); }
  // Chat: en la ciudad lo oye toda la ciudad; en una sala, sólo la sala
  say(m) { if (!this.active) return 0; const q = this.said2 = (this.said2 ?? Date.now() % 1e9) + 1; if (this.city) this.#cast({ m, q }); else this.#all(this.host ? { t: 'm', id: this.me, m, q } : { t: 'm', m, q }); return q; }
  #left(id) { this.on.left(id); this.players = this.players.filter((q) => q.id !== id); this.#remotes(); this.on.room(); }
  #street(car, live, total) { // 10 estados por segundo (menos si hay mucha gente), presencia cada 2,5 s y limpieza de quien se fue sin avisar
    const now = performance.now(); if (this.tick++ % (this.players.length > 8 ? 3 : 2)) return; this.#cast({ s: pack(++this.seq, now, car, live, total) }); if (now - this.said > 2500) this.#hello();
    for (const r of [...this.remotes.values()]) if (now - (r.seen ?? now) > 8000) this.#left(r.id);
  }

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
      else if (m.t === 'm') { const p = this.players.find((q) => q.id === String(m.id)); if (p && p.id !== this.me) this.on.chat(p, m.m, m.q); }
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
  setCar(car) { if (!this.active) return; if (this.city) { this.players[0].car = car; this.#hello(); return; } if (this.host) { this.players[0].car = car; this.#sync(); } else this.#all({ t: 'car', car }); }
  start(secs) { const hold = this.mode === 'free' ? 0 : 3; this.race = { endAt: secs ? performance.now() + (secs + hold) * 1000 : 0 }; this.#all({ t: 'start', left: secs || 0, hold }); this.on.start({ left: secs || 0, hold }); }
  send(car, live, total, fin) { if (this.city) return this.#street(car, live, total); if (!this.conns.size) return; const s = pack(++this.seq, performance.now(), car, live, total, fin); this.#all(this.host ? { t: 's', id: this.me, s } : { t: 's', s }); }
  leave() { const p = this.peer, h = this.hubs, c = [...this.conns.values()]; this.reset(); if (h.length) for (const x of h) x.close(); else c.forEach((x) => x.slow && x.close()); p?.destroy(); }
}
