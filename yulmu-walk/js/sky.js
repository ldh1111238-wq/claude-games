// 하늘, 구름, 별, 먼 산, 바다, 연못과 하루의 빛
import { THREE, sin, cos, abs, min, max, PI, TAU, hypot, clamp, lerp, smooth, noise, fbm, v3, srgb, U, G_COMMON, WORLD, rng } from './core.js';
import { POND, shoreX } from './terrain.js';

const SKY_FN = `
vec3 skyColor(vec3 d,float cl){float h=clamp(d.y,0.,1.);float t=1.-pow(1.-h,3.2);vec3 c=mix(uSkyHor,uSkyTop,t);float s=max(dot(d,uSunDir),0.);c+=uFogSun*(pow(s,6.)*.30*pow(1.-h,3.)+pow(s,90.)*.45*uSunVis);c+=uSunCol*smoothstep(.99935,.99962,s)*uSunVis*5.;
 if(cl>0.&&d.y>.005){vec2 p=d.xz/(d.y+.16);vec2 w=vec2(uTime*.0042,uTime*.0016);float a=texture2D(tNoise,p*.055+w).r,b=texture2D(tNoise,p*.17+w*2.2).g,e=texture2D(tNoise,p*.44+w*3.).r;float n=a*.62+b*.27+e*.13;float m=smoothstep(uCloud.x,uCloud.x+.13,n)*smoothstep(.0,.14,d.y);
  vec2 sd=normalize(uSunDir.xz+1e-4)*.045;float a2=texture2D(tNoise,(p-sd*2.2)*.055+w).r*.62+texture2D(tNoise,(p-sd*2.2)*.17+w*2.2).g*.27+e*.13;float lit=clamp(.5+(a2-n)*-5.5,0.,1.);vec3 cc=mix(uCloudB,uCloudA,lit)+uFogSun*pow(s,8.)*.5*(1.-m*.5);c=mix(c,cc,m*uCloud.y*cl);}
 return c;}`;
export const SK = { uSunVis: { value: 1 }, uSunCol: { value: srgb('#fff0cf') }, uMoonDir: { value: v3(-.4, .5, -.6).normalize() }, uCloud: { value: new THREE.Vector2(.415, .98) }, uCloudA: { value: srgb('#ffffff') }, uCloudB: { value: srgb('#b9c9da') }, uStar: { value: 0 } };
const SKU = 'uniform float uSunVis,uStar;uniform vec3 uSunCol,uCloudA,uCloudB,uMoonDir;uniform vec2 uCloud;\n';

