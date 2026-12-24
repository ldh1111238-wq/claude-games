// 공용 도구: 수학, 잡음, 공유 유니폼, 그림체 셰이더, 조형(SDF), 메셔
import * as THREE from '../lib/three.module.min.js';
export { THREE };
export const { sin, cos, abs, min, max, floor, ceil, sqrt, PI, atan2, hypot, exp, pow, sign, round } = Math;
export const TAU = PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(seed) {
  let s = seed | 0;
  const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.pick = a => a[floor(r() * a.length)];
  return r;
}
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
  const xi = floor(x), yi = floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, o = 4) { let a = .5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; a *= .5; } return s / t; }
export const srgb = h => new THREE.Color(h);              // 16진 sRGB → 선형
export const nextFrame = () => new Promise(r => setTimeout(r, 0));

/* ───── 공유 유니폼 ───── */
const u = v => ({ value: v });
export const U = {
  uTime: u(0), uDT: u(.016), uSnow: u(0), uSniff: u(0), uSniffR: u(0), uNight: u(0), uPowerR: u(0), uLampK: u(0), uWet: u(0), uSee: u(0), uFace: u(0),
  uDog: u(v3()), uDogV: u(v3()), uSunDir: u(v3(.5, .7, .2)), uFogCol: u(srgb('#cfe6f0')), uFogSun: u(srgb('#ffe9c4')), uFogP: u(new THREE.Vector4(.0065, .02, 10, .96)),
  uRim: u(srgb('#ffffff')), uSkyTop: u(srgb('#4a9bd4')), uSkyHor: u(srgb('#dfeef0')), uWind: u(new THREE.Vector2(.8, .3)), uLH: u(new THREE.Vector2(-96, 30)),
  tLamp: u(null), tNoise: u(null), tCell: u(null), tHeight: u(null), tMask: u(null), tFar: u(null), uFarM: u(new THREE.Matrix4()), uFarOn: u(0),
};
export const WORLD = 240;                                  // 세계 한 변(m), 중심이 원점

