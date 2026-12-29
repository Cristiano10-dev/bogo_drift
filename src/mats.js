// Materiales realistas de las ciudades: asfalto con charcos, fachadas con cuartos detrás del vidrio, concreto, pasto, montaña y agua.
import * as THREE from 'three';
import { NOISE, PUDDLE } from './glsl.js';

// Valores comunes a todos: cambian con la hora y el lugar
export const shared = { wet: { value: 0 }, dry: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1e6, 1e6, 1, 1)) }, time: { value: 0 }, nightK: { value: 0 }, dayK: { value: 1 } };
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
const RELIEF = { road: .6, ground: 1.1, grass: 1.1, arena: 1.4, teja: 2.6, brick: 1.7, f_ladrillo: 1.5, f_gris: 1.3, f_vidrio: 1.2, f_neon: 1.3, f_local: .8 };

// Cada tipo: a = color, r = aspereza, n = relieve, e = luz propia
const WETR = 'float dr0=roofed(vWp.xz),wt=wet*(1.-dr0)*step(.7,vWn.y),pd0=wt>0.?puddle(vWp.xz)*wt:0.;';
const KIND = {
  road: {
    a: `${WETR}vec2 wp=vWp.xz;float dist0=length(vViewPosition),nr=1.-smoothstep(12.,60.,dist0);vec3 t2=texture2D(map,vMapUv*4.7+.37).rgb;vec3 t3=texture2D(map,mat2(.8,.6,-.6,.8)*vMapUv*.71+.31).rgb;diffuseColor.rgb*=mix(vec3(1.),(t3+.02)/(sampledDiffuseColor.rgb+.02),smoothstep(.42,.58,fbm(wp*.05+20.)));float big=fbm(wp*.035),mid=vn(wp*.45);
      diffuseColor.rgb*=mix(1.,.55+t2.r*1.15,nr*.8)*(.78+.42*big)*(.92+.16*mid);vec2 cl=floor(wp/vec2(11.,7.));float rp=step(.86,h21(cl))*step(.12,fract(wp.x/11.))*step(.2,fract(wp.y/7.))*step(vWp.y,1.);diffuseColor.rgb*=1.-.3*rp;
      float oil=smoothstep(.72,.86,vn(wp*.9+31.))*smoothstep(.5,.7,big);diffuseColor.rgb*=1.-.4*oil;diffuseColor.rgb*=1.-wt*(.42+.25*pd0);`,
    r: 'roughnessFactor=mix(.93-.22*oil-.1*rp,.42,wt);roughnessFactor=mix(roughnessFactor,.04,pd0);',
    n: 'normal=grainy(normal,wp*2.3,.13*nr);normal=normalize(mix(normal,nonPerturbedNormal,max(pd0,.6*wt)));',
  },
  ground: {
    a: `${WETR}vec2 wp=vWp.xz;float nr=1.-smoothstep(10.,45.,length(vViewPosition)),g0=lum(diffuseColor.rgb);diffuseColor.rgb*=(.72+.5*fbm(wp*.09))*(.93+.14*vn(wp*2.3));float gum=smoothstep(.83,.88,vn(wp*3.7));diffuseColor.rgb*=1.-.28*gum*nr;diffuseColor.rgb*=1.-wt*(.36+.2*pd0);`,
    r: 'roughnessFactor=mix(mix(.86,.36,wt),.05,pd0);', n: 'normal=grainy(normal,wp*.6,.22*nr);normal=normalize(mix(normal,nonPerturbedNormal,max(pd0,.5*wt)));',
  },
  grass: { a: 'vec2 wp=vWp.xz;float nr=1.-smoothstep(8.,50.,length(vViewPosition));float bl=vn(wp*vec2(38.,21.))*.6+vn(wp*vec2(17.,44.)+9.)*.4;{vec3 t3=texture2D(map,mat2(.8,.6,-.6,.8)*vMapUv*.63+.31).rgb;diffuseColor.rgb*=mix(vec3(1.),(t3+.03)/(sampledDiffuseColor.rgb+.03),smoothstep(.4,.6,fbm(wp*.07+9.)));}diffuseColor.rgb*=mix(1.,.45+1.1*bl,nr);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.22,.62),smoothstep(.45,.75,fbm(wp*.06))*.55);diffuseColor.rgb*=.75+.4*vn(wp*.5);', r: 'roughnessFactor=.95;', n: 'normal=grainy(normal,wp*.9,.8*nr);' },
  paint: { a: `${WETR}vec2 wp=vWp.xz;float wear=smoothstep(.5,.78,fbm(wp*1.7)+.25*(vn(wp*13.)-.5));diffuseColor.rgb=mix(diffuseColor.rgb*.86,vec3(.075),wear*(.12+.42*smoothstep(.5,.8,lum(diffuseColor.rgb))));diffuseColor.rgb*=1.-wt*.3;`, r: 'roughnessFactor=mix(mix(.72,.34,wt),.05,pd0);', n: '' },
  muro: { a: 'vec2 wp=abs(vWn.y)>.6?vWp.xz:vec2(dot(vWp.xz,vec2(vWn.z,-vWn.x)),vWp.y);float nr=1.-smoothstep(10.,60.,length(vViewPosition)),st=abs(vWn.y)>.6?.5:vn(vec2(wp.x*1.9,wp.y*.12));diffuseColor.rgb*=(.84+.3*fbm(wp*.33))*(.9+.2*st)*mix(1.,.88+.24*vn(wp*11.),nr);if(abs(vWn.y)<.6)diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,1.6,vWp.y+vn(wp*2.)*.5));', r: 'roughnessFactor=.8+.15*st;', n: 'normal=grainy(normal,wp*.55,.34*nr);' },
  tex: { a: 'float g0=lum(diffuseColor.rgb),nr=1.-smoothstep(8.,45.,length(vViewPosition));vec2 wp=vec2(vWp.x+vWp.z,vWp.y);diffuseColor.rgb*=.78+.4*fbm(wp*.3);', r: 'roughnessFactor=.88;', n: 'normal=grainy(normal,wp*.8,.2*nr);' },
  cerro: {
    a: `vec2 wp=vWp.xz;float ds=length(vViewPosition),nr=1.-smoothstep(20.,140.,ds),f1=fbm(wp*.045),f2=fbm(wp*.31+5.),sl=1.-smoothstep(.62,.86,vWn.y+(f2-.5)*.22);vec3 gr=diffuseColor.rgb*mix(vec3(.72,.8,.7),vec3(1.35,1.2,.8),f1)*(.62+.75*f2);gr*=mix(1.,.55+.9*vn(wp*7.),nr);float str=vn(vec2(vWp.y*.9+f2*3.,f1*4.));vec3 rk=mix(vec3(.16,.125,.09),vec3(.3,.265,.22),str)*(.6+.7*f2);diffuseColor.rgb=mix(gr,rk,sl*.85);`,
    r: 'roughnessFactor=.96;', n: 'normal=grainy(normal,wp*.031,.85);normal=grainy(normal,wp*.29,.7*nr);',
  },
  water: { a: 'vec2 wp=vWp.xz;diffuseColor.rgb*=.55;', r: 'roughnessFactor=.06;', n: 'float fd=smoothstep(500.,20.,length(vViewPosition));normal=bump(normal,(vn(wp*.55+time*.5)+.6*vn(wp*1.3-time*.7)+.25*vn(wp*3.1+time))*.16*fd);' },
};
// Fachadas: `w`,`h` parte vidriada de cada módulo; detrás hay un cuarto con piso, techo, paredes y cortinas
const facade = (w, h, bay, glass, open = .48) => ({
  a: `vec2 cu=vMapUv*4.,cid=floor(cu)+floor(vec2(vWp.x*.7*abs(vWn.z)+vWp.z*.7*abs(vWn.x),0.)/40.)*4.,cf=fract(cu);vec2 wq=abs(cf-.5)-vec2(${(w / 2).toFixed(4)},${(h / 2).toFixed(4)});float aa=max(fwidth(cu.x),fwidth(cu.y)),far0=smoothstep(.12,.5,aa);
    float gl=(1.-smoothstep(-aa,aa*.2,max(wq.x,wq.y)))*step(.5,1.-abs(vWn.y))*(1.-(1.-smoothstep(.012,.012+aa,abs(cf.x-.5)))*(1.-far0));float g0=lum(diffuseColor.rgb);
    vec2 wp=vec2(vWp.x+vWp.z,vWp.y);vec3 wallC=diffuseColor.rgb*(.8+.34*fbm(wp*.16))*(.9+.2*vn(vec2(wp.x*1.6,wp.y*.09)))*mix(.7,1.,smoothstep(0.,3.,vWp.y));
    vec3 room=vec3(0);float lit0=0.;if(gl>.01){vec3 vd=normalize(vWp-cameraPosition),tx=vec3(vWn.z,0.,-vWn.x);vec3 d=vec3(dot(vd,tx),vd.y,max(.02,-dot(vd,vWn)));d=mix(d,mix(vec3(-1),vec3(1),step(0.,d))*2e-3,step(abs(d),vec3(2e-3)));vec3 p=vec3(cf*${bay.toFixed(2)},0.),bx=vec3(${bay.toFixed(2)},${bay.toFixed(2)},4.2);vec3 tt=(step(0.,d)*bx-p)/d;float t=min(tt.x,min(tt.y,tt.z));vec3 q=p+d*t;
      float r1=h21(cid+3.1),r2=h21(cid*1.7+9.4),r3=h21(cid*2.3+1.7);vec3 tint=mix(vec3(.62,.55,.45),mix(vec3(.5,.56,.6),vec3(.66,.6,.52),r3),r2);vec3 k=t==tt.z?tint*(.85+.3*step(.5,fract(q.x*.62+r2))*step(q.y,1.4)):t==tt.y?(d.y>0.?vec3(.8):vec3(.24,.17,.12)):tint*.72;
      if(t==tt.z){vec2 pic=abs(vec2(q.x,q.y)-vec2(.9+r1*1.4,1.9))-vec2(.45,.3);if(max(pic.x,pic.y)<0.)k=vec3(r1,r2*.7,r3)*.5;if(q.y<1.05&&r3>.4)k*=.42;}
      k*=1.-.45*q.z/4.2*dayK;float cur=step(.42,r2)*step(abs(abs(cf.x-.5)-${(w / 2).toFixed(3)}),.03+.13*r3),bl=step(.72,r1)*step(1.-(.3+.5*r3),(cf.y-.5)/${h.toFixed(3)}+.5);vec3 cl=mix(vec3(.62,.58,.5),vec3(.45,.3,.24),r3);k=mix(k,cl*(.8+.2*sin(cf.x*190.)),cur);k=mix(k,vec3(.6,.58,.53)*(.75+.25*sin(cf.y*230.)),bl);
      lit0=step(${(1 - open).toFixed(2)},h21(cid*1.31+4.4));vec3 lc=mix(vec3(1.,.66,.34),mix(vec3(1.,.82,.58),vec3(.66,.82,1.),step(.6,r3)),r1);room=k*(vec3(.16)*dayK*mix(1.,.4,cf.y)+lc*lit0*nightK*(.5+.75*r2)*(1.2-.18*q.z));}
    diffuseColor.rgb=mix(wallC,vec3(${glass}),gl);`,
  r: 'roughnessFactor=mix(.86,.045,gl);metalnessFactor=0.;',
  n: 'normal=mix(normal,nonPerturbedNormal,gl);normal=normalize(normal+gl*(vec3(h21(cid),h21(cid+5.),0.)-.5)*.018);',
  e: 'totalEmissiveRadiance=room*gl;',
});
Object.assign(KIND, { f_local: facade(118 / 128, 112 / 128, 3.5, '.012,.016,.018', .86), f_ladrillo: facade(66 / 128, 74 / 128, 3.25, '.012,.017,.02'), f_gris: facade(92 / 128, 62 / 128, 3.25, '.012,.018,.022'), f_vidrio: facade(116 / 128, 104 / 128, 3.5, '.016,.034,.042'), f_neon: facade(104 / 128, 78 / 128, 3.25, '.012,.013,.02') });
KIND.arena = { a: 'vec2 wp=vWp.xz;float nr=1.-smoothstep(10.,70.,length(vViewPosition)),du=fbm(wp*.05);diffuseColor.rgb*=(.8+.36*du)*mix(1.,.86+.26*vn(wp*5.),nr);', r: 'roughnessFactor=.93;', n: 'normal=grainy(normal,wp*.05,.35);normal=grainy(normal,wp*.8,.4*nr);' };
const ALIAS = { teja: 'tex', brick: 'tex' };

// Convierte el material del modelo; devuelve null si ese nombre no tiene versión realista
export function real(o) {
  const kind = KIND[o.name] ? o.name : ALIAS[o.name]; if (!kind) return null; const k = KIND[kind];
  const m = new THREE.MeshStandardMaterial({ name: o.name, map: o.map, vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: { water: 1.1, f_vidrio: 1.7 }[o.name] ?? 1 }); if (/^f_/.test(kind)) { m.emissive.set('#fff'); m.envMapIntensity *= 1.5; } if (kind === 'paint') Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (o.map && RELIEF[o.name]) { m.normalMap = fromImage(o.map, RELIEF[o.name]); m.normalScale.set(1, 1); }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { grainN: { value: grain() } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vWn=normalize(mat3(modelMatrix)*objectNormal);').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>`).replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>\n${k.a}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${k.r}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${k.n}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${k.e ?? ''}`).replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(30.));\n#include <opaque_fragment>');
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
