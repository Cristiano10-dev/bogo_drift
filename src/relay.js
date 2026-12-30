// Relevo por WebSocket para cuando la conexión directa no abre. Cliente MQTT 3.1.1 mínimo (QoS 0)
// contra servidores públicos de prueba: sólo pasan apodos y la posición de los autos.
const custom = import.meta.env?.VITE_RELAY;
export const RELAYS = custom ? custom.split(',').filter((u) => u !== 'off') : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(head, body) { const len = []; let n = body.length; do { let b = n & 127; n >>= 7; if (n) b |= 128; len.push(b); } while (n); return new Uint8Array([head, ...len, ...body]); }

// Abre la conexión, escucha `topic` (uno o varios) y deja un aviso de salida (`will`) para cuando se corte
// `skip(texto)`: descarta un mensaje sin interpretarlo, por ejemplo uno que ya llegó por otro relevo
export function relay(url, topic, will, onMsg, onClose, skip) {
  return new Promise((ok, no) => {
    let ws, ping, ready = false, buf = new Uint8Array(0); const t = setTimeout(() => { ws?.close(); no(new Error('relay')); }, 7000);
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { clearTimeout(t); no(e); return; }
    ws.binaryType = 'arraybuffer';
    const api = {
      publish(to, m, keep) { if (ws.readyState === 1 && ws.bufferedAmount < 60000) ws.send(packet(keep ? 0x31 : 0x30, [...str(to), ...enc.encode(JSON.stringify(m))])); },
      close() { ready = false; clearInterval(ping); if (ws.readyState === 1) { api.publish(will.topic, will.msg); ws.send(packet(0xe0, [])); } ws.close(); },
    };
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 0x06, 0, 60, ...str('bogo' + Math.random().toString(36).slice(2, 14)), ...str(will.topic), ...str(JSON.stringify(will.msg))]));
    ws.onmessage = ({ data }) => {
      const a = new Uint8Array(data), j = new Uint8Array(buf.length + a.length); j.set(buf); j.set(a, buf.length); buf = j;
      for (;;) {
        let n = 0, k = 1, sh = 0, b; do { if (k >= buf.length) return; b = buf[k++]; n |= (b & 127) << sh; sh += 7; } while (b & 128);
        if (n > 20000) { ws.close(); return; } if (buf.length < k + n) return;
        const type = buf[0] >> 4, body = buf.subarray(k, k + n); buf = buf.slice(k + n);
        if (type === 2) { if (body[1]) { ws.close(); return; } ws.send(packet(0x82, [0, 1, ...[topic].flat().flatMap((t) => [...str(t), 0])])); } else if (type === 9) { clearTimeout(t); ready = true; ping = setInterval(() => ws.readyState === 1 && ws.send(packet(0xc0, [])), 25000); ok(api); } else if (type === 3) { let m; try { const x = dec.decode(body.subarray(2 + (body[0] << 8 | body[1]))); if (skip?.(x)) continue; m = JSON.parse(x); } catch { continue; } onMsg(m); }
      }
    };
    ws.onclose = ws.onerror = () => { clearInterval(ping); clearTimeout(t); if (ready) { ready = false; onClose(); } else no(new Error('relay')); };
  });
}
