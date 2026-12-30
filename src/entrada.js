// En celulares el juego va dentro de un marco que siempre queda en horizontal (src/marco.js); en lo demás arranca directo
import { esCelular } from './ladeo.js';
if (esCelular() && self === top) import('./marco.js').then((m) => m.enmarca()); else import('./main.js');
