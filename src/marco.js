// Celular: el juego se ve siempre acostado, aunque el equipo tenga bloqueada la rotación o se ladee hasta quedar vertical.
// Vive en un marco con el lado largo de la pantalla como ancho. Si el navegador está en vertical, el marco se gira;
// así, por dentro, el juego cree que la pantalla es horizontal y ni los menús ni los toques se enteran.
import { empaca, recibe } from './pase.js';
const mod = (v) => ((v % 360) + 360) % 360;
// Cuánto girar el marco (0, 90 o 270) para que la imagen conserve la posición `fijo` (90 o 270) con la pantalla en `angulo`
export function gira(fijo, angulo, vertical) { if (!vertical) return 0; const g = mod(fijo - angulo); return g === 90 || g === 270 ? g : 90; }
// Márgenes de la cámara y los bordes, vistos desde el marco girado: [arriba, derecha, abajo, izquierda]
export const margenes = ([t, r, b, l], g) => g === 90 ? [r, b, l, t] : g === 270 ? [l, t, r, b] : [t, r, b, l];
const ICO = {
  compartir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mas: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  puntos: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></g></svg>', app: '<img src="./icono/180.png" alt="" width="30" height="30">' };
// Instructivo para abrirlo como app: ocupa toda la pantalla, también debajo de la cámara
export const pasos = (iphone) => iphone
  ? [['compartir', 'Toca <b>Compartir</b>. Si no lo ves, está dentro de los tres puntos <b>•••</b>'], ['mas', 'Elige <b>Agregar a inicio</b> y luego <b>Agregar</b>'], ['app', 'Abre <b>Bogo Drift</b> desde el ícono nuevo']]
  : [['puntos', 'Toca los <b>tres puntos</b> de arriba en Chrome'], ['mas', 'Elige <b>Agregar a la pantalla principal</b> o <b>Instalar app</b>'], ['app', 'Abre <b>Bogo Drift</b> desde el ícono nuevo']];
const hoja = (iphone, intro, botones) => `<div class="hoja" role="dialog" aria-labelledby="tH"><h2 id="tH">Juega en toda la pantalla</h2><p>${intro}</p><ol>${pasos(iphone).map(([k, t]) => `<li>${ICO[k]}<span>${t}</span></li>`).join('')}</ol><p>Tus carros, tu nivel y tus coronas se van contigo.</p>${botones}</div>`;
// Espacio que de verdad se puede usar, [ancho, alto]. Como app en un iPhone en vertical hay dos casos: si la página pasa por debajo
// de la hora (margen de arriba > 0), el alto que informa se queda corto y manda la pantalla; si la hora tiene su propia franja
// (margen 0), hay que descontarla, o el marco se sale por abajo y corta el gas
export function espacio({ iw, ih, sw, sh, arriba, app }) {
  if (!app || iw > ih) return [iw, ih]; const w = Math.min(sw, sh), h = Math.max(sw, sh); if (arriba > 0) return [w, h]; return [iw, Math.min(ih, h - (h >= 812 ? 59 : 20))];
}
export function enmarca() {
  const nav = navigator, iphone = /iPhone|iPod/.test(nav.userAgent), app = nav.standalone === true || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches, dentroDe = /Instagram|FBAN|FBAV|TikTok|musical_ly|Line\//.test(nav.userAgent), Q = new URLSearchParams(location.search), limpia = location.pathname + location.hash;
  if (app && Q.get('p')) try { recibe(localStorage, Q.get('p')); } catch { /* sin almacenamiento */ }
  const so = screen.orientation, angulo = () => mod(so?.angle ?? globalThis.orientation ?? 0), D = document, root = D.documentElement; D.body.replaceChildren(); root.classList.remove('fuera'); D.body.className = ''; D.body.removeAttribute('data-screen');
  const css = D.createElement('style'); css.textContent = `html,body{margin:0;height:100%;overflow:hidden;background:#0d1116;touch-action:none;overscroll-behavior:none}#marco{position:fixed;left:50%;top:50%;border:0;display:block;transform-origin:50% 50%;background:#0d1116}#franja{position:fixed;inset:0 0 auto;height:calc(env(safe-area-inset-top,0px) + 6px);background:#0d1116}#sonda{position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
#acuesta{position:fixed;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:28px;background:radial-gradient(circle at 50% 38%,#4a1f10f5,#0d1116f7 66%);color:#f6f2ea;text-align:center;transition:opacity .25s}#acuesta.ya{opacity:0;pointer-events:none}#acuesta h2{margin:22px 0 0;font-size:28px;font-weight:900;font-stretch:120%;line-height:1.05}#acuesta p{margin:0;font-size:17px;line-height:1.35;max-width:26ch}#acuesta button{margin-top:14px;min-height:58px;padding:0 30px;border-radius:15px;background:#f0381b;color:#fff;font-size:19px;font-weight:900;font-stretch:112%}
#acuesta .otro{margin-top:2px;min-height:48px;background:none;font-size:16px;font-weight:750;text-decoration:underline;text-underline-offset:5px}
#pasos{position:fixed;inset:0;z-index:3;display:grid;place-items:center;padding:18px;background:#0d1116d9;color:#f6f2ea;overflow:auto}#pasos .hoja{width:min(100%,420px);padding:24px 22px;border-radius:22px;background:#1a2027}#pasos h2{margin:0 0 8px;font-size:24px;font-weight:900;font-stretch:116%;line-height:1.08}#pasos p{margin:0;font-size:15.5px;line-height:1.4}#pasos ol{list-style:none;margin:16px 0;padding:0;display:grid;gap:9px}#pasos li{display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:14px;background:#ffffff12;font-size:16px;line-height:1.3}#pasos li>:first-child{width:30px;height:30px;flex:none;border-radius:7px;color:#ffc21a}#pasos .hoja>button{width:100%;margin-top:18px;min-height:52px;border-radius:14px;background:#f0381b;color:#fff;font-size:17px;font-weight:850}#pasos .hoja>button+button{margin-top:9px}#pasos .hoja>button.gris{background:#ffffff1f}@media (max-height:520px){#pasos{place-items:start center}#pasos .hoja{width:min(100%,640px);padding:16px 20px}#pasos ol{margin:10px 0;gap:6px}#pasos li{padding:7px 12px}}
.fono{width:78px;height:142px;border:6px solid #f6f2ea;border-radius:17px;display:grid;place-items:center;animation:acuesta 2.6s cubic-bezier(.6,0,.2,1) infinite}.fono i{width:40px;height:92px;border-radius:6px;background:repeating-linear-gradient(0deg,#ff5a2a 0 11px,#ffffff1a 11px 22px)}@keyframes acuesta{0%,22%{transform:rotate(0)}58%,100%{transform:rotate(-90deg)}}@media (prefers-reduced-motion:reduce){.fono{animation:none;transform:rotate(-90deg)}}`; D.head.append(css);
  const f = D.createElement('iframe'), sonda = D.createElement('div'), av = D.createElement('div'), franja = D.createElement('div'); franja.id = 'franja'; f.id = 'marco'; f.title = 'Bogo Drift'; f.allow = 'accelerometer; gyroscope; magnetometer; fullscreen; autoplay; clipboard-write; gamepad'; f.src = limpia; sonda.id = 'sonda'; av.id = 'acuesta';
  av.innerHTML = '<div class="fono" aria-hidden="true"><i></i></div><h2>Pon tu celular acostado</h2><p>La pantalla se queda en horizontal todo el juego.</p><button type="button">Jugar en horizontal</button>'; D.body.append(franja, f, sonda, av);
  let fijo = 90, g = 0, listo = false; const vertical = () => innerHeight > innerWidth; if (!iphone) { const l = D.createElement('link'); l.rel = 'manifest'; l.href = './app.webmanifest'; D.head.append(l); }
  const acomoda = () => {
    const v = vertical(), a = angulo(), P = ['Top', 'Right', 'Bottom', 'Left'].map((k) => parseFloat(getComputedStyle(sonda)['padding' + k]) || 0), [w, h] = espacio({ iw: innerWidth, ih: innerHeight, sw: screen.width, sh: screen.height, arriba: P[0], app: iphone && app }), W = Math.max(w, h), H = Math.min(w, h);
    root.style.height = D.body.style.height = h + 'px'; f.style.left = w / 2 + 'px'; f.style.top = h / 2 + 'px'; if (!v) { if (a === 90 || a === 270) fijo = a; fuera(); } g = gira(fijo, a, v);
    f.style.width = W + 'px'; f.style.height = H + 'px'; f.style.transform = `translate(-50%,-50%) rotate(${g}deg)`; const M = margenes(P, g), R = f.contentDocument?.documentElement; if (R) ['t', 'r', 'b', 'l'].forEach((k, i) => R.style.setProperty('--safe-' + k, M[i] + 'px'));
  };
  // Lo que el juego necesita saber: hacia dónde está girada la imagen respecto al celular, para leer bien el sensor
  const fuera = () => { if (!listo) { listo = true; av.classList.add('ya'); setTimeout(() => av.remove(), 400); } };
  // Donde se puede (Android), además pantalla completa y orientación fija; en iPhone basta con el marco
  const fija = async () => { try { if (!D.fullscreenElement) await root.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* no se puede */ } try { await so?.lock?.(so.type?.startsWith('landscape') ? so.type : fijo === 270 ? 'landscape-secondary' : 'landscape-primary'); } catch { /* no se puede */ } acomoda(); };
  // Toda la pantalla. En iPhone la única forma es abrirlo desde la pantalla de inicio: se explica cómo y el progreso va en la dirección
  let instala = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instala = e; });
  const ayuda = () => {
    if (D.getElementById('pasos')) return; const o = D.createElement('div'); o.id = 'pasos'; o.innerHTML = hoja(iphone, dentroDe ? `Primero ábrelo en ${iphone ? 'Safari' : 'Chrome'}: toca los tres puntos de arriba y elige abrir en el navegador. Después:` : iphone ? 'El iPhone no deja quitar la barra del navegador, pero como app sí:' : 'Puedes ponerlo ya mismo, o dejarlo como app para que siempre abra así:', `${!iphone && root.requestFullscreen ? '<button type="button" data-h="ya">Pantalla completa ahora</button>' : ''}${instala ? '<button type="button" data-h="app" class="gris">Instalar como app</button>' : ''}<button type="button" data-h="no" class="${iphone ? '' : 'gris'}">${iphone ? 'Listo' : 'Cerrar'}</button>`); D.body.append(o);
    if (iphone) try { history.replaceState(null, '', `${location.pathname}?p=${empaca(localStorage)}`); } catch { /* sin almacenamiento */ }
    const cierra = () => { if (iphone) history.replaceState(null, '', limpia); o.remove(); }; o.onclick = (e) => { const h = e.target.closest('[data-h]')?.dataset.h; if (!h) return; cierra(); if (h === 'ya') { fuera(); fija(); } if (h === 'app') { instala?.prompt(); instala = null; } };
  };
  const llena = () => ayuda(), falta = () => !app && !D.fullscreenElement;
  globalThis.marco = { llena, falta, angulo: () => mod(angulo() + g), fija }; if (!app) { const b = D.createElement('button'); b.type = 'button'; b.className = 'otro'; b.textContent = 'Ver en toda la pantalla'; b.onclick = ayuda; av.append(b); } av.querySelector('button').onclick = () => { fuera(); fija(); };
  so?.addEventListener?.('change', acomoda); addEventListener('orientationchange', () => { acomoda(); setTimeout(acomoda, 120); setTimeout(acomoda, 450); }); addEventListener('resize', acomoda); f.addEventListener('load', () => { acomoda(); f.contentWindow.focus(); }); D.addEventListener('gesturestart', (e) => e.preventDefault()); acomoda();
}
