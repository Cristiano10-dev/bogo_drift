const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', ShiftLeft: 'hand', ShiftRight: 'hand' };
export class Input {
  constructor(on) {
    this.k = {}; this.t = {}; this.pad = {};
    addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]') || e.target?.id === 'chatIn') return;
      const a = MAP[e.code]; if (a) { this.k[a] = 1; if (document.body.dataset.screen === 'play') e.preventDefault(); }
      if (!e.repeat) on(e.code, e);
    });
    addEventListener('keyup', (e) => { const a = MAP[e.code]; if (a) this.k[a] = 0; });
    addEventListener('blur', () => this.clear());
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);
    if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
    // Táctil: deslizar el dedo de una flecha a la otra sin levantarlo
    const el = document.getElementById('touch'), ids = new Map(), sync = () => { this.t = {}; for (const a of ids.values()) if (a) this.t[a] = 1; el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', !!this.t[b.dataset.k])); };
    const hit = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-k]')?.dataset.k;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.target.releasePointerCapture?.(e.pointerId); ids.set(e.pointerId, hit(e)); sync(); });
    addEventListener('pointermove', (e) => { if (ids.has(e.pointerId)) { const h = hit(e); if (h) { ids.set(e.pointerId, h); sync(); } } });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (ids.delete(e.pointerId)) sync(); });
    this.on = on;
  }
  clear() { this.k = {}; }
  read() {
    const v = (a) => Math.max(this.k[a] || 0, this.t[a] || 0), out = { steer: v('left') - v('right'), throttle: v('gas'), brake: v('brake'), hand: v('hand') };
    const g = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
    if (g) {
      const x = g.axes[0] || 0, dz = Math.abs(x) < .12 ? 0 : (Math.abs(x) - .12) / .88 * Math.sign(x), b = (i) => g.buttons[i]?.value || 0;
      if (dz) out.steer = -dz; out.throttle = Math.max(out.throttle, b(7)); out.brake = Math.max(out.brake, b(6)); out.hand = Math.max(out.hand, b(0), b(5));
      for (const [i, c] of [[9, 'Escape'], [3, 'KeyR'], [2, 'KeyC'], [1, 'KeyE'], [13, 'KeyQ']]) { if (b(i) && !this.pad[i]) this.on(c); this.pad[i] = b(i); }
    }
    return out;
  }
}
