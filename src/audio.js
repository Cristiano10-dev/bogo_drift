// Sonido sintetizado: motor, chirrido de llantas, viento, golpes y premio
export class Sound {
  constructor() { this.muted = false; }
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* iPhone: suena aunque esté en silencio */ }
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
  // ---------- Historia: voces, radio y música ----------
  load(url) { this.start(); this.files ??= new Map(); if (!this.files.has(url)) this.files.set(url, fetch(url).then((r) => { if (!r.ok || !/audio|octet/.test(r.headers.get('content-type') ?? 'audio')) throw new Error(url); return r.arrayBuffer(); }).then((b) => this.ctx.decodeAudioData(b)).catch((e) => { this.files.delete(url); throw e; })); return this.files.get(url); }
  // Reproduce una frase; por radio suena apretada, con un clic de entrada. Devuelve cómo callarla
  say(buf, radio) {
    if (!this.ctx) return null; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = radio ? 2.6 : 2; g.connect(this.out); if (radio) { this.burst(3200, .12, .07, 'highpass'); const h = c.createBiquadFilter(), l = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 420; l.type = 'lowpass'; l.frequency.value = 3300; s.connect(h).connect(l).connect(g); } else s.connect(g);
    if (this.mg) this.mg.gain.setTargetAtTime(.5, c.currentTime, .2); s.onended = () => { if (this.mg) this.mg.gain.setTargetAtTime(1, c.currentTime, .6); }; s.start(); return () => { g.gain.setTargetAtTime(0, c.currentTime, .04); try { s.stop(c.currentTime + .2); } catch { /* ya terminó */ } };
  }
  // Música de escena: piano y colchón de cuerdas en la menor; en tensión, un pulso grave
  music(mood) {
    clearInterval(this.mt); if (this.mg) { const g = this.mg; g.gain.cancelScheduledValues(this.ctx.currentTime); g.gain.setTargetAtTime(0, this.ctx.currentTime, .7); setTimeout(() => g.disconnect(), 4500); this.mg = null; } if (!mood || !this.ctx) return;
    const c = this.ctx, G = this.mg = c.createGain(), V = c.createGain(); G.gain.value = 1; V.gain.value = 2.3; G.connect(V).connect(this.out); const hz = (n) => 220 * 2 ** (n / 12), T = mood === 'tension' ? 3.4 : mood === 'victoria' ? 2.8 : 4.2, H = { triste: [[0, 3, 7, 12], [-4, 0, 3, 8], [3, 7, 10, 15], [-2, 2, 5, 10]], tension: [[0, 3, 7, 10], [0, 3, 8, 12], [-2, 2, 5, 8], [-5, -1, 2, 7]], victoria: [[3, 7, 10, 15], [-2, 2, 5, 10], [0, 3, 7, 12], [-4, 0, 3, 8]] }[mood]; let n = 0, at = c.currentTime + .1;
    const note = (f, t, d, v, type, cut, atk) => { const o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = cut; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(l).connect(g).connect(G); o.start(t); o.stop(t + d + .05); };
    const bar = () => { while (at < c.currentTime + 5) { const h = H[n % 4]; for (const k of h.slice(0, 3)) for (const e of [-.05, .05]) note(hz(k + e), at, T * 1.35, .042, 'sawtooth', mood === 'tension' ? 420 : 700, T * .4); note(hz(h[0] - 12), at, T * 1.2, .16, 'sine', 400, .3);
      if (mood === 'tension') for (let i = 0; i < 8; i++) note(hz(h[0] - 24), at + i * T / 8, .3, i % 4 ? .1 : .2, 'triangle', 300, .01); else { const P = n % 2 ? [3, 1, 2, 0, 1, 2] : [0, 1, 2, 3, 2, 1]; P.forEach((p, i) => { if (Math.random() < .14 && i) return; const f = hz(h[p] + 12), t = at + i * T / 6 + Math.random() * .03; note(f, t, 2.6, .13, 'triangle', 2400, .008); note(f * 2, t, 1.2, .03, 'sine', 5000, .005); }); } at += T; n++; } }; bar(); this.mt = setInterval(bar, 1000);
  }
  mute(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : .55, this.ctx.currentTime, .03); }
}
