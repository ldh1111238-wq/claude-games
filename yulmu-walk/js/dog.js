// 율무: 흰 털, 캐러멜색 접힌 귀, 눈가 얼룩, 분홍 목줄
import { THREE, sin, cos, abs, min, max, sqrt, PI, TAU, hypot, exp, floor, clamp, lerp, smooth, damp, angDiff, v3, srgb, noise, rng, U, soft, sculpt, both, mirror, quat, Mesher } from './core.js';
import { propMat } from './materials.js';

const WHITE = srgb('#fdfaf5'), CREAM = srgb('#efe3d2'), CAR = srgb('#ac886c'), CHEEK = srgb('#bf9d7f'), CARL = srgb('#dcc6aa'), EARC = srgb('#a07b5c'), EARL = srgb('#c6a381'), EARD = srgb('#7d5a42'), BROWN = srgb('#3a261d'), PINK = srgb('#eaa7a2'), INNER = srgb('#a9686a'), MAUVE = srgb('#94766f'), TAILB = srgb('#8d7a69'), LIP = srgb('#2a1816');

/* ───── 모양: 사진에서 잰 비율. 눈 너비(약 .052)를 한 칸으로 두고 맞췄다 ───── */
const EYE = [.0838, .7275, .3985], EYED = [.62, .04, .784], EYER = .0258; // 눈 자리, 보는 방향, 눈알 반지름
const HEAD = [
  ...both([{ t: 'e', c: [.045, .782, .266], r: [.083, .089, .114] }, { t: 'e', c: [.034, .790, .328], r: [.070, .068, .076] }]), { t: 'e', c: [0, .789, .262], r: [.070, .087, .096] },      // 넓고 둥근 머리통, 볼록한 이마
  ...both([{ t: 'e', c: [.069, .682, .310], r: [.057, .068, .084] }, { t: 'e', c: [.048, .628, .335], r: [.056, .046, .076] }, { t: 'e', c: [.068, .668, .240], r: [.066, .078, .080] }]), // 볼, 턱 옆, 볼 뒤 풍성한 털
  { t: 'c', a: [0, .680, .390], b: [0, .657, .480], r: .062, r2: .0445, k: .05 }, { t: 'c', a: [0, .720, .412], b: [0, .680, .502], r: .034, r2: .0262, k: .035 }, // 짧고 도톰한 주둥이
  ...both([{ t: 'e', c: [.0240, .640, .478], r: [.0295, .0345, .0480], k: .03 }, { t: 'e', c: [.0320, .6420, .4180], r: [.0310, .0370, .0480], k: .03 }]), { t: 'e', c: [0, .650, .506], r: [.030, .028, .020], k: .02 }, // 윗입술
  ...both([{ t: 'e', c: [.0800, .7272, .3935], r: [.0305, .0305, .0305], k: .022 }]),                                                // 눈두덩
  ...[1, -1].map(s => ({ t: 'b', c: [EYE[0] * s + EYED[0] * s * .0340, EYE[1] + EYED[1] * .0340, EYE[2] + EYED[2] * .0340], h: [.0152, .0068, .0280], r: .0118, q: quat(-.04, s * .67, 0), k: .004, cut: 1 })), // 눈 트임
];
const TAIL = [[0, .455, -.285], [0, .535, -.355], [0, .635, -.386], [0, .735, -.366], [0, .835, -.292]]; // 꼬리 마디
const tailAt = s => { const i = clamp(floor(s), 0, 3), t = s - i, P = k => TAIL[clamp(k, 0, 4)], a = P(i - 1), b = P(i), c = P(i + 1), e = P(i + 2); return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t * t * t)); };
const TS = Array.from({ length: 21 }, (_, i) => tailAt(i / 5)), tailR = s => lerp(lerp(.0350, .0225, clamp(s / 3)), .0050, Math.pow(clamp((s - 2.4) / 1.6), 1.7));
const tailNear = (x, y, z) => { let b = 9, s = 0; for (let i = 0; i < 20; i++) { const p = TS[i], q = TS[i + 1], dy = q[1] - p[1], dz = q[2] - p[2], t = clamp(((y - p[1]) * dy + (z - p[2]) * dz) / (dy * dy + dz * dz)), ey = y - p[1] - dy * t, ez = z - p[2] - dz * t, e = x * x + ey * ey + ez * ez; if (e < b) { b = e; s = (i + t) / 5; } } return [sqrt(b), s]; };
const FX = .114, HX = .106; // 앞다리, 뒷다리 좌우 간격
const TORSO = [
  { t: 'e', c: [0, .394, .118], r: [.154, .152, .152] }, { t: 'e', c: [0, .388, -.050], r: [.131, .124, .185] }, { t: 'e', c: [0, .400, -.195], r: [.131, .130, .120] },
  { t: 'c', a: [0, .47, .160], b: [0, .615, .238], r: .122, r2: .106 }, { t: 'e', c: [0, .430, .218], r: [.112, .112, .080] },
  ...both([
    { t: 'e', c: [FX - .005, .335, .135], r: [.060, .105, .077] }, { t: 'c', a: [FX, .285, .132], b: [FX, .078, .135], r: .0475, r2: .0375, k: .03 }, { t: 'e', c: [FX, .036, .156], r: [.0465, .035, .060], k: .025 },
    { t: 'e', c: [FX - .028, .029, .198], r: [.0130, .0205, .0180], k: .005 }, { t: 'e', c: [FX - .009, .031, .211], r: [.0135, .0225, .0195], k: .005 }, { t: 'e', c: [FX + .010, .031, .211], r: [.0135, .0225, .0195], k: .005 }, { t: 'e', c: [FX + .028, .029, .197], r: [.0130, .0205, .0180], k: .005 },
    { t: 'e', c: [HX, .305, -.190], r: [.067, .116, .098] }, { t: 'c', a: [HX + .005, .22, -.168], b: [HX + .002, .125, -.245], r: .049, r2: .0335, k: .03 }, { t: 'c', a: [HX + .002, .125, -.245], b: [HX, .06, -.225], r: .0335, r2: .034, k: .02 }, { t: 'e', c: [HX, .034, -.200], r: [.044, .034, .058], k: .025 },
    { t: 'e', c: [HX - .026, .028, -.158], r: [.013, .019, .016], k: .008 }, { t: 'e', c: [HX - .008, .030, -.146], r: [.014, .021, .017], k: .008 }, { t: 'e', c: [HX + .010, .030, -.146], r: [.014, .021, .017], k: .008 }, { t: 'e', c: [HX + .027, .028, -.158], r: [.013, .019, .016], k: .008 },
  ]),
  ...TS.slice(0, 20).map((a, i) => ({ t: 'c', a, b: TS[i + 1], r: tailR(i / 5), r2: tailR((i + 1) / 5), k: i ? .004 : .045 })), // 길고 가는 꼬리
];
const BODY = [...TORSO, ...HEAD];
const JAW = [{ t: 'c', a: [0, .610, .335], b: [0, .6060, .464], r: .0300, r2: .0170 }, ...both([{ t: 'e', c: [.0150, .6070, .420], r: [.0215, .0155, .0440], k: .02 }, { t: 'e', c: [.0380, .6100, .378], r: [.0310, .0180, .0560], k: .02 }]), { t: 'e', c: [0, .6035, .469], r: [.0220, .0140, .0200], k: .015 }, { t: 'e', c: [0, .6290, .445], r: [.0170, .0125, .0520], k: .008, cut: 1 }];
const COL = [.533, .228], colD = (y, z) => abs((y - COL[0]) * .8645 + (z - COL[1]) * .5026); // 목줄 자리
const blob = (x, y, z, c, r, s = .16) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = (z - c[2]) / r[2], h = a * a + b * b + e * e; return h > 2.8 ? 0 : 1 - smooth(1 - s, 1 + s, sqrt(h) + (noise(x * 62 + 9, y * 62 + z * 47 + 20) - .5) * .34); };
const PATCH = [ // 얼룩 (−x가 율무의 오른쪽): [중심, 크기, 색, 진하기, 번짐]. 자리는 사진에서 옮겨 왔다
  [[-.0865, .722, .392], [.060, .037, .064], CAR, 1], [[-.083, .768, .393], [.046, .052, .050], CAR, 1],                            // 오른쪽 눈: 위로 넓은 얼룩
  [[.083, .731, .403], [.047, .038, .047], CAR, 1], [[.114, .768, .362], [.024, .042, .025], CAR, 1],                                // 왼쪽 눈: 테와 눈썹 얼룩
  [[.124, .662, .314], [.056, .037, .043], CHEEK, .97],                                                                                // 왼쪽 볼
  [[.047, .687, .496], [.022, .0080, .030], CAR, .88, .42], [[.034, .682, .523], [.012, .0060, .012], BROWN, .55, .5],                                                                           // 콧등 옆 붓자국
  [[-.032, .872, .318], [.013, .03, .011], CAR, .62, .5], [[-.003, .874, .312], [.012, .03, .013], CAR, .58, .5], [[.022, .872, .314], [.011, .03, .010], CAR, .55, .5],
  [[-.130, .462, -.015], [.060, .046, .056], CARL, .85, .45], [[-.130, .395, -.120], [.055, .052, .046], CARL, .85, .45], [[-.112, .505, .085], [.045, .018, .020], CARL, .75, .4], [[.030, .530, -.150], [.050, .035, .042], CARL, .55, .5],
  [[0, .550, -.366], [.075, .060, .075], TAILB, .92, .26], [[.034, .535, -.345], [.020, .050, .055], CAR, .75, .35],                   // 꼬리 밑동
];
function paintDog(x, y, z, nx, ny, nz, c) {
  c.copy(WHITE); c.lerp(CREAM, .20 * smooth(.36, .10, y) + .12 * smooth(.2, -.7, ny));
  for (const [q, r, k, a, s] of PATCH) { const t = blob(x, y, z, q, r, s); if (t > 0) c.lerp(k, t * a); }
  const e = eyeD(x, y, z); c.lerp(BROWN, .62 * smooth(.046, .028, e) * smooth(.33, .36, z)); // 눈매
  if (z > .42 && y > .56) c.lerp(PINK, .18 * smooth(.44, .50, z) * smooth(.66, .63, y));
}
const eyeD = (x, y, z) => { const dx = abs(x) - EYE[0], dy = y - EYE[1], dz = z - EYE[2]; return hypot(dx, dy * 1.35, dz); };
const furLen = (x, y, z) => { // 털 길이: 주둥이와 눈가는 아주 짧고, 볼·목덜미·가슴은 길고 복슬복슬하다
  const face = smooth(.12, .24, z) * smooth(.57, .63, y), tail = smooth(-.26, -.29, z) * smooth(.42, .46, y), leg = smooth(.30, .22, y) * (1 - tail);
  let f = lerp(.62, .06, smooth(.31, .45, z)); f = min(f, .62 * smooth(.034, .092, eyeD(x, y, z))); f += 1.05 * smooth(.066, .110, abs(x)) * smooth(.37, .24, z) * smooth(.77, .66, y) + .55 * smooth(.63, .58, y) * smooth(.40, .30, z);
  const ruff = smooth(.02, .16, z) * smooth(.34, .46, y); let b = .60 + 1.05 * ruff + .30 * smooth(.36, .30, y) * smooth(.26, .30, y); b = lerp(b, .55 + .75 * smooth(.62, .82, y), tail); b = lerp(b, lerp(.05, .50, smooth(.045, .28, y)), leg);
  return lerp(lerp(b, f, face), .08, smooth(.062, .017, colD(y, z)) * smooth(.01, .06, z) * smooth(.40, .44, y) * smooth(.70, .66, y));
};
const _f = v3(), _g = v3();
function flow(x, y, z, nx, ny, nz, o) { // 털이 눕는 방향: 얼굴은 코에서 바깥으로, 몸은 뒤로, 다리는 아래로, 꼬리는 끝으로
  const hw = smooth(.56, .64, y) * smooth(.04, .16, z), leg = smooth(.30, .24, y), chest = smooth(.2, .8, nz) * smooth(.62, .56, y) * smooth(.05, .16, z);
  o.set(0, -.34, -.94).lerp(_g.set(x * 2.2, -1, -.1), chest); o.lerp(_g.set(0, -1, -.06), leg);
  if (z < -.27 && y > .44) { const s = tailNear(x, y, z)[1], a = tailAt(max(0, s - .1)), b = tailAt(min(4, s + .1)); o.set(0, b[1] - a[1], b[2] - a[2]); }
  o.normalize().lerp(_g.set(x, y - .655, z - .575).normalize(), hw); return o.addScaledVector(_g.set(nx, ny, nz), -(o.x * nx + o.y * ny + o.z * nz)).normalize();
}

