import LINES from './lines.js';

// power: aceleración motriz máx (m/s²) · grip: agarre lateral (g) · steer: ángulo de dirección (rad)
// slide: cuánto suelta la cola con gas (0-1) · turn: agilidad en guiñada
export const CARS = [
  { id: 'monalisa', name: 'Silvia S15 Mona Lisa', kind: 'Nissan', power: 9.6, top: 60, grip: 1.3, steer: 0.62, slide: 0.56, turn: 1.0, author: 'Ddiaz Design', license: 'CC BY-NC-SA 4.0', url: 'https://sketchfab.com/3d-models/mona-lisa-2001-c-west-silvia-s15-tokyo-drift-d245775196204c3393bd368773c0ce12' },
  { id: 'ae86', name: 'AE86 Drift Missile', kind: 'Toyota', power: 8.2, top: 52, grip: 1.2, steer: 0.68, slide: 0.55, turn: 1.18, author: 'DRIVER-FIRE', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/falken-ae86-drift-missile-ab4472a3c2f943018290b2fe01a60f6d' },
  { id: 'jzx100', name: 'Mark II JZX100', kind: 'Toyota', power: 10.2, top: 64, grip: 1.32, steer: 0.6, slide: 0.6, turn: 0.9, author: 'Mona x Supercars', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/toyota-mark-ii-jzx100-drift-45176517482749688ebbac38f2322ec3' },
  { id: 's15', name: 'Silvia S15 Street', kind: 'Nissan', power: 9.2, top: 58, grip: 1.28, steer: 0.64, slide: 0.54, turn: 1.06, author: 'autoNgraphic', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/nissan-s15-drift-free-18348c1698f74d9db1497a791bd21a2f' },
  { id: 'supra', name: 'Supra Itasha', kind: 'Toyota', power: 10.8, top: 67, grip: 1.36, steer: 0.58, slide: 0.61, turn: 0.92, author: 'Mateusz Woliński', license: 'CC BY-NC 4.0', url: 'https://sketchfab.com/3d-models/toyota-supra-16ab211659114ad1bf45095a67c0d325' },
  { id: 'supra_tuned', name: 'Supra Widebody', kind: 'Toyota', power: 11.4, top: 68, grip: 1.4, steer: 0.6, slide: 0.63, turn: 0.9, author: 'DRIVER-FIRE', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/drift-tuned-toyota-supra-f641f2eab21146428f182fee06e200f6' },
  { id: 'supra_ff', name: 'Supra MK4 Naranja', kind: 'Toyota', power: 11, top: 70, grip: 1.36, steer: 0.56, slide: 0.58, turn: 0.94, author: 'sudhakar2378', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/toyota-supra-mk4-free-fast-and-furious-172e4b0b890a463e80e4dc483fffe7a6' },
  { id: 'r34', name: 'Skyline GT-R R34', kind: 'Nissan', power: 11.6, top: 70, grip: 1.42, steer: 0.57, slide: 0.58, turn: 0.9, author: 'Lexyc16', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c' },
  { id: 'rx7', name: 'RX-7 FD', kind: 'Mazda', power: 10.4, top: 66, grip: 1.36, steer: 0.63, slide: 0.58, turn: 1.08, author: 'Lexyc16', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/mazda-rx-7-fd-d35ff630df614771b82e7b2f59035b1e' },
  { id: 'fc', name: 'RX-7 FC', kind: 'Mazda', power: 9.0, top: 58, grip: 1.28, steer: 0.65, slide: 0.56, turn: 1.1, author: 'Lexyc16', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/mazda-rx-7-fc-8ac0df459f514950ab83ac37109a06ab' },
  { id: 's14', name: 'Silvia S14', kind: 'Nissan', power: 9.4, top: 60, grip: 1.3, steer: 0.64, slide: 0.56, turn: 1.04, author: 'Lexyc16', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/nissan-200sx-silvia-s14-f2a917a924734a89a020e7f970e55e7c' },
  { id: 'p930', name: '911 Turbo 930', kind: 'Porsche', power: 10.9, top: 69, grip: 1.32, steer: 0.58, slide: 0.64, turn: 0.96, author: 'Lexyc16', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/porsche-911-930-turbo-1975-de1ffd344c41481892511f7fd332c136' },
  { id: 'nsx', name: 'NSX 1990', kind: 'Honda', power: 10.0, top: 68, grip: 1.38, steer: 0.6, slide: 0.55, turn: 1.05, author: 'Lexyc16', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/honda-nsx-1990-1cc15628a00a4739a6b6c01128927c8d' },
  { id: 'mx5', name: 'Miata MX-5', kind: 'Mazda', power: 8.0, top: 51, grip: 1.22, steer: 0.68, slide: 0.54, turn: 1.2, author: 'Lexyc16', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/mazda-miata-mx-5-na-d51fcd44b74f4daf8012c41e0400c041' },
  { id: 'civic', name: 'Civic Type R', kind: 'Honda', power: 8.5, top: 55, grip: 1.26, steer: 0.64, slide: 0.54, turn: 1.12, author: 'tiedtke', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/honda-civic-type-r-98-free-asset-b9604dd71c6546ec842702682019492a' },
  { id: 'wrx', name: 'Impreza WRX STi', kind: 'Subaru', power: 10.3, top: 63, grip: 1.4, steer: 0.6, slide: 0.55, turn: 0.98, author: 'Car2022', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/subaru-impreza-wrx-sti-gdb-0e51cd4c51274256b658ee4b423610cf' },
  { id: 'challenger', name: 'Challenger SRT', kind: 'Dodge', power: 11.8, top: 72, grip: 1.3, steer: 0.55, slide: 0.64, turn: 0.82, author: 'Lambo_SC04', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/free-dodge-challenger-srt-38a1fd572beb433fa2d26d8c1070c8fa' },
  { id: 'cedric', name: 'Cedric VIP', kind: 'Nissan', power: 9.1, top: 60, grip: 1.24, steer: 0.6, slide: 0.6, turn: 0.84, author: 'Car2022', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/nissan-cedric-brougham-hy33-47a007c39a014211bbd38f60910608b0' },
];

// line: eje de la pista en celdas del mapa físico (0.5 m), en el sentido de marcha
export const TRACKS = [
  {
    id: 'cougar', baked: true, name: 'Cougar Circuit', place: 'Bosque de montaña', author: 'HRacing', license: 'CC BY-NC 4.0', url: 'https://sketchfab.com/3d-models/cougar-circuit-drift-track-bea48880c8084560916dfd36f8a0f82e',
    sky: ['#5a92c0', '#e4e6dc', '#a09c80'], sun: [0.45, 0.75, -0.35], sunColor: '#fff0d8', sunPower: 2.9, ambient: 2.6, fog: [140, 620], smoke: '#eef0f0',
    line: [[210, 583], [330, 583], [440, 588], [495, 632], [492, 700], [474, 765], [505, 845], [580, 874], [645, 848], [688, 750], [740, 640], [815, 520], [853, 420], [830, 350], [775, 345], [737, 400], [728, 490], [690, 565], [625, 590], [565, 545], [470, 465], [405, 400], [378, 335], [345, 322], [320, 355], [355, 415], [368, 475], [310, 538], [215, 527], [153, 545], [155, 575]],
  },
  {
    id: 'uluru', name: 'Drift Clash Uluru', place: 'Desierto australiano', author: 'amogusstrikesback2', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/drift-clash-uluru-aa618de0d366497f89f8ee8fa9dd392c',
    sky: ['#3f8fc4', '#ffd9a6', '#e08a50'], sun: [-0.55, 0.62, 0.4], sunColor: '#ffe2b8', sunPower: 3.0, ambient: 1.25, fog: [350, 1500], smoke: '#fff4e6',
    line: [[726, 388], [780, 440], [826, 498], [818, 548], [770, 562], [711, 545], [646, 518], [581, 550], [506, 585], [456, 560], [461, 500], [511, 465], [601, 445], [636, 410], [601, 392], [521, 415], [431, 438], [356, 410], [303, 440], [281, 510], [251, 570], [201, 588], [146, 560], [153, 500], [188, 420], [191, 340], [251, 280], [311, 293], [366, 325], [401, 290], [431, 210], [456, 150], [491, 138], [531, 165], [521, 220], [476, 290], [481, 328], [506, 341], [551, 325], [601, 299], [651, 318]],
  },
  {
    id: 'sakura', name: 'Monte Sakura', place: 'Montaña con cerezos', author: 'Bogo Drift', own: true,
    sky: ['#4f9bd6', '#f6dfe4', '#8f9a6e'], sun: [0.5, 0.66, 0.42], sunColor: '#fff0dc', sunPower: 2.7, ambient: 1.35, fog: [220, 1100], smoke: '#fbf6f6',
    line: LINES.sakura,
  },
  {
    id: 'puerto', name: 'Puerto Industrial', place: 'Muelle de contenedores', author: 'Bogo Drift', own: true,
    sky: ['#5e8fb5', '#dfe3df', '#8c8d88'], sun: [-0.5, 0.6, 0.5], sunColor: '#fff2de', sunPower: 2.6, ambient: 1.3, fog: [220, 1000], smoke: '#f1f2f2',
    line: LINES.puerto,
  },
];
