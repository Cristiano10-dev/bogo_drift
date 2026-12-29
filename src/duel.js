// Duelo entre dos pilotos que se encuentran en la ciudad: reto, aceptación, carrera hasta una meta y resultado para todos.
// No toca pantalla ni red: recibe `send(para, mensaje)` y avisa con `on`, así se puede probar solo.
const ASK = 12, HOLD = 4, WAIT = 2.5, LIMIT = 300, AGAIN = .8;
export class Duel {
  // on: { start({ slot, rival, start, goal }), end({ won, rival, goal, time, why }), note(texto) }
  constructor(send, on, goals) { this.send = send; this.on = on; this.goals = goals; this.clear(); }
  clear() { this.st = 'idle'; this.id = ''; this.rival = null; this.t = 0; this.time = 0; this.mine = 0; this.his = 0; this.beat = 0; }
  get racing() { return this.st === 'race' || this.st === 'wait'; }
  get goal() { return this.goals[this.g]; }
  get hold() { return this.st === 'race' ? Math.max(0, HOLD - this.t) : 0; }
  // Quien reta elige la meta y el punto de salida
  ask(rival, start, g) { if (this.st !== 'idle') return; this.clear(); Object.assign(this, { st: 'asking', rival, start, g, id: Math.random().toString(36).slice(2, 10) }); this.#say(); }
  accept() { if (this.st !== 'asked') return; this.send(this.rival, { d: 'yes', id: this.id }); this.#go(1); }
  decline() { if (this.st !== 'asked') return; this.send(this.rival, { d: 'no', id: this.id }); this.clear(); }
  quit() { if (this.racing) { this.send(this.rival, { d: 'quit', id: this.id }); this.#end(false, 'quit'); } else if (this.st === 'asking') { this.send(this.rival, { d: 'no', id: this.id }); this.clear(); } else this.decline(); }
  gone(id) { if (this.rival !== id) return; if (this.racing) this.#end(true, 'left'); else this.clear(); }
  #say() { this.beat = 0; this.send(this.rival, { d: 'ask', id: this.id, s: this.start, g: this.g }); }
  #go(slot) { this.st = 'race'; this.t = this.time = this.mine = this.his = 0; this.slot = slot; this.on.start({ slot, rival: this.rival, start: this.start, goal: this.goal }); }
  #end(won, why = '') { const r = { won, why, rival: this.rival, goal: this.goal, time: won ? this.mine || this.time : this.his || this.time }; this.clear(); this.on.end(r); }
  heard(from, m) {
    if (!m || typeof m.id !== 'string' || m.id.length > 12) return;
    if (m.d === 'ask') {
      const s = m.s; if (!Array.isArray(s) || s.length !== 4 || !s.every((v) => Number.isFinite(v) && Math.abs(v) < 2000) || !this.goals[m.g]) return;
      if (this.racing && this.id === m.id) { this.send(from, { d: 'yes', id: m.id }); return; } // se perdió la respuesta
      if (this.st === 'asked' && this.id === m.id) return; if (this.st !== 'idle') { this.send(from, { d: 'busy', id: m.id }); return; }
      this.clear(); Object.assign(this, { st: 'asked', rival: from, start: s, g: m.g, id: m.id }); return;
    }
    if (from !== this.rival || m.id !== this.id) return;
    if (m.d === 'yes' && this.st === 'asking') this.#go(0);
    else if ((m.d === 'no' || m.d === 'busy') && this.st === 'asking') { this.clear(); this.on.note(m.d === 'no' ? 'No aceptó el reto' : 'Está en otro duelo'); }
    else if (m.d === 'no' && this.st === 'asked') this.clear();
    else if (m.d === 'quit' && this.racing) this.#end(true, 'quit');
    else if (m.d === 'fin' && this.racing && Number.isFinite(m.t) && m.t > 3 && m.t < LIMIT + 5) this.his = m.t;
  }
  step(dt, x, y, z) {
    if (this.st === 'idle') return; this.t += dt; this.beat += dt;
    if (this.st === 'asking') { if (this.t > ASK) { this.clear(); this.on.note('No respondió al reto'); } else if (this.beat > 1.5) this.#say(); return; }
    if (this.st === 'asked') { if (this.t > ASK) this.clear(); return; }
    this.time = Math.max(0, this.t - HOLD); const G = this.goal;
    if (this.st === 'race' && this.time > 1 && Math.hypot(x - G.x, z - G.z) < 15 && Math.abs(y - G.y) < 3) { this.st = 'wait'; this.mine = this.time; this.due = this.t + WAIT; this.beat = 9; }
    if (this.st === 'wait' && this.beat > AGAIN) { this.beat = 0; this.send(this.rival, { d: 'fin', id: this.id, t: Math.round(this.mine * 1000) / 1000 }); }
    // Gana el menor tiempo propio: la red no decide
    if (this.st === 'wait') { if (this.his) this.#end(this.mine < this.his || this.mine === this.his && this.slot === 0); else if (this.t > this.due) this.#end(true); }
    else if (this.his && this.time > this.his + .25) this.#end(false);
    else if (this.time > LIMIT) this.#end(false, 'time');
  }
}
