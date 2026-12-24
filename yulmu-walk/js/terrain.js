// 땅: 높이, 길, 지면 재질, 바닥 판정
import { THREE, sin, cos, abs, min, max, sqrt, floor, exp, hypot, clamp, lerp, smooth, noise, fbm, v3, U, soft, WORLD } from './core.js';

const N = 257, S = WORLD, C = S / (N - 1), H = new Float32Array(N * N);
export const shoreX = z => -58 + 6 * sin(z * .045 + 1.2) + 3 * sin(z * .11 + .5);
export const PATHS = {
  alley: { w: 4.4, t: 'stone', p: [[34, 11], [26, 9], [16, 6], [6, 3], [-6, 1], [-18, 4], [-30, 10], [-41, 17], [-51, 23]] },
  north: { w: 3.2, t: 'dirt', p: [[6, 3], [7, -8], [5, -20], [7, -32], [10, -44], [12, -53]] },
  cosmos: { w: 2.0, t: 'dirt', p: [[12, -50], [22, -47], [34, -43], [46, -37], [53, -26], [51, -12], [44, 0], [36, 10]] },
  bamboo: { w: 1.9, t: 'dirt', p: [[5, -24], [-6, -32], [-18, -40], [-29, -47], [-39, -53]] },
  park: { w: 2.5, t: 'dirt', p: [[6, 3], [10, 14], [18, 26], [28, 33], [38, 40], [46, 47]] },
  pond: { w: 1.7, t: 'dirt', p: [[18, 26], [9, 34], [6, 46], [12, 59], [26, 63], [38, 57], [46, 47]] },
  shore: { w: 2.0, t: 'dirt', p: [[6, 46], [-8, 42], [-22, 34], [-34, 24], [-41, 17]] },
  beach: { w: 1.8, t: 'dirt', p: [[-49, 20], [-45, 8], [-44, -8], [-42, -24], [-38, -38], [-39, -53]] },
  hill: { w: 2.3, t: 'stone', p: [[36, 9], [46, 7], [55, 2], [63, -5], [71, -9], [80, -13]] },
};
export const POND = { x: 23, z: 47, r: 9.6, y: 0 };
const curve = {};
for (const k in PATHS) { const c = new THREE.CatmullRomCurve3(PATHS[k].p.map(q => v3(q[0], 0, q[1])), false, 'centripetal'); c.arcLengthDivisions = 400; curve[k] = c; PATHS[k].len = c.getLength(); }
// 길 위의 한 점: s(m) 만큼 나아간 자리와 방향
export function along(k, s) { const L = PATHS[k].len, t = clamp(s / L), p = curve[k].getPointAt(t), d = curve[k].getTangentAt(t); return { x: p.x, z: p.z, dx: d.x, dz: d.z }; }

const g2 = (x, z, a, b, sx, sz) => exp(-(((x - a) / sx) ** 2 + ((z - b) / sz) ** 2));
function base(x, z) {
  const d = x - shoreX(z); let h = d < 0 ? max(-5, d * .15) : 2.5 * (1 - exp(-d / 17));
  const land = smooth(2, 26, d);
  h += 2.3 * smooth(-12, 42, x) + 15.5 * g2(x, z, 84, -12, 23, 25) + 4.2 * g2(x, z, -42, -62, 18, 17) + 2.0 * g2(x, z, 62, 60, 22, 20);
  h += (13 * smooth(-74, -114, z) + 11 * smooth(76, 116, z)) * smooth(-62, -18, x) + 9 * smooth(97, 120, x);
  h += ((fbm(x * .024 + 5, z * .024 + 2) - .5) * 3.4 + (fbm(x * .10, z * .10 + 40) - .5) * .7) * land;
  return h;
}
/* 평평하게 다질 자리: 건물 터 등 */
export const PADS = [];
export const pad = (x, z, hw, hd, ry = 0, o = {}) => { PADS.push({ x, z, hw, hd, c: cos(ry), s: sin(ry), m: o.m ?? 2.4, h: o.h, dy: o.dy || 0 }); };
const boxDist = (p, x, z) => { const dx = x - p.x, dz = z - p.z, a = abs(dx * p.c - dz * p.s) - p.hw, b = abs(dx * p.s + dz * p.c) - p.hd; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); };