/* 귀: 넓은 잎사귀 모양 면을 비스듬한 선을 따라 앞으로 접는다. 왼쪽은 서서 끝만 앞으로, 오른쪽은 반쯤 접혀 내려온다 */
const EARS = {
  1: { c: [.094, .794, .258], psi: .40, el: .92, L: .272, W: .0780, p: [.012, .158], l: [.85, .526], ang: 2.25, rho: .024, tip: 1, tp: .28, tq: 1.6 },
  [-1]: { c: [-.090, .796, .258], psi: .32, el: .56, L: .246, W: .0860, p: [0, .134], l: [.755, .656], ang: 2.70, rho: .020, tip: 0, tp: .40, tq: 2.1 },
};
const earW = (s, o) => (s < .18 ? lerp(.70, 1, smooth(0, .18, s)) : 1) * Math.pow(max(0, 1 - Math.pow(max(0, s - o.tp) / (1 - o.tp), o.tq)), .74);
function earFrame(side) { const o = EARS[side], c = cos(o.psi), n = sin(o.psi), lat = v3(side * c, 0, -n), up = v3(0, 1, 0); return { o, A: lat.clone().multiplyScalar(cos(o.el)).addScaledVector(up, sin(o.el)), W: lat.clone().multiplyScalar(sin(o.el)).addScaledVector(up, -cos(o.el)), N: v3(side * n, 0, c) }; }
function earAt(side, u, s, h = 0) { // 귀 위의 한 점 (u: 가로, s: 뿌리에서의 거리, h: 두께 방향)
  const { o, A, W, N } = earFrame(side), l = v3(o.l[0], o.l[1], 0).normalize(), n2 = v3(-l.y, l.x, 0), du = u - o.p[0], ds = s - o.p[1], ee = du * l.x + ds * l.y, bow = 2.2 * ee * ee, d = du * n2.x + ds * n2.y + bow, D = A.clone().multiplyScalar(n2.y).addScaledVector(W, n2.x), arc = o.rho * o.ang, a = clamp(d / o.rho, 0, o.ang), rest = max(0, d - arc);
  const in2 = (d <= 0 ? d : o.rho * sin(a) + rest * cos(o.ang)) - bow, out = d <= 0 ? 0 : o.rho * (1 - cos(a)) + rest * sin(o.ang), e = ee, nn = N.clone().multiplyScalar(cos(a)).addScaledVector(D, -sin(a));
  const p = v3(...o.c).addScaledVector(W, o.p[0] + e * l.x).addScaledVector(A, o.p[1] + e * l.y).addScaledVector(D, in2).addScaledVector(N, out).addScaledVector(nn, h); return { p, n: nn };
}
function earSurface(side, back, NS, NW) {
  const o = EARS[side], pos = [], col = [], fur = [], sv = [], dir = [], uv = [], c = new THREE.Color(), cup = (q, s) => -(1 - q * q) * lerp(.052, .013, smooth(.05, .62, s)) + .012 * q * q * smooth(.55, .2, s);
  const at = (q, s, h = 0) => earAt(side, q * (o.W * earW(s, o) + .0012), s * o.L, h + cup(q, s)).p;
  for (let i = 0; i <= NS; i++) {
    const s = i / NS;
    for (let j = 0; j <= NW; j++) {
      const q = j / NW * 2 - 1, a = abs(q), edge = sqrt(max(0, 1 - q * q)), th = .0060 * edge * sqrt(max(0, 1 - s * s * .94)), p = at(q, s, (back ? -1 : 1) * th);
      pos.push(p.x, p.y, p.z); const T = at(q, min(1, s + .03)).sub(at(q, max(0, s - .03))).normalize(), S = at(min(1, q + .06), s).sub(at(max(-1, q - .06), s)).normalize().multiplyScalar(q * (back ? .55 : .75) * smooth(.35, 1, a)); T.add(S).normalize(); dir.push(T.x, T.y, T.z); uv.push(q * o.W * 11.5 + side, s * o.L * 4.6);
      const nz = noise(q * 3 + 7, s * 7 + side * 5) - .5, st = noise(q * 17 + 3, s * 3.2 + side) - .5;
      if (back) { c.copy(EARC).lerp(EARL, clamp(.30 + nz * .8 + st * .5 + .50 * smooth(.45, 1, a))); c.lerp(EARD, .35 * smooth(.35, .10, s)); c.lerp(WHITE, smooth(.80 + nz * .12 + st * .1, .94 + nz * .10, s) * o.tip); c.lerp(WHITE, .85 * smooth(.12, 0, s)); }
      else { c.copy(INNER).lerp(MAUVE, smooth(.18, .50, s + nz * .12)); c.lerp(LIP, .55 * smooth(.42, .10, hypot(q * .9 + .08, (s - .17) * 2.4))); c.lerp(EARD, .75 * smooth(.46, .74, a + nz * .25 + st * .2)); c.lerp(EARC, max(smooth(.76, .98, a + st * .15), smooth(.50, .70, s + nz * .1))); c.lerp(EARL, .5 * smooth(.9, 1, a)); c.lerp(WHITE, smooth(.80 + nz * .1, .93, s) * o.tip * .9); c.lerp(WHITE, .85 * smooth(.14, .02, s) * smooth(.1, .8, a)); }
      col.push(min(c.r, 1), min(c.g, 1), min(c.b, 1)); fur.push(back ? .44 + .34 * smooth(.6, 1, a) + .26 * smooth(.6, 1, s) : .03 + .62 * smooth(.60, .95, a) + .22 * smooth(.6, 1, s) + .45 * smooth(.16, .02, s) * a); sv.push(s);
    }
  }
  const idx = [], flip = back === side > 0; for (let i = 0; i < NS; i++)for (let j = 0; j < NW; j++) { const a = i * (NW + 1) + j, b = a + 1, d = a + NW + 1, e = d + 1; flip ? idx.push(a, d, b, b, d, e) : idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return { g, col, fur, sv, dir, uv, at };
}

/* ───── 뼈대 ───── */
const B = {}; const BONES = [];
const bone = (n, p, par) => { B[n] = BONES.length; BONES.push({ n, p, par }); };
bone('hips', [0, .40, -.18]); bone('chest', [0, .40, .08], 'hips'); bone('neck', [0, .485, .185], 'chest'); bone('head', [0, .625, .270], 'neck'); bone('jaw', [0, .640, .300], 'head');
for (const [s, k] of [[1, 'L'], [-1, 'R']]) { const f = earAt(s, ...EARS[s].p).p; bone('ear1' + k, EARS[s].c, 'head'); bone('ear2' + k, [f.x, f.y, f.z], 'ear1' + k); }
for (let i = 0; i < 4; i++) bone('t' + (i + 1), TAIL[i], i ? 't' + i : 'hips');
for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
  bone('F1' + k, [FX * s, .335, .130], 'chest'); bone('F2' + k, [FX * s, .195, .118], 'F1' + k); bone('F3' + k, [FX * s, .065, .138], 'F2' + k);
  bone('H1' + k, [(HX + .001) * s, .335, -.180], 'hips'); bone('H2' + k, [(HX + .005) * s, .215, -.145], 'H1' + k); bone('H3' + k, [(HX + .002) * s, .125, -.245], 'H2' + k);
}
const SEG = [['hips', [0, .40, -.25], [0, .40, -.06], .13], ['chest', [0, .40, .03], [0, .41, .15], .15], ['neck', [0, .50, .19], [0, .59, .255], .10], ['head', [0, .73, .25], [0, .66, .48], .155],
...[1, -1].flatMap(s => { const k = s > 0 ? 'L' : 'R', f = FX * s, h = HX * s; return [['F1' + k, [f, .325, .130], [f, .195, .118], .058, s], ['F2' + k, [f, .195, .118], [f, .065, .138], .045, s], ['F3' + k, [f, .055, .138], [f, .03, .20], .045, s], ['H1' + k, [h, .325, -.18], [h + .005 * s, .215, -.145], .072, s], ['H2' + k, [h + .005 * s, .215, -.145], [h + .002 * s, .125, -.245], .050, s], ['H3' + k, [h + .002 * s, .125, -.245], [h, .035, -.19], .045, s]]; })];
const segD = (x, y, z, a, b) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], t = clamp(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz)); return hypot(x - a[0] - bx * t, y - a[1] - by * t, z - a[2] - bz * t); };

