// Materiales realistas de las ciudades: asfalto con charcos, fachadas con cuartos detrás del vidrio, concreto, pasto, montaña y agua.
import * as THREE from 'three';
import { NOISE, PUDDLE } from './glsl.js';

// Valores comunes a todos: cambian con la hora y el lugar
export const shared = { wet: { value: 0 }, dry: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1e6, 1e6, 1, 1)) }, time: { value: 0 }, nightK: { value: 0 }, dayK: { value: 1 } };
// Fotografías de materiales (Poly Haven y ambientCG, CC0): color, relieve y color medio en lineal. Se usan en metros del mundo
const PH = {"asfalto": [0.1112, 0.1095, 0.0969], "muro": [0.6871, 0.661, 0.638], "concreto": [0.4902, 0.4902, 0.4902], "pasto": [0.1268, 0.1625, 0.0306], "arena": [0.3397, 0.2637, 0.1576], "ladrillo": [0.2819, 0.1385, 0.0837], "teja": [0.3147, 0.0848, 0.0234]};
let base = './', photos; export const loadPhotos = (url) => photos ??= (base = url, Promise.all(Object.keys(PH).flatMap((k) => ['c', 'n'].map((t) => new THREE.TextureLoader().loadAsync(`${url}tex/${k}_${t}.webp`).then((x) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (t === 'c') x.colorSpace = THREE.SRGBColorSpace; (photo[k] ??= {})[t] = x; })))).catch((e) => { photos = null; throw e; }));
const photo = {};
const PHOTO = `uniform sampler2D phC,phN;uniform vec3 phM;float phB=0.;const mat2 phR=mat2(.7986,.6018,-.6018,.7986);
vec3 phCol(vec2 p,float mixy){if(mixy<.5)return texture2D(phC,p).rgb/phM;phB=smoothstep(.36,.64,vn(p*.83+3.));return mix(texture2D(phC,p).rgb,texture2D(phC,phR*p*.83+vec2(.37,.61)).rgb,phB)/phM;}
vec3 phNor(vec3 n,vec2 p,float k,float mixy,vec3 T,vec3 B){vec2 t=texture2D(phN,p).xy*2.-1.;if(mixy>.5){vec2 u=texture2D(phN,phR*p*.83+vec2(.37,.61)).xy*2.-1.;t=mix(t,u*phR,phB);}return normalize(n+mat3(viewMatrix)*(T*t.x+B*t.y)*k);}
vec3 wallT(){return abs(vWn.y)>.6?vec3(1,0,0):normalize(vec3(vWn.z,0.,-vWn.x));}vec3 wallB(){return abs(vWn.y)>.6?vec3(0,0,1):vec3(0,1,0);}vec2 wallP(){return abs(vWn.y)>.6?vWp.xz:vec2(dot(vWp,wallT()),vWp.y);}
`;
const HEAD = `varying vec3 vWp,vWn;uniform float time,nightK,dayK;${NOISE}${PUDDLE}
vec3 bump(vec3 n,float h){vec3 x=dFdx(-vViewPosition),y=dFdy(-vViewPosition),a=cross(y,n),b=cross(n,x);float d=dot(x,a);return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b));}
uniform sampler2D grainN;
vec3 grainy(vec3 n,vec2 p,float k){vec3 w=vWn,T=abs(w.y)>.6?vec3(1,0,0):normalize(vec3(w.z,0.,-w.x)),B=abs(w.y)>.6?vec3(0,0,-1):vec3(0,1,0);vec2 t=(texture2D(grainN,p).xy*2.-1.)*k;return normalize(n+mat3(viewMatrix)*(T*t.x+B*t.y));}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
`;
// Mapas de relieve (normal map) calculados a partir de la imagen de cada material, y uno general de grano fino
function normalMap(w, h, H, k) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), o = x.createImageData(w, h), at = (i, j) => H[((j + h) % h) * w + (i + w) % w]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = (at(i + 1, j - 1) + 2 * at(i + 1, j) + at(i + 1, j + 1) - at(i - 1, j - 1) - 2 * at(i - 1, j) - at(i - 1, j + 1)) * k, dy = (at(i - 1, j + 1) + 2 * at(i, j + 1) + at(i + 1, j + 1) - at(i - 1, j - 1) - 2 * at(i, j - 1) - at(i + 1, j - 1)) * k, l = 127.5 / Math.hypot(dx, dy, 1), q = (j * w + i) * 4; o.data.set([127.5 - dx * l, 127.5 - dy * l, 127.5 + l, 255], q); } x.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false; return t; }
function fromImage(tex, k) { const im = tex.image, w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), B = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) B[j * w + i] = (L[j * w + i] * 2 + L[j * w + (i + 1) % w] + L[((j + 1) % h) * w + i]) / 4; return normalMap(w, h, B, k); }
let grainTex; function grain() { if (grainTex) return grainTex; const n = 256, H = new Float32Array(n * n), h = (a, b, m) => { a = (a % m + m) % m; b = (b % m + m) % m; const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [m, w] of [[8, .5], [24, .28], [64, .16], [128, .1]]) { const u = i / n * m, v = j / n * m, a = Math.floor(u), b = Math.floor(v), s = (t) => t * t * (3 - 2 * t), fx = s(u - a), fy = s(v - b); H[j * n + i] += w * ((h(a, b, m) * (1 - fx) + h(a + 1, b, m) * fx) * (1 - fy) + (h(a, b + 1, m) * (1 - fx) + h(a + 1, b + 1, m) * fx) * fy); } return grainTex = normalMap(n, n, H, 3); }
const RELIEF = { ground: 1.1, f_ladrillo: 1.5, f_gris: 1.3, f_vidrio: 1.2, f_neon: 1.3, f_local: .8 };

