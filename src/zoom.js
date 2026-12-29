// Safari en iPhone ignora «user-scalable=no»: dos dedos o un doble toque dejan la página ampliada. Aquí se evita y, si pasa, se devuelve
export function noZoom() {
  const meta = document.querySelector('meta[name=viewport]'), base = meta.content, opt = { passive: false }, stop = (e) => e.preventDefault(), field = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e?.tagName ?? '');
  for (const e of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(e, stop, opt);
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, opt);
  let last = 0; document.addEventListener('touchend', (e) => { const now = e.timeStamp, fast = now - last < 330; last = now; if (fast && e.cancelable && !e.target.closest?.('button,a,label,input,dialog,#escena')) e.preventDefault(); }, opt);
  // Al reescribir la etiqueta, Safari vuelve a la escala 1
  let timer = 0; const vv = window.visualViewport, reset = () => { if (!vv || vv.scale < 1.02 || field(document.activeElement)) return; meta.content = `${base}, minimum-scale=1`; setTimeout(() => { meta.content = base; scrollTo(0, 0); }, 60); }, soon = (ms) => { clearTimeout(timer); timer = setTimeout(reset, ms); };
  vv?.addEventListener('resize', () => soon(250)); for (const e of ['orientationchange', 'pageshow', 'focusout']) addEventListener(e, () => soon(400)); soon(0);
}