export function buildHeights() {
  for (let j = 0; j < N; j++)for (let i = 0; i < N; i++)H[j * N + i] = base(-S / 2 + i * C, -S / 2 + j * C);
  for (const k in PATHS) { // 길은 가운데 높이를 따라 고르게
    const P = PATHS[k], n = Math.ceil(P.len / 1.2), pts = []; for (let i = 0; i <= n; i++) { const a = along(k, i / n * P.len); pts.push([a.x, a.z, raw(a.x, a.z)]); }
    for (let r = 0; r < 6; r++) for (let i = 1; i < n; i++)pts[i][2] = (pts[i - 1][2] + pts[i][2] * 2 + pts[i + 1][2]) / 4;
    P.pts = pts; const R = P.w / 2 + 2.6, best = new Map();
    for (const [x, z, h] of pts) { const i0 = floor((x - R + S / 2) / C), i1 = Math.ceil((x + R + S / 2) / C), j0 = floor((z - R + S / 2) / C), j1 = Math.ceil((z + R + S / 2) / C); for (let j = max(0, j0); j <= min(N - 1, j1); j++)for (let i = max(0, i0); i <= min(N - 1, i1); i++) { const d = hypot(-S / 2 + i * C - x, -S / 2 + j * C - z), id = j * N + i, q = best.get(id); if (d < R && (!q || d < q[0])) best.set(id, [d, h]); } }
    for (const [id, [d, h]] of best) H[id] = lerp(H[id], h, smooth(R, P.w / 2 + .3, d));
  }
  for (const p of PADS) { if (p.h === undefined) p.h = raw(p.x, p.z); p.h += p.dy; const R = hypot(p.hw, p.hd) + p.m + 1; for (let j = max(0, floor((p.z - R + S / 2) / C)); j <= min(N - 1, (p.z + R + S / 2) / C + 1); j++)for (let i = max(0, floor((p.x - R + S / 2) / C)); i <= min(N - 1, (p.x + R + S / 2) / C + 1); i++) { const d = boxDist(p, -S / 2 + i * C, -S / 2 + j * C); if (d < p.m) H[j * N + i] = lerp(H[j * N + i], p.h, smooth(p.m, .2, d)); } }
  // 연못
  let lv = 0; for (let a = 0; a < 16; a++)lv += raw(POND.x + cos(a / 16 * 6.283) * (POND.r + 1.5), POND.z + sin(a / 16 * 6.283) * (POND.r + 1.5)) / 16; POND.y = lv - .42;
  for (let j = 0; j < N; j++)for (let i = 0; i < N; i++) { const x = -S / 2 + i * C, z = -S / 2 + j * C, d = hypot(x - POND.x, (z - POND.z) * 1.12) + (noise(x * .3, z * .3) - .5) * 2.2; if (d < POND.r + 4) { const id = j * N + i; H[id] = lerp(lerp(H[id], lv, smooth(POND.r + 4, POND.r + .8, d)), POND.y - 1.5, smooth(POND.r + .6, POND.r - 3.6, d)); } }
}
function raw(x, z) { const a = clamp((x + S / 2) / C, 0, N - 1.001), b = clamp((z + S / 2) / C, 0, N - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, k = j * N + i; return lerp(lerp(H[k], H[k + 1], u), lerp(H[k + N], H[k + N + 1], u), v); }
export const heightAt = raw;
export function normalAt(x, z, o = v3()) { const e = .7; return o.set(raw(x - e, z) - raw(x + e, z), 2 * e, raw(x, z - e) - raw(x, z + e)).normalize(); }

/* ───── 부딪힘: 상자와 원, 밟고 설 수 있는 윗면 ───── */
const GRID = 8, cells = new Map(), key = (i, j) => i * 1000 + j;
export const solids = [];
function reg(o, R) { solids.push(o); for (let i = floor((o.x - R) / GRID); i <= floor((o.x + R) / GRID); i++)for (let j = floor((o.z - R) / GRID); j <= floor((o.z + R) / GRID); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); } return o; }
export const addBox = (x, z, w, d, ry, y0, y1, o = {}) => reg({ x, z, hw: w / 2, hd: d / 2, c: cos(ry), s: sin(ry), y0, y1, ...o }, hypot(w, d) / 2 + .6);
export const addCyl = (x, z, r, y0, y1, o = {}) => reg({ x, z, r, y0, y1, ...o }, r + .6);
export const near = (x, z) => cells.get(key(floor(x / GRID), floor(z / GRID))) || [];
const STEP = .34;
export function groundAt(x, z, y = 1e3) { let h = raw(x, z); for (const o of near(x, z)) { if (o.off || o.y1 <= h || o.y1 > y + STEP) continue; if (o.r ? hypot(x - o.x, z - o.z) < o.r : inBox(o, x, z, .02)) h = o.y1; } return h; }
const inBox = (o, x, z, m) => { const dx = x - o.x, dz = z - o.z; return abs(dx * o.c - dz * o.s) < o.hw + m && abs(dx * o.s + dz * o.c) < o.hd + m; };
export function collide(p, r, h) { // p를 밀어낸다
  let hit = null; for (const o of near(p.x, p.z)) {
    if (o.off || p.y > o.y1 - STEP || p.y + h < o.y0) continue; const dx = p.x - o.x, dz = p.z - o.z;
    if (o.r) { const d = hypot(dx, dz), R = o.r + r; if (d < R && d > 1e-4) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); hit = o; } continue; }
    const a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c, qa = clamp(a, -o.hw, o.hw), qb = clamp(b, -o.hd, o.hd); let na = a - qa, nb = b - qb, d = hypot(na, nb);
    if (d >= r) continue; let pa, pb; if (d > 1e-4) { pa = qa + na / d * r; pb = qb + nb / d * r; } else { const ea = o.hw - abs(a), eb = o.hd - abs(b); if (ea < eb) { pa = Math.sign(a || 1) * (o.hw + r); pb = b; } else { pa = a; pb = Math.sign(b || 1) * (o.hd + r); } }
    p.x = o.x + pa * o.c + pb * o.s; p.z = o.z - pa * o.s + pb * o.c; hit = o;
  } return hit;
}
export function blocked(x, y, z) { if (y < raw(x, z) + .25) return true; for (const o of near(x, z)) { if (o.off || o.thin || y > o.y1 || y < o.y0) continue; if (o.r ? hypot(x - o.x, z - o.z) < o.r + .15 : inBox(o, x, z, .2)) return true; } return false; }