// Cada tipo: a = color, r = aspereza, n = relieve, e = luz propia
const WETR = 'float dr0=roofed(vWp.xz),wt=wet*(1.-dr0)*step(.7,vWn.y),pd0=wt>0.?puddle(vWp.xz)*wt:0.;';
const KIND = {
  road: {
    ph: 'asfalto', a: `${WETR}vec2 wp=vWp.xz;float dist0=length(vViewPosition),nr=1.-smoothstep(14.,70.,dist0);vec3 c0=phCol(wp/4.2,1.);float big=fbm(wp*.035),mid=vn(wp*.45);diffuseColor.rgb=vColor.rgb*.42*mix(c0,vec3(1.),.12*(1.-nr))*(.72+.5*big)*(.9+.2*mid);vec2 cl=floor(wp/vec2(11.,7.));float rp=step(.88,h21(cl))*step(.12,fract(wp.x/11.))*step(.2,fract(wp.y/7.))*step(vWp.y,1.);diffuseColor.rgb*=1.-.26*rp;
      float oil=smoothstep(.72,.86,vn(wp*.9+31.))*smoothstep(.5,.7,big);diffuseColor.rgb*=1.-.4*oil;diffuseColor.rgb*=1.-wt*(.42+.25*pd0);`,
    r: 'roughnessFactor=mix(.9-.22*oil-.1*rp,.42,wt);roughnessFactor=mix(roughnessFactor,.04,pd0);',
    n: 'normal=phNor(nonPerturbedNormal,wp/4.2,.9,1.,vec3(1,0,0),vec3(0,0,1));normal=normalize(mix(normal,nonPerturbedNormal,max(pd0,.6*wt)));',
  },
  ground: {
    ph: 'concreto', a: `${WETR}vec2 wp=vWp.xz;float nr=1.-smoothstep(10.,45.,length(vViewPosition)),g0=lum(diffuseColor.rgb);{vec3 c0=phCol(wp/2.7,1.);diffuseColor.rgb*=mix(vec3(1.),c0*c0,.8);}diffuseColor.rgb*=(.72+.5*fbm(wp*.09))*(.93+.14*vn(wp*2.3));float gum=smoothstep(.83,.88,vn(wp*3.7));diffuseColor.rgb*=1.-.28*gum*nr;diffuseColor.rgb*=1.-wt*(.36+.2*pd0);`,
    r: 'roughnessFactor=mix(mix(.86,.36,wt),.05,pd0);', n: 'normal=phNor(normal,wp/2.7,1.,1.,vec3(1,0,0),vec3(0,0,1));normal=normalize(mix(normal,nonPerturbedNormal,max(pd0,.5*wt)));',
  },
  grass: { ph: 'pasto', a: 'vec2 wp=vWp.xz;vec3 c0=phCol(wp/2.4,1.);diffuseColor.rgb=vColor.rgb*c0*.52*(.7+.6*fbm(wp*.07));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.45,1.18,.6),smoothstep(.45,.75,fbm(wp*.05+3.))*.6);', r: 'roughnessFactor=.95;', n: 'normal=phNor(nonPerturbedNormal,wp/2.4,.9,1.,vec3(1,0,0),vec3(0,0,1));' },
  paint: { a: `${WETR}vec2 wp=vWp.xz;float wear=smoothstep(.5,.78,fbm(wp*1.7)+.25*(vn(wp*13.)-.5));diffuseColor.rgb=mix(diffuseColor.rgb*.86,vec3(.075),wear*(.12+.42*smoothstep(.5,.8,lum(diffuseColor.rgb))));diffuseColor.rgb*=1.-wt*.3;`, r: 'roughnessFactor=mix(mix(.72,.34,wt),.05,pd0);', n: '' },
  muro: { ph: 'muro', a: 'vec2 wp=wallP();float up0=step(.6,abs(vWn.y)),st=mix(vn(vec2(wp.x*1.7,wp.y*.11)),.5,up0);vec3 c0=phCol(wp/2.6,1.);diffuseColor.rgb*=mix(vec3(1.),c0*c0*c0,.85)*(.84+.3*fbm(wp*.27))*(.88+.24*st);if(up0<.5){float dr=smoothstep(.62,.9,vn(vec2(wp.x*2.6,wp.y*.16+7.)))*smoothstep(.3,.8,fbm(wp*.4));diffuseColor.rgb*=1.-.28*dr;diffuseColor.rgb*=mix(.66,1.,smoothstep(0.,1.5,vWp.y+vn(wp*2.)*.6));}', r: 'roughnessFactor=.78+.18*st;', n: 'normal=phNor(nonPerturbedNormal,wp/2.6,1.25,1.,wallT(),wallB());' },
  teja: { ph: 'teja', a: 'vec2 dn=length(vWn.xz)>.08?normalize(vWn.xz):vec2(0,1);vec2 wp=vec2(dot(vWp.xz,vec2(dn.y,-dn.x)),-dot(vWp.xz,dn)/max(vWn.y,.35))/2.3;diffuseColor.rgb=mix(vec3(.3),vColor.rgb,.75)*phCol(wp,0.)*vec3(.4,.155,.075)*(.75+.5*fbm(vWp.xz*.35));if(vColor.b>vColor.r*1.02)diffuseColor.rgb=vec3(lum(diffuseColor.rgb))*vec3(.8,.9,1.);', r: 'roughnessFactor=.82;', n: 'normal=phNor(nonPerturbedNormal,wp,1.3,0.,vec3(dn.y,0.,-dn.x),vec3(-dn.x*vWn.y,length(vWn.xz),-dn.y*vWn.y));' },
  brick: { ph: 'ladrillo', a: 'vec2 wp=wallP();diffuseColor.rgb=vColor.rgb*phCol(wp/1.9,0.)*vec3(.3,.115,.07)*(.75+.5*fbm(wp*.3));', r: 'roughnessFactor=.86;', n: 'normal=phNor(nonPerturbedNormal,wp/1.9,1.2,0.,wallT(),wallB());' },
  pintura: { a: '', r: 'roughnessFactor=.28;metalnessFactor=.25;', n: '' }, vidrio: { a: '', r: 'roughnessFactor=.04;', n: '' },
  // Ventana suelta: marco de madera con travesaños, vidrio y cuarto detrás. Puerta: tablones y paneles
  ventana: { ph: 'muro', a: `vec2 cf=vMapUv,wp=wallP(),cid=floor(wp/1.7+vWn.xz*3.);float ax=fwidth(cf.x)*1.2,ay=fwidth(cf.y)*1.2,e0=max(smoothstep(.075+ax,.075,min(cf.x,1.-cf.x)),smoothstep(.055+ay,.055,min(cf.y,1.-cf.y)));e0=max(e0,smoothstep(.032+ax,.032,abs(cf.x-.5)));e0=max(e0,max(smoothstep(.016+ay,.016,abs(cf.y-.36)),smoothstep(.016+ay,.016,abs(cf.y-.68))));float gl=1.-e0,sh=smoothstep(.0,.05,min(min(abs(cf.x-.075),abs(cf.x-.468)),min(abs(cf.x-.532),abs(cf.x-.925))))*smoothstep(1.,.86,cf.y);
      vec3 room=vec3(0);if(gl>.01){vec3 vd=normalize(vWp-cameraPosition),tx=wallT(),d=vec3(dot(vd,tx),vd.y,max(.02,-dot(vd,vWn)));d=mix(d,mix(vec3(-1),vec3(1),step(0.,d))*2e-3,step(abs(d),vec3(2e-3)));vec3 p=vec3(cf*vec2(1.2,1.8)+vec2(.8,.7),0.),bx=vec3(2.8,2.9,3.6),tt=(step(0.,d)*bx-p)/d;float t=min(tt.x,min(tt.y,tt.z));vec3 q=p+d*t;float r1=h21(cid+3.1),r2=h21(cid*1.7+9.4),r3=h21(cid*2.3+1.7);vec3 tn=mix(vec3(.6,.5,.38),vec3(.5,.55,.5),r2),k=t==tt.z?tn:t==tt.y?(d.y>0.?vec3(.75):vec3(.25,.16,.1)):tn*.7;if(t==tt.z&&q.y<1.1&&q.x>.6+r1&&q.x<1.9+r1)k*=.35;k*=1.-.45*q.z/3.6*dayK;float cu=step(.3,r3)*(step(cf.x,.2+.2*r1)+step(1.-(.2+.2*r1),cf.x));k=mix(k,mix(vec3(.75,.7,.6),vec3(.6,.35,.28),step(.7,r2))*(.72+.28*sin(cf.x*70.)),clamp(cu,0.,1.));float li=step(.42,h21(cid*1.31+4.4));room=k*sh*(vec3(.17)*dayK+vec3(1.,.72,.42)*li*nightK*(.6+.6*r2));}
      vec3 wd=vColor.rgb*(.62+.6*vn(vec2(cf.x*34.,cf.y*5.)+cid));diffuseColor.rgb=mix(wd,vec3(.014,.018,.02),gl);`, r: 'roughnessFactor=mix(.6,.05,gl);', n: 'normal=normalize(nonPerturbedNormal+gl*(vec3(h21(cid),h21(cid+5.),0.)-.5)*.03);', e: 'totalEmissiveRadiance=room*gl;' },
  puerta: { ph: 'muro', a: 'vec2 cf=vMapUv;float gr=smoothstep(.0,.05,abs(fract(cf.x*6.)-.5)*2.)*.0+smoothstep(.02,.07,abs(fract(cf.x*5.+.5)-.5)),ed=max(step(.93,max(cf.x,1.-cf.x)),step(.96,max(cf.y,1.-cf.y))),pn=max(ed,step(abs(cf.x-.5),.03));vec2 pq=abs(vec2(abs(cf.x-.5)-.24,fract(cf.y*3.)-.5))-vec2(.15,.36);float bv=smoothstep(.0,.05,abs(max(pq.x,pq.y)));diffuseColor.rgb=vColor.rgb*(.55+.6*vn(vec2(cf.x*40.,cf.y*6.)))*mix(.45,1.,bv)*mix(1.,.75,pn);if(length(vec2(cf.x-.44,(cf.y-.46)*2.2))<.025)diffuseColor.rgb=vec3(.5,.36,.14);', r: 'roughnessFactor=.55;', n: '' },
  cerro: {
    ph: 'pasto', a: `vec2 wp=vWp.xz;float ds=length(vViewPosition),nr=1.-smoothstep(20.,140.,ds),f1=fbm(wp*.045),f2=fbm(wp*.31+5.),sl=1.-smoothstep(.62,.86,vWn.y+(f2-.5)*.22);vec3 gr=diffuseColor.rgb*mix(vec3(.72,.8,.7),vec3(1.35,1.2,.8),f1)*(.62+.75*f2);{vec3 c0=phCol(wp/3.1,1.);gr*=mix(vec3(1.),c0/max(lum(c0),.05)*(.35+.75*lum(c0)),.9*nr);}float rn=fbm(vec2(wp.x*.23+vWp.y*.31,wp.y*.23-vWp.y*.19)),mo=smoothstep(.44,.6,fbm(wp*.013+2.)+.22*(vn(wp*.09)-.5))*smoothstep(1.,.5,sl),tr=vn(wp*.42)*.6+vn(wp*1.1)*.4;vec3 rk=mix(vec3(.13,.105,.08),vec3(.3,.26,.215),rn)*(.65+.6*f2);if(vColor.g>vColor.r*1.1)gr=mix(gr,vec3(.028,.06,.022)*(.45+1.5*tr),mo*.88);sl=smoothstep(.25,.85,sl);diffuseColor.rgb=mix(gr,rk,sl*.85);`,
    r: 'roughnessFactor=.96;', n: 'normal=normalize(normal+mat3(viewMatrix)*vec3(fbm(wp*.021+4.)-.5,0.,fbm(wp.yx*.021+9.)-.5)*.9);normal=phNor(normal,wp/3.1,.7*nr,1.,vec3(1,0,0),vec3(0,0,1));',
  },
  water: { a: 'vec2 wp=vWp.xz;diffuseColor.rgb*=.55;', r: 'roughnessFactor=.06;', n: 'float fd=smoothstep(500.,20.,length(vViewPosition));normal=bump(normal,(vn(wp*.55+time*.5)+.6*vn(wp*1.3-time*.7)+.25*vn(wp*3.1+time))*.16*fd);' },
};
// Fachadas: `w`,`h` parte vidriada de cada módulo; detrás hay un cuarto con piso, techo, paredes y cortinas
const facade = (w, h, bay, glass, open = .48, ph = 'concreto') => ({
  ph, a: `vec2 cu=vMapUv*4.,cid=floor(cu)+floor(vec2(vWp.x*.7*abs(vWn.z)+vWp.z*.7*abs(vWn.x),0.)/40.)*4.,cf=fract(cu);vec2 wq=abs(cf-.5)-vec2(${(w / 2).toFixed(4)},${(h / 2).toFixed(4)});float aa=max(fwidth(cu.x),fwidth(cu.y)),far0=smoothstep(.12,.5,aa);
    float gl=(1.-smoothstep(-aa,aa*.2,max(wq.x,wq.y)))*step(.5,1.-abs(vWn.y))*(1.-(1.-smoothstep(.012,.012+aa,abs(cf.x-.5)))*(1.-far0));float g0=lum(diffuseColor.rgb);
    vec2 wp=wallP();float fm=step(wq.x,.055)*step(wq.y,.09),wm=(1.-fm)*(1.-gl);vec3 wallC=${ph === 'ladrillo' ? 'mix(diffuseColor.rgb,vColor.rgb*phCol(wp/1.9,0.)*vec3(.33,.125,.075),wm)' : 'diffuseColor.rgb*mix(vec3(1.),phCol(wp/2.6,1.),.9)'}*(.76+.42*fbm(wp*.16))*(.88+.24*vn(vec2(wp.x*1.6,wp.y*.09)))*mix(.7,1.,smoothstep(0.,3.,vWp.y));
    vec3 room=vec3(0);float lit0=0.;if(gl>.01){vec3 vd=normalize(vWp-cameraPosition),tx=vec3(vWn.z,0.,-vWn.x);vec3 d=vec3(dot(vd,tx),vd.y,max(.02,-dot(vd,vWn)));d=mix(d,mix(vec3(-1),vec3(1),step(0.,d))*2e-3,step(abs(d),vec3(2e-3)));vec3 p=vec3(cf*${bay.toFixed(2)},0.),bx=vec3(${bay.toFixed(2)},${bay.toFixed(2)},4.2);vec3 tt=(step(0.,d)*bx-p)/d;float t=min(tt.x,min(tt.y,tt.z));vec3 q=p+d*t;
      float r1=h21(cid+3.1),r2=h21(cid*1.7+9.4),r3=h21(cid*2.3+1.7);vec3 tint=mix(vec3(.62,.55,.45),mix(vec3(.5,.56,.6),vec3(.66,.6,.52),r3),r2);vec3 k=t==tt.z?tint*(.85+.3*step(.5,fract(q.x*.62+r2))*step(q.y,1.4)):t==tt.y?(d.y>0.?vec3(.8):vec3(.24,.17,.12)):tint*.72;
      if(t==tt.z){vec2 pic=abs(vec2(q.x,q.y)-vec2(.9+r1*1.4,1.9))-vec2(.45,.3);if(max(pic.x,pic.y)<0.)k=vec3(r1,r2*.7,r3)*.5;if(q.y<1.05&&r3>.4)k*=.42;}
      k*=1.-.45*q.z/4.2*dayK;float cur=step(.42,r2)*step(abs(abs(cf.x-.5)-${(w / 2).toFixed(3)}),.03+.13*r3),bl=step(.72,r1)*step(1.-(.3+.5*r3),(cf.y-.5)/${h.toFixed(3)}+.5);vec3 cl=mix(vec3(.62,.58,.5),vec3(.45,.3,.24),r3);k=mix(k,cl*(.8+.2*sin(cf.x*190.)),cur);k=mix(k,vec3(.6,.58,.53)*(.75+.25*sin(cf.y*230.)),bl);
      lit0=step(${(1 - open).toFixed(2)},h21(cid*1.31+4.4));vec3 lc=mix(vec3(1.,.66,.34),mix(vec3(1.,.82,.58),vec3(.66,.82,1.),step(.6,r3)),r1);room=k*(vec3(.16)*dayK*mix(1.,.4,cf.y)+lc*lit0*nightK*(.5+.75*r2)*(1.2-.18*q.z));}
    diffuseColor.rgb=mix(wallC,vec3(${glass}),gl);`,
  r: 'roughnessFactor=mix(.86,.045,gl);metalnessFactor=0.;',
  n: `normal=mix(phNor(mix(normal,nonPerturbedNormal,wm),wp/${ph === 'ladrillo' ? '1.9' : '2.6'},1.1*wm,${ph === 'ladrillo' ? '0.' : '1.'},wallT(),wallB()),nonPerturbedNormal,gl);normal=normalize(normal+gl*(vec3(h21(cid),h21(cid+5.),0.)-.5)*.018);`,
  e: 'totalEmissiveRadiance=room*gl;',
});
Object.assign(KIND, { f_local: facade(118 / 128, 112 / 128, 3.5, '.012,.016,.018', .86), f_ladrillo: facade(66 / 128, 74 / 128, 3.25, '.012,.017,.02', .48, 'ladrillo'), f_gris: facade(92 / 128, 62 / 128, 3.25, '.012,.018,.022'), f_vidrio: facade(116 / 128, 104 / 128, 3.5, '.016,.034,.042'), f_neon: facade(104 / 128, 78 / 128, 3.25, '.012,.013,.02') });
KIND.arena = { ph: 'arena', a: 'vec2 wp=vWp.xz;float nr=1.-smoothstep(10.,70.,length(vViewPosition)),du=fbm(wp*.05);diffuseColor.rgb*=(.8+.36*du);diffuseColor.rgb*=phCol(wp/3.4,1.);', r: 'roughnessFactor=.93;', n: 'normal=grainy(nonPerturbedNormal,wp*.05,.35);normal=phNor(normal,wp/3.4,.9,1.,vec3(1,0,0),vec3(0,0,1));' };
const ALIAS = {}, faces = {};

