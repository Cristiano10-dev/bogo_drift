// Corta cada toma en frases y escribe src/voces.json (subtítulos, gesto y duración) y public/voces/*.mp3.
// Uso: node tools/voces/cortar.mjs <carpeta con {toma}.mp3 y {toma}.json (palabras con tiempos)>. Lo que falte queda sólo con subtítulos.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { VOCES, clean } from './guion.mjs';

const dir = process.argv[2], out = {}, tag = (t) => (t.match(/\[([^\]]+)\]/)?.[1] ?? ''), pose = (t) => /sad|cry|ashamed|breaking|hurt|haunted|hesitant|shaken|bitter/.test(t) ? 'triste' : /cold|scoff|cocky|cool|calm|grave|low/.test(tag(t)) ? 'cruzada' : 'habla';
fs.mkdirSync('public/voces', { recursive: true }); let n = 0;
for (const [take, [, L]] of Object.entries(VOCES)) {
  const mp3 = `${dir}/${take}.mp3`, js = `${dir}/${take}.json`, ok = dir && fs.existsSync(mp3) && fs.existsSync(js), W = ok ? JSON.parse(fs.readFileSync(js)) : []; let w = 0; const cuts = L.map(([, , t]) => { const k = t.split(/\s+/).length, q = W.slice(w, w += k); return q; });
  if (ok && w !== W.length) throw new Error(`${take}: ${W.length} palabras y el guion tiene ${w}`);
  L.forEach(([id, who, t], i) => {
    const S = out[id] ??= [], f = `${id}-${S.length}`, e = { who, t: clean(t), p: pose(t) }; S.push(e); if (!ok) return;
    // Se corta en la mitad del silencio que separa una frase de la siguiente
    const a = i ? (cuts[i - 1].at(-1).end + cuts[i][0].start) / 2 : 0, z = i < L.length - 1 ? (cuts[i].at(-1).end + cuts[i + 1][0].start) / 2 + .05 : cuts[i].at(-1).end + .6;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.max(0, a - .02)), '-t', String(z - a + .04), '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.18,areverse,loudnorm=I=-17:TP=-1.5:LRA=9,afade=t=in:d=0.02', '-ac', '1', '-ar', '44100', '-b:a', '72k', `public/voces/${f}.mp3`]);
    e.f = f; e.d = +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `public/voces/${f}.mp3`]).toString()).toFixed(2); n++;
  });
}
fs.writeFileSync('src/voces.json', JSON.stringify(out, null, 1)); console.log('frases con voz', n, 'de', Object.values(out).flat().length);
