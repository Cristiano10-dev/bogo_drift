# Bogo Drift

Juego web de drift en 3D (Three.js + Vite) con 7 autos y 2 pistas.

```bash
npm install
npm run dev
```

`npm run build` genera `dist/`, que se puede subir a cualquier hosting estático. `npm test` prueba la física, el puntaje y las colisiones.

## Controles

| Tecla | Acción |
| --- | --- |
| W / ↑ | Acelerar |
| S / ↓ | Frenar y reversa |
| A D / ← → | Doblar |
| Espacio | Freno de mano (inicia el drift) |
| R / C / M | Volver a la pista / cámara / silenciar |
| Esc | Pausa |

También funciona con mando y en pantalla táctil.

## Puntaje (`src/score.js`)

- Cuenta mientras el auto va de lado a más de 11° y 23 km/h sobre la pista. Suma más con más ángulo y velocidad.
- El multiplicador sube con el tiempo del drift y con cada cambio de lado, hasta x10. Pasar la cola pegada al muro da x1.5.
- Al enderezar (0.75 s de tolerancia para enlazar), chocar, trompear o salirse, el contador se detiene y entrega los puntos. El siguiente drift empieza de cero.

Los autos se ajustan en `src/data.js` y el manejo en `src/physics.js`.

## Modelos

`public/` tiene versiones optimizadas; los GLB originales no están en el repo. Se regeneran con `tools/build-cars.sh <carpeta>` y `tools/prep-track.mjs`.

Son de sus autores en Sketchfab (lista completa con licencias en `src/data.js` y en Créditos dentro del juego). **Mona Lisa S15, Supra Itasha y Cougar Circuit son de uso no comercial (CC BY-NC / BY-NC-SA).**

## Publicar en GitHub Pages

1. En GitHub: **Settings → Pages → Source: GitHub Actions** (una sola vez).
2. En **Actions → Publicar en GitHub Pages**, pulsa **Run workflow**. Después se publica solo con cada push a la rama principal.