// Convierte el material del modelo; devuelve null si ese nombre no tiene versión realista
export function real(o) {
  const kind = KIND[o.name] ? o.name : ALIAS[o.name]; if (!kind) return null; const k = KIND[kind];
  const m = new THREE.MeshStandardMaterial({ name: o.name, map: o.map, vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: { water: 1.1, f_vidrio: 1.7, pintura: 1.5, vidrio: 1.9 }[o.name] ?? 1 }); if (/^f_|ventana/.test(kind)) { m.emissive.set('#fff'); m.envMapIntensity *= 1.5; } if (kind === 'paint') Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // Las fachadas son iguales en todas las ciudades: la imagen y su relieve se preparan una sola vez
  if (o.map && RELIEF[o.name]) { const F = faces[o.name] ??= { map: o.map, n: fromImage(o.map, RELIEF[o.name]) }; if (F.map !== o.map) o.map.image?.close?.(); m.map = F.map; m.map.userData.keep = true; m.normalMap = F.n; m.normalScale.set(1, 1); }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { grainN: { value: grain() } }, k.ph ? { phC: { value: photo[k.ph].c }, phN: { value: photo[k.ph].n }, phM: { value: new THREE.Vector3(...PH[k.ph]) } } : {}); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_BATCHING\nmat4 wm0=modelMatrix*batchingMatrix;\n#else\nmat4 wm0=modelMatrix;\n#endif\nvWp=(wm0*vec4(transformed,1.)).xyz;vWn=normalize(mat3(wm0)*objectNormal);').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>`).replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${HEAD}${k.ph ? PHOTO : ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${k.a}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${k.r}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${k.n}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${k.e ?? ''}`).replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(30.));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'real-' + kind; return m;
}