export function skyDome() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...U, ...SK }, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: G_COMMON + SKU + SKY_FN + `varying vec3 vD;
    void main(){vec3 d=normalize(vD);vec3 c=skyColor(d,1.);
     if(uStar>0.&&d.y>0.){vec3 q=d*150.;vec3 g=floor(q);float h=hash2(g.xy+g.z*17.3);if(h>.9935){vec3 f=fract(q)-.5;float r=length(f);c+=vec3(.8,.9,1.)*smoothstep(.32,.0,r)*uStar*(.55+.45*sin(uTime*2.+h*900.))*smoothstep(.02,.3,d.y)*(h-.9935)*230.;}
      float md=dot(d,uMoonDir);vec3 up=vec3(0.,1.,0.);vec3 r1=normalize(cross(up,uMoonDir)),r2=cross(uMoonDir,r1);vec2 mp=vec2(dot(d,r1),dot(d,r2))*26.;float disc=smoothstep(1.02,.94,length(mp))*step(0.,md);float cr=texture2D(tNoise,mp*.16+.3).r;c=mix(c,vec3(1.5,1.46,1.30)*(.80+.34*cr),disc*uStar);c+=vec3(.55,.62,.80)*pow(max(md,0.),220.)*.35*uStar+vec3(.35,.45,.7)*pow(max(md,0.),16.)*.10*uStar;}
     float g=step(d.y,0.);c=mix(c,fogTint(vec3(d.x,0.,d.z)),smoothstep(.05,-.02,d.y)*.9);
     float l=dot(c,vec3(.28,.56,.16));float k=uSniff*smoothstep(60.,110.,uSniffR);c=mix(c,mix(vec3(l),vec3(.05,.11,.2),.25)*vec3(.52,.74,1.)*.72,k*.9);
     gl_FragColor=vec4(c,.9999);}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

/* 먼 산: 세 겹의 실루엣 */
export function mountains() {
  const g = new THREE.Group(); [[520, 62, '#8f9f97', .42, 5], [760, 105, '#a3b2b3', .64, 17], [1080, 150, '#c1caca', .80, 41]].forEach(([R, H, col, fog, sd]) => { const n = 220, P = [], C = [], I = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, x = cos(a), z = sin(a), west = smooth(.35, -.35, x), k = fbm(x * 3.1 + sd, z * 3.1 + sd * 2, 5) * .75 + noise(x * 10 + sd, z * 10 + 40) * .25, h = H * (.22 + 1.15 * k * k * 1.5) * (1 - west * .86) - west * 6; P.push(x * R, -30, z * R, x * R, h, z * R); C.push(0, 1); if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('aH', new THREE.Float32BufferAttribute(C, 1)); b.setIndex(I);
    const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uCol: { value: srgb(col) }, uFo: { value: fog }, uAmb: AMB }, vertexShader: `attribute float aH;varying float vH;varying vec3 vWP;void main(){vH=aH;vWP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: G_COMMON + `uniform vec3 uCol,uAmb;uniform float uFo;varying float vH;varying vec3 vWP;void main(){vec3 v=normalize(vWP-cameraPosition);float n=texture2D(tNoise,vec2(atan(vWP.z,vWP.x)*3.,vWP.y*.012)).r;vec3 c=uCol*(.72+.5*n)*uAmb;c=mix(c,vec3(.80,.87,.98)*uAmb,uSnow*smoothstep(.28,.62,vH*.7+n*.4));vec3 f=mix(fogTint(v),uSkyHor,.45);c=mix(c,f,clamp(uFo+(1.-vH)*.30,0.,.97));float l=dot(c,vec3(.28,.56,.16));c=mix(c,vec3(l)*vec3(.42,.60,.84)*.8,uSniff*smoothstep(60.,110.,uSniffR)*.9);gl_FragColor=vec4(c,.9998);}` })); m.frustumCulled = false; m.renderOrder = -9; g.add(m); }); return g;
}
const AMB = { value: v3(1, 1, 1) };

