// Funciones de sombreado compartidas: ruido y charcos (los usan los materiales y el reflejo en pantalla)
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.9375;}
`;
// Agua acumulada en el piso (0 húmedo, 1 charco). `dry`: rectángulos bajo techo, que quedan secos
export const PUDDLE = `
uniform float wet;uniform vec4 dry[4];
float roofed(vec2 p){float d=0.;for(int i=0;i<4;i++){vec2 q=abs(p-dry[i].xy)-dry[i].zw;d=max(d,1.-smoothstep(-1.5,.5,max(q.x,q.y)));}return d;}
float puddle(vec2 p){return smoothstep(.52,.66,fbm(p*.13)+.12*(vn(p*.9)-.5));}
`;