// Cielo con degradado atmosférico, nubes, sol, luna y estrellas
export const skyMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, night: { value: 0 }, cover: { value: .5 }, time: shared.time, hdr: { value: null }, useHdr: { value: 0 }, turn: { value: 0 }, gain: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 a,b,s,sc;uniform float night,cover,time,useHdr,turn;uniform sampler2D hdr;uniform vec3 gain;varying vec3 d;${NOISE}
  void main(){vec3 n=normalize(d);float h=clamp(n.y,0.,1.),k=max(dot(n,s),0.);vec3 c=mix(b,a,1.-pow(1.-h,3.2));
  if(useHdr>.5){vec3 q=textureLod(hdr,vec2(fract(atan(n.z,n.x)/6.28319+turn),1.-min(.995,acos(h)/1.5708)),0.).rgb;c=mix(c*.8,min(q,vec3(30.))*gain,.62)*(1.-.35*smoothstep(.1,0.,h));c+=sc*(smoothstep(.9994,.9999,k)*mix(26.,3.,night)+pow(k,60.)*.3);gl_FragColor=vec4(c,1.);return;}c=mix(c,b*1.04,exp(-h*11.));c+=sc*pow(k,9.)*.14*(1.-.8*night);
  if(night>.5){vec2 g=n.xz/(n.y+.35)*150.;float st=h21(floor(g));vec2 f=fract(g)-.5;c+=step(.988,st)*smoothstep(.16,.0,length(f))*h*(.4+.9*fract(st*917.));}
  float disc=smoothstep(night>.5?.99955:.99975,night>.5?.99962:.9999,k);
  if(n.y>.012){vec2 p=n.xz/(n.y+.09)*1.15+time*.003;float q=fbm(p)+.35*(fbm(p*3.1+4.)-.5),m=smoothstep(cover,cover+.3,q)*smoothstep(.012,.16,n.y);float sh=fbm(p+s.xz*.16)+.35*(fbm(p*3.1+4.+s.xz*.3)-.5);vec3 lt=mix(mix(b,vec3(1),.55),sc,.35)*mix(1.12,.62,smoothstep(cover,cover+.5,sh))*(1.-night*.9)+sc*pow(k,20.)*.5+night*b*.55;c=mix(c,lt,m*.9);disc*=1.-m*.85;}
  c+=sc*disc*mix(9.,2.2,night)+sc*pow(k,220.)*.35;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`,
});
