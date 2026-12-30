// En iPhone, el juego agregado a la pantalla de inicio guarda sus datos aparte de Safari. Para no perder lo ganado,
// el progreso viaja en la dirección (?p=…) que el iPhone guarda con el ícono, y se recibe una sola vez al abrirlo.
const PRE = 'bogo-', UNO = ['pid', 'name', 'leyendas', 'xp', 'estilo', 'reto', 'historia', 'historia-vistas', 'car', 'cityCar', 'track', 'manejo', 'sens', 'centro', 'aid', 'custom', 'amb', 'gfx', 'cam', 'voz', 'rep', 'chat', 'vioLadeo'];
const lee = (S, k) => { try { return JSON.parse(S.getItem(PRE + k)); } catch { return null; } }, b64 = (t) => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), de = (t) => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
export function empaca(S) {
  const o = {}, me = lee(S, 'pid'); for (const k of UNO) { const v = lee(S, k); if (v !== null) o[k] = v; } for (let i = 0; i < S.length; i++) { const k = S.key(i); if (/^bogo-(best|amb)-[a-z]+$/.test(k)) o[k.slice(PRE.length)] = lee(S, k.slice(PRE.length)); }
  const mias = (L) => Array.isArray(L) ? L.filter((r) => r?.[0] === me) : []; const R = mias(lee(S, 'ranking')), Z = lee(S, 'zonas'), z = {}; if (R.length) o.ranking = R; if (Z && typeof Z === 'object') for (const c in Z) { const m = mias(Z[c]); if (m.length) z[c] = m; } if (Object.keys(z).length) o.zonas = z; return b64(JSON.stringify(o));
}
// Sólo si aquí no se ha jugado todavía: nunca pisa un progreso que ya existe
export function recibe(S, p) {
  if (!p || p.length > 60000 || lee(S, 'pid') || lee(S, 'xp')) return false; let o; try { o = JSON.parse(de(p)); } catch { return false; } if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
  let n = 0; for (const k in o) if (UNO.includes(k) || k === 'ranking' || k === 'zonas' || /^(best|amb)-[a-z]+$/.test(k)) { S.setItem(PRE + k, JSON.stringify(o[k])); n++; } return n > 0;
}
