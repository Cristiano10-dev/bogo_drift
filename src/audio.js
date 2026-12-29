// Sonido sintetizado: motor, chirrido de llantas, viento, golpes y premio
export class Sound {
  constructor() { this.muted = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(), out = this.out = c.createGain(), comp = c.createDynamicsCompressor(); out.gain.value = this.muted ? 0 : .55; out.connect(comp).connect(c.destination);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const G = (v = 0, to = out) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const F = (type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    const loop = (to) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.connect(to); s.start(); return s; };
    this.eg = G(); this.ef = F('lowpass', 600, 1.2, this.eg);
    const sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.6); sh.curve = cv; sh.connect(this.ef);
    this.osc = [['sawtooth', 1, .5], ['sawtooth', .5, .42], ['square', .25, .16], ['sawtooth', 1.507, .16]].map(([t, m, v]) => { const o = c.createOscillator(); o.type = t; o.connect(G(v, sh)); o.start(); return [o, m]; });
    this.ig = G(); loop(F('bandpass', 380, .8, this.ig));
    this.sg = G(); this.s1 = F('bandpass', 950, 7, this.sg); this.s2 = F('bandpass', 1480, 9, this.sg); loop(this.s1).playbackRate.value = .9; loop(this.s2);
    this.wg = G(); this.wf = F('lowpass', 500, .4, this.wg); loop(this.wf);
    this.cg = G(); loop(F('bandpass', 1100, .5, this.cg)); this.gear = 1;
  }
  update(car, on) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (p, v, k = .04) => p.setTargetAtTime(v, t, k);
    if (!on) { for (const g of [this.eg, this.ig, this.sg, this.wg]) set(g.gain, 0, .08); return; }
    const f = 42 + car.rpm * 205, lim = car.rpm > .97 ? (Math.sin(t * 90) > 0 ? 1 : .55) : 1;
    for (const [o, m] of this.osc) set(o.frequency, f * m, .025);
    set(this.eg.gain, (.1 + .17 * car.throttle) * lim); set(this.ef.frequency, 260 + car.rpm * 1500 + car.throttle * 1500); set(this.ig.gain, car.throttle * .1 * car.rpm);
    const sl = car.offroad >= 1 ? 0 : Math.max(car.slide, car.hand * Math.min(1, car.speed / 9) * .8, car.reverse ? 0 : car.brake * Math.min(1, Math.max(0, car.speed - 6) / 14) * .3); set(this.sg.gain, sl * .85, .05); set(this.s1.frequency, 780 + car.speed * 9 + sl * 120); set(this.s2.frequency, 1250 + car.speed * 12);
    set(this.wg.gain, Math.min(.22, car.speed * .0035) + car.offroad * Math.min(.3, car.speed * .02)); set(this.wf.frequency, 260 + car.speed * 14);
    if (car.gear > this.gear) this.burst(2600, .16, .22, 'highpass'); this.gear = car.gear;
  }
  burst(f, v, len, type = 'lowpass') {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * .4, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len);
  }
  // Público: murmullo que se vuelve ovación
  crowd(v) { if (!this.ctx) return; const t = this.ctx.currentTime; this.cg.gain.setTargetAtTime(v * .3 * (.8 + .2 * Math.sin(t * 7)), t, v > .3 ? .12 : .6); }
  // Aviso corto de notas: ítems, retos y resultados
  chime(notes, type = 'triangle', v = .2, gap = .08) { if (!this.ctx) return; const c = this.ctx; notes.forEach((n, i) => { const t = c.currentTime + i * gap, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = 440 * 2 ** (n / 12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(this.out); o.start(t); o.stop(t + .32); }); }
  crash(v) { this.burst(300 + v * 40, Math.min(1.2, .3 + v * .08), .35); }
  bank(points) {
    if (!this.ctx) return; const c = this.ctx, n = Math.min(5, 2 + (points / 6000 | 0));
    for (let i = 0; i < n; i++) { const t = c.currentTime + i * .075, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 440 * 2 ** ([0, 4, 7, 12, 16][i] / 12); g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(this.out); o.start(t); o.stop(t + .3); }
  }
  mute(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : .55, this.ctx.currentTime, .03); }
}
