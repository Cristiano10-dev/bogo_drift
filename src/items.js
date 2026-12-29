// Ítems de la ciudad. Los efectos duran unos segundos y sólo afectan a quien los recoge.
export const KINDS = {
  x2: { name: 'Drift x2', secs: 60, mult: 2, color: '#ffc21a', sign: 'x2' },
  x3: { name: 'Drift x3', secs: 25, mult: 3, color: '#ff4fa0', sign: 'x3' },
  turbo: { name: 'Turbo', secs: 7, color: '#38d0ff', sign: '»' },
  escudo: { name: 'Escudo', secs: 30, color: '#4fe08a', sign: '+' },
  puntos: { name: '+1.500 puntos', points: 1500, color: '#ffffff', sign: '★' },
};
const BACK = 45, REACH = 3.2;
export class Items {
  constructor(list) { this.list = list.map((i) => ({ ...i, off: 0 })); this.on = new Map(); }
  reset() { this.on.clear(); for (const i of this.list) i.off = 0; }
  has(k) { return (this.on.get(k) ?? 0) > 0; }
  get mult() { return this.has('x3') ? 3 : this.has('x2') ? 2 : 1; }
  // Devuelve el ítem recogido en este paso, si hubo
  step(dt, x, y, z) {
    for (const [k, t] of this.on) t - dt <= 0 ? this.on.delete(k) : this.on.set(k, t - dt); let got = null;
    for (const i of this.list) { if (i.off > 0) { i.off -= dt; continue; } if (!got && Math.abs(x - i.x) < REACH && Math.abs(z - i.z) < REACH && Math.abs(y - i.y) < 2.4) { i.off = BACK; got = i; const K = KINDS[i.k]; if (K.secs) this.on.set(i.k, K.secs); } }
    return got;
  }
}
