// Chat en línea: limpieza de textos, límites de envío y silenciados. Lo que llega de la red se limpia otra vez al recibirlo.
export const MAX = 90, FRASES = ['¡Buen drift!', '¿Carrera?', 'Sígueme', 'Espérame', '¡Qué estrellón!', 'Nos vemos en la bomba'];
// Raíces ofensivas en español e inglés. Se comparan sin tildes, sin adornos y con números cambiados por letras
const BAD = ['malparid', 'gonorrea', 'hijueputa', 'hijoputa', 'hijodeputa', 'hpta', 'puta', 'puto', 'marica', 'maricon', 'mierda', 'pirobo', 'carechimba', 'caremonda', 'verga', 'culo', 'culiar', 'negrohp', 'sudaca', 'mongolic', 'retrasad', 'violar', 'nazi', 'hitler', 'fuck', 'bitch', 'nigger', 'nigga', 'faggot', 'cunt', 'whore', 'rape', 'suicid', 'matate', 'porno', 'porn', 'vagina', 'nudes'], WHOLE = new Set(['hp', 'puta', 'puto', 'culo', 'rape', 'verga', 'nazi', 'porn', 'marica', 'violar']);
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' }, bare = (w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[013457@$!]/g, (c) => LEET[c]).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
const SHORT = BAD.map((b) => b.replace(/(.)\1+/g, '$1')), rude = (w) => { const b = bare(w), s = b.replace(/s$/, ''); return !!b && SHORT.some((r) => WHOLE.has(r) ? b === r || s === r : b.includes(r)) || b === 'hp'; };
export function clean(t) {
  let s = String(t ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim(); if (!s) return '';
  // Enlaces, correos y teléfonos no se comparten: en la ciudad entra cualquiera
  s = s.replace(/(?:https?:\/\/|www\.)\S+|\b[\w.-]+@[\w-]+\.\w+\b|\b[\w-]+\.(?:com|co|net|org|io|app|gg|me|ly|tv|xyz|link|ru)\b\S*/giu, '[enlace]').replace(/(?:\+?\d[\s().-]*){7,}/g, '[número] ').replace(/(.)\1{4,}/gu, '$1$1$1');
  s = s.split(' ').map((w) => rude(w) ? '•'.repeat(Math.min(6, [...w].length)) : w).join(' ').trim(); if ([...s].length > 12 && s === s.toUpperCase() && /\p{L}{4}/u.test(s)) s = s[0] + s.slice(1).toLowerCase(); return [...s].slice(0, MAX).join('').trim();
}
// No más de un mensaje cada 1,2 s ni más de 5 en 15 s
export class Pace { constructor() { this.t = []; } ok(now) { this.t = this.t.filter((q) => now - q < 15000); if (this.t.length >= 5 || now - (this.t.at(-1) ?? -1e9) < 1200) return false; this.t.push(now); return true; } }
export class Chat {
  constructor(store) { this.store = store; this.mute = new Set(store.get('mudos', [])); this.on = store.get('chat', true) !== false; this.reset(); }
  reset() { this.seen = new Set(); this.pace = new Map(); this.mine = new Pace(); }
  key(p) { return p?.pid ?? p?.id; }
  silence(p) { this.mute.add(this.key(p)); this.store.set('mudos', [...this.mute].slice(-200)); }
  free() { this.mute.clear(); this.store.set('mudos', []); }
  toggle(v) { this.on = v; this.store.set('chat', v); }
  // Devuelve el texto por mostrar o null. El mismo mensaje llega por varios relevos: `n` lo identifica
  heard(p, text, n, now) {
    if (!p || !this.on || typeof text !== 'string' || text.length > 400 || !Number.isInteger(n) || this.mute.has(this.key(p))) return null; const k = p.id + ':' + n; if (this.seen.has(k)) return null; this.seen.add(k); if (this.seen.size > 400) this.seen = new Set([...this.seen].slice(-150));
    let c = this.pace.get(p.id); if (!c) this.pace.set(p.id, c = new Pace()); if (!c.ok(now)) return null; return clean(text) || null;
  }
}
// Lo que se conversó en los últimos 30 minutos. Se guarda sólo en este navegador, para no perderlo al recargar o cambiar de ciudad.
// Cada sala privada va aparte de la ciudad
export const VER = 30000, GUARDA = 30 * 60000, TOPE = 600, PASA = 25;
export class Historial {
  constructor(store) { this.store = store; const L = store.get('charla', []); this.L = Array.isArray(L) ? L.filter((m) => m && typeof m.x === 'string' && typeof m.n === 'string' && Number.isFinite(m.t)).map((m) => ({ ...m, x: m.x.slice(0, MAX), n: m.n.slice(0, 40), c: /^#[\da-f]{3,8}$/i.test(m.c) ? m.c : '' })) : []; }
  // Los del futuro también salen: el reloj del equipo pudo cambiar
  prune(now) { this.L = this.L.filter((m) => now - m.t < GUARDA && m.t <= now + 60000).slice(-TOPE); }
  add(m, now) { m.t = now; this.L.push(m); this.prune(now); this.store.set('charla', this.L); return m; }
  of(sala, now) { this.prune(now); return this.L.filter((m) => m.s === sala); }
  // A quien llega, cada piloto le pasa sólo lo que él mismo escribió ahí: así nadie pone palabras en boca de otro.
  // Va la antigüedad y no la hora, porque los relojes no coinciden
  mios(sala, now) { return this.of(sala, now).filter((m) => m.me && Number.isInteger(m.i)).slice(-PASA).map((m) => [m.x, now - m.t, m.i]); }
  // Suma lo recibido, limpio y sin repetir. Devuelve cuántos mensajes eran nuevos
  merge(list, { s, n, k, c }, now) {
    if (!Array.isArray(list) || !k) return 0; const ya = new Set(this.L.filter((m) => m.k === k).map((m) => m.i)); let add = 0;
    for (const q of list.slice(0, PASA)) { if (!Array.isArray(q) || typeof q[0] !== 'string' || q[0].length > 400 || !Number.isFinite(q[1]) || q[1] < 0 || q[1] >= GUARDA || !Number.isInteger(q[2]) || ya.has(q[2])) continue; const x = clean(q[0]); if (!x) continue; ya.add(q[2]); this.L.push({ s, n, k, c, x, i: q[2], me: 0, t: now - q[1] }); add++; }
    if (add) { this.L.sort((a, b) => a.t - b.t); this.prune(now); this.store.set('charla', this.L); } return add;
  }
  drop(k) { this.L = this.L.filter((m) => m.me || m.k !== k); this.store.set('charla', this.L); }
}
export const hora = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