function furTexture() { // R 가닥 높이, G 가닥 밝기, B 뭉치
  const N = 256, G = 46, d = new Uint8Array(N * N * 4), r = rng(31), P = Array.from({ length: G * G }, (_, i) => [((i % G) + r()) / G, (floor(i / G) + r()) / G, .50 + .50 * r(), r()]), K = [7, 13], Q = K.map(k => Array.from({ length: k * k }, () => r()));
  const vn = (k, q, x, y) => { x *= k; y *= k; const i = floor(x), j = floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (u, v) => q[((v + k) % k) * k + (u + k) % k]; return lerp(lerp(g(i, j), g(i + 1, j), s), lerp(g(i, j + 1), g(i + 1, j + 1), s), t); };
  for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const a = x / N, b = y / N, gx = floor(a * G), gy = floor(b * G); let best = 0, br = .5; for (let oy = -1; oy < 2; oy++)for (let ox = -1; ox < 2; ox++) { const p = P[((gy + oy + G) % G) * G + (gx + ox + G) % G]; let dx = abs(p[0] - a), dy = abs(p[1] - b); dx = min(dx, 1 - dx); dy = min(dy, 1 - dy); const m = (dx * dx + dy * dy) * G * G / 1.17; if (m < 1) { const h = p[2] * (1 - Math.pow(m, .7)); if (h > best) { best = h; br = p[3]; } } } const i = (y * N + x) * 4; d[i] = best * 255; d[i + 1] = br * 255; d[i + 2] = (vn(7, Q[0], a, b) * .62 + vn(13, Q[1], a, b) * .38) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/* 색인에서 필요 없는 면을 덜어낸다 */
function keep(g, f) { const P = g.attributes.position, I = g.index.array, o = []; for (let i = 0; i < I.length; i += 3) if (f(P, I[i]) || f(P, I[i + 1]) || f(P, I[i + 2])) o.push(I[i], I[i + 1], I[i + 2]); g.setIndex(o); return g; }
function skinOf(x, y, z) {
  const w = []; for (const [n, a, b, r, s] of SEG) { let q = r / (segD(x, y, z, a, b) + .012); q *= q; q *= q; if (s) q *= smooth(-.015, .03, x * s); if (n === 'head' && y < .52) q = 0; if (n !== 'hips' && z < -.32 && y > .42) q *= .05; if (q > 1e-5) w.push([B[n], q]); }
  w.sort((a, b) => b[1] - a[1]); w.length = min(w.length, 4); let t = 0; for (const e of w) t += e[1]; for (const e of w) e[1] /= t;
  if (z < -.25 && y > .42) { const [dd, s] = tailNear(x, y, z), k = smooth(.085, .045, dd) * smooth(-.05, .30, s) * smooth(.42, .47, y); if (k > 0) { const i = min(3, floor(s)), f = s - i, o = f < .5 ? i - 1 : i + 1, m = f < .5 ? .5 + f : 1.5 - f, bi = B['t' + (i + 1)], bo = o < 0 ? B.hips : o > 3 ? bi : B['t' + (o + 1)]; for (const e of w) e[1] *= 1 - k; w.length = min(w.length, 2); w.push([bi, k * m], [bo, k * (1 - m)]); let u = 0; for (const e of w) u += e[1]; for (const e of w) e[1] /= u; } }
  while (w.length < 4) w.push([0, 0]); return w;
}

/* 긴 잔털·수염·입술 선: 화면을 바라보는 가는 띠. 멀어지면 한 픽셀 굵기를 지키는 대신 가닥 수를 줄여서 점선처럼 끊기지 않는다 */
class Hairs {
  constructor(seed) { this.r = rng(seed); this.p = []; this.n = []; this.c = []; this.d = []; this.uv = []; this.w = []; this.s = { si: [], sw: [] }; this.i = []; }
  curve(P, nrm, w, taper, col, skin, keep) { // P: 점들, taper(t): 굵기 비율, keep: 0이면 늘 보이고 1에 가까울수록 먼저 사라진다
    const o = this.p.length / 3, K = P.length - 1, T = v3(); for (let i = 0; i <= K; i++) { T.subVectors(P[min(K, i + 1)], P[max(0, i - 1)]).normalize(); const e = taper(i / K), q = P[i], n = nrm.isVector3 ? nrm : nrm[i]; for (const s of [-1, 1]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(min(1, col.r), min(1, col.g), min(1, col.b)); this.d.push(T.x * 127, T.y * 127, T.z * 127, -127); this.uv.push(s * e, keep); this.w.push(w); for (const [b, v] of skin) { this.s.si.push(b); this.s.sw.push(v); } } if (i < K) { const a = o + i * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  }
  add(p, dir, nrm, L, w, col, skin, drop = .25) { const r = this.r, d = dir.clone().add(v3(r.range(-.22, .22), r.range(-.22, .22), r.range(-.22, .22))).normalize(), K = 3, P = [], q = p.clone(), st = d.multiplyScalar(L / K), k = .92 + .14 * r(); for (let i = 0; i <= K; i++) { P.push(q.clone()); q.add(st); st.y -= L / K * drop * (i + 1) / K; } this.curve(P, nrm.clone().multiplyScalar(.8).add(v3(0, .25, 0)).normalize(), w, t => 1 - t * .97, _hc.copy(col).multiplyScalar(k), skin, r.range(.02, 1)); }
  part() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); const N = this.p.length / 3; return { g, n: N, col: this.c, fur: new Array(N).fill(0), skin: this.s, hd: this.d, huv: this.uv, hw: this.w }; }
}
const _hc = new THREE.Color();

export class Dog {
  constructor({ shells = 13, cell = .0165, furCell = .0215, hairs = 1 } = {}) {
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ';
    const make = (cl, sh) => { // 살갗(1겹)과 털(여러 겹)이 같은 모양을 나눠 쓴다
      const parts = [], gj = sculpt(JAW, { cell: cl * .5, k: .025, paint: (x, y, z, nx, ny, nz, o) => { o.copy(WHITE).lerp(PINK, .05 + .14 * smooth(.45, .49, z)); o.lerp(LIP, smooth(.6050, .6110, y) * smooth(.325, .345, z)); } });
      const flowOf = g => { const P = g.attributes.position, M = g.attributes.normal, o = []; for (let i = 0; i < P.count; i++) { flow(P.getX(i), P.getY(i), P.getZ(i), M.getX(i), M.getY(i), M.getZ(i), _f); o.push(_f.x, _f.y, _f.z); } return o; };
      const zone = (cell, box, f) => { const g = keep(sculpt(BODY, { cell, k: .055, paint: paintDog, box }), f), P = g.attributes.position, fur = [], si = [], sw = []; this.sdf ||= g.userData.sdf; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); fur.push(furLen(x, y, z)); for (const [b, q] of skinOf(x, y, z)) { si.push(b); sw.push(q); } } parts.push({ g, n: P.count, col: g.attributes.color.array, fur, skin: { si, sw }, dir: flowOf(g) }); };
      zone(cl, [[-9, .045, -9], [9, 9, 9]], (P, i) => (P.getY(i) < .572 || P.getZ(i) < .09) && P.getY(i) > .058); const ed = (P, i) => eyeD(P.getX(i), P.getY(i), P.getZ(i)); zone(cl * .62, [[-9, .53, .05], [9, 9, 9]], (P, i) => P.getY(i) > .556 && P.getZ(i) > .075 && (sh || ed(P, i) > .034)); if (!sh) for (const s of [1, -1]) zone(cl * .30, [[s > 0 ? .036 : -.132, .682, .33], [s > 0 ? .132 : -.036, .773, .455]], (P, i) => ed(P, i) < .038); zone(cl * (sh ? .60 : .44), [[-9, -9, -9], [9, .09, 9]], (P, i) => P.getY(i) < .066);
      { const n = gj.attributes.position.count, si = [], sw = [], P = gj.attributes.position; for (let i = 0; i < n; i++) { si.push(B.jaw, 0, 0, 0); sw.push(1, 0, 0, 0); } parts.push({ g: gj, n, col: gj.attributes.color.array, fur: Array.from({ length: n }, (_, i) => lerp(.26, .10, smooth(.40, .47, P.getZ(i))) * smooth(.607, .602, P.getY(i))), skin: { si, sw }, dir: flowOf(gj) }); }
      const earSkin = (k, t) => { const a = smooth(.36, .64, t), h = smooth(.12, 0, t) * .6; return [[B['ear1' + k], (1 - a) * (1 - h)], [B['ear2' + k], a * (1 - h)], [B.head, h], [0, 0]]; };
      for (const s of [1, -1]) for (const bk of [true, false]) { const e = earSurface(s, bk, sh ? 26 : 34, sh ? 16 : 20), k = s > 0 ? 'L' : 'R', si = [], sw = []; for (const t of e.sv) for (const [b, q] of earSkin(k, t)) { si.push(b); sw.push(q); } parts.push({ g: e.g, n: e.g.attributes.position.count, col: e.col, fur: e.fur, skin: { si, sw }, dir: e.dir, uv: e.uv, bk, s, at: e.at }); }
      if (!sh && hairs) { // 귀 가장자리, 귀뿌리, 볼과 목덜미, 꼬리의 긴 털
        const H = new Hairs(77), r = H.r, W = WHITE, n = v3(), c = new THREE.Color();
        for (const s of [1, -1]) {
          const k = s > 0 ? 'L' : 'R', E = parts.find(p => p.s === s && p.bk).at, F = earFrame(s).N, tip = EARS[s].tip;
          for (let i = 0; i < 300 * hairs; i++) { const e = r() < .5 ? -1 : 1, t = r.range(.10, 1), q = e * r.range(.86, 1), p = E(q, t), T = E(q, min(1, t + .04)).sub(E(q, t - .04)).normalize(), S = E(e, t).sub(E(0, t)).normalize(), { n: m } = earAt(s, 0, t * EARS[s].L); c.copy(EARL).lerp(EARC, r() * .7).lerp(W, max(smooth(.74, .86, t) * tip, r() < .2 ? .5 : 0)); H.add(p, T.multiplyScalar(lerp(.7, 1.5, t)).add(S.multiplyScalar(lerp(.9, .5, t))), m, r.range(.018, .052) * (e < 0 && t < .4 ? .8 : 1), .00070, c, earSkin(k, t), .30); }
          for (let i = 0; i < 170 * hairs; i++) { const q = r.range(-.95, .95), t = r.range(.26, .66), p = E(q, t), { n: m } = earAt(s, 0, t * EARS[s].L); c.copy(EARL).lerp(W, r() * .35); H.add(p, v3(s * r.range(.1, .8), 1, r.range(-.7, .1)).addScaledVector(m, -.6), m.clone().negate(), r.range(.012, .032), .00058, c, earSkin(k, t), .18); }
          for (let i = 0; i < 130 * hairs; i++) { const q = lerp(-.55, .98, Math.pow(r(), .7)), p = E(q, r.range(.0, .13)), up = E(q * .55 + r.range(-.3, .2), .5).sub(E(q, .05)).normalize(); H.add(p, up.addScaledVector(F, r.range(.0, .32)), F, r.range(.016, .052), .00055, c.copy(W).lerp(PINK, r() * .35), [[B['ear1' + k], .5], [B.head, .5], [0, 0], [0, 0]], .10); }
        }
        const bodyHair = (cnt, pick, L, w) => { let t = 0; for (let i = 0; i < cnt * hairs && t < cnt * 40; t++) { const a = pick(); if (!a) continue; const p = this.proj(...a); if (colD(p.y, p.z) < .040 && p.z > .03) continue; const h = .004, f = this.sdf; n.set(f(p.x + h, p.y, p.z) - f(p.x - h, p.y, p.z), f(p.x, p.y + h, p.z) - f(p.x, p.y - h, p.z), f(p.x, p.y, p.z + h) - f(p.x, p.y, p.z - h)).normalize(); flow(p.x, p.y, p.z, n.x, n.y, n.z, _f); paintDog(p.x, p.y, p.z, n.x, n.y, n.z, c); H.add(p, _f.clone().multiplyScalar(1).addScaledVector(n, .42), n, r.range(...L), w, c, skinOf(p.x, p.y, p.z), .15); i++; } };
        const ANY = (x0, x1, y0, y1, z0, z1) => () => [r.range(x0, x1), r.range(y0, y1), r.range(z0, z1)], SIDE = (x0, x1, y0, y1, z0, z1) => () => { const s = r() < .5 ? -1 : 1; return [s * r.range(x0, x1), r.range(y0, y1), r.range(z0, z1)]; };
        bodyHair(420, SIDE(.09, .16, .56, .74, .12, .33), [.030, .066], .00120); bodyHair(150, ANY(-.10, .10, .82, .92, .14, .36), [.014, .030], .00080); bodyHair(200, ANY(-.10, .10, .585, .635, .25, .40), [.022, .040], .00100);
        bodyHair(420, ANY(-.16, .16, .30, .56, .14, .32), [.034, .070], .00130); bodyHair(150, () => { const p = tailAt(r.range(1.4, 4)); return [r.range(-.03, .03), p[1] + r.range(-.02, .02), p[2] + r.range(-.03, .03)]; }, [.022, .056], .00105); bodyHair(260, ANY(-.16, .16, .24, .56, -.34, .08), [.018, .036], .00090);
        // 입술 선: 코 밑 갈라진 곳에서 입꼬리까지 / 수염
        const HS = [[B.head, 1], [0, 0], [0, 0], [0, 0]], LP = [[0, .612, .535], [.012, .604, .520], [.026, .600, .500], [.043, .598, .465], [.060, .597, .430], [.074, .599, .398], [.079, .603, .388]], up = v3(0, .45, .9), li = srgb('#46352f'), wc = srgb('#fffdf8');
        H.curve([this.proj(0, .632, .56, .0040), this.proj(0, .622, .545, .0030), this.proj(0, .612, .535, .0026)], up, .0011, () => 1, li, HS, 0);
        for (const s of [1, -1]) {
          const line = [], nn = []; for (let i = 0; i <= 18; i++) { const t = i / 18 * 6, a = min(5, floor(t)), k = t - a, p = [0, 1, 2].map(j => lerp(LP[a][j], LP[a + 1][j], k)); line.push(this.proj(p[0] * s, p[1], p[2], lerp(.0026, .0042, min(1, t / 4)))); nn.push(v3(p[0] * s * 12, .4, .5).normalize()); } H.curve(line.slice(0, 9), nn, .00115, t => 1 - .96 * smooth(.25, 1, t), li, HS, 0);
          for (let i = 0; i < 7; i++) { const a = this.proj(s * .056, .652 - .0085 * (i % 4) - .003 * floor(i / 4), .505 - .018 * floor(i / 4) - .005 * (i % 4), 0), L = r.range(.075, .120), u = r.range(-.06, .24) - .09 * (i % 4), bk = r.range(-.35, .05), P = []; for (let k = 0; k <= 8; k++) { const t = k / 8; P.push(a.clone().add(v3(s * L * t * .95, L * (u * t - .16 * t * t), L * (bk * t - .10 * t * t)))); } H.curve(P, v3(s * .3, .7, .5).normalize(), .00062, t => 1 - t * .85, wc, HS, .34 + .11 * i); }
        }
        parts.push(H.part());
      }
      const N = parts.reduce((a, p) => a + p.n, 0), P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), C = new Float32Array(N * 3), F = new Float32Array(N), SI = new Uint8Array(N * 4), SW = new Float32Array(N * 4), DR = new Int8Array(N * 4), UV = new Float32Array(N * 2), HW = new Float32Array(sh ? 0 : N), idx = []; let o = 0;
      for (const p of parts) { P.set(p.g.attributes.position.array, o * 3); Nn.set(p.g.attributes.normal.array, o * 3); C.set(p.col, o * 3); F.set(p.fur, o); SI.set(p.skin.si, o * 4); SW.set(p.skin.sw, o * 4); if (p.dir) for (let i = 0; i < p.n; i++) { for (let j = 0; j < 3; j++)DR[(o + i) * 4 + j] = Math.round(p.dir[i * 3 + j] * 127); if (p.uv) { DR[(o + i) * 4 + 3] = 127; UV[(o + i) * 2] = p.uv[i * 2]; UV[(o + i) * 2 + 1] = p.uv[i * 2 + 1]; } } if (p.hd) { DR.set(p.hd.map(Math.round), o * 4); UV.set(p.huv, o * 2); HW.set(p.hw, o); } const I = p.g.index.array; for (let i = 0; i < I.length; i += 3) if (!sh || p.fur[I[i]] + p.fur[I[i + 1]] + p.fur[I[i + 2]] > .18) idx.push(I[i] + o, I[i + 1] + o, I[i + 2] + o); o += p.n; }
      const g = sh ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), at = (n, A, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(A, k, norm)); at('position', P, 3); at('normal', Nn, 3); at('color', C, 3); at('aFur', F, 1); at('skinIndex', SI, 4); at('skinWeight', SW, 4); at('aDir', DR, 4, true); at('aUV', UV, 2); g.setIndex(N > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      if (sh) { g.setAttribute('aSh', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: sh }, (_, i) => (i + 1) / sh)), 1)); g.instanceCount = sh; } else at('aSh', HW, 1); return g;
    };
    this.uni = { tFur: { value: furTexture() }, uLod: { value: 0 }, uHair: { value: 0 }, uFlow: { value: v3() } };
    const vp = `attribute float aFur,aSh;attribute vec4 aDir;attribute vec2 aUV;varying float vSh,vFu;varying vec3 vRP,vRN,vTg;varying vec3 vUE;uniform vec3 uFlow;uniform float uHair;`, vx = `vSh=aSh;vFu=aFur;vRP=position;vRN=normal;vUE=vec3(aUV,aDir.w);{float L=aFur*.036;vec3 cb=aDir.xyz;if(aDir.w>-.5){cb+=uFlow*.8;cb-=normal*dot(cb,normal);}vTg=(modelMatrix*vec4((skinMatrix*vec4(cb,0.)).xyz,0.)).xyz;float fl=sin(uTime*9.+position.z*30.+position.y*24.)*length(uFlow)*.12;transformed+=(normal*aSh*(.80-.26*aSh)+cb*aSh*sqrt(aSh)*(.86+fl))*L;}`;
    const fp = `uniform sampler2D tFur;uniform float uLod;varying float vSh,vFu;varying vec3 vRP,vRN,vTg,vUE;
      vec2 furUV(){vec3 a=abs(vRN);bool up=vRP.y<.27||(vRP.z<-.29&&vRP.y>.46);vec2 u=a.y>a.x&&a.y>a.z?vRP.xz:(a.x>a.z?(up?vRP.zy:vRP.yz):vRP.xy);return vUE.z>.5?vUE.xy:u*vec2(11.5,4.6);}
      vec3 furN(vec3 n,vec2 q,float k){float l=max(uLod-1.,0.);float g=textureLod(tFur,q+vec2(.030,0.),l+1.).b-textureLod(tFur,q-vec2(.030,0.),l+1.).b;return normalize(n+normalize(cross(vTg,n)+1e-4)*g*k);}`;
    const spec = k => `{float _t=dot(normalize(vTg+1e-4),normalize(normalize(uSunDir+vec3(0.,.35,0.))-_v));outgoingLight+=(uRim*.7+uSkyTop*.3)*pow(max(0.,1.-_t*_t),26.)*${k}*smoothstep(-.1,.5,dot(wN,uSunDir))*(.25+.75*diffuseColor.rgb);}`;
    const matB = soft(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'dogB', char: 1, noflip: 1, snowK: '.0', wrap: [-.42, .92], uniforms: this.uni, vpars: vp, vert: vx, fpars: fp, rim: '.30', vend: `if(aDir.w<-.5){float _k=max(1.,uHair/aSh);vec3 _s=normalize(cross(mat3(viewMatrix)*vTg,mvPosition.xyz)+1e-6);gl_Position=projectionMatrix*(mvPosition+vec4(_s*aUV.x*aSh*_k*step(aUV.y*_k,1.),0.));if(aUV.y<.001)vColor.rgb=mix(vec3(.80,.77,.74),vColor.rgb,1./_k);}`, albedo: `vec2 _q=furUV();vec4 _f=textureLod(tFur,_q,uLod);float _k=smoothstep(.01,.14,vFu);diffuseColor.rgb*=mix(1.,.84+.13*_f.b+.05*_f.g,_k);wN=furN(wN,_q,.7*_k);normal=normalize((viewMatrix*vec4(wN,0.)).xyz);` });
    const matF = soft(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'dogF', char: 1, snowK: '.32*vSh*vSh', wrap: [-.42, .92], uniforms: this.uni, vpars: vp, vert: vx, fpars: fp, rim: '.55*vSh', emit: spec('.10*vSh'), albedo: `vec2 _q=furUV();vec4 _f=textureLod(tFur,_q,uLod);float _h=_f.r*(.62+.55*_f.b);if(_h<vSh*.80+.03)discard;diffuseColor.rgb*=mix(.84,1.05,vSh)*(.90+.10*_f.g+.08*_f.b);wN=furN(wN,_q,1.);normal=normalize((viewMatrix*vec4(wN,0.)).xyz);` });
    this.bones = BONES.map(b => { const o = new THREE.Bone(); o.name = b.n; return o; });
    BONES.forEach((b, i) => { const q = b.par ? BONES[B[b.par]].p : [0, 0, 0]; this.bones[i].position.set(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]); if (b.par) this.bones[B[b.par]].add(this.bones[i]); });
    this.group.add(this.bones[0]); this.bones[0].updateMatrixWorld(true);
    this.b = {}; for (const n in B) this.b[n] = this.bones[B[n]];
    const sk = new THREE.Skeleton(this.bones), body = new THREE.SkinnedMesh(make(cell, 0), matB), fur = new THREE.SkinnedMesh(make(furCell, shells), matF);
    for (const m of [body, fur]) { m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; this.group.add(m); } body.castShadow = true; this.fur = fur; this.body = body;
    this.b.head.scale.setScalar(HEADK); this.b.head.position.y -= .046; this.b.head.position.z -= .016; this.face(); this.cloth();
    // 자세 상태
    this.p = { hy: 0, hz: 0, hp: 0, hr: 0, sp: 0, sy: 0, np: 0, ny: 0, dp: 0, dy: 0, dr: 0, jaw: 0, tp: 0, tc: 0, ea: 0, eb: 0 }; this.t = 0; this.ph = 0; this.blink = 2; this.wag = 0; this.wagA = .4; this.earV = [0, 0, 0, 0]; this.earA = [0, 0, 0, 0]; this.lastH = v3(); this.ev = v3();
    this.feet = [0, 1, 2, 3].map(() => v3()); this.footW = [0, 0, 0, 0]; this.act = null; this.actT = 0; this.stepCb = null; this.gait = 0; this.tongue = 0; this.barkT = 9; this.yaw = 0; this.scale = 1; this._q = new THREE.Quaternion(); this.happy = .5;
  }
  proj(x, y, z, off = 0) { const f = this.sdf, e = .004, p = [x, y, z]; for (let i = 0; i < 6; i++) { const d = f(...p) - off, g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)], L = hypot(...g) || 1; for (let j = 0; j < 3; j++)p[j] -= g[j] / L * d; } return v3(...p); }
  face() {
    const hp = v3(...BONES[B.head].p), m = new Mesher(), wet = new Mesher(), off = hp.clone().negate(), pm = propMat({ char: 1, noSnow: 1 }), p2 = propMat({ char: 1, noSnow: 1, side: 1 }), R = EYER; m.push(off.x, off.y, off.z); wet.push(off.x, off.y, off.z);
    this.eyes = []; this.lids = [];
    for (const s of [1, -1]) { // 아몬드 모양 눈: 까만 눈동자를 위아래 눈꺼풀이 감싼다
      const d = v3(EYED[0] * s, EYED[1], EYED[2]).normalize(), e = v3(EYE[0] * s, EYE[1], EYE[2]).addScaledVector(d, -.0078), qd = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), d).multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), -.08 * s)), eg = new THREE.Object3D(); eg.position.copy(e).add(off); eg.quaternion.copy(qd); this.b.head.add(eg); this.eyes.push(e);
      const g = new THREE.SphereGeometry(R, 32, 24), c = [], P = g.attributes.position, k = new THREE.Color(), pu = srgb('#0a0606'), ir = srgb('#36211a'), ib = srgb('#170d0b'), sc = srgb('#b9aca6');
      for (let i = 0; i < P.count; i++) { const x = P.getX(i) / R, y = P.getY(i) / R, z = P.getZ(i) / R, a = Math.acos(clamp(z, -1, 1)); k.copy(pu).lerp(ib, smooth(.44, .56, a)).lerp(ir, smooth(.50, .80, a) * smooth(.40, -.75, y) * .85); k.lerp(pu, smooth(1.02, 1.10, a) * .8); k.lerp(sc, smooth(1.16, 1.24, a) * .7); c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); wet.geo(g, { snow: 0, pat: 16 }, new THREE.Matrix4().compose(e, qd, v3(1, 1, 1)));
      const hl = (u1, v1, r, em) => { const w = v3(u1, v1, sqrt(1 - u1 * u1 - v1 * v1)), q = w.clone().multiplyScalar(R * .958).applyQuaternion(qd).add(e), g = new THREE.SphereGeometry(1, 16, 10); wet.geo(g, { col: '#ffffff', em, snow: 0, pat: 12 }, new THREE.Matrix4().compose(q, qd.clone().multiply(new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), w)), v3(r, r, .00150))); }; hl(-.20, .30, .0045, 1.5);
      const lid = up => { // 눈꺼풀: 가장자리는 도톰하고 안쪽은 살갗 밑으로 들어간다
        const g = new THREE.SphereGeometry(1, 28, 18, 0, TAU, 0, PI * .5), P = g.attributes.position, c = [], k = new THREE.Color(), dk = srgb('#140c0a'); if (!up) g.rotateX(PI); for (let i = 0; i < P.count; i++) { const a = Math.asin(clamp(abs(P.getY(i)), 0, 1)), r = R * lerp(1.075, 1.022, smooth(.10, .55, a)), dl = (up ? 1 : -1) * (up ? .70 : .52) * Math.pow(abs(P.getX(i)), 2.6), cd = cos(dl), sd = sin(dl), yy = P.getY(i) * r, zz = P.getZ(i) * r; P.setXYZ(i, P.getX(i) * r, zz > 0 || !up ? yy * cd - zz * sd : yy, zz > 0 || !up ? yy * sd + zz * cd : zz); k.copy(CAR).multiplyScalar(.86 + .30 * noise(Math.atan2(P.getX(i), P.getZ(i)) * 9 + 4, a * 3)).lerp(BROWN, .22 + .60 * smooth(.95, .28, a)); k.lerp(dk, max(smooth(.27, .15, a), .5 * smooth(.88, .98, abs(P.getX(i)) / r) * smooth(.9, .4, a))); c.push(k.r, k.g, k.b); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const q = new Mesher(); q.geo(g, { snow: 0 }); const l = new THREE.Mesh(q.build(), p2); l.frustumCulled = false; eg.add(l); return l; };
      const U1 = lid(true); U1.rotation.x = LID[0]; this.lids.push(U1); lid(false).rotation.x = .56;
    }
    // 코: 까만 코에 분홍 점
    const n = this.proj(0, .656, .60, -.0150), dk = srgb('#231817'), md = srgb('#80625c'), pk = srgb('#cf9a94'), pl = srgb('#e6c0ba'), hole = srgb('#060404'); this.nose = n.clone().add(v3(0, .026, .020)).sub(hp);
    const ng = sculpt([{ t: 'e', c: [0, .0045, .0040], r: [.0335, .0235, .0260] }, { t: 'e', c: [0, .0030, .0170], r: [.0215, .0190, .0150] }, ...both([{ t: 'e', c: [.0195, -.0045, .0070], r: [.0170, .0165, .0215] }]), { t: 'e', c: [0, -.0170, .0080], r: [.0125, .0150, .0170] },
      ...both([{ t: 'e', c: [.0148, -.0040, .0315], r: [.0066, .0056, .0110], q: quat(0, .35, .35), k: .004, cut: 1 }, { t: 'e', c: [.0262, -.0078, .0240], r: [.0090, .0028, .0075], q: quat(0, .9, -.25), k: .003, cut: 1 }]), { t: 'c', a: [0, -.0040, .0335], b: [0, -.0330, .0265], r: .0017, r2: .0020, k: .003, cut: 1 }], { cell: .0023, k: .010, paint: (x, y, z, nx, ny, nz, c) => {
      const g = noise(x * 420 + 5, y * 420 + z * 300) - .5; c.copy(dk).lerp(md, (.80 + g * .25) * smooth(-.005, .016, y) * smooth(-.014, .006, z)); const u = (x + .0165) / .0118, v = (y - .0100) / .0098, e = hypot(u, v + .28 * u * u, (z - .022) / .026) + (noise(x * 170 + 3, y * 170 + 8) - .5) * .30; c.lerp(pk, smooth(1.10, .88, e) * .96); c.lerp(pl, smooth(1.08, .90, e) * smooth(.35, -.45, v) * .75);
      const h = min(hypot((abs(x) - .0152) * .95, (y + .0040) * 1.1, (z - .0290) * .5), hypot((abs(x) - .0262) * .62, (y + .0078) * 1.9, (z - .0205) * .5)); c.lerp(hole, smooth(.0082, .0050, h)); } });
    for (const s of [1, -1]) wet.ball(n.x + .0225 * s, n.y - .0065, n.z + .0040, [.0125, .0085, .0095], { col: '#060404', snow: 0, pat: 12, seg: 12 }); wet.geo(ng, { snow: 0, pat: 15 }, new THREE.Matrix4().compose(n, new THREE.Quaternion().setFromEuler(new THREE.Euler(-.10, 0, 0)), v3(.97, .98, 1)));
    // 입 안
    m.ball(0, .6110, .420, [.026, .0115, .058], { col: '#2a1414', snow: 0 }); m.pop();
    const f = new THREE.Mesh(m.build(), pm), fw = new THREE.Mesh(wet.build(), propMat({ char: 1, noSnow: 1, noRim: 1 })); f.frustumCulled = fw.frustumCulled = false; this.b.head.add(f, fw);
    // 수염 자리 점: 가까이서만 보인다
    const w = new Mesher(), r = rng(12); w.push(off.x, off.y, off.z); for (const s of [1, -1]) for (let i = 0; i < 13; i++) { const a = this.proj(s * .056, .655 - .0092 * floor(i / 4) + r.range(-.0018, .0018), .524 - .0135 * (i % 4) - .004 * floor(i / 4), .0002); w.ball(a.x, a.y, a.z, [.0014, .0014, .0014], { col: '#ab9b96', snow: 0, seg: 10, segV: 7 }); } w.pop();
    this.dots = new THREE.Mesh(w.build(), pm); this.dots.frustumCulled = false; this.b.head.add(this.dots);
    const jp = BONES[B.jaw].p, t = new Mesher(), jd = new Mesher(); jd.ball(0, .6070 - jp[1], .412 - jp[2], [.0260, .0125, .0520], { col: '#2c1517', snow: 0 }); jd.ball(0, .6330 - jp[1], .374 - jp[2], [.0640, .0270, .0560], { col: '#2a1315', snow: 0, seg: 16 }); const jm = new THREE.Mesh(jd.build(), pm); jm.frustumCulled = false; this.b.jaw.add(jm); const tg = sculpt([{ t: 'c', a: [0, 0, 0], b: [0, .012, .045], r: .0135, r2: .0155 }, { t: 'c', a: [0, .012, .045], b: [0, .006, .072], r: .0155, r2: .0160 }, { t: 'c', a: [0, .006, .072], b: [0, -.030, .088], r: .0160, r2: .0125 }, { t: 'c', a: [0, .034, -.01], b: [0, .026, .078], r: .0022, r2: .0022, k: .006, cut: 1 }], { cell: .0042, k: .006, paint: (x, y, z, nx, ny, nz, c) => { c.copy(srgb('#dd868c')).lerp(srgb('#c4646e'), .5 * smooth(.004, .0, abs(x)) * smooth(.0, .5, ny)); } }); t.geo(tg, { snow: 0 }, new THREE.Matrix4().makeScale(1, .42, 1)); this.tong = new THREE.Mesh(t.build(), pm); this.tong.position.set(0, .6210 - jp[1], .408 - jp[2]); this.tong.scale.setScalar(.01); this.b.jaw.add(this.tong);
    this.mouth = new THREE.Object3D(); this.mouth.position.set(0, .607 - hp.y, .494 - hp.z); this.b.head.add(this.mouth);
  }
  cloth() {
    const np = BONES[B.neck].p, dir = v3(0, .86, .50).normalize(), ay = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir), ax = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), dir), c0 = v3(0, COL[0] - np[1], COL[1] - np[2]), m = new Mesher(), pm = propMat({ char: 1, noSnow: 1 });
    // 분홍 띠 목줄: 목 둘레를 재서 딱 맞게 두른다
    const NC = 72, cx = v3(1, 0, 0), cz = v3().crossVectors(cx, dir), org = v3(0, ...COL), f = this.sdf, ring = Array.from({ length: NC }, (_, i) => { const a = i / NC * TAU, D = cx.clone().multiplyScalar(cos(a)).addScaledVector(cz, sin(a)); let t = .19; for (let k = 0; k < 40; k++) { const e = f(org.x + D.x * t, org.y + D.y * t, org.z + D.z * t) - .0095; t -= e * .8; } return t; }), rs = ring.map((_, i) => { let s = 0; for (let k = -4; k <= 4; k++)s += ring[(i + k + NC) % NC]; return s / 9; }), rad = a => { const u = ((a / TAU) % 1 + 1) % 1 * NC, i = floor(u); return lerp(rs[i % NC], rs[(i + 1) % NC], u - i); };
    const bp = [], bc = [], bi = [], prof = [[0, -.0135], [.0034, -.0132], [.0046, -.0100], [.0048, 0], [.0046, .0100], [.0034, .0132], [0, .0135]], NB = 144, k = new THREE.Color(), c1 = srgb('#f0a6ac'), c2 = srgb('#dc858f'), pt = (a, u, h) => { const r = rad(a) + u; return v3(0, 0, 0).addScaledVector(cx, cos(a) * r).addScaledVector(cz, sin(a) * r).addScaledVector(dir, h).add(c0); };
    for (let i = 0; i <= NB; i++) for (let j = 0; j < prof.length; j++) { const a = i / NB * TAU, p = pt(a, prof[j][0], prof[j][1]); bp.push(p.x, p.y, p.z); const w = (a * 9 + j * .55) % 1; k.copy(c1).lerp(c2, .15 + .6 * smooth(.35, .5, abs(w - .5)) + (j === 0 || j === 6 ? .3 : 0)); bc.push(k.r, k.g, k.b); if (i < NB && j < prof.length - 1) { const A = i * prof.length + j, Bb = A + 1, C = A + prof.length, D = C + 1; bi.push(A, Bb, C, Bb, D, C); } }
    const band = new THREE.BufferGeometry(); band.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); band.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); band.setIndex(bi); band.computeVertexNormals(); m.geo(band, { snow: 0 });
    const fr = pt(PI * 1.5, .0045, 0), fr2 = pt(PI * .5, .0045, 0), fp = fr.z > fr2.z ? fr : fr2; m.box(fp.x, fp.y, fp.z + .001, .020, .012, .006, { col: '#c9c4bb', b: .002, snow: 0, pat: 14 }); m.geo(new THREE.TorusGeometry(.0160, .0033, 10, 30), { col: '#e4dfd5', snow: 0, pat: 14 }, new THREE.Matrix4().compose(v3(fp.x, fp.y - .013, fp.z + .0250), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.80, .22, 0)), v3(1, 1.05, 1)));
    this.collar = new THREE.Mesh(m.build(), pm); this.collar.castShadow = true; this.b.neck.add(this.collar);
    const s = new Mesher(), stripe = i => i % 3 === 0 ? '#fff4ea' : '#d8343f';
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, q = pt(a, .010, 0); s.ball(q.x, q.y, q.z, [.027, .033, .030], { col: stripe(i), snow: 0, seg: 10, segV: 7 }); }
    s.ball(fp.x + .052, fp.y - .004, fp.z + .026, [.040, .040, .033], { col: '#cf303b', snow: 0, seg: 14, segV: 10 });
    // 늘어뜨린 끝자락은 가슴에 붙어 움직인다
    const cp = BONES[B.chest].p, h = new Mesher(), wy = i => np[1] + fp.y - .030 - i * .031, wp = Array.from({ length: 9 }, (_, i) => this.proj(.050 + .004 * i, wy(i), .42, .034 + .006 * smooth(0, 3, i)).sub(v3(...cp)));
    for (let i = 0; i < 7; i++) { const a = wp[i], b = wp[i + 1], dy = b.y - a.y, dz = b.z - a.z; h.push((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, .16, 1, -Math.atan2(dz, -dy), -.10); h.box(0, 0, 0, .064, hypot(dy, dz) + .006, .018, { col: i % 3 === 0 && i ? '#fff4ea' : '#d8343f', b: .007, snow: 0 }); if (i === 6) for (let k = 0; k < 6; k++) h.cyl(-.027 + k * .0108, -.042, 0, .0026, .0042, .034, { col: '#fff4ea', seg: 5, snow: 0 }); h.pop(); }
    this.scarfE = new THREE.Mesh(h.build(), pm); this.scarfE.castShadow = true; this.scarfE.visible = false; this.b.chest.add(this.scarfE);
    this.scarf = new THREE.Mesh(s.build(), pm); this.scarf.visible = false; this.scarf.castShadow = true; this.b.neck.add(this.scarf);
  }
  do(name) { if (this.act === name && name !== 'bark') return; this.act = name; this.actT = 0; if (name === 'bark') this.barkT = 0; }
  worldMouth(o = v3()) { return this.mouth.getWorldPosition(o); }

  /* s: speed, vy, ground(bool), turn, sniff, look(Vector3|null), mode, groundAt, cam */
  update(dt, s) {
    this.t += dt; this.actT += dt; this.barkT += dt; const T = this.t, p = this.p, b = this.b, sp = s.speed, run = smooth(2.6, 5.4, sp), trot = smooth(1.5, 2.8, sp), mv = smooth(.05, .5, sp), mode = s.mode || 'stand', air = !s.ground;
    const q = { hy: 0, hz: 0, hp: 0, hr: 0, sp: 0, sy: 0, np: 0, ny: 0, dp: 0, dy: 0, dr: 0, jaw: .0, tp: 0, tc: 0, ea: 0, eb: 0 };
    // 걸음새
    const stride = lerp(lerp(.50, .86, trot), 1.65, run), duty = lerp(lerp(.62, .47, trot), .30, run); if (!air) this.ph = (this.ph + sp * dt / stride) % 1; const ph = this.ph;
    const OFF = [[.25, 0, .54], [.75, .5, .64], [0, .5, .02], [.5, 0, .10]], reach = min(stride * duty, .46), lift = lerp(.055, .085, trot) + .05 * run;
    const base = [[FX, .150], [-FX, .150], [HX, -.205], [-HX, -.205]], F = this.feet, breathe = sin(T * 2.1) * .5 + .5;
    for (let i = 0; i < 4; i++) {
      let o = lerp(OFF[i][0], OFF[i][1], trot); o = lerp(o, OFF[i][2], run); const a = (ph + o) % 1, st = a < duty, k = st ? a / duty : (a - duty) / (1 - duty); let z = st ? lerp(.5, -.5, k) : lerp(-.5, .5, k * k * (3 - 2 * k)); let y = st ? 0 : sin(k * PI) * lift;
      const nx = base[i][0] * (1 - .18 * run), nz = base[i][1] + z * reach * mv + (i < 2 ? .05 : -.02) * run; F[i].set(nx, y * mv, nz);
      if (st && this.footW[i] > .5 && mv > .4 && this.stepCb) this.stepCb(i, F[i], sp); this.footW[i] = st ? 0 : 1;
    }
    // 상태별 자세
    const bob = sin(ph * TAU * (run > .5 ? 1 : 2)), bob2 = sin(ph * TAU + 1.1); q.hy = .006 * breathe * (1 - mv) + bob * .012 * mv * (1 - run) + bob2 * .035 * run; q.hp = bob2 * .11 * run + .015 * bob * trot; q.sp = -bob2 * .20 * run; q.sy = clamp(s.turn * .10, -.35, .35); q.ny = clamp(s.turn * .12, -.4, .4); q.hr = clamp(-s.turn * .035, -.16, .16) * (trot + run) + sin(ph * TAU) * .03 * mv * (1 - trot); q.np = -.06 + .12 * trot + .16 * run; q.dp = .04 - .10 * run + sin(ph * TAU * 2 + .6) * .03 * mv; q.tp = -.05 + .30 * run; q.tc = -.12 * run; q.jaw = .24 * run + .10 * trot * run;
    let wagF = lerp(7, 15, this.happy), wagA = lerp(.12, .62, this.happy) * (1 - .55 * run), lookK = 1, tong = run > .35 ? 1 : 0;
    if (mode === 'sit' || mode === 'pet') { q.hy = -.222 + .005 * breathe; q.hz = .035; q.hp = -.76; q.sp = .10; q.np = .50; q.dp = .12; F[0].set(.092, 0, .145); F[1].set(-.092, 0, .145); F[2].set(.148, 0, .035); F[3].set(-.148, 0, .035); q.tp = 1.35; q.tc = .25; if (mode === 'pet') { q.dp = -.12; q.jaw = .16; tong = 1; } }
    else if (mode === 'lie' || mode === 'sleep') { q.hy = -.268 + .006 * breathe; q.hp = -.02; q.sp = -.02; q.np = -.02; q.dp = .10; F[0].set(.112, -.016, .400); F[1].set(-.112, -.016, .400); F[2].set(.168, 0, -.02); F[3].set(-.168, 0, -.02); q.tp = 1.5; q.tc = .2; if (mode === 'sleep') { q.np = 1.30; q.dp = -.94; q.dr = .10; q.sp = .10; lookK = 0; wagA = .04; } }
    else if (mode === 'dig') { const d = T * 17; q.hy = .015 + sin(d) * .008; q.hp = .34; q.sp = .16; q.np = .52; q.dp = .10 + sin(d) * .05; q.hr = sin(d) * .05; F[0].set(.090, max(0, sin(d)) * .10, .30 + cos(d) * .085); F[1].set(-.090, max(0, -sin(d)) * .10, .30 - cos(d) * .085); wagA = .75; wagF = 17; q.tp = -.25; lookK = .1; }
    else if (mode === 'reach') { const k = smooth(0, .35, this.actT); q.hy = .05 * k; q.hp = -1.0 * k; q.sp = -.12 * k; q.np = .35 * k; q.dp = .22 * k; F[0].set(.070, .50 * k + .02 * sin(T * 6), .34); F[1].set(-.070, .44 * k + .02 * cos(T * 5), .35); F[2].set(.10, 0, -.17); F[3].set(-.10, 0, -.17); q.tp = .5 * k; }
    if (s.sniff && !air && (mode === 'stand')) { const k = s.sniff, n = sin(T * 19) * .035; q.np = lerp(q.np, .92, k); q.dp = lerp(q.dp, .16 + n, k); q.hp += .10 * k; q.sp += .10 * k; q.dy = sin(T * 2.3) * .28 * k; q.tp = lerp(q.tp, .12, k); q.ea = .25 * k; lookK *= 1 - k; }
    if (air && mode === 'stand') { const k = clamp(s.vy / 4.2, -1, 1); q.hp = -.30 * k; q.sp = .06; q.np = .10 * k; for (let i = 0; i < 4; i++) { const f = i < 2; F[i].set(base[i][0], f ? .10 + .05 * k : .05 + .07 * (1 - k), base[i][1] + (f ? .13 : -.13 * max(k, .1) - .02)); } q.ea = -.55 * k; q.tp = -.3 * k; }
    if (s.landT < .22) { const k = 1 - s.landT / .22; q.hy -= .07 * k * k; q.np += .2 * k; }
    // 짧은 행동
    if (this.barkT < .34) { const k = sin(clamp(this.barkT / .34) * PI); q.jaw = .62 * k; q.dp -= .30 * k; q.hz -= .02 * k; q.hy += .012 * k; tong = 0; }
    if (this.act === 'shake') { const e = smooth(0, .15, this.actT) * smooth(1.15, .75, this.actT), w = this.actT * 44; q.hr += sin(w) * .30 * e; q.dr += sin(w - .9) * .62 * e; q.ny += sin(w - .5) * .1 * e; q.ea += sin(w) * .8 * e; if (this.actT > 1.2) this.act = null; }
    if (this.act === 'tilt') { const e = smooth(0, .18, this.actT) * smooth(1.7, 1.35, this.actT); q.dr += .42 * e * (this.tiltS || 1); q.ea -= .25 * e; if (this.actT > 1.75) this.act = null; }
    if (this.act === 'eat') { q.dp += .10 + sin(T * 15) * .05; q.jaw = .16 + .12 * sin(T * 15); if (this.actT > 1.6) this.act = null; }
    if (this.act === 'yawn') { const e = smooth(0, .4, this.actT) * smooth(1.7, 1.2, this.actT); q.jaw = .75 * e; q.dp -= .35 * e; this.sq = e; if (this.actT > 1.75) this.act = null; } else this.sq = 0;
    if (this.act === 'sneeze') { const a = this.actT; if (a < .55) { q.dp -= .32 * smooth(0, .5, a); this.sq = .7; } else { const k = smooth(1.0, .55, a); q.dp += .55 * k; q.np += .3 * k; this.sq = k; q.jaw = .3 * k; } if (a > 1.05) this.act = null; }
    if (s.carry) { q.jaw = max(q.jaw * .3, .17); tong = 0; }
    // 바라보기
    if (s.look && lookK > .05) { const h = this.ev.setFromMatrixPosition(b.head.matrixWorld), dx = s.look.x - h.x, dy = s.look.y - h.y, dz = s.look.z - h.z, yw = clamp(angDiff(this.group.rotation.y, Math.atan2(dx, dz)), -1.25, 1.25), pi = clamp(-Math.atan2(dy, hypot(dx, dz)), -.75, .7); q.ny += yw * .42 * lookK; q.dy += yw * .55 * lookK; q.dp += pi * .7 * lookK; }
    else if (mv < .1 && mode !== 'sleep') { q.dy += (noise(T * .32, 3) - .5) * 1.1 * lookK; q.dp += (noise(T * .28, 9) - .5) * .3 * lookK; }
    for (const k in q) p[k] = damp(p[k], q[k], k === 'jaw' ? 26 : k === 'dr' || k === 'hr' ? 30 : air ? 12 : mode === 'dig' ? 18 : 10, dt);
    this.tongue = damp(this.tongue, tong, 7, dt);
    // 몸통 뼈
    const gy = s.groundAt, yaw = this.group.rotation.y, cy = cos(yaw), sy = sin(yaw), gp = this.group.position, tg = [0, 0, 0, 0]; if (gy && !air) for (let i = 0; i < 4; i++)tg[i] = clamp(gy(gp.x + F[i].x * cy + F[i].z * sy, gp.z - F[i].x * sy + F[i].z * cy) - gp.y, -.28, .28); this.tg = (this.tg || tg).map((a, i) => damp(a, tg[i], 16, dt));
    const fr = (this.tg[0] + this.tg[1]) / 2, bk = (this.tg[2] + this.tg[3]) / 2, slope = Math.atan2(fr - bk, .36), roll = Math.atan2((this.tg[0] + this.tg[2] - this.tg[1] - this.tg[3]) / 2, .34) * .5;
    b.hips.position.set(0, .40 + p.hy + lerp(fr, bk, .75) * .9, -.18 + p.hz); b.hips.rotation.set(p.hp - slope * .9, 0, p.hr + roll, 'YXZ'); b.chest.rotation.set(p.sp, p.sy, 0); b.neck.rotation.set(p.np + slope * .5, p.ny, 0); b.head.rotation.set(p.dp + slope * .3, p.dy, p.dr, 'YXZ'); b.jaw.rotation.set(p.jaw, 0, 0);
    this.scarfE.visible = this.scarf.visible;
    // 꼬리
    this.wag += dt * wagF; this.wagA = damp(this.wagA, wagA, 4, dt); const wg = i => sin(this.wag - i * .75) * this.wagA; b.t1.rotation.set(p.tp, 0, wg(0) * .7); b.t2.rotation.set(p.tc + p.tp * .1, 0, wg(1) * .55); b.t3.rotation.set(p.tc, 0, wg(2) * .5); b.t4.rotation.set(p.tc, 0, wg(3) * .5);
    // 다리 역운동학
    b.hips.updateWorldMatrix(true, true); this.leg('F', 'L', 0, -1); this.leg('F', 'R', 1, -1); this.leg('H', 'L', 2, 1); this.leg('H', 'R', 3, 1);
    // 귀: 머리의 움직임을 따라 흔들린다
    const hw = this.ev.setFromMatrixPosition(b.head.matrixWorld), vy = clamp((hw.y - this.lastH.y) / max(dt, .004), -5, 5); this.lastH.copy(hw); this.hvy = damp(this.hvy || 0, vy, 24, dt); const drive = [-this.hvy * .24 - sp * .035 + p.ea + sin(T * 1.7) * .03, -this.hvy * .24 - sp * .035 + p.ea + sin(T * 1.9 + 2) * .03];
    for (let i = 0; i < 2; i++) { const n = i * 2; this.earV[n] += ((drive[i] - this.earA[n]) * 190 - this.earV[n] * 13) * dt; this.earA[n] = clamp(this.earA[n] + this.earV[n] * dt, -1.1, 1.1); this.earV[n + 1] += ((this.earA[n] * .9 - this.earA[n + 1]) * 120 - this.earV[n + 1] * 9) * dt; this.earA[n + 1] = clamp(this.earA[n + 1] + this.earV[n + 1] * dt, -1.2, 1.2); }
    const tw = (T % 5.3) < .16 ? sin((T % 5.3) / .16 * PI) * .35 : 0; b.ear1L.rotation.set(-this.earA[0] * .25, 0, -this.earA[0] * .55 - p.dr * .3 + tw); b.ear2L.rotation.set(0, 0, -this.earA[1] * .9); b.ear1R.rotation.set(-this.earA[2] * .25, 0, this.earA[2] * .55 - p.dr * .3); b.ear2R.rotation.set(0, 0, this.earA[3] * .9);
    // 눈, 혀
    this.blink -= dt; if (this.blink < -.16) this.blink = 1.6 + Math.random() * 3.4; let cl = this.blink < 0 ? sin(clamp(-this.blink / .16) * PI) : 0; if (mode === 'sleep') cl = 1; if (mode === 'pet') cl = max(cl, .72); cl = max(cl, this.sq || 0, s.squint || 0); for (const l of this.lids) l.rotation.x = lerp(LID[0], LID[1], cl);
    const tz = max(.01, this.tongue) * (1 + sin(T * 13) * .06); this.tong.scale.set(max(.01, this.tongue), max(.01, this.tongue), tz); this.tong.rotation.x = .01 + .05 * sin(T * 13) * this.tongue;
    this.uni.uFlow.value.set(0, .10 * run, -.42 * run - .1 * mv);
  }
  /* 화면 한 픽셀이 모델에서 얼마인지 재어 털의 세밀함을 맞춘다 */
  lod(cam, H) { const d = cam.position.distanceTo(this.ev.setFromMatrixPosition(this.b.head.matrixWorld)), V = cam.view, px = 2 * d * Math.tan(cam.fov * PI / 360) * (V && V.enabled ? V.height / V.fullHeight : 1) / H; this.uni.uLod.value = clamp(Math.log2(px / .0009), 0, 4); this.uni.uHair.value = px * .56; this.dots.visible = px < .0013; }
  leg(k, s, i, bend) {
    const b = this.b, A = b[k + '1' + s], K = b[k + '2' + s], E = b[k + '3' + s], front = k === 'F', par = A.parent, inv = L_inv.copy(this.group.matrixWorld).invert(), a = L_a.setFromMatrixPosition(A.matrixWorld).applyMatrix4(inv), f = this.feet[i], l1 = LEN[k][0], l2 = LEN[k][1], ty = f.y + this.tg[i];
    // 발목 목표
    const sx = s === 'L' ? 1 : -1, tip = front ? clamp((f.y) * 5, 0, .8) : 0, T = front ? L_t.set(f.x, ty + .065 + .02 * tip, f.z - .012 - .02 * tip) : L_t.set(f.x + .002 * sx, ty + .125 - clamp(max(0, f.z + .12) * .55, 0, .085), f.z - .04 - clamp(f.y, 0, .1) * .3);
    let dx = T.x - a.x, dy = T.y - a.y, dz = T.z - a.z, d = hypot(dx, dy, dz), D = clamp(d, abs(l1 - l2) + .004, l1 + l2 - .0008); dx /= d; dy /= d; dz /= d; const q = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = sqrt(max(0, l1 * l1 - q * q));
    const H = L_h.set(0, 0, bend); const dt = H.x * dx + H.y * dy + H.z * dz; H.set(-dx * dt, -dy * dt, bend - dz * dt); if (H.lengthSq() < 1e-5) H.set(0, bend, 0); H.normalize();
    const kn = L_k.set(a.x + dx * q + H.x * h, a.y + dy * q + H.y * h, a.z + dz * q + H.z * h), en = L_e.set(a.x + dx * D, a.y + dy * D, a.z + dz * D);
    const pq = par.getWorldQuaternion(L_q1), gq = L_q2.setFromRotationMatrix(this.group.matrixWorld).invert(); pq.premultiply(gq); // 부모 자세(몸 기준)
    const r1 = L_q3.setFromUnitVectors(DIR[k + s][0], L_d.subVectors(kn, a).normalize()), r2 = L_q4.setFromUnitVectors(DIR[k + s][1], L_d.subVectors(en, kn).normalize()); A.quaternion.copy(pq).invert().multiply(r1); K.quaternion.copy(L_q5.copy(r1).invert()).multiply(r2);
    const fp = front ? tip * .9 : -clamp(max(0, f.z + .12) * 2.2, 0, 1.0) * 0 + clamp(f.y, 0, .1) * 4; L_q6.setFromEuler(L_eu.set(fp, 0, 0)); if (!front) { L_d.set(f.x - en.x, ty + .03 - en.y, f.z + .012 - en.z).normalize(); L_q6.setFromUnitVectors(DIR[k + s][2], L_d); } E.quaternion.copy(L_q5.copy(r2).invert()).multiply(L_q6);
  }
}
const LID = [-.74, .46], HEADK = .86; // 몸에 견준 머리 크기
const L_inv = new THREE.Matrix4(), L_a = v3(), L_t = v3(), L_h = v3(), L_k = v3(), L_e = v3(), L_d = v3(), L_q1 = new THREE.Quaternion(), L_q2 = new THREE.Quaternion(), L_q3 = new THREE.Quaternion(), L_q4 = new THREE.Quaternion(), L_q5 = new THREE.Quaternion(), L_q6 = new THREE.Quaternion(), L_eu = new THREE.Euler();
const LEN = {}, DIR = {};
for (const k of ['F', 'H']) for (const s of ['L', 'R']) { const P = n => v3(...BONES[B[k + n + s]].p), a = P(1), b = P(2), c = P(3), e = v3((k === 'F' ? FX : HX) * (s === 'L' ? 1 : -1), .03, k === 'F' ? .15 : -.193); LEN[k] = [a.distanceTo(b), b.distanceTo(c)]; DIR[k + s] = [b.clone().sub(a).normalize(), c.clone().sub(b).normalize(), e.sub(c).normalize()]; }
