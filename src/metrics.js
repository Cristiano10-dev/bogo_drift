// Visitas de la página (Vercel Web Analytics, sin cookies). Sólo en el sitio publicado; el código de sala no se envía
import { inject } from '@vercel/analytics';
export function metrics(host = location.hostname) {
  if (!host.endsWith('.vercel.app')) return false;
  inject({ mode: 'production', beforeSend: (e) => ({ ...e, url: e.url.split(/[?#]/)[0] }) }); return true;
}