/* 바다와 연못 */
export const SEA = { uLights: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uRip: { value: new THREE.Vector4(0, 0, -9, 0) }, uBeam: { value: new THREE.Vector4(0, 0, 0, 0) } };
function waterMat(pond) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...SK, ...SEA, uAmb: AMB, uLv: { value: pond ? POND.y : 0 } }, defines: pond ? { POND: 1 } : {}, vertexShader: `varying vec3 vWP;uniform float uTime;void main(){vec4 w=modelMatrix*vec4(position,1.);
   #ifndef POND
    float k=smoothstep(400.,40.,length(w.xz));w.y+=(sin(w.x*.22+uTime*.9)+sin(w.z*.17-uTime*.7+w.x*.08))*.055*k;
   #endif
    vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: G_COMMON + SKU + SKY_FN + `uniform vec4 uLights[12];uniform vec4 uRip,uBeam;uniform vec3 uAmb;uniform float uLv;varying vec3 vWP;
    void main(){vec3 V=normalize(vWP-cameraPosition);float dist=distance(vWP,cameraPosition);vec2 p=vWP.xz;
     #ifdef POND
      float sc=1.7,sp=.35;
     #else
      float sc=1.,sp=1.;
     #endif
     vec2 q=p*sc;float t=uTime*sp;vec4 a=texture2D(tNoise,q*.043+vec2(t*.011,t*.007)),b=texture2D(tNoise,q*.115-vec2(t*.013,-t*.017)),c0=texture2D(tNoise,q*.31+vec2(-t*.03,t*.022));
     vec2 g=(vec2(a.r,a.g)-.5)*.75+(vec2(b.g,b.r)-.5)*.62+(vec2(c0.r,c0.g)-.5)*.40*smoothstep(90.,8.,dist);float amp=mix(.30,.085,smoothstep(12.,220.,dist));
     #ifdef POND
      amp*=.38;
     #endif
     float rp=distance(p,uRip.xy),ra=uTime-uRip.z;if(uRip.w>0.){float w=sin(rp*16.-ra*13.)*exp(-rp*1.1)*uRip.w;g+=normalize(p-uRip.xy+1e-3)*w*1.6;}
     vec3 N=normalize(vec3(g.x*amp,1.,g.y*amp));vec3 R=reflect(V,N);R.y=abs(R.y);float F=.035+.965*pow(1.-clamp(dot(N,-V),0.,1.),5.);
     float h=0.;vec2 uv=p/${WORLD.toFixed(1)}+.5;float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
     #ifdef POND
      float depth=1.2;vec3 deep=vec3(.055,.135,.105),shal=vec3(.16,.25,.15);
     #else
      float sx=-58.+6.*sin(p.y*.045+1.2)+3.*sin(p.y*.11+.5);float off=sx-p.x;float depth=max(off*.15,0.);vec3 deep=vec3(.012,.115,.170),shal=vec3(.085,.42,.43);
     #endif
     vec3 body=mix(shal,deep,1.-exp(-depth*.62))*uAmb;vec3 sky=skyColor(normalize(vec3(R.x,max(R.y,.02),R.z)),.55);vec3 c=mix(body,sky,clamp(F,0.,1.));
     float s=max(dot(R,uSunDir),0.);c+=uSunCol*(pow(s,420.)*5.+pow(s,60.)*.35)*uSunVis;vec3 mr=R;c+=vec3(.75,.85,1.)*pow(max(dot(mr,uMoonDir),0.),260.)*1.6*uStar;
     for(int i=0;i<12;i++){vec4 L=uLights[i];if(L.w<=0.)continue;vec3 d=L.xyz-vWP;float ld=length(d);d/=ld;vec2 hz=normalize(R.xz),hd=normalize(d.xz);float al=max(dot(hz,hd),0.);float st=pow(al,900.)*smoothstep(-.12,.0,R.y-d.y+.10)*smoothstep(.55,.0,abs(R.y-d.y));c+=vec3(1.,.72,.38)*st*L.w*uNight*power(L.xz)*2.4/(1.+ld*.03);}
     if(uBeam.w>0.){vec2 bd=p-uLH;float bl=length(bd);float k=pow(max(dot(bd/bl,uBeam.xy),0.),160.);c+=vec3(1.,.93,.74)*k*uBeam.w*.55*exp(-bl*.010)*(.5+c0.r);}
     #ifndef POND
      float n1=texture2D(tNoise,p*.09+vec2(0.,t*.01)).r;float wv=off+sin(t*.55+p.y*.09)*.62+(n1-.5)*2.6;float fo=smoothstep(.9,.15,abs(wv-.35))*.9;float w2=fract(off*.115-t*.085+n1*.35);fo=max(fo,smoothstep(.0,.05,w2)*smoothstep(.30,.05,w2)*smoothstep(12.,2.5,off)*step(.42,c0.r+n1*.3)*.75);fo*=smoothstep(.34,.60,c0.a*.45+c0.r*.7)*step(-1.5,off);float cap=smoothstep(.70,.78,a.r*.5+b.g*.5)*smoothstep(.45,.62,c0.r)*smoothstep(220.,30.,dist)*.35;fo*=1.-smoothstep(2.,-3.,abs(p.y-29.)-14.)*.85;c=mix(c,vec3(.93,.97,.97)*uAmb*1.05,clamp(fo+cap,0.,1.));
     #endif
     c=sniffCol(c,vWP);c=mix(c,sniffCol(fogTint(V),vWP),clamp(fogAmt(vWP,cameraPosition)*1.02,0.,1.)*step(0.,1.));gl_FragColor=vec4(c,depthA(dist));}` });
}
export function water() {
  const g = new THREE.Group(); const s = new THREE.PlaneGeometry(1, 1, 96, 96).rotateX(-PI / 2), P = s.attributes.position; for (let i = 0; i < P.count; i++) { const f = q => Math.sign(q) * (abs(q) * 2) ** 2.6 * 1500; P.setX(i, f(P.getX(i)) - 60); P.setZ(i, f(P.getZ(i))); } const sea = new THREE.Mesh(s, waterMat(false)); sea.frustumCulled = false; g.add(sea);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 2.6, 48).rotateX(-PI / 2), waterMat(true)); pond.position.set(POND.x, POND.y, POND.z); g.add(pond); return { group: g, sea, pond };
}

/* ───── 하루의 빛: 시각마다 열쇠 색 ───── */
const K = (h, o) => ({ h, ...o });
const KEYS = [
  K(5.6, { top: '#22366f', hor: '#d59a92', sun: '#ffb184', si: .9, sky: '#7f90c4', gnd: '#6d5f6a', ai: 1.15, fog: '#b99aa6', fs: '#ffc29a', den: .0085, ca: '#f3b9a8', cb: '#7d7aa6', ex: 1.0, sat: 1.02, lift: [.012, .006, .020], gain: [1.02, .99, 1.0], night: .55, star: .25 }),
  K(7.6, { top: '#9cc4e4', hor: '#ffe9d2', sun: '#ffe1b6', si: 2.45, sky: '#d2e4f2', gnd: '#dcbf9f', ai: 2.02, fog: '#f9ead9', fs: '#ffe6bc', den: .0068, ca: '#fff7ee', cb: '#dcd6de', ex: 1.10, sat: 1.02, lift: [.034, .022, .020], gain: [1.04, 1.0, .95], night: 0, star: 0 }),
  K(11, { top: '#92c1e6', hor: '#f7ecdf', sun: '#fff0d2', si: 2.55, sky: '#c9def0', gnd: '#d5bb99', ai: 1.96, fog: '#f8ecdc', fs: '#fff0d0', den: .0064, ca: '#fffaf2', cb: '#d9d7e0', ex: 1.06, sat: 1.0, lift: [.028, .020, .022], gain: [1.035, 1.0, .955], night: 0, star: 0 }),
  K(14.6, { top: '#98c2e3', hor: '#fbe8d3', sun: '#ffe9c4', si: 2.55, sky: '#cbdeee', gnd: '#d6b592', ai: 1.92, fog: '#f9e7d3', fs: '#ffe9c0', den: .0064, ca: '#fff8ee', cb: '#dcd5da', ex: 1.06, sat: 1.02, lift: [.030, .020, .022], gain: [1.04, 1.0, .95], night: 0, star: 0 }),
  K(16.6, { top: '#7d9cc9', hor: '#ffd9a4', sun: '#ffc47c', si: 2.45, sky: '#b9bddc', gnd: '#c99b72', ai: 1.62, fog: '#f9dcb6', fs: '#ffcf88', den: .0070, ca: '#fff1d8', cb: '#d2b3ad', ex: 1.02, sat: 1.06, lift: [.036, .018, .022], gain: [1.06, 1.0, .93], night: .06, star: 0 }),
  K(17.5, { top: '#585fa2', hor: '#ff9d66', sun: '#ff8a4c', si: 2.35, sky: '#9a93cc', gnd: '#a86d60', ai: 1.22, fog: '#f0a37c', fs: '#ff9e5c', den: .0066, ca: '#ffb98f', cb: '#8f739a', ex: 1.03, sat: 1.08, lift: [.030, .010, .024], gain: [1.05, .99, .95], night: .40, star: .04 }),
  K(18.4, { top: '#26367a', hor: '#b9708e', sun: '#a8a0e0', si: .85, sky: '#6b74ba', gnd: '#584e74', ai: 1.02, fog: '#7c6a9a', fs: '#d9849a', den: .0068, ca: '#b98aa8', cb: '#4d4c80', ex: 1.10, sat: 1.06, lift: [.010, .006, .034], gain: [1.0, .98, 1.04], night: 1, star: .5 }),
  K(20.5, { top: '#0f1d48', hor: '#324a82', sun: '#a9c2ff', si: 1.05, sky: '#4c62a6', gnd: '#2c3560', ai: .98, fog: '#2c4070', fs: '#4a64a0', den: .0062, ca: '#5b6ea0', cb: '#1d2a55', ex: 1.16, sat: 1.04, lift: [.004, .008, .034], gain: [.98, .99, 1.06], night: 1, star: 1 }),
  K(23.5, { top: '#2c3b6b', hor: '#66789f', sun: '#c3d2ff', si: 1.0, sky: '#7486ba', gnd: '#6a78a6', ai: 1.18, fog: '#5c6e9a', fs: '#7f8fb8', den: .0105, ca: '#8793b8', cb: '#4a5887', ex: 1.12, sat: 1.0, lift: [.006, .010, .034], gain: [.99, .99, 1.05], night: 1, star: .12 }), // 눈 오는 밤
];
const cA = new THREE.Color(), cB = new THREE.Color();
export class Daylight {
  constructor(scene, post) {
    this.post = post; this.hour = 8; this.sun = new THREE.DirectionalLight('#fff', 3); this.hemi = new THREE.HemisphereLight('#fff', '#fff', 1); scene.add(this.sun, this.sun.target, this.hemi); this.snowNight = 0; this.dirty = 1; this.lastDir = v3(); this.ex = 1;
  }
  apply(h) {
    this.hour = h; let i = 0; while (i < KEYS.length - 2 && h > KEYS[i + 1].h) i++; const a = KEYS[i], b = KEYS[i + 1], t = smooth(0, 1, clamp((h - a.h) / (b.h - a.h))); const C = (k, o) => o.copy(cA.set(a[k])).lerp(cB.set(b[k]), t), F = k => lerp(a[k], b[k], t), VV = (k, o) => o.set(lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t), lerp(a[k][2], b[k][2], t));
    C('top', U.uSkyTop.value); C('hor', U.uSkyHor.value); C('fog', U.uFogCol.value); C('fs', U.uFogSun.value); C('ca', SK.uCloudA.value); C('cb', SK.uCloudB.value); C('sun', this.sun.color); this.sun.intensity = F('si'); C('sky', this.hemi.color); C('gnd', this.hemi.groundColor); this.hemi.intensity = F('ai') * (this.fill || 1); U.uFogP.value.set(F('den'), .018, 12, .93); U.uNight.value = F('night'); SK.uStar.value = F('star'); U.uLampK.value = smooth(.25, .95, U.uNight.value); U.uRim.value.copy(U.uSkyHor.value).lerp(this.sun.color, .5);
    // 해는 동쪽(+x)에서 떠서 바다(−x)로 진다. 저녁 뒤에는 달빛
    const day = clamp((h - 6) / 11.9), az = PI * day, el = sin(PI * clamp((h - 6) / 11.9, .02, .98)); const sd = U.uSunDir.value; if (h < 17.95) { sd.set(cos(az), max(.035, el * .86), .46 + .16 * sin(az)).normalize(); SK.uSunVis.value = smooth(18.0, 17.8, h) * (1 - U.uSnow.value * 0); SK.uSunCol.value.copy(this.sun.color); }
    else { const m = SK.uMoonDir.value; sd.copy(m); SK.uSunVis.value = 0; } const L = this.dir ||= v3(); L.copy(sd); if (h < 17.95) L.y = max(L.y, .30); else L.y = max(L.y, .55); L.normalize();
    const night = smooth(17.6, 18.3, h); this.sun.intensity *= 1 - .9 * (smooth(17.65, 17.93, h) * smooth(18.35, 17.96, h)); AMB.value.set(1, 1, 1).lerp(v3(.20, .27, .46), night).multiplyScalar(lerp(1, .82, smooth(16.4, 17.5, h) * (1 - night))); const p = this.post?.u; if (p) { p.exposure.value = F('ex') * this.ex; p.sat.value = F('sat'); VV('lift', p.lift.value); VV('gain', p.gain.value); }
    if (this.lastDir.distanceTo(L) > .012) { this.lastDir.copy(L); this.dirty = 1; }
  }
}
