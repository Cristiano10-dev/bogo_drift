// Celular: el juego se ve siempre acostado, aunque el equipo tenga bloqueada la rotación o se ladee hasta quedar vertical.
// Vive en un marco con el lado largo de la pantalla como ancho. Si el navegador está en vertical, el marco se gira;
// así, por dentro, el juego cree que la pantalla es horizontal y ni los menús ni los toques se enteran.
const mod = (v) => ((v % 360) + 360) % 360;
// Cuánto girar el marco (0, 90 o 270) para que la imagen conserve la posición `fijo` (90 o 270) con la pantalla en `angulo`
export function gira(fijo, angulo, vertical) { if (!vertical) return 0; const g = mod(fijo - angulo); return g === 90 || g === 270 ? g : 90; }
// Márgenes de la cámara y los bordes, vistos desde el marco girado: [arriba, derecha, abajo, izquierda]
export const margenes = ([t, r, b, l], g) => g === 90 ? [r, b, l, t] : g === 270 ? [l, t, r, b] : [t, r, b, l];
export function enmarca() {
  const so = screen.orientation, angulo = () => mod(so?.angle ?? globalThis.orientation ?? 0), D = document, root = D.documentElement; D.body.replaceChildren(); root.classList.remove('fuera'); D.body.className = ''; D.body.removeAttribute('data-screen');
  const css = D.createElement('style'); css.textContent = `html,body{margin:0;height:100%;overflow:hidden;background:#0d1116;touch-action:none;overscroll-behavior:none}#marco{position:fixed;left:50%;top:50%;border:0;display:block;transform-origin:50% 50%;background:#0d1116}#franja{position:fixed;inset:0 0 auto;height:calc(env(safe-area-inset-top,0px) + 6px);background:#0d1116}#sonda{position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
#acuesta{position:fixed;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;background:radial-gradient(circle at 50% 38%,#4a1f10f5,#0d1116f7 66%);color:#f6f2ea;text-align:center;transition:opacity .25s}#acuesta.ya{opacity:0;pointer-events:none}#acuesta h2{margin:22px 0 0;font-size:28px;font-weight:900;font-stretch:120%;line-height:1.05}#acuesta p{margin:0;font-size:17px;line-height:1.35;max-width:26ch}#acuesta button{margin-top:14px;min-height:58px;padding:0 30px;border-radius:15px;background:#f0381b;color:#fff;font-size:19px;font-weight:900;font-stretch:112%}
.fono{width:78px;height:142px;border:6px solid #f6f2ea;border-radius:17px;display:grid;place-items:center;animation:acuesta 2.6s cubic-bezier(.6,0,.2,1) infinite}.fono i{width:40px;height:92px;border-radius:6px;background:repeating-linear-gradient(0deg,#ff5a2a 0 11px,#ffffff1a 11px 22px)}@keyframes acuesta{0%,22%{transform:rotate(0)}58%,100%{transform:rotate(-90deg)}}@media (prefers-reduced-motion:reduce){.fono{animation:none;transform:rotate(-90deg)}}`; D.head.append(css);
  const f = D.createElement('iframe'), sonda = D.createElement('div'), av = D.createElement('div'), franja = D.createElement('div'); franja.id = 'franja'; f.id = 'marco'; f.title = 'Bogo Drift'; f.allow = 'accelerometer; gyroscope; magnetometer; fullscreen; autoplay; clipboard-write; gamepad'; f.src = location.href; sonda.id = 'sonda'; av.id = 'acuesta';
  av.innerHTML = '<div class="fono" aria-hidden="true"><i></i></div><h2>Pon tu celular acostado</h2><p>La pantalla se queda en horizontal todo el juego.</p><button type="button">Jugar en horizontal</button>'; D.body.append(franja, f, sonda, av);
  let fijo = 90, g = 0, listo = false; const vertical = () => innerHeight > innerWidth;
  const acomoda = () => {
    const v = vertical(), a = angulo(), W = Math.max(innerWidth, innerHeight), H = Math.min(innerWidth, innerHeight); if (!v) { if (a === 90 || a === 270) fijo = a; fuera(); } g = gira(fijo, a, v);
    f.style.width = W + 'px'; f.style.height = H + 'px'; f.style.transform = `translate(-50%,-50%) rotate(${g}deg)`; const p = getComputedStyle(sonda), M = margenes(['Top', 'Right', 'Bottom', 'Left'].map((k) => parseFloat(p['padding' + k]) || 0), g), R = f.contentDocument?.documentElement; if (R) ['t', 'r', 'b', 'l'].forEach((k, i) => R.style.setProperty('--safe-' + k, M[i] + 'px'));
  };
  // Lo que el juego necesita saber: hacia dónde está girada la imagen respecto al celular, para leer bien el sensor
  const fuera = () => { if (!listo) { listo = true; av.classList.add('ya'); setTimeout(() => av.remove(), 400); } };
  // Donde se puede (Android), además pantalla completa y orientación fija; en iPhone basta con el marco
  const fija = async () => { try { if (!D.fullscreenElement) await root.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* no se puede */ } try { await so?.lock?.(so.type?.startsWith('landscape') ? so.type : fijo === 270 ? 'landscape-secondary' : 'landscape-primary'); } catch { /* no se puede */ } acomoda(); };
  globalThis.marco = { angulo: () => mod(angulo() + g), fija }; av.querySelector('button').onclick = () => { fuera(); fija(); };
  so?.addEventListener?.('change', acomoda); addEventListener('orientationchange', () => { acomoda(); setTimeout(acomoda, 120); setTimeout(acomoda, 450); }); addEventListener('resize', acomoda); f.addEventListener('load', () => { acomoda(); f.contentWindow.focus(); }); D.addEventListener('gesturestart', (e) => e.preventDefault()); acomoda();
}
