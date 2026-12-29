// Escribe src/voces.json (subtítulos, gesto y duración) y public/voces/*.mp3 a partir de una grabación por frase.
// Uso: node tools/voces/empacar.mjs <carpeta con {frase}.wav>. Lo que falte queda sólo con subtítulos.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { VOCES, clean } from './guion.mjs';

const dir = process.argv[2], out = {}, tag = (t) => (t.match(/\[([^\]]+)\]/)?.[1] ?? ''), pose = (t) => /sad|cry|ashamed|breaking|hurt|haunted|hesitant|shaken|bitter/.test(t) ? 'triste' : /cold|scoff|cocky|cool|calm|grave|low/.test(tag(t)) ? 'cruzada' : 'habla'; let n = 0;
fs.mkdirSync('public/voces', { recursive: true });
for (const [, L] of Object.values(VOCES)) for (const [id, who, t] of L) {
  const S = out[id] ??= [], f = `${id}-${S.length}`, e = { who, t: clean(t), p: pose(t) }, mp3 = `public/voces/${f}.mp3`; S.push(e); if (!dir || !fs.existsSync(`${dir}/${f}.wav`)) continue;
  const trim = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.2,areverse';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/${f}.wav`, '-af', `highpass=f=60,${trim},loudnorm=I=-17:TP=-1.5:LRA=9,afade=t=in:d=0.015`, '-ac', '1', '-ar', '44100', '-b:a', '72k', mp3]);
  e.f = f; e.d = +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3]).toString()).toFixed(2); n++;
}
fs.writeFileSync('src/voces.json', JSON.stringify(out, null, 1)); console.log('frases con voz', n, 'de', Object.values(out).flat().length);
