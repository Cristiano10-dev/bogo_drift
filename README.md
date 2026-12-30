# Bogo Drift

Juego web de drift en 3D (Three.js + Vite) con 37 autos y 8 pistas.

```bash
npm install
npm run dev
```

`npm run build` genera `dist/`, que se puede subir a cualquier hosting estático. `npm test` prueba la física, el puntaje y las colisiones.



## Estaciones «Tinto y Tanque»

En Libre hay de 4 a 6 por ciudad (`src/estaciones.js`, y su modelo en `src/tanque.js`). Atiende el avatar del creador (`src/avatar.js`), que camina hasta el auto con la manguera. Al detenerse en un puesto regalan turbo y drift x2, y desde ahí se puede apoyar el juego en [Ko-fi](https://ko-fi.com/bogodrift). Apoyar no da ventajas. El mismo enlace está en los menús y en los resultados de Historia y Carrera.

## Rendimiento con varios jugadores

En la ciudad, los demás pilotos usan un modelo liviano (`public/lite`, unos 11.000 triángulos y 6 dibujos, frente a 85.000 y 46 del completo). Se generan con `node tools/make-lite.mjs [id …]`: hazlo cada vez que agregues o cambies un auto. Los estados repetidos por varios relevos se descartan sin interpretarlos y el retraso de cada rival se adapta a su conexión (`src/net.js`).

## Chat en línea

`Enter` o el botón de mensaje. En la ciudad lo ve toda la ciudad; en una sala privada, sólo la sala. Las reglas están en `src/chat.js`: tapa insultos, enlaces, correos y teléfonos, limita la frecuencia y permite silenciar a alguien o apagar el chat. Cada mensaje se ve 30 segundos y queda 30 minutos en el historial al abrir el chat; ese historial se guarda sólo en el navegador de cada quien, y va aparte por ciudad. A quien llega, cada piloto conectado le pasa lo que él mismo escribió ahí; lo de quienes ya se fueron no se recupera. En la ciudad pasan por relevos MQTT públicos, así que no son privados.

## Vallas

Nueve por ciudad y cinco por carretera recuerdan que en la gasolinera se puede donar. Los lugares están en `src/vallas.js` y los avisos en `src/letrero.js` (lista `AVISOS`).

## Fluidez

- El plano de cada ciudad se guarda calculado en `public/planos` (lo escribe `tools/make-city.mjs`), porque armarlo toma más de un segundo. En carretera, la ciudad de destino se prepara por partes para no interrumpir.
- La calidad se ajusta sola por escalones (`World.adapt`): primero suelta efectos y después resolución, sin subir y bajar en bucle. Recuerda el escalón del equipo.
- Para medir, abre la página con `#fps` al final: muestra cuadros por segundo, el peor cuadro, tirones, resolución y tarjeta gráfica.

## Subidas a los miradores

Cada ciudad tiene un recorrido y una ambientación propios. El trazado está en `src/cities/*.js` (`hill`) y lo que se ve a la orilla, en `tools/veras.mjs`:

- **La Calera (Bogo)**: horquillas entre frailejones, vacas y puestos de arepas.
- **Las Palmas (Medellín)**: curvas entre cultivos de flores, silletas y chivas.
- **Cristo Rey (Cali)**: zigzag que se cierra hacia la cima, con caña, salsa y pasacalles.
- **Hakone (Tokio)**: paso de montaña con túneles de torii, cerezos y bambú.
- **Mulholland (Los Ángeles)**: curvas largas con palmeras, vallas de cine y casas con piscina.
- **Jebel Jais (Dubái)**: espiral que envuelve el cerro, con caravanas y arcos dorados.

## Retos del día y legendarios

Hay tres turnos según el reloj de cada equipo: mañana (5 a. m.), tarde (12 m.) y noche (6 p. m.). Cada uno tiene tres metas y sortea uno de los 12 autos con `leg` en `src/data.js`; el sorteo sale del número del turno, así que es el mismo para todos. Repetir un auto lo mejora hasta nivel III. Los puntos, metas y duelos dan experiencia: el nivel abre humos, neones y títulos. Las reglas están en `src/retos.js` y el neón en `src/neon.js`. El progreso se guarda sólo en el navegador.

## Celular

`src/entrada.js` detecta un celular y mete el juego en un marco (`src/marco.js`) que siempre queda en horizontal: si el navegador está en vertical, por rotación bloqueada o porque se ladeó mucho, el marco se gira. En Android además pide pantalla completa y fija la orientación. En Manejo se elige entre botones y ladear (`src/ladeo.js`, con el sensor de orientación). Computadores y tabletas arrancan directo.

En toda la pantalla, también debajo de la cámara: Android lo hace con un toque; en iPhone hay que agregarlo a la pantalla de inicio (instructivo en `src/marco.js`). Como el iPhone guarda aparte los datos de esa app, el progreso viaja en `?p=` (`src/pase.js`) y se recibe una sola vez.

## Zonas de drift

Cinco por ciudad: cuatro calles y la subida al mirador. Se cruzan de punta a punta; los objetos x2 y x3 no cuentan y un choque pierde el drift en curso. Los tramos están en `AT` de `src/zonas.js` (las marcas van en ese orden: agregar siempre al final) y el dibujo en `src/pintazonas.js`. Las tablas viajan como el ranking: cada piloto deja su fila en los relevos públicos y se combinan quedándose con la mayor, así que no son a prueba de trampas.

## Dona y sal en el juego

Quien apoya en Ko-fi puede quedarse a vivir en una ciudad con su nombre encima. En el menú, «Dona y sal en el juego» arma el personaje y copia un código como `BOGO-cali-3-5-1-Ana`, que se pega en el mensaje de la donación. Para publicarlo, revisa el nombre y agrega el código en `public/donantes.txt`, una línea por persona. La lógica está en `src/donantes.js`.

## Modo historia

Seis años después de que Nico, tu hermano, subiera al Monte Sakura y no volviera, Don Chucho te entrega su Miata. Cada jefe vencido cuenta un pedazo de esa noche. Las escenas, la cámara y la radio están en `src/scenes.js`; el guion, en `tools/voces/guion.mjs`.

Se empieza con un solo auto y sin plata. Son 5 capítulos con 3 carreras y un jefe cada uno. Sólo ganar paga: el premio más un bono de hasta el 40 % por derrapar; repetir una carrera ganada paga la mitad. Los 59 autos están clasificados de D a S según su rendimiento, y vencer al jefe de cada capítulo abre la clase siguiente en el concesionario. Reglas, premios y rivales: `src/story.js`. La partida se guarda en el navegador y no cambia los autos de los demás modos.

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

## Modos y ayudas

- **Libre** es **Bogo**, una ciudad abierta inspirada en Bogotá: siempre en línea, con un auto al azar en cada entrada (o el que elijas en el menú) y punto de encuentro en la Plaza de Bolívar. Tiene tres edificios a los que se sube por rampas (parqueadero, centro comercial y una obra con salto desde la azotea), parques, plaza de toros y La Candelaria.
  - **Vía a La Calera**: ascenso de 1,4 km con curvas de herradura hasta el mirador (`src/calera.js`). Se entra por la Avenida Circunvalar.
  - **Duelos**: cerca de otro piloto, `E` lo reta y `Q` rechaza o abandona. Gana quien llegue primero a la meta y el resultado se anuncia a toda la ciudad (`src/duel.js`).
  - **Mapa**: `M` (o tocar el minimapa) abre el plano con el nombre de cada lugar (`src/chart.js`). Al elegir uno se traza la ruta por las calles, las rampas o La Calera (`src/nav.js`) y se marca con flechas en el piso.
  - **Ranking de duelos** (`T`): no hay servidor propio. Cada equipo guarda una copia, las copias se combinan al encontrarse y cada piloto deja su fila (apodo, ganados y perdidos) retenida en los relevos MQTT públicos (`src/ranking.js`). Es para jugar entre amigos: esos relevos pueden borrar datos y nadie verifica los resultados.
  - **Ítems**: drift x2 (60 s), drift x3 (25 s), turbo, escudo y puntos (`src/items.js`).
  - **Bogo** se rehízo con avenidas curvas, seis glorietas, seis puentes y dos orejas, y es cuatro veces más grande. El trazado está en `src/cities/bogo.js` y el motor de vías en `src/vias.js`.
  - **Medellín** (río curvo con puentes, metro elevado, arcos de Punto Cero) y **Tokio** (autopista elevada Shuto C1 en anillo con tres salidas, cruce de Shibuya) también son de avenidas curvas.
  - **Cali** (`src/cities/cali.js`): río Cali y Cauca, La Ermita, el Gato del Río, Torre de Cali, San Antonio, Siloé con su cable, Juanchito y la subida a Cristo Rey. El sur queda hacia arriba del mapa. Se llega desde Bogo por La Línea y desde Medellín por la Autopista del Café.
  - **Los Ángeles** (Cuatro Niveles, río de concreto, pista de Long Beach y Mulholland Drive) y **Dubái** (Sheikh Zayed, El Marco, dunas y Jebel Jais) usan el mismo motor.
  - **Medellín y Tokio**: en cada salida el juego pregunta si quieres viajar y, si aceptas, se maneja por una carretera hasta la otra ciudad.
  - **Público** en calles, tribunas, curvas y ventanas (`src/crowd.js`) y **repeticiones** tras un choque fuerte o un drift de más de 8.000 puntos (`src/replay.js`; se apagan en Ayuda de drift).
  - **Física del público** (`src/ragdoll.js`): cuerpos articulados con músculos que buscan el equilibrio, se protegen al caer, ruedan, se levantan y vuelven a su puesto. Hasta 10 a la vez (4 en calidad Básica).
  - **Imagen** (`src/post.js`, `src/mats.js`, `src/paint.js`, `src/trees.js`, `src/air.js`): ruido procedural, mapas de relieve y aspereza, cielo HDRI, reflejo planar en piso mojado, luz volumétrica, resplandor, desenfoque de movimiento, partículas y color de cine. Se elige Alta, Media o Básica en Ayuda de drift.
  - **Rendimiento** (`src/cull.js`): la ciudad se parte en zonas y sólo se dibuja lo que entra en la cámara y no queda detrás de un edificio; los materiales cerrados omiten sus caras internas. En los puntos medidos de Bogotá y Tokio quitó entre 77 y 85 % de los triángulos.
  - **Texturas fotográficas** (`public/tex`): asfalto, ladrillo y teja de [Poly Haven](https://polyhaven.com), y revoque, concreto, pasto y arena de [ambientCG](https://ambientcg.com). Todas CC0.
  - **Personas** (`public/gente`, `src/people.js`): *Casual People*, de [vinish.dev](https://vinish.dev/free-3d-models/), CC BY 4.0, adaptadas con `tools/make-people.mjs`.
  - Cielos: [Poly Haven](https://polyhaven.com), CC0 (*Blouberg Sunrise 2*, *Venice Sunset* y *Moonless Golf*), recortados con `tools/make-sky.mjs`.
  - Los planos están en `src/cities`: de ahí salen la física por niveles (`src/city.js`) y los modelos (`node tools/make-city.mjs bogo|medellin|tokio|losangeles|dubai|andes|mar|desierto`). Si cambias un plano, vuelve a generar su GLB.
  - La ciudad no tiene anfitrión: todos publican apodo, auto y posición en los relevos MQTT públicos de `src/relay.js`. Sin relevo se puede manejar solo y el juego reintenta la conexión.
  - Solo en Libre los autos chocan entre sí (`touch` en `src/race.js`): cada equipo mueve solo el suyo. Al aparecer hay 2,5 s en que se atraviesan, con el nombre atenuado.
- **Cámaras** (`C`): cerca, lejos, capó y cinematográfica, que cambia de plano sola (`src/cine.js`).
- **90 segundos** y **Carrera** a 3 vueltas contra 3 rivales (o contra tus amigos en línea). `src/race.js`.
- **Ayuda de drift**: asistida, ajustable (contravolante, control del ángulo y conservar velocidad, de 0 a 100 %) o manual.
- **Ambiente**: día, atardecer o noche con faros.

## Multijugador

**Jugar en línea → Crear sala** da un código de 5 letras y un enlace para invitar (máximo 4 jugadores). Quien crea la sala elige pista y modo e inicia la partida; si se va, la sala se cierra. Los autos rivales no chocan entre sí.

Primero intenta conexión directa entre navegadores (WebRTC, `src/net.js`; PeerJS sólo los presenta). Si en unos segundos no abre, pasa los datos por un relevo MQTT público de prueba (`src/relay.js`), con algo más de retraso. Son servicios gratuitos sin garantía; para usar los tuyos, compila con `VITE_PEER=host:puerto` y `VITE_RELAY=wss://servidor/mqtt`.

## Modelos

`public/` tiene versiones optimizadas; los GLB originales no están en el repo. Se regeneran con `tools/build-cars.sh <carpeta>` y `tools/prep-track.mjs`.

Monte Sakura y Puerto Industrial son originales y se generan con `node tools/make-tracks.mjs`. Paso Nevado, Circuito Ciudad, Cañón Rocoso y Bosque Ruudskogen vienen de TORCS, con Licencia Arte Libre (`public/tracks/LICENCIAS.md`).

El resto son de sus autores en Sketchfab (lista completa con licencias en `src/data.js` y en Créditos dentro del juego). **Mona Lisa S15, Supra Itasha y Cougar Circuit son de uso no comercial (CC BY-NC / BY-NC-SA).**

## Publicar

El juego está en Vercel (https://bogo-drift.vercel.app), que se actualiza con cada push a la rama principal. El flujo de GitHub Pages sólo corre a mano desde Actions.

Skyline R34, RX-7 FD, RX-7 FC, Silvia S14, 911 Turbo, NSX, MX-5, Civic, Impreza, Challenger y Cedric (todos CC BY 4.0) se tomaron de las versiones ya adaptadas en [shahidfoy/TheOpenSpace](https://github.com/shahidfoy/TheOpenSpace) (`public/cars`) y se volvieron a optimizar con `tools/prep-car.mjs`. Las marcas y nombres pertenecen a sus fabricantes; el juego no tiene relación con ellos.

Los 22 autos agregados después (Chaser, R33, Evolution III y X, GR Supra, R35 Nismo, M3 G80, Camaro ZL1, Aventador y otros) son CC BY 4.0, salvo el Datsun 240K y el 911 Carrera 4S, que son CC BY-SA 4.0: sus versiones adaptadas en `public/models` conservan esa misma licencia.

Los BMW, el Lancer Evolution VI, el 911 RWB, el Camaro, el Mustang, el Charger, el F40, el Corvette, el R34 Bayside y el Datsun 100A son CC BY 4.0. Autor y enlace de cada uno están en `src/data.js` y en Créditos.
