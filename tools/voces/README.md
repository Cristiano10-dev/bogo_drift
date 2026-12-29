# Voces de la historia

- `guion.mjs`: lo que se dice, con la intención entre corchetes.
- Las voces se crearon con [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Apache 2.0): primero se diseña cada personaje con una descripción y luego se graba cada frase con esa misma voz. No imitan a ninguna persona real.
- `empacar.mjs <carpeta con {frase}.wav>`: nivela el volumen, comprime a `public/voces/*.mp3` y escribe `src/voces.json` (subtítulos, gesto y duración). Lo que falte queda sólo con subtítulos.