/* ───── 지면 무늬 지도 ───── */
export const MASK = 512; const M1 = new Uint8Array(MASK * MASK * 4), M2 = new Uint8Array(MASK * MASK * 4);
export const maskAt = (x, z) => { const i = clamp(floor((x / S + .5) * MASK), 0, MASK - 1), j = clamp(floor((z / S + .5) * MASK), 0, MASK - 1), k = (j * MASK + i) * 4; return [M1[k] / 255, M1[k + 1] / 255, M1[k + 2] / 255, M1[k + 3] / 255, M2[k] / 255, M2[k + 1] / 255, M2[k + 2] / 255]; };
const splat = (A, ch, x, z, r, v, wob = .5) => { const s = MASK / S, R = r * 1.4 + 1; for (let j = max(0, floor((z - R + S / 2) * s)); j < min(MASK, (z + R + S / 2) * s); j++)for (let i = max(0, floor((x - R + S / 2) * s)); i < min(MASK, (x + R + S / 2) * s); i++) { const X = (i + .5) / s - S / 2, Z = (j + .5) / s - S / 2, d = hypot(X - x, Z - z) + (noise(X * .8, Z * .8) - .5) * wob * 2, q = smooth(r + .45, r - .45, d) * v * 255, k = (j * MASK + i) * 4 + ch; if (q > A[k]) A[k] = q; } };
export const litter = (x, z, r, red, v = 1) => splat(M2, red ? 1 : 0, x, z, r, v, 1.6);
export const field = (x, z, r) => splat(M2, 2, x, z, r, 1, 1);
export const bare = (x, z, r) => splat(M1, 0, x, z, r, 1, .8);
export const paveBox = (x, z, hw, hd, ry, ch = 1) => { const p = { x, z, hw, hd, c: cos(ry), s: sin(ry) }, s = MASK / S, R = hypot(hw, hd) + 1; for (let j = max(0, floor((z - R + S / 2) * s)); j < min(MASK, (z + R + S / 2) * s); j++)for (let i = max(0, floor((x - R + S / 2) * s)); i < min(MASK, (x + R + S / 2) * s); i++) { const X = (i + .5) / s - S / 2, Z = (j + .5) / s - S / 2, k = (j * MASK + i) * 4 + ch; M1[k] = max(M1[k], smooth(.3, -.2, boxDist(p, X, Z)) * 255); } };
export function buildMasks() {
  for (const k in PATHS) { const P = PATHS[k]; for (const [x, z] of P.pts) splat(M1, P.t === 'stone' ? 1 : 0, x, z, P.w / 2, 1, P.t === 'stone' ? .22 : .55); }
  const s = MASK / S; for (let j = 0; j < MASK; j++)for (let i = 0; i < MASK; i++) {
    const x = (i + .5) / s - S / 2, z = (j + .5) / s - S / 2, k = (j * MASK + i) * 4, d = x - shoreX(z), n = noise(x * .16, z * .16) * 5, h = raw(x, z); M1[k + 2] = smooth(13 + n, 8 + n, d) * 255;
    const pd = hypot(x - POND.x, (z - POND.z) * 1.12), wet = h < POND.y + .12 && pd < POND.r + 3 ? 1 : 0; const nm = normalAt(x, z, _n);
    let g = 1 - max(M1[k], M1[k + 1], M1[k + 2]) / 255; for (const p of PADS) { if (abs(x - p.x) + abs(z - p.z) > 26) continue; if (p.hw < 90 && !p.grass) g *= smooth(-.2, .8, boxDist(p, x, z)); } g *= smooth(.56, .72, nm.y) * (wet ? 0 : 1); M1[k + 3] = clamp(g) * 255; M2[k + 2] = max(M2[k + 2], wet * 180);
  }
  const mk = A => { const t = new THREE.DataTexture(A, MASK, MASK); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }; U.tMask.value = mk(M1); GU.tMask2.value = mk(M2);
}
const _n = v3();
export const GU = { tMask2: { value: null } };

