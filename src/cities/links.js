// Carreteras entre ciudades: se maneja de una explanada a la otra y al llegar se carga la ciudad.
import { makeHill, hills } from '../hill.js';
import { builder } from '../plan.js';

const wave = (a, b) => (s, L) => a * Math.sin(Math.PI * 2 * s / L) ** 2 + b * Math.sin(Math.PI * s / L) ** 2;
const andes = makeHill({ half: 9.5, y: (s, L) => 20 + wave(20, 30)(s, L), natural: hills(24, 46), pads: [{ x: -22, z: 1, r: 26 }, { x: 1192, z: 690, r: 26 }], raw: [[0, 0], [60, -4], [130, 10], [200, 60], [230, 140], [200, 220], [130, 270], [100, 340], [140, 410], [230, 440], [330, 420], [400, 350], [480, 310], [570, 330], [620, 410], [600, 500], [540, 570], [530, 650], [590, 720], [690, 735], [780, 695], [860, 645], [960, 640], [1040, 680], [1110, 690], [1170, 690]] });
const mar = makeHill({ half: 10.5, sheer: true, y: (s, L) => 16 + 12 * Math.sin(Math.PI * s / L) ** 2, natural: () => 0, pads: [{ x: -24, z: 0, r: 28 }, { x: 1664, z: 20, r: 28 }], raw: [[0, 0], [90, 0], [190, 30], [280, 100], [390, 135], [500, 95], [590, 10], [700, -45], [820, -22], [900, 70], [990, 150], [1110, 160], [1210, 90], [1310, 20], [1430, 0], [1540, 18], [1640, 20]] });
const link = (id, glb, name, hill, a, b) => ({ id, glb, name, hill, link: 1, roads: [], ends: [a, b], hillName: name, viewName: name, plan: () => builder(7, []).P, portals: [], places: [], goals: [], zone: () => name });
export const LINKS = [link('andes', 'andes', 'Autopista de los Andes', andes, 'bogo', 'medellin'), link('mar', 'mar', 'Autopista del Pacífico', mar, 'medellin', 'tokio'), link('regreso', 'mar', 'Autopista del Pacífico', mar, 'tokio', 'bogo')];
