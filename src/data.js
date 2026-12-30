import LINES from './lines.js';

// La salida va unos 40 m antes de la meta original, lejos de sus torres
const back = (l) => [...l.slice(-3), ...l.slice(0, -3)];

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
  { id: 'e30', name: 'M3 E30', kind: 'BMW', power: 9.0, top: 59, grip: 1.3, steer: 0.65, slide: 0.56, turn: 1.12, author: 'Martin Trafas', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422' },
  { id: 'e30s', name: 'M3 E30 con bici', kind: 'BMW', power: 8.8, top: 57, grip: 1.26, steer: 0.65, slide: 0.57, turn: 1.08, author: 'Myedsu', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-m3-coupe-e30-stance-style-e622086e10a947739c3de39c51abacb2' },
  { id: 'e36s', name: 'Serie 3 E36', kind: 'BMW', power: 9.6, top: 61, grip: 1.31, steer: 0.65, slide: 0.57, turn: 1.05, author: 'Black Snow', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-3-series-e36-street-13d0a12ecda04317b96ce1e618300412' },
  { id: 'e34', name: 'Serie 5 E34', kind: 'BMW', power: 9.2, top: 62, grip: 1.28, steer: 0.61, slide: 0.58, turn: 0.92, author: 'Myedsu', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-e34-stance-style-ffe1a3a1bcb34e0bb80f1aa41c9edb46' },
  { id: 'e39', name: 'M5 E39', kind: 'BMW', power: 10.3, top: 67, grip: 1.33, steer: 0.6, slide: 0.58, turn: 0.92, author: 'Black Snow', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-e39-free-531a5a93da5d493d9918eb36f011c20d' },
  { id: 'e92', name: 'M3 E92', kind: 'BMW', power: 10.6, top: 68, grip: 1.38, steer: 0.61, slide: 0.57, turn: 0.99, author: 'Black Snow', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-m3-e92-stance-c35a14d811b042d792a6da69381f7f80' },
  { id: 'f22', name: 'F22 Eurofighter', kind: 'BMW', power: 11.0, top: 66, grip: 1.41, steer: 0.65, slide: 0.6, turn: 1.06, author: 'autoNgraphic', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-f22-eurofighter-free-d4ffe0df9066481fa028eb1e1348c4b0' },
  { id: 'm4', name: 'M4 F82', kind: 'BMW', power: 11.0, top: 69, grip: 1.4, steer: 0.6, slide: 0.59, turn: 0.97, author: 'Black Snow', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-m4-f82-8e87379f40fd40dcac0a751e22c1a188' },
  { id: 'g82', name: 'M4 G82 Adro', kind: 'BMW', power: 11.5, top: 71, grip: 1.42, steer: 0.59, slide: 0.6, turn: 0.95, author: 'vecarz', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-g82-m4-with-adro-kit-2022-wwwvecarzcom-bdea1df6c22e4efd9b01a52034789fd7' },
  { id: 'm4csl', name: 'M4 CSL', kind: 'BMW', power: 11.7, top: 72, grip: 1.44, steer: 0.59, slide: 0.58, turn: 0.97, author: 'Black Snow', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-m4-csl-2023-26d05968e63b4fc28205cbb9abb0ea41' },
  { id: 'evo6', name: 'Lancer Evolution VI', kind: 'Mitsubishi', power: 10.2, top: 63, grip: 1.41, steer: 0.61, slide: 0.54, turn: 1.02, author: 'vecarz', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/c3d5dcd8ff724bc88c46760d92fc5188' },
  { id: 'rwb', name: '911 RWB', kind: 'Porsche', power: 11.2, top: 69, grip: 1.43, steer: 0.59, slide: 0.62, turn: 0.99, author: 'autoNgraphic', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/porsche-911-rauh-welt-free-0e1f5e1c0ddc4c3f88b8484461146a79' },
  { id: 'camaro', name: 'Camaro Pro Touring', kind: 'Chevrolet', power: 11.0, top: 67, grip: 1.29, steer: 0.57, slide: 0.63, turn: 0.86, author: 'everhard', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/1970-chevrolet-camaro-pro-touring-dfad2dbf7db0401bb4cad60f657ff765' },
  { id: 'gt500', name: 'Mustang Shelby GT500', kind: 'Ford', power: 11.9, top: 72, grip: 1.33, steer: 0.57, slide: 0.64, turn: 0.87, author: 'Jiaxing', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/ford-mustang-shelby-gt500-0eaa7a16796540f29461ddae05ecdeb3' },
  { id: 'charger', name: 'Ice Charger', kind: 'Dodge', power: 12.0, top: 71, grip: 1.27, steer: 0.55, slide: 0.65, turn: 0.8, author: 'kevin (ケビン)', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/ff-8-dominic-torettos-ice-dodge-charger-ffb8bead6c2642bbbd02a71b0b19e5b9' },
  { id: 'f40', name: 'F40', kind: 'Ferrari', power: 11.6, top: 73, grip: 1.4, steer: 0.58, slide: 0.6, turn: 1.0, author: 'Black Snow', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/ferrari-f40-52a66c41cfcd4f999fb1b1c49bf24d70' },
  { id: 'c8', name: 'Corvette C8', kind: 'Chevrolet', power: 11.6, top: 73, grip: 1.43, steer: 0.58, slide: 0.58, turn: 0.98, author: 'Hari Prasath R', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/2019-chevrolet-corvette-c8-stingray-790c40ccff6843eab0b7b4bd18421ff8' },
  { id: 'r34v', name: 'Skyline R34 Bayside', kind: 'Nissan', power: 11.7, top: 70, grip: 1.42, steer: 0.58, slide: 0.57, turn: 0.91, author: 'vecarz', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/nissan-skyline-r34-gtr-2002-wwwvecarzcom-03907515f2e24316b6fefa3ebdd4dd0a' },
  { id: 'satsuma', name: 'Datsun 100A', kind: 'Datsun', power: 7.9, top: 48, grip: 1.2, steer: 0.69, slide: 0.55, turn: 1.22, author: 'Viewman', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/satsuma-gt-datsun-100a-23c95378004c464a82d277df05149ba2' },
  { id: 'chaser', name: 'Chaser Tourer V', kind: 'Toyota', power: 10.0, top: 63, grip: 1.3, steer: 0.62, slide: 0.6, turn: 0.94, author: 'GT Cars: Hyperspeed', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/toyota-chaser-tourer-v-jzx100-d52227ff4f034942a86dfcefe44deeac' },
  { id: 'r33', name: 'Skyline GT-R R33', kind: 'Nissan', power: 11.4, top: 69, grip: 1.41, steer: 0.57, slide: 0.57, turn: 0.9, author: 'Black Snow', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/nissan-skyline-gtr-r33-6df98cc48f5a4c3192950e5a91e74b96' },
  { id: 'evo3', name: 'Lancer Evolution III', kind: 'Mitsubishi', power: 10.0, top: 60, grip: 1.36, steer: 0.61, slide: 0.55, turn: 1.04, author: 'Galaxy Car Showroom', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/1995-mitsubishi-lancer-evolution-iii-gsr-ce9a-ac914add30d64e82a716593ee63409e4' },
  { id: 'evox', name: 'Lancer Evolution X', kind: 'Mitsubishi', power: 10.8, top: 65, grip: 1.42, steer: 0.59, slide: 0.54, turn: 0.98, author: 'WARENTERTAINMENT™', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/mitsubishi-lancer-evo-x-2016-eb89c5c72d9044a9ace3a2ace39a0ad4' },
  { id: 'eclipse', name: 'Eclipse GS-T', kind: 'Mitsubishi', power: 9.4, top: 61, grip: 1.27, steer: 0.61, slide: 0.55, turn: 1.0, author: 'BadKarma™', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/mitsubishi-eclipse-343d8325eb4c438c8ee9397833846f6d' },
  { id: 'a90p', name: 'GR Supra Pandem', kind: 'Toyota', power: 12.0, top: 71, grip: 1.42, steer: 0.62, slide: 0.62, turn: 1.0, author: 'My Car Collection', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/2023-toyota-gr-supra-rz-db42-pandem-kit-1fa7b2dc48f340878d9e5aaf1000971d' },
  { id: 'a90', name: 'GR Supra', kind: 'Toyota', power: 11.6, top: 71, grip: 1.4, steer: 0.59, slide: 0.59, turn: 0.99, author: 'thelightning', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/toyota-gr-supra-9231f2d5e71a43dd87603dc0b339d99d' },
  { id: 'r35n', name: 'GT-R R35 Nismo', kind: 'Nissan', power: 12.8, top: 76, grip: 1.48, steer: 0.55, slide: 0.54, turn: 0.88, author: 'Jean-llace cars™', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/nissan-skyline-r35-gtr-nismo-free-b2f9f4aa2c7b4cd9a71471641a2dcace' },
  { id: 'datsun240k', name: 'Datsun 240K GT', kind: 'Nissan', power: 8.4, top: 55, grip: 1.18, steer: 0.66, slide: 0.6, turn: 1.08, author: 'Karol Miklas', license: 'CC BY-SA 4.0', url: 'https://sketchfab.com/3d-models/free-1972-datsun-240k-gt-b2303a552b444e5b8637fdf5169b41cb' },
  { id: 'civicr', name: 'Civic Type R FL5', kind: 'Honda', power: 9.8, top: 66, grip: 1.36, steer: 0.58, slide: 0.5, turn: 1.02, author: 'tonielpro520', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/2023-honda-civic-type-r-fe669d5461cd400a83c1393a9e1eef59' },
  { id: 'civic22', name: 'Civic FE', kind: 'Honda', power: 8.2, top: 58, grip: 1.26, steer: 0.58, slide: 0.5, turn: 1.02, author: 'Ricy', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/honda-civic-2022-free-download-d5ca29a5d2f341b691118ffb5560b19b' },
  { id: 'g80', name: 'M3 Competition G80', kind: 'BMW', power: 11.7, top: 71, grip: 1.42, steer: 0.58, slide: 0.6, turn: 0.93, author: 'DisneyCars', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/2021-bmw-m3-competition-g80-a9027a26b7ee4da4b564d939b6c27559' },
  { id: 'm4comp', name: 'M4 M Performance', kind: 'BMW', power: 11.9, top: 72, grip: 1.43, steer: 0.58, slide: 0.61, turn: 0.95, author: 'SRT Performance', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-m4-competition-m-package-5c0a2dafb1ad408d9fc9eeef9aee531b' },
  { id: 'm340', name: 'M340i', kind: 'BMW', power: 10.6, top: 68, grip: 1.36, steer: 0.58, slide: 0.57, turn: 0.95, author: 'carmodifier', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/bmw-m340i-74c378c8329e44b28b752e1bf530b1af' },
  { id: 'boss302', name: 'Mustang Boss 302', kind: 'Ford', power: 10.2, top: 62, grip: 1.2, steer: 0.62, slide: 0.65, turn: 0.92, author: 'AdamRichard', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/ford-mustang-boss-302-a878dabc56c2482e9fe8edeb29eb9381' },
  { id: 'mustang', name: 'Mustang GT 1968', kind: 'Ford', power: 9.9, top: 61, grip: 1.18, steer: 0.62, slide: 0.65, turn: 0.93, author: 'BadKarma™', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/ford-mustang-gt-20a2a4d43bb74bd386ca920d327bae05' },
  { id: 'zl1', name: 'Camaro ZL1 1LE', kind: 'Chevrolet', power: 12.4, top: 73, grip: 1.44, steer: 0.57, slide: 0.62, turn: 0.9, author: 'booth4684', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/chevrolet-camaro-zl1-1le-958fedaf07134d0fa13ca52136c4644b' },
  { id: 'camaross', name: 'Camaro SS', kind: 'Chevrolet', power: 11.4, top: 70, grip: 1.36, steer: 0.57, slide: 0.62, turn: 0.9, author: 'JC_YTB', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/chevrolet-camaro-ss-6760772be27b429cb363be2a7759117a' },
  { id: 'chal70', name: 'Challenger R/T 1970', kind: 'Dodge', power: 10.6, top: 63, grip: 1.18, steer: 0.61, slide: 0.66, turn: 0.88, author: 'Artem P', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/dodge-challenger-1970-915d29c2e6af4ef8a48a93337835f3c8' },
  { id: 'c8w', name: 'Corvette C8 Vouno', kind: 'Chevrolet', power: 12.4, top: 76, grip: 1.47, steer: 0.57, slide: 0.57, turn: 0.96, author: 'Ddiaz Design', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/2021-chevrolet-corvette-c8-widebody-vouno-d2b8f2346be84292a248fb720cf42d04' },
  { id: 'c4s', name: '911 Carrera 4S', kind: 'Porsche', power: 11.4, top: 74, grip: 1.44, steer: 0.57, slide: 0.52, turn: 1.02, author: 'Karol Miklas', license: 'CC BY-SA 4.0', url: 'https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf' },
  { id: 'lp700', name: 'Aventador LP700', kind: 'Lamborghini', power: 13.0, top: 80, grip: 1.47, steer: 0.55, slide: 0.56, turn: 0.92, author: 'David_Holiday', license: 'CC BY 4.0', url: 'https://sketchfab.com/3d-models/lamborghini-aventador-lp700-67796ac0bfa54c5cbe34dffc9847264d' },
];

// line: eje de la pista en celdas del mapa físico (0.5 m), en el sentido de marcha
// Ciudades del modo libre y carreteras que las unen. Planos en src/cities; modelos con tools/make-city.mjs
const L = [[0, 0], [94, 0], [94, 96], [68, 96], [68, 49], [34, 49], [34, 96], [0, 96]].map(([x, z]) => [x * 2, z * 2]), city = (o) => ({ city: true, own: true, line: L, place: 'Ciudad abierta, siempre en línea', sun: [-.55, .62, .5], sunColor: '#fff0d8', sunPower: 2.5, ambient: 1.35, fog: [500, 3000], smoke: '#eeeff0', ...o });
export const CITIES = [
  city({ id: 'bogo', name: 'Bogo', sky: ['#3f78b8', '#a9c4dc', '#8f8b83'] }),
  city({ id: 'medellin', name: 'Medellín', sky: ['#2f7fcb', '#a8cbe2', '#8d8f78'], sunColor: '#ffeec4', sunPower: 2.8 }),
  city({ id: 'cali', name: 'Cali', sky: ['#2b84d6', '#bcd9ea', '#8f9a74'], sunColor: '#ffe7b0', sunPower: 3 }),
  city({ id: 'tokio', name: 'Tokio', amb: 'night', ambient: 2.1, sky: ['#6b8fb4', '#dfe3ea', '#83868e'] }),
  city({ id: 'losangeles', name: 'Los Ángeles', amb: 'sunset', sky: ['#3f86c4', '#dfe0d6', '#9a8f78'], sunColor: '#ffe9bd', sunPower: 2.8, fog: [480, 3000] }),
  city({ id: 'dubai', name: 'Dubái', sky: ['#4a93cf', '#eadfc8', '#b59a6c'], sunColor: '#fff0cf', sunPower: 3, fog: [450, 2900], smoke: '#f0e4cc' }),
  city({ id: 'andes', link: true, name: 'Autopista de los Andes', place: 'Entre Bogo y Medellín', sky: ['#2f78bd', '#c0d6e2', '#7f8a68'], fog: [520, 3000] }),
  city({ id: 'linea', glb: 'andes', link: true, name: 'Alto de La Línea', place: 'Entre Bogo y Cali', sky: ['#2f78bd', '#c0d6e2', '#7f8a68'], fog: [420, 2600] }),
  city({ id: 'valle', glb: 'andes', link: true, name: 'Autopista del Café', place: 'Entre Medellín y Cali', amb: 'sunset', sky: ['#2f78bd', '#d8dcc8', '#7f8a68'], fog: [520, 3000] }),
  city({ id: 'mar', link: true, name: 'Autopista del Pacífico', place: 'Entre Medellín y Tokio', amb: 'sunset', sky: ['#4a86bd', '#dbe7ee', '#5f7f8c'], fog: [400, 2200] }),
  city({ id: 'regreso', glb: 'mar', link: true, name: 'Autopista del Pacífico', place: 'Entre Tokio y Bogo', amb: 'sunset', sky: ['#4a86bd', '#dbe7ee', '#5f7f8c'], fog: [400, 2200] }),
  city({ id: 'pacifico', glb: 'mar', link: true, name: 'Puente del Pacífico', place: 'Entre Tokio y Los Ángeles', amb: 'sunset', sky: ['#4a86bd', '#dbe7ee', '#5f7f8c'], fog: [400, 2200] }),
  city({ id: 'oriente', glb: 'mar', link: true, name: 'Autopista del Océano', place: 'Entre Dubái y Bogo', amb: 'sunset', sky: ['#4a86bd', '#dbe7ee', '#5f7f8c'], fog: [400, 2200] }),
  city({ id: 'desierto', link: true, name: 'Ruta del Desierto', place: 'Entre Los Ángeles y Dubái', sky: ['#3f86c4', '#e8dcc6', '#b08a5a'], fog: [320, 2000], smoke: '#ead9b8' }),
];
export const CITY = CITIES[0];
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
  {
    id: 'nevado', name: 'Paso Nevado', place: 'Montaña con nieve y túnel', author: 'Danny Schellhammer y Andrew Sumner', license: 'Licencia Arte Libre', url: 'https://github.com/fmirus/torcs-1.3.7', laps: 1,
    sky: ['#6ea3cc', '#eef3f7', '#dfe7ee'], sun: [0.45, 0.6, 0.4], sunColor: '#fff6e8', sunPower: 1.9, ambient: 1.5, fog: [260, 1300], smoke: '#ffffff',
    line: back(LINES.nevado),
  },
  {
    id: 'ciudad', name: 'Circuito Ciudad', place: 'Calles y edificios', author: 'Andrew Sumner y Bernhard Wymann', license: 'Licencia Arte Libre', url: 'https://github.com/fmirus/torcs-1.3.7', laps: 1,
    sky: ['#4f93c9', '#d9e5ea', '#8a9a6a'], sun: [-0.4, 0.7, 0.45], sunColor: '#fff3e0', sunPower: 2.5, ambient: 1.4, fog: [320, 1700], smoke: '#f2f3f3',
    line: back(LINES.ciudad),
  },
  {
    id: 'canon', name: 'Cañón Rocoso', place: 'Valle entre rocas', author: 'Eric Espie y Bernhard Wymann', license: 'Licencia Arte Libre', url: 'https://github.com/fmirus/torcs-1.3.7', laps: 1,
    sky: ['#5d93c0', '#efe0c8', '#8d7f55'], sun: [0.5, 0.6, -0.4], sunColor: '#ffeccc', sunPower: 2.7, ambient: 1.35, fog: [260, 1300], smoke: '#f6f0e6',
    line: back(LINES.canon),
  },
  {
    id: 'bosque', name: 'Bosque Ruudskogen', place: 'Campo noruego', author: 'Tor Arne Hustvedt y Bernhard Wymann', license: 'Licencia Arte Libre', url: 'https://github.com/fmirus/torcs-1.3.7', laps: 1,
    sky: ['#5a97c4', '#dfe8e2', '#7f8a55'], sun: [-0.5, 0.62, -0.35], sunColor: '#fff1da', sunPower: 2.6, ambient: 1.4, fog: [280, 1500], smoke: '#f2f4f2',
    line: back(LINES.bosque),
  },
];
