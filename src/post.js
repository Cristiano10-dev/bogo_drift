// Acabado de imagen: escena en alto rango, sombra de contacto (AO), reflejo del piso mojado, resplandor y color de cine.
import * as THREE from 'three';
import { NOISE, PUDDLE } from './glsl.js';

const VERT = 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
const VIEWPOS = `uniform sampler2D depth;uniform mat4 invP;uniform vec2 px;varying vec2 uv0;
float Z(vec2 u){return textureLod(depth,u,0.).r;}
vec3 V(vec2 u,float z){vec4 p=invP*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
vec3 NR(vec2 u,vec3 c){vec3 r=V(u+vec2(px.x,0),Z(u+vec2(px.x,0)))-c,l=c-V(u-vec2(px.x,0),Z(u-vec2(px.x,0))),t=V(u+vec2(0,px.y),Z(u+vec2(0,px.y)))-c,b=c-V(u-vec2(0,px.y),Z(u-vec2(0,px.y)));return normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));}
float hs(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
const U = (v) => ({ value: v });

const FLIP = new THREE.Matrix4().makeScale(1, -1, 1), SIDE = new THREE.Matrix4().makeScale(-1, 1, 1);
export class Post {
  static ok(r) { return r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'); }
  constructor(renderer, quality) {
    this.r = renderer; this.q = quality; this.cut = 0; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = rt({ depthBuffer: true, samples: quality > 1 ? 4 : 2 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    this.ao = rt({ type: THREE.UnsignedByteType }); this.ao2 = rt({ type: THREE.UnsignedByteType }); this.ref = rt(); this.ref2 = rt(); this.mips = Array.from({ length: 6 }, () => rt());
    const c = this.c = { depth: U(null), invP: U(new THREE.Matrix4()), px: U(new THREE.Vector2()) };
    this.mAO = pass(`${VIEWPOS}uniform float foc;void main(){float z=Z(uv0);if(z>=1.){gl_FragColor=vec4(1);return;}vec3 p=V(uv0,z),n=NR(uv0,p);float R=1.1,r=min(R*foc/-p.z,.16),a=hs(gl_FragCoord.xy)*6.283,o=0.;
      for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;a+=2.3999;vec2 u=uv0+vec2(cos(a),sin(a))*r*k*vec2(px.x/px.y,1.);vec3 v=V(u,Z(u))-p;float d=dot(v,v);o+=max(0.,dot(v,n)-.03-.0025*-p.z)/(d+.12)*smoothstep(R*R*2.6,0.,d)*.55;}
      float A=clamp(1.-o*2.1/12.*2.4,0.,1.);gl_FragColor=vec4(mix(A,1.,smoothstep(70.,150.,-p.z)));}`, { ...c, foc: U(1) });
    this.mBlur = pass(`${VIEWPOS}uniform sampler2D map;void main(){float z=V(uv0,Z(uv0)).z,w=0.;vec4 s=vec4(0);for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 u=uv0+(vec2(i,j)-1.5)*px;float k=max(.001,1.-abs(V(u,Z(u)).z-z)/(.06*abs(z)+.1));s+=textureLod(map,u,0.)*k;w+=k;}gl_FragColor=s/w;}`, { ...c, map: U(null) });
    // Reflejo planar: la escena se dibuja otra vez desde una cámara espejo bajo el piso; aquí se lee según el agua de cada punto
    this.mir = rt({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mcam = new THREE.PerspectiveCamera(); this.mcam.matrixAutoUpdate = false; this.mcam.matrixWorldAutoUpdate = false;
    this.mSSR = pass(`${VIEWPOS}${NOISE}${PUDDLE}uniform sampler2D map;uniform mat4 invV;uniform vec3 eye;
      void main(){gl_FragColor=vec4(0);float z=Z(uv0);if(z>=1.||wet<=0.)return;vec3 v=V(uv0,z);if(v.z<-260.)return;vec3 w=(invV*vec4(v,1.)).xyz;if(abs(w.y)>.35)return;vec3 n=mat3(invV)*NR(uv0,v);if(n.y<.93)return;float dr=roofed(w.xz);if(dr>.98)return;
      float pd=puddle(w.xz);vec3 d=normalize(w-eye);vec2 rip=vec2(vn(w.xz*7.)-.5,vn(w.zx*7.+3.)-.5)*mix(.05,.008,pd);vec2 u=vec2(1.-uv0.x,uv0.y)+rip*min(1.,14./-v.z);float sp=mix(.07,.0015,pd),j=hs(gl_FragCoord.xy)-.5,L=mix(3.2,.3,pd);vec3 s=vec3(0);float ws=0.;
      for(int i=0;i<7;i++){float o=(float(i)-3.+j)/3.,k=1.-abs(o)*.6;s+=min(textureLod(map,clamp(u+vec2(0.,o*sp),.002,.998),L).rgb,vec3(7.))*k;ws+=k;}
      float k=wet*(1.-dr)*mix(.5,1.,pd)*mix(.07,1.,pow(1.-max(-d.y,0.),4.5))*smoothstep(260.,150.,-v.z);gl_FragColor=vec4(s/ws*k,k);}`, { ...c, map: U(null), invV: U(new THREE.Matrix4()), eye: U(new THREE.Vector3()), wet: U(0), dry: U([]) });
    // Luz volumétrica: rayos de sol que recorren el mapa de sombras, y halos de faroles y faros en el aire húmedo
    this.vol = rt(); this.vol2 = rt();
    this.mVol = pass(`${VIEWPOS}uniform highp sampler2DShadow sh;uniform mat4 invV,shM;uniform vec3 eye,sunD,sunC,headP,headD,lampC;uniform vec4 lamps[8];uniform float useSh,headK;
      void main(){float z=Z(uv0);vec3 v=V(uv0,min(z,.99999)),w=(invV*vec4(v,1.)).xyz,d=w-eye;float T=min(length(d),110.);d=normalize(d);float j=hs(gl_FragCoord.xy);vec3 c=vec3(0);
      if(useSh>.5){float s=0.,dt=T/18.;for(int i=0;i<18;i++){float t=(float(i)+j)*dt;vec4 q=shM*vec4(eye+d*t,1.);q.xyz/=q.w;bool in0=all(greaterThan(q.xyz,vec3(0)))&&all(lessThan(q.xyz,vec3(1)));s+=(in0?texture(sh,vec3(q.xy,q.z-.002)):.6)*exp(-t*.012);}float m=dot(d,sunD),g=.72,ph=(1.-g*g)/pow(1.+g*g-2.*g*m,1.5)*.08+.035;c+=sunC*s*dt*ph*.0105;}
      for(int i=0;i<8;i++){if(lamps[i].w<=0.)continue;vec3 q=eye-lamps[i].xyz;float b=dot(d,q),s=1./sqrt(max(dot(q,q)-b*b,.05)),l=s*(atan((T+b)*s)-atan(b*s));float y=eye.y+d.y*clamp(-b,0.,T)-lamps[i].y;c+=lampC*lamps[i].w*l*mix(.35,1.,smoothstep(1.2,-1.5,y))*.055;}
      if(headK>0.){float dt=min(T,45.)/14.,s=0.;for(int i=0;i<14;i++){vec3 q=eye+d*(float(i)+j)*dt-headP;float l=length(q),a=dot(q/l,headD);s+=smoothstep(.86,.985,a)/(1.+l*l*.03)*smoothstep(.0,1.2,l);}c+=vec3(1.,.9,.72)*s*dt*headK*.012;}
      gl_FragColor=vec4(c,1.);}`, { ...c, sh: U(null), invV: U(new THREE.Matrix4()), shM: U(new THREE.Matrix4()), eye: U(new THREE.Vector3()), sunD: U(new THREE.Vector3()), sunC: U(new THREE.Color()), headP: U(new THREE.Vector3()), headD: U(new THREE.Vector3()), lampC: U(new THREE.Color('#ffc887')), lamps: U([]), useSh: U(0), headK: U(0) });
    this.prev = new THREE.Matrix4(); this.pe = new THREE.Vector3(1e9, 0, 0);
    this.mDown = pass(`uniform sampler2D map;uniform vec2 px;uniform float first;varying vec2 uv0;vec3 S(vec2 o){vec3 q=min(textureLod(map,uv0+o*px,0.).rgb,vec3(24.));return q.r+q.g+q.b>=0.?q:vec3(0);}
      vec3 K(vec3 c){if(first<.5)return c;float l=max(c.r,max(c.g,c.b)),s=clamp(l-.75,0.,.7);s=s*s/1.4;c*=max(s,l-1.1)/max(l,1e-4);return c/(1.+.25*l);}
      void main(){gl_FragColor=vec4((K(S(vec2(0)))*4.+K(S(vec2(-2)))+K(S(vec2(2,-2)))+K(S(vec2(-2,2)))+K(S(vec2(2)))+(K(S(vec2(0,-2)))+K(S(vec2(0,2)))+K(S(vec2(2,0)))+K(S(vec2(-2,0))))*2.+(K(S(vec2(-1)))+K(S(vec2(1,-1)))+K(S(vec2(-1,1)))+K(S(vec2(1))))*4.)/32.,1.);}`, { map: U(null), px: U(new THREE.Vector2()), first: U(0) });
    this.mUp = pass(`uniform sampler2D map;uniform vec2 px;varying vec2 uv0;vec3 S(vec2 o){return textureLod(map,uv0+o*px,0.).rgb;}void main(){gl_FragColor=vec4((S(vec2(0))*4.+(S(vec2(0,1))+S(vec2(0,-1))+S(vec2(1,0))+S(vec2(-1,0)))*2.+S(vec2(1))+S(vec2(-1))+S(vec2(1,-1))+S(vec2(-1,1)))/16.,.85);}`, { map: U(null), px: U(new THREE.Vector2()) }); this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;
    this.mOut = pass(`uniform sampler2D map,ao,ref,glow,depth,vol;uniform vec2 px;uniform float expo,bloom,night,useAO,useRef,time,useVol,blur;uniform mat4 invVP,prevVP,carI;varying vec2 uv0;
      vec4 WP(vec2 u){vec4 p=invVP*vec4(vec3(u,textureLod(depth,u,0.).r)*2.-1.,1.);return p/p.w;}bool own(vec4 w){vec3 q=abs((carI*w).xyz-vec3(0.,.8,0.));return q.x<1.25&&q.y<.86&&q.z<2.75;}
      vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
      void main(){vec3 c=min(texture2D(map,uv0).rgb,vec3(40.));if(!(c.r+c.g+c.b>=0.))c=vec3(0);
      if(blur>0.){vec4 w=WP(uv0);if(!own(w)){vec4 q=prevVP*w;vec2 m=(uv0-(q.xy/q.w*.5+.5))*blur;float l=length(m);m*=min(1.,.045/max(l,1e-5));if(l>.0008){float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5,n=1.;for(int i=0;i<8;i++){vec2 u=uv0+m*((float(i)+.5+j)/8.-.5);if(own(WP(u)))continue;c+=min(textureLod(map,u,0.).rgb,vec3(12.));n+=1.;}c/=n;}}}
      // Nitidez: realza el detalle fino sin halos
      {vec3 e=vec3(0);e+=min(texture2D(map,uv0+vec2(px.x,0.)).rgb,vec3(40.));e+=min(texture2D(map,uv0-vec2(px.x,0.)).rgb,vec3(40.));e+=min(texture2D(map,uv0+vec2(0.,px.y)).rgb,vec3(40.));e+=min(texture2D(map,uv0-vec2(0.,px.y)).rgb,vec3(40.));e*=.25;float l0=dot(c,vec3(.3,.59,.11))+.02,l1=dot(e,vec3(.3,.59,.11))+.02;c*=clamp(1.+.55*(l0-l1)/max(l0,l1),.75,1.3);}
      if(useAO>.5){float a=texture2D(ao,uv0).r;c*=mix(vec3(1),mix(vec3(a*a*.55,a*a*.6,a*a*.7)+.0,vec3(1),a),1.-smoothstep(1.2,3.,max(c.r,c.g)));}if(useRef>.5){vec4 r=texture2D(ref,uv0);c=c*(1.-r.a)+r.rgb;}
      if(useVol>.5)c+=texture2D(vol,uv0).rgb;c+=texture2D(glow,uv0).rgb*bloom;c*=expo;vec2 q=uv0-.5;c*=1.-dot(q,q)*.62;c=aces(c*1.35);
      c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.14);c=mix(c,c*c*(3.-2.*c),.24);c+=mix(vec3(-.004,.002,.008),vec3(.008,.003,-.006),smoothstep(0.,.8,c.g));
      c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*mix(.012,.022,night);gl_FragColor=vec4(c,1.);}`, { map: U(null), ao: U(null), ref: U(null), glow: U(null), depth: U(null), expo: U(1), bloom: U(.1), night: U(0), useAO: U(1), useRef: U(0), time: U(0), px: U(new THREE.Vector2()), vol: U(null), useVol: U(0), blur: U(0), invVP: U(new THREE.Matrix4()), prevVP: U(new THREE.Matrix4()), carI: U(new THREE.Matrix4()) });
  }
  resize(w, h) { const f = (t, s) => t.setSize(Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s))); f(this.main, 1); for (const t of [this.ao, this.ao2, this.ref, this.ref2, this.vol, this.vol2, this.mir]) f(t, .5); this.mips.forEach((t, i) => f(t, .5 ** (i + 1))); }
  #go(m, t, clear = false) { this.quad.material = m; this.r.setRenderTarget(t); this.r.autoClear = clear; this.r.render(this.scene, this.cam); }
  render(scene, camera, o) {
    const r = this.r, keep = r.autoClear, A = this.main; r.setRenderTarget(A); r.autoClear = true; r.render(scene, camera); this.info = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    const c = this.c, half = this.ao, ao = this.cut < 2, ssr = this.q > 1 && this.cut < 1 && o.wet > 0, vol = this.cut < 1 && o.vol, shadow = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; c.depth.value = A.depthTexture; c.invP.value.copy(camera.projectionMatrixInverse); c.px.value.set(1 / half.width, 1 / half.height);
    if (ao) { this.mAO.uniforms.foc.value = camera.projectionMatrix.elements[5] * .5; this.#go(this.mAO, this.ao); this.mBlur.uniforms.map.value = this.ao.texture; this.#go(this.mBlur, this.ao2); }
    if (ssr) { const m = this.mcam; m.projectionMatrix.copy(camera.projectionMatrix); m.projectionMatrixInverse.copy(camera.projectionMatrixInverse); m.matrixWorld.copy(camera.matrixWorld).premultiply(FLIP).multiply(SIDE); m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.matrix.copy(m.matrixWorld); r.setRenderTarget(this.mir); r.autoClear = true; r.render(scene, m); const u = this.mSSR.uniforms; u.map.value = this.mir.texture; u.invV.value.copy(camera.matrixWorld); u.eye.value.copy(camera.position); u.wet.value = o.wet; u.dry.value = o.dry; this.#go(this.mSSR, this.ref); this.mBlur.uniforms.map.value = this.ref.texture; this.#go(this.mBlur, this.ref2); }
    if (vol) { const u = this.mVol.uniforms, V = o.vol; for (const k in V) u[k].value = V[k]; u.useSh.value = V.sh ? 1 : 0; u.invV.value.copy(camera.matrixWorld); u.eye.value.copy(camera.position); this.#go(this.mVol, this.vol); this.mBlur.uniforms.map.value = this.vol.texture; this.#go(this.mBlur, this.vol2); }
    let src = A; this.mips.forEach((t, i) => { const u = this.mDown.uniforms; u.map.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.#go(this.mDown, t); src = t; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i], u = this.mUp.uniforms; u.map.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); this.#go(this.mUp, this.mips[i - 1]); }
    const u = this.mOut.uniforms; u.map.value = A.texture; u.ao.value = this.ao2.texture; u.ref.value = this.ref2.texture; u.glow.value = this.mips[0].texture; u.expo.value = o.expo; u.bloom.value = o.bloom; u.night.value = o.night; u.useAO.value = ao ? 1 : 0; u.useRef.value = ssr ? 1 : 0; u.time.value = performance.now() % 977; u.px.value.set(1 / A.width, 1 / A.height); u.vol.value = this.vol2.texture; u.useVol.value = vol ? 1 : 0;
    const VP = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), jump = this.pe.distanceTo(camera.position) > 6; u.depth.value = A.depthTexture; u.invVP.value.copy(VP).invert(); u.prevVP.value.copy(this.prev); u.blur.value = o.blur && !jump && this.cut < 2 ? o.blur : 0; if (o.car) u.carI.value.copy(o.car).invert(); this.prev.copy(VP); this.pe.copy(camera.position); this.#go(this.mOut, null, true); r.autoClear = keep; r.shadowMap.autoUpdate = shadow;
  }
}