/* ───── 잡음 텍스처 (이어붙는 256²) ───── */
export function makeNoiseTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(7);
  const tile = (x, y, p, sd) => {
    const xi = floor(x), yi = floor(y), fx = x - xi, fy = y - yi, uu = fx * fx * (3 - 2 * fx), vv = fy * fy * (3 - 2 * fy), H = (a, b) => h2(((a % p) + p) % p + sd * 57, ((b % p) + p) % p + sd * 131);
    return lerp(lerp(H(xi, yi), H(xi + 1, yi), uu), lerp(H(xi, yi + 1), H(xi + 1, yi + 1), uu), vv);
  };
  const oct = (x, y, p, sd, n) => { let a = .5, s = 0, t = 0; for (let i = 0; i < n; i++) { s += a * tile(x * p, y * p, p, sd + i); t += a; p *= 2; a *= .55; } return s / t; };
  const G = 24, pts = []; for (let j = 0; j < G; j++)for (let i = 0; i < G; i++)pts.push([(i + .15 + .7 * r()) / G, (j + .15 + .7 * r()) / G]);
  for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, a = x / N, b = y / N; d[i] = oct(a, b, 4, 1, 5) * 255; d[i + 1] = oct(a, b, 8, 9, 4) * 255; d[i + 2] = r() * 255;
    const gx = floor(a * G), gy = floor(b * G); let m1 = 9, m2 = 9;
    for (let oy = -1; oy < 2; oy++)for (let ox = -1; ox < 2; ox++) { const p = pts[((gy + oy + G) % G) * G + (gx + ox + G) % G]; let dx = abs(p[0] - a), dy = abs(p[1] - b); dx = min(dx, 1 - dx); dy = min(dy, 1 - dy); const q = hypot(dx, dy) * G; if (q < m1) { m2 = m1; m1 = q; } else if (q < m2) m2 = q; }
    d[i + 3] = clamp((m2 - m1) * 1.4) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export function makeCellTexture() { // 돌바닥·돌담용 조각 무늬: R 가장자리까지 거리, G 조각마다 다른 값, B 가운데까지 거리
  const N = 512, G = 16, d = new Uint8Array(N * N * 4), r = rng(19), P = Array.from({ length: G * G }, (_, i) => [((i % G) + .16 + .68 * r()) / G, (floor(i / G) + .16 + .68 * r()) / G, r()]);
  for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const a = x / N, b = y / N, gx = floor(a * G), gy = floor(b * G); let m1 = 9, m2 = 9, id = 0; for (let oy = -1; oy < 2; oy++)for (let ox = -1; ox < 2; ox++) { const p = P[((gy + oy + G) % G) * G + (gx + ox + G) % G]; let dx = abs(p[0] - a), dy = abs(p[1] - b); if (dx > .5) dx = 1 - dx; if (dy > .5) dy = 1 - dy; const q = (abs(dx) ** 3 + abs(dy) ** 3) ** .3333 * G; if (q < m1) { m2 = m1; m1 = q; id = p[2]; } else if (q < m2) m2 = q; } const i = (y * N + x) * 4; d[i] = clamp((m2 - m1) * 1.6) * 255; d[i + 1] = id * 255; d[i + 2] = clamp(m1) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* ───── 그림체 셰이더 ───── */
export const G_COMMON = /* glsl */`
uniform float uTime,uSnow,uSniff,uSniffR,uNight,uPowerR,uLampK,uSee,uFace;
uniform vec3 uDog,uSunDir,uFogCol,uFogSun,uRim,uSkyTop,uSkyHor;
uniform vec4 uFogP;uniform vec2 uLH,uWind;
uniform sampler2D tNoise,tLamp,tCell;
float hash1(float n){return fract(sin(n)*43758.5453);}
float hash2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*91.7);}
vec3 fogTint(vec3 v){float s=max(dot(v,uSunDir),0.);return mix(uFogCol,uFogSun,clamp(pow(s,6.)*.9+pow(s,2.)*.25,0.,1.));}
float fogAmt(vec3 wp,vec3 cam){float d=distance(wp,cam);float h=exp(-max(wp.y,0.)*uFogP.y);return uFogP.w*(1.-exp(-max(d-uFogP.z,0.)*uFogP.x*h));}
vec3 sniffCol(vec3 c,vec3 wp){float d=distance(wp.xz,uDog.xz);float k=smoothstep(uSniffR,uSniffR-7.,d)*uSniff;float l=dot(c,vec3(.28,.56,.16));
 vec3 g=mix(vec3(l),vec3(.05,.11,.2),.25)*vec3(.52,.74,1.);c=mix(c,g*.78,k*.9);float r=exp(-(d-uSniffR+3.)*(d-uSniffR+3.)*.1764)*uSniff*smoothstep(75.,20.,uSniffR);return c+vec3(.45,.75,1.)*r*.55;}
float power(vec2 p){return smoothstep(uPowerR,uPowerR-9.,distance(p,uLH));}
float depthA(float d){return 1.-exp(-d*.02);}
`;
const V_PARS = `varying vec3 vWP;uniform float uTime;uniform vec2 uWind;uniform vec3 uDog,uDogV;uniform float uSnow;\n`;
const V_WP = `{vec4 _w=vec4(transformed,1.);
#ifdef USE_INSTANCING
_w=instanceMatrix*_w;
#endif
vWP=(modelMatrix*_w).xyz;}\n`;
// 카메라와 율무 사이를 가리는 것은 점점이 비쳐 보이게
const SEE = `if(uSee>0.){float _cd=distance(vWP,cameraPosition);if(_cd<1.9&&vWP.y>uDog.y+.5&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(.75,1.9,_cd))discard;vec3 _sb=uDog+vec3(0.,.36,0.)-cameraPosition;float _sl=length(_sb);vec3 _sp=vWP-cameraPosition;float _st=dot(_sp,_sb)/_sl;if(_st>0.&&_st<_sl-.62){float _sr=length(_sp-_sb/_sl*_st)*_sl/max(_st,.05);if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<uSee*smoothstep(.90,.44,_sr)*smoothstep(.16,.42,vWP.y-uDog.y))discard;}}
`;
let SHADOW_TAPS = 10;
export const setShadowTaps = n => { SHADOW_TAPS = n; };

// 그림자: 회전 원판 표본 + 멀리는 마을 전체 그림자 지도
export function patchShadow() {
  const c = THREE.ShaderChunk; if (c._yw) return; c._yw = 1;
  const s = c.shadowmap_pars_fragment, a = s.indexOf('float getShadow('), b = s.indexOf('vec2 cubeToUV(');
  c.shadowmap_pars_fragment = s.slice(0, a) + `
  uniform sampler2D tFar;uniform mat4 uFarM;uniform float uFarOn;
  float farShadow(vec3 wp){if(uFarOn<.5)return 1.;vec4 q=uFarM*vec4(wp,1.);vec3 p=q.xyz*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.)return 1.;p.z-=.0022;float s=0.;
   s+=texture2DCompare(tFar,p.xy+vec2(-.0003,-.0001),p.z);s+=texture2DCompare(tFar,p.xy+vec2(.0003,-.0002),p.z);s+=texture2DCompare(tFar,p.xy+vec2(.0001,.0003),p.z);s+=texture2DCompare(tFar,p.xy,p.z);return s*.25;}
  float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
   shadowCoord.xyz/=shadowCoord.w;shadowCoord.z+=shadowBias;vec2 e=abs(shadowCoord.xy-.5);float edge=smoothstep(.5,.44,max(e.x,e.y));float s=1.;
   if(edge>0.&&shadowCoord.z<=1.){float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;s=0.;
    for(int i=0;i<SHTAPS;i++){float f=float(i);float r=sqrt((f+.5)/float(SHTAPS))*shadowRadius;float t=f*2.39996323+a;s+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(t),sin(t))*r/shadowMapSize,shadowCoord.z);}
    s/=float(SHTAPS);}
   float far=edge<1.?farShadow(vWP):1.;
   return mix(1.,mix(far,s,edge),shadowIntensity);}
  ` + s.slice(b);
}

/* mat에 그림체를 입힌다. o: vpars, vert(변형), fpars, albedo(색 바꾸기), light(조도 더하기), emit, post, char(인물), key */
export function soft(mat, o = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, o.uniforms || {});
    sh.defines = sh.defines || {};
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + V_PARS + (o.vpars || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.vnormal || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert || ''))
      .replace('#include <fog_vertex>', V_WP + (o.vend || ''));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n#define SHTAPS ${SHADOW_TAPS}\nvarying vec3 vWP;\n` + G_COMMON + (o.fpars || ''))
      .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', '')
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
        o.wrap ? `float _d=dot(geometryNormal,directLight.direction);float dotNL=smoothstep(${o.wrap[0]},${o.wrap[1]},_d);` : `float _d=dot(geometryNormal,directLight.direction);float dotNL=smoothstep(-.18,.85,_d)*.6+clamp(_d,0.,1.)*.4;dotNL*=smoothstep(-.1,.12,_d);`))
      .replace('#include <alphatest_fragment>', (o.see ? SEE : '') + (o.pre || '') + '\n#include <alphatest_fragment>')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + (o.noflip ? 'normal=normalize(vNormal);' : ''))
      .replace('#include <normal_fragment_maps>', `vec3 wN=inverseTransformDirection(normal,viewMatrix);\n${o.albedo || ''}\n` + (o.noSnow ? '' : `{float _n=texture2D(tNoise,vWP.xz*.11).r;float _s=uSnow*smoothstep(.32,.62,wN.y+(_n-.5)*.5)*${o.snowK || '1.'};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.91,1.)*(.93+.1*_n),clamp(_s,0.,1.));}`))
      .replace('#include <lights_fragment_maps>', `{vec2 _q=vWP.xz/${WORLD.toFixed(1)}+.5;vec4 _l=texture2D(tLamp,_q);float _h=smoothstep(7.5,2.5,vWP.y-_l.a)*(.62+.38*max(wN.y,0.));irradiance+=_l.rgb*_h*uLampK*power(vWP.xz)*3.1;}\n${o.light || ''}${o.char ? 'irradiance+=vec3(1.,.90,.80)*uFace*(.72+.28*wN.y);' : ''}`)
      .replace('#include <opaque_fragment>', `vec3 _v=normalize(vWP-cameraPosition);${o.emit || ''}
       ${o.noRim ? '' : `{float _f=pow(1.-clamp(dot(wN,-_v),0.,1.),3.);float _b=.35+.65*max(dot(_v,uSunDir),0.);outgoingLight+=uRim*_f*_b*${o.rim || '.22'}*(.4+.6*diffuseColor.rgb);}`}
       #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `{vec3 _c=gl_FragColor.rgb;float _a=gl_FragColor.a;${o.post || ''}
       ${o.char ? '' : '_c=sniffCol(_c,vWP);'}
       _c=mix(_c,${o.char ? 'fogTint(_v)' : 'sniffCol(fogTint(_v),vWP)'},fogAmt(vWP,cameraPosition)${o.fogK ? '*' + o.fogK : ''});
       gl_FragColor=vec4(_c,${o.keepAlpha ? '_a' : 'depthA(distance(vWP,cameraPosition))'});}`);
  };
  const key = 'yw' + (o.key || '') + SHADOW_TAPS;
  mat.customProgramCacheKey = () => key;
  return mat;
}
// 투명 재질이 깊이 값(알파)을 지우지 않게 하는 섞기 설정
export const blendKeep = add => ({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

/* ───── 조형: 부드럽게 이어 붙인 덩어리를 표면망으로 ───── */
// prim: {t:'e',c,r,(q)} 타원체 | {t:'c',a,b,r,r2} 원뿔 캡슐 | {t:'b',c,h,r,(q)} 둥근 상자 ; k: 이어짐, col: 색
const _q = new THREE.Vector3();
function primD(p, x, y, z) { // 자주 불리므로 Math.hypot 대신 직접 계산한다
  if (p.t === 'c') {
    const a = p.a, b = p.b, bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; let ax = x - a[0], ay = y - a[1], az = z - a[2], t = (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t;
    ax -= bx * t; ay -= by * t; az -= bz * t; const r2 = p.r2 === undefined ? p.r : p.r2; return sqrt(ax * ax + ay * ay + az * az) - (p.r + (r2 - p.r) * t);
  }
  let dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
  if (p.q) { _q.set(dx, dy, dz).applyQuaternion(p.q); dx = _q.x; dy = _q.y; dz = _q.z; }
  if (p.t === 'b') { const h = p.h, qx = abs(dx) - h[0], qy = abs(dy) - h[1], qz = abs(dz) - h[2], mx = max(qx, 0), my = max(qy, 0), mz = max(qz, 0); return sqrt(mx * mx + my * my + mz * mz) + min(max(qx, qy, qz), 0) - p.r; }
  const r = p.r; dx /= r[0]; dy /= r[1]; dz /= r[2]; const k0 = sqrt(dx * dx + dy * dy + dz * dz); if (k0 < 1e-6) return -min(r[0], r[1], r[2]);
  dx /= r[0]; dy /= r[1]; dz /= r[2]; return k0 * (k0 - 1) / sqrt(dx * dx + dy * dy + dz * dz);
}
export const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)).invert();
export const mirror = p => { const m = a => [-a[0], a[1], a[2]], o = { ...p }; if (p.c) o.c = m(p.c); if (p.a) { o.a = m(p.a); o.b = m(p.b); } if (p.q) o.q = new THREE.Quaternion(p.q.x, -p.q.y, -p.q.z, p.q.w); if (p.n) o.n = p.n.replace('L', 'R'); return o; };
export const both = ps => ps.flatMap(p => [p, mirror(p)]);

export function sculpt(prims, { cell = .02, k = .04, paint, over, pad = 3, box } = {}) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const p of prims) {
    const R = p.t === 'c' ? max(p.r, p.r2 ?? p.r) : p.t === 'b' ? hypot(...p.h) + p.r : p.q ? max(...p.r) : 0;
    for (let i = 0; i < 3; i++) { const a = p.t === 'c' ? min(p.a[i], p.b[i]) - R : p.c[i] - (R || p.r[i]), b = p.t === 'c' ? max(p.a[i], p.b[i]) + R : p.c[i] + (R || p.r[i]); lo[i] = min(lo[i], a); hi[i] = max(hi[i], b); }
  }
  if (box) for (let i = 0; i < 3; i++) { lo[i] = max(lo[i], box[0][i]); hi[i] = min(hi[i], box[1][i]); } // 일부분만 촘촘하게 빚을 때
  const nx = ceil((hi[0] - lo[0]) / cell) + pad * 2, ny = ceil((hi[1] - lo[1]) / cell) + pad * 2, nz = ceil((hi[2] - lo[2]) / cell) + pad * 2;
  const ox = (lo[0] + hi[0]) / 2 - (nx - 1) * cell / 2, oy = (lo[1] + hi[1]) / 2 - (ny - 1) * cell / 2, oz = (lo[2] + hi[2]) / 2 - (nz - 1) * cell / 2;
  const f = (x, y, z, L = prims) => { let d = 1e3; for (const p of L) { const e = primD(p, x, y, z), kk = p.k ?? k; if (p.cut) { const g = p.k ? max(p.k - abs(d + e), 0) / p.k : 0; d = max(d, -e) + g * g * (p.k || 0) * .25; continue; } const h = max(kk - abs(d - e), 0) / kk; d = min(d, e) - h * h * kk * .25; } return d; };
  const D = new Float32Array(nx * ny * nz).fill(1), id = (i, j, l) => (l * ny + j) * nx + i, B = 4, half = (B * .5 * 1.7321 + 1) * cell, bx = ceil(nx / B), by = ceil(ny / B), near = [], own = [];
  for (let l = 0; l < nz; l += B)for (let j = 0; j < ny; j += B)for (let i = 0; i < nx; i += B) {
    const X = ox + (i + B / 2 - .5) * cell, Y = oy + (j + B / 2 - .5) * cell, Z = oz + (l + B / 2 - .5) * cell, c = f(X, Y, Z), full = abs(c) < half * 1.35; let q = null;
    if (full) { let lo = 1e3; const es = prims.map(p => { const e = primD(p, X, Y, Z); if (!p.cut && e < lo) lo = e; return e; }); const hb = B * cell * 1.17 * 2; q = prims.filter((p, n) => es[n] < (p.cut ? hb : lo + hb + (p.k ?? k))); near[((l / B) * by + j / B) * bx + i / B] = q; } // 이 칸에 닿는 덩어리만 계산한다
    for (let c1 = l; c1 < min(l + B, nz); c1++)for (let b1 = j; b1 < min(j + B, ny); b1++)for (let a1 = i; a1 < min(i + B, nx); a1++)D[id(a1, b1, c1)] = full ? f(ox + a1 * cell, oy + b1 * cell, oz + c1 * cell, q) : c;
  }
  const V = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let l = 0; l < nz - 1; l++)for (let j = 0; j < ny - 1; j++)for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = C.map((c, n) => { const d = D[id(i + c[0], j + c[1], l + c[2])]; if (d < 0) m |= 1 << n; return d; }); if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]), A = C[a], Q = C[b]; x += lerp(A[0], Q[0], t); y += lerp(A[1], Q[1], t); z += lerp(A[2], Q[2], t); n++; }
    V[id(i, j, l)] = pos.length / 3; own.push(near[(floor(l / B) * by + floor(j / B)) * bx + floor(i / B)] || prims); pos.push(ox + (i + x / n) * cell, oy + (j + y / n) * cell, oz + (l + z / n) * cell);
  }
  const quad = (a, b, c, d, fl) => { if (min(a, b, c, d) < 0) return; fl ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let l = 1; l < nz - 1; l++)for (let j = 1; j < ny - 1; j++)for (let i = 1; i < nx - 1; i++) {
    const s = D[id(i, j, l)] < 0;
    if (s !== D[id(i + 1, j, l)] < 0) quad(V[id(i, j - 1, l - 1)], V[id(i, j, l - 1)], V[id(i, j, l)], V[id(i, j - 1, l)], s);
    if (s !== D[id(i, j + 1, l)] < 0) quad(V[id(i - 1, j, l - 1)], V[id(i - 1, j, l)], V[id(i, j, l)], V[id(i, j, l - 1)], s);
    if (s !== D[id(i, j, l + 1)] < 0) quad(V[id(i - 1, j - 1, l)], V[id(i, j - 1, l)], V[id(i, j, l)], V[id(i - 1, j, l)], s);
  }
  const n = pos.length / 3, P = new Float32Array(pos), N = new Float32Array(n * 3), K = new Float32Array(n * 3), e = cell * .5, col = new THREE.Color(), tmp = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz; const w = own[i];
    for (let it = 0; it < 2; it++) { const d = f(x, y, z, w); gx = f(x + e, y, z, w) - f(x - e, y, z, w); gy = f(x, y + e, z, w) - f(x, y - e, z, w); gz = f(x, y, z + e, w) - f(x, y, z - e, w); const L = hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L; if (it === 0) { const s = clamp(d, -cell, cell); x -= gx * s; y -= gy * s; z -= gz * s; } }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N[i * 3] = gx; N[i * 3 + 1] = gy; N[i * 3 + 2] = gz;
    if (paint) { paint(x, y, z, gx, gy, gz, col); }
    else { let w = 0; tmp[0] = tmp[1] = tmp[2] = 0; for (const p of prims) { if (p.cut || !p.col) continue; const q = exp(-max(primD(p, x, y, z), 0) * (p.sharp || 160)) + 1e-9; w += q; tmp[0] += p.col.r * q; tmp[1] += p.col.g * q; tmp[2] += p.col.b * q; } col.setRGB(tmp[0] / w, tmp[1] / w, tmp[2] / w, THREE.LinearSRGBColorSpace); if (over) over(x, y, z, col); }
    K[i * 3] = col.r; K[i * 3 + 1] = col.g; K[i * 3 + 2] = col.b;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(idx); g.userData.sdf = f; return g;
}

/* ───── 메셔: 건물과 소품을 한 덩어리로 모은다 ───── */
// aMat = (무늬 번호, 밤에 빛나는 정도, 눈 쌓임, 바람)
export const PAT = { plain: 0, stone: 1, tile: 2, wood: 3, brick: 4, plaster: 5, corr: 6, concrete: 7, stripe: 8, glass: 9, bark: 10, thatch: 11, glow: 12, rope: 13 };
export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.m = []; this.i = []; this.st = [new THREE.Matrix4()]; }
  get M() { return this.st[this.st.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) { const m = new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(s, s, s)); this.st.push(this.M.clone().multiply(m)); return this; }
  pop() { this.st.pop(); return this; }
  vert(P, N, C, uv, o) { const p = P.clone().applyMatrix4(this.M), n = N.clone().transformDirection(this.M), k = this.p.length / 3; this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(C.r, C.g, C.b); this.u.push(uv[0], uv[1]); this.m.push(o.pat || 0, o.em || 0, o.snow ?? 1, o.wind || 0); return k; }
  geo(g, o = {}, m) { // three 지오메트리를 합친다
    const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, K = g.attributes.color, base = this.p.length / 3, a = v3(), b = v3(), col = o.col ? srgb(o.col) : srgb('#fff'), nm = m && new THREE.Matrix3().getNormalMatrix(m), us = o.us || [1, 1], c2 = new THREE.Color();
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(N, i); if (m) { a.applyMatrix4(m); b.applyMatrix3(nm).normalize(); } if (K) c2.setRGB(K.getX(i), K.getY(i), K.getZ(i), THREE.LinearSRGBColorSpace); else c2.copy(col); if (o.shade) c2.multiplyScalar(o.shade(a, b)); this.vert(a, b, c2, T ? [T.getX(i) * us[0], T.getY(i) * us[1]] : [0, 0], o); }
    if (g.index) for (let i = 0; i < g.index.count; i++)this.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++)this.i.push(base + i); return this;
  }
  quad(a, b, c, d, o = {}, uv) { // 반시계로 네 점
    const n = v3().subVectors(b, a).cross(v3().subVectors(d, a)).normalize(), col = o.C || srgb(o.col || '#fff'), w = a.distanceTo(b), h = a.distanceTo(d); uv = uv || [[0, 0], [w, 0], [w, h], [0, h]];
    const k = [a, b, c, d].map((p, i) => this.vert(p, n, col, uv[i], o)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); return this;
  }
  // 모서리를 깎은 상자. (x,y,z)는 바닥 중심
  box(x, y, z, w, h, d, o = {}) {
    const b = min(o.b ?? .03, w * .45, h * .45, d * .45), X = w / 2, Z = d / 2, col = o.C || srgb(o.col || '#fff'), top = o.top ? srgb(o.top) : col; if (o.ry || o.rx || o.rz) { this.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0); x = y = z = 0; o = { ...o, _p: 1 }; }
    const F = (N, U1, V1, nd, ud, vd, c, uo) => { const n = v3(...N), uu = v3(...U1), vv = v3(...V1), ce = v3(x, y + h / 2, z).addScaledVector(n, nd), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => { const p = ce.clone().addScaledVector(uu, s * (ud - b)).addScaledVector(vv, t * (vd - b)); return this.vert(p, n, c, [s * (ud - b) + (uo || 0), t * (vd - b) + (N[1] ? 0 : h / 2)], o); }); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); return q; };
    const f = F([0, 0, 1], [1, 0, 0], [0, 1, 0], Z, X, h / 2, col), k = F([0, 0, -1], [-1, 0, 0], [0, 1, 0], Z, X, h / 2, col), r = F([1, 0, 0], [0, 0, -1], [0, 1, 0], X, Z, h / 2, col), l = F([-1, 0, 0], [0, 0, 1], [0, 1, 0], X, Z, h / 2, col), t = F([0, 1, 0], [1, 0, 0], [0, 0, -1], h / 2, X, Z, top), u1 = F([0, -1, 0], [1, 0, 0], [0, 0, 1], h / 2, X, Z, col);
    const q = (a, b1, c, d1) => this.i.push(a, b1, c, a, c, d1);
    if (b > .001) { q(f[1], r[0], r[3], f[2]); q(r[1], k[0], k[3], r[2]); q(k[1], l[0], l[3], k[2]); q(l[1], f[0], f[3], l[2]); q(f[3], f[2], t[1], t[0]); q(r[3], r[2], t[2], t[1]); q(k[3], k[2], t[3], t[2]); q(l[3], l[2], t[0], t[3]); q(u1[3], u1[2], f[1], f[0]); q(u1[2], u1[1], r[1], r[0]); q(u1[1], u1[0], k[1], k[0]); q(u1[0], u1[3], l[1], l[0]);
      const tr = (a, b1, c) => this.i.push(a, b1, c); tr(f[2], r[3], t[1]); tr(r[2], k[3], t[2]); tr(k[2], l[3], t[3]); tr(l[2], f[3], t[0]); tr(f[1], u1[2], r[0]); tr(r[1], u1[1], k[0]); tr(k[1], u1[0], l[0]); tr(l[1], u1[3], f[0]); }
    if (o._p) this.pop(); return this;
  }
  cyl(x, y, z, r0, r1, h, o = {}) { const s = o.seg || 12, col = o.C || srgb(o.col || '#fff'), sl = (r0 - r1) / h, a = [], b = []; if (o.rx || o.rz || o.ry) { this.push(x, y, z, o.ry || 0, 1, o.rx || 0, o.rz || 0); x = y = z = 0; o = { ...o, _p: 1 }; }
    for (let i = 0; i <= s; i++) { const t = i / s * TAU, c = cos(t), n = sin(t), N = v3(c, sl, n).normalize(); a.push(this.vert(v3(x + c * r0, y, z + n * r0), N, col, [t * r0, 0], o)); b.push(this.vert(v3(x + c * r1, y + h, z + n * r1), N, col, [t * r0, h], o)); }
    for (let i = 0; i < s; i++)this.i.push(a[i], b[i], b[i + 1], a[i], b[i + 1], a[i + 1]);
    const cap = (yy, r, up) => { if (r < .002) return; const m = this.vert(v3(x, yy, z), v3(0, up, 0), o.top ? srgb(o.top) : col, [0, 0], o), e = []; for (let i = 0; i <= s; i++) { const t = i / s * TAU; e.push(this.vert(v3(x + cos(t) * r, yy, z + sin(t) * r), v3(0, up, 0), o.top ? srgb(o.top) : col, [cos(t) * r, sin(t) * r], o)); } for (let i = 0; i < s; i++)up > 0 ? this.i.push(m, e[i + 1], e[i]) : this.i.push(m, e[i], e[i + 1]); };
    if (!o.open) { cap(y + h, r1, 1); cap(y, r0, -1); } if (o._p) this.pop(); return this; }
  ball(x, y, z, r, o = {}) { const g = new THREE.SphereGeometry(1, o.seg || 12, o.segV || 8); const R = Array.isArray(r) ? r : [r, r, r]; return this.geo(g, o, new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), v3(...R))); }
  lathe(x, y, z, prof, o = {}) { const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), o.seg || 16); return this.geo(g, { ...o, us: [prof[0][0] * TAU || 1, 1] }, new THREE.Matrix4().makeTranslation(x, y, z)); }
  tube(pts, rad, o = {}) { // 점 목록을 따라가는 관
    const s = o.seg || 7, col = o.C || srgb(o.col || '#fff'), col2 = o.col2 ? srgb(o.col2) : null, R = typeof rad === 'function' ? rad : () => rad; let T = v3(), nn = v3(0, 0, 1), prev = null, len = 0; const c = new THREE.Color();
    pts.forEach((p, i) => { T.subVectors(pts[min(i + 1, pts.length - 1)], pts[max(i - 1, 0)]).normalize(); if (i === 0) { nn = abs(T.y) > .9 ? v3(1, 0, 0) : v3(0, 1, 0); } nn.sub(T.clone().multiplyScalar(nn.dot(T))).normalize(); const bb = v3().crossVectors(T, nn), t = i / (pts.length - 1), r = R(t), ring = []; if (i) len += p.distanceTo(pts[i - 1]); c.copy(col); if (col2) c.lerp(col2, t);
      for (let j = 0; j <= s; j++) { const a = j / s * TAU, d = nn.clone().multiplyScalar(cos(a)).addScaledVector(bb, sin(a)); ring.push(this.vert(p.clone().addScaledVector(d, r), d, c, [a * r, len], o)); }
      if (prev) for (let j = 0; j < s; j++)this.i.push(prev[j], prev[j + 1], ring[j + 1], prev[j], ring[j + 1], ring[j]); prev = ring; }); return this; }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 4)); g.setIndex(this.i); return g; }
  get count() { return this.i.length / 3; }
}
export function canvasTex(w, h, draw, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = o.ani || 4; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
