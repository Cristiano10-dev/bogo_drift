#!/bin/sh
# Regenera public/models/*.glb desde los GLB originales. Uso: tools/build-cars.sh carpeta_con_originales
set -e
run() { node --max-old-space-size=9000 "$(dirname "$0")/prep-car.mjs" "$SRC/$1.glb" "public/models/$1.glb" "$2"; }
SRC="$1"
run jzx100 '{"length":4.9,"fwd":-1}'
run supra_ff '{"length":4.55,"wheels":{"F":{"r":0.37,"y":0.38,"z":1.309,"x0":0.69,"x1":1.03},"R":{"r":0.37,"y":0.38,"z":-1.262,"x0":0.69,"x1":1.03}}}'
run monalisa '{"length":4.55}'
run supra '{"length":4.75}'
run s15 '{"length":4.55,"fwd":-1,"tris":110000}'
run supra_tuned '{"length":4.75,"tris":130000}'
run ae86 '{"length":4.3,"tris":140000,"paint":[{"box":[[-1,0.68,0.72],[0.72,1.2,2.15]],"from":["color_0","color_9539985"],"to":"color_2829873"},{"box":[[-1,0.62,1.6],[0.68,1,2.3]],"from":["color_0","color_9539985"],"to":"color_2829873"},{"box":[[0.35,1.02,-0.65],[0.8,1.4,0.9]],"from":["color_0","color_9539985"],"to":"color_2829873"},{"box":[[0.52,0.25,-0.62],[0.95,1.3,1.05]],"from":["color_0","color_9539985"],"to":"color_2829873"}]}'
# Legendarios de los retos (Objaverse, por el código de cada url en src/data.js)
run one1 '{"length":4.5}'
run noire '{"length":4.9,"fwd":-1}'
run centenario '{"length":4.92}'
run svj '{"length":4.94}'
run sian '{"length":4.98}'
run p1gtr '{"length":4.6}'
run countach '{"length":4.2,"fwd":-1}'
run demon '{"length":5.02}'
run delta '{"length":3.9}'
run evo190 '{"length":4.53}'
run sx180 '{"length":4.5,"fwd":-1}'
run sl300 '{"length":4.52}'