/* ───── 등불 지도: rgb는 불빛, a는 땅 높이 ───── */
export function buildLampMap(lamps, tops = []) {
  const n = 512, A = new Float32Array(n * n * 4), s = n / S; for (let j = 0; j < n; j++)for (let i = 0; i < n; i++) { const x = (i + .5) / s - S / 2, z = (j + .5) / s - S / 2; let h = raw(x, z); for (const t of tops) if (h < t.y1 && inBox(t, x, z, .8)) h = t.y1; A[(j * n + i) * 4 + 3] = max(h, 0); }
  for (const l of lamps) { const c = new THREE.Color(l.c || '#ffc27a'), R = l.r || 9; for (let j = max(0, floor((l.z - R + S / 2) * s)); j < min(n, (l.z + R + S / 2) * s); j++)for (let i = max(0, floor((l.x - R + S / 2) * s)); i < min(n, (l.x + R + S / 2) * s); i++) { const d = hypot((i + .5) / s - S / 2 - l.x, (j + .5) / s - S / 2 - l.z) / R; if (d > 1) continue; const q = (l.i || 1) * (1 - d) ** 2 / (1 + d * d * 6), k = (j * n + i) * 4; A[k] += c.r * q; A[k + 1] += c.g * q; A[k + 2] += c.b * q; } }
  const F = new Uint16Array(A.length); for (let i = 0; i < A.length; i++)F[i] = THREE.DataUtils.toHalfFloat(A[i]); const t = new THREE.DataTexture(F, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.tLamp.value = t; return t;
}

/* ───── 땅 그물과 재질 ───── */
export function groundMesh() {
  const G = new THREE.Group(), TL = 8, n = (N - 1) / TL, geos = [], e = C; // 여덟 조각씩 나눠 안 보이는 땅은 그리지 않는다
  for (let tj = 0; tj < TL; tj++)for (let ti = 0; ti < TL; ti++) {
    const m = n + 1, P = new Float32Array(m * m * 3), Q = new Float32Array(m * m * 3), I = new Uint16Array(n * n * 6); let q = 0;
    for (let j = 0; j < m; j++)for (let i = 0; i < m; i++) { const a = ti * n + i, b = tj * n + j, k = (j * m + i) * 3, x = -S / 2 + a * C, z = -S / 2 + b * C; P[k] = x; P[k + 1] = H[b * N + a]; P[k + 2] = z; _n.set(raw(x - e, z) - raw(x + e, z), 2 * e, raw(x, z - e) - raw(x, z + e)).normalize(); Q[k] = _n.x; Q[k + 1] = _n.y; Q[k + 2] = _n.z; }
    for (let j = 0; j < n; j++)for (let i = 0; i < n; i++) { const a = j * m + i; I[q++] = a; I[q++] = a + m; I[q++] = a + 1; I[q++] = a + 1; I[q++] = a + m; I[q++] = a + m + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); geos.push(g);
  }
  const mat = soft(new THREE.MeshLambertMaterial(), {
    key: 'ground', noRim: 1, uniforms: GU, snowK: '(1.-.0*_n)',
    fpars: `uniform sampler2D tMask,tMask2;
    vec3 GRASS(vec2 p){float a=texture2D(tNoise,p*.012).r,b=texture2D(tNoise,p*.055+.3).g,c=texture2D(tNoise,p*.31).r;vec3 g=mix(vec3(.300,.330,.085),vec3(.560,.455,.135),smoothstep(.32,.68,a*.65+b*.35));g=mix(g,vec3(.215,.290,.075),smoothstep(.55,.8,b)*.45);return g*(.80+.42*c);}`,
    albedo: `vec2 _p=vWP.xz;vec2 _uv=_p/${S.toFixed(1)}+.5;vec4 m1=texture2D(tMask,_uv),m2=texture2D(tMask2,_uv);vec4 nA=texture2D(tNoise,_p*.13),nB=texture2D(tNoise,_p*.55+.2);float ed=(nB.r-.5)*.55+(nA.g-.5)*.25;
     vec3 gc=GRASS(_p);
     vec3 dirt=mix(vec3(.50,.345,.205),vec3(.66,.49,.31),nA.r)*(.86+.26*nB.r);{vec4 pb=texture2D(tCell,_p*.55+nA.rg*.1);dirt=mix(dirt,vec3(.60,.50,.39)*(.75+.5*pb.g),step(.86,pb.g)*smoothstep(.10+.24*fract(pb.g*31.),.06,pb.b)*.55);}
     vec4 cv=texture2D(tCell,_p*.112+vec2(nA.g,nA.r)*.012);vec3 pave=mix(vec3(.45,.415,.39),vec3(.66,.61,.55),cv.g*.75+nA.r*.25)*mix(.46,1.,smoothstep(.015,.15,cv.r))*(.86+.26*nB.r)*mix(1.05,.95,cv.b);
     vec3 sand=mix(vec3(.80,.655,.43),vec3(.90,.77,.55),nA.r)*(.93+.13*nB.r);float wl=.12+.10*sin(uTime*.55+_p.y*.09);sand*=mix(.60,1.,smoothstep(wl,wl+.38,vWP.y));
     vec3 c=gc;c=mix(c,vec3(.30,.215,.115)*(.7+.6*nB.r),smoothstep(.35,.65,m2.b+ed*.5)*.55);
     c=mix(c,sand,smoothstep(.35,.62,m1.b+ed*.5));c=mix(c,dirt,smoothstep(.32,.62,m1.r+ed*.6));c=mix(c,pave,smoothstep(.40,.58,m1.g+ed*.18));
     vec2 wq=_p+(nB.rg-.5)*.16;vec4 lq=texture2D(tCell,wq*.74),lr2=texture2D(tCell,wq.yx*1.05+.37);float lk=step(lr2.b,lq.b);float lh=mix(lq.g,lr2.g,lk),lf=(.80+.34*mix(lr2.g,lq.g,lk))*mix(1.06,.80,smoothstep(.25,.75,min(lq.b,lr2.b)*1.25));float ly=smoothstep(.36,.60,m2.r+ed*.7),lr=smoothstep(.36,.60,m2.g+ed*.7);
     c=mix(c,mix(vec3(.93,.60,.045),vec3(1.,.77,.12),lh)*lf,ly*.92);c=mix(c,mix(vec3(.72,.16,.045),vec3(.90,.36,.07),lh)*lf,lr*.85);
     float st=smoothstep(.70,.52,wN.y);c=mix(c,vec3(.36,.30,.235)*(.7+.6*nA.r),st*.75);diffuseColor.rgb=c;`,
  });
  for (const g of geos) { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.layers.enable(1); G.add(m); } return G;
}
export const GRID_N = N;
