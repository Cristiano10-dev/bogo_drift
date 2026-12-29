// Repeticiones: guarda los últimos segundos y los vuelve a pasar con cámara de cine y cámara lenta en el momento clave.
const RATE = 1 / 30, KEEP = 9, turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const mix = (a, b, k) => { const o = { ...b }; for (const q in b) if (typeof b[q] === 'number') o[q] = q === 'yaw' ? a.yaw + turn(a.yaw, b.yaw) * k : a[q] + (b[q] - a[q]) * k; return o; };
export class Replay {
  constructor() { this.clear(); }
  clear() { this.f = []; this.t = 0; this.acc = 0; this.clip = null; }
  // me: estado del auto; others: { id: estado }
  record(dt, me, others) { if (this.clip) return; this.t += dt; this.acc += dt; if (this.acc < RATE) return; this.acc = 0; this.f.push({ t: this.t, me: { ...me }, others }); while (this.f[0].t < this.t - KEEP) this.f.shift(); }
  // Desde `back` segundos atrás hasta ahora; `key`: hace cuánto pasó lo importante; `slow`: velocidad en ese instante
  start(back, key, slow) { if (this.clip || this.f.length < 8 || this.f.at(-1).t - this.f[0].t < 1.6) return false; const end = this.f.at(-1).t, from = Math.max(this.f[0].t, end - back); this.clip = { f: this.f, from, end, at: end - key, slow, t: from }; this.f = []; return true; }
  // Avanza y devuelve { me, others, rate, done }
  step(dt) {
    const c = this.clip, w = Math.max(0, 1 - Math.abs(c.t - c.at - .15) / .75), rate = 1 + (c.slow - 1) * Math.min(1, w * 2.2); c.t += dt * rate; const done = c.t >= c.end, F = c.f; let i = F.findIndex((q) => q.t > c.t); if (i < 1) i = i < 0 ? F.length - 1 : 1; const a = F[i - 1], b = F[i], k = Math.min(1, Math.max(0, (c.t - a.t) / (b.t - a.t || 1))), others = {}; for (const id in b.others) others[id] = a.others[id] ? mix(a.others[id], b.others[id], k) : b.others[id];
    return { me: mix(a.me, b.me, k), others, rate, done };
  }
  stop() { this.clear(); }
}
