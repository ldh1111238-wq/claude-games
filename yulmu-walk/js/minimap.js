// 미니맵: 코끝마을 한눈에 보기 — 작게 ↔ 크게(전체 지도)
import { maskAt, heightAt, shoreX, POND, PATHS } from './terrain.js';
import { noise, clamp, hypot, sin, cos, PI, TAU, angDiff } from './core.js';

/* 마을 그림(미리 그려 두는 캔버스)의 범위 — 세계(±120)보다 조금 넓게 잡아 가장자리도 비지 않게 */
const X0 = -130, Z0 = -130, SPAN = 260, K = 5, W = SPAN * K;
/* 크게 볼 때 보여 주는 동네 한 바퀴 */
const VIEW = { x0: -114, z0: -102, size: 220 };
/* 작게 볼 때 화면에 담는 거리(m) */
const SMALL = 66;

const LABELS = [
  ['율무네 집', 44, 33], ['코끝역', 13, -74], ['등대', -99, 46], ['큰 은행나무', 56, 68],
  ['오리 연못', 22, 49], ['대숲', -44, -75], ['언덕 정자', 85, -27], ['코스모스 들판', 40, -54],
  ['골목', -8, 12], ['항구', -63, 47], ['바닷가', -52, -28],
];

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${clamp(a, 0, 1)})`; };

export class Minimap {
  constructor(g) {
    this.g = g; this.big = false; this.px = this.pz = this.pa = null; this.size = 0; this.dpr = 1;
    this.el = document.getElementById('mini'); this.cv = document.getElementById('miniC');
    if (!this.el || !this.cv) { this.ok = false; return; }
    this.ok = true; this.ctx = this.cv.getContext('2d');
    this.build();
    try { this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(this.cv); } catch { }
    this.fit();
    this.el.addEventListener('click', e => { e.stopPropagation(); g.fx?.('tap'); this.toggle(); });
    addEventListener('keydown', e => {
      if (e.code !== 'KeyM' || e.repeat || e.target?.tagName === 'INPUT') return;
      if (g.mode !== 'play' || g.ui?.open) return;
      const b = document.body.classList; if (b.contains('cine') || b.contains('photo')) return;
      e.preventDefault(); this.toggle();
    });
  }

  toggle() {
    this.big = !this.big; const b = this.big;
    this.el.classList.toggle('big', b);
    this.el.setAttribute('aria-expanded', b ? 'true' : 'false');
    this.el.setAttribute('aria-label', b ? '미니맵 작게 보기' : '미니맵 크게 보기');
    this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop');
    this.fit();
  }

  fit() {
    if (!this.ok) return;
    const s = this.cv.clientWidth; if (!s) return;
    const dpr = clamp(window.devicePixelRatio || 1, 1, 3);
    this.size = s; this.dpr = dpr;
    const px = Math.round(s * dpr);
    if (this.cv.width !== px || this.cv.height !== px) { this.cv.width = px; this.cv.height = px; }
  }

  /* ───── 마을 그림을 한 번만 그려 둔다 ───── */
  build() {
    const g = this.g, k = K, px = x => (x - X0) * k, pz = z => (z - Z0) * k;
    // 1) 땅·바다·연못·길·밭 색 (512px 격자에 찍고 1300px로 부드럽게 키운다)
    const S = 512, tc = document.createElement('canvas'); tc.width = tc.height = S;
    const tx = tc.getContext('2d'), im = tx.createImageData(S, S), D = im.data;
    for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) {
      const x = X0 + (i + .5) / S * SPAN, z = Z0 + (j + .5) / S * SPAN, sh = shoreX(z); let c;
      if (x < sh) {
        const d = Math.sqrt(clamp((sh - x) / 55));
        c = mix([182, 222, 214], [116, 170, 190], d);
        if (sh - x < 1.4) c = mix(c, [238, 248, 242], .5);
        if (sh - x > 46) c = mix(c, [92, 146, 176], .35);
      } else {
        const pd = hypot(x - POND.x, (z - POND.z) * 1.12);
        if (pd < POND.r) { const d = clamp(pd / POND.r); c = mix([162, 212, 202], [124, 183, 190], d); }
        else if (pd < POND.r + 1.0) c = [216, 224, 192];
        else {
          const m = maskAt(clamp(x, -119.9, 119.9), clamp(z, -119.9, 119.9)), h = heightAt(x, z);
          const e = clamp((heightAt(x + 1, z) - heightAt(x - 1, z)) * -.22 + .5, .2, .8);
          c = [205, 215, 156].map(v => v * (.79 + .42 * e) - clamp((h - 6) / 16) * 24);
          c = mix(c, [243, 206, 112], clamp((m[4] - .25) / .5) * .85);   // 은행잎·단풍 낙엽
          c = mix(c, [224, 158, 112], clamp((m[5] - .35) / .4) * .9);    // 밭
          c = mix(c, [239, 226, 194], clamp((m[2] - .35) / .5) * .9);    // 바닷가 모래
          c = mix(c, [206, 192, 172], clamp((m[6] - .35) / .4) * .8);    // 연못 기슭
          c = mix(c, [238, 224, 198], clamp((m[0] - .35) / .4) * .9);    // 돌길
          c = mix(c, [233, 224, 204], clamp((m[1] - .35) / .4) * .9);    // 흙길
        }
      }
      const n = noise(x * .5, z * .5) * 14 + noise(x * 1.7, z * 1.7) * 7 - 10;
      c = c.map(v => clamp(v + n, 0, 255));
      for (const [ax, az] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        if (i + ax >= S || j + az >= S) continue;
        const q = ((j + az) * S + i + ax) * 4; D[q] = c[0]; D[q + 1] = c[1]; D[q + 2] = c[2]; D[q + 3] = 255;
      }
    }
    tx.putImageData(im, 0, 0);

    // 2) 1300px 마을 그림 위에 길·나무·건물·랜드마크를 또렷하게 얹는다
    const cv = this.worldC = document.createElement('canvas'); cv.width = cv.height = W;
    const q = cv.getContext('2d'); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
    q.drawImage(tc, 0, 0, W, W);
    const rr = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); q.beginPath(); q.moveTo(x + r, y); q.lineTo(x + w - r, y); q.arcTo(x + w, y, x + w, y + r, r); q.lineTo(x + w, y + h - r); q.arcTo(x + w, y + h, x + w - r, y + h, r); q.lineTo(x + r, y + h); q.arcTo(x, y + h, x, y + h - r, r); q.lineTo(x, y + r); q.arcTo(x, y, x + r, y, r); q.closePath(); };

    // 바다 물결
    q.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const wz = -116 + i * 8.2, wx = shoreX(wz) - 10 - ((i * 47) % 62), ww = 4.5 + ((i * 13) % 5);
      q.strokeStyle = `rgba(255,255,255,${.16 + ((i * 7) % 4) * .04})`; q.lineWidth = .28 * k;
      q.beginPath(); q.moveTo(px(wx - ww), pz(wz)); q.quadraticCurveTo(px(wx), pz(wz - 1.3), px(wx + ww), pz(wz)); q.stroke();
    }

    // 길: 점들을 부드러운 곡선으로
    const stroke = (pts, w, col, edge) => {
      const P = pts.map(([x, z]) => [px(x), pz(z)]);
      q.beginPath(); q.moveTo(P[0][0], P[0][1]);
      for (let i = 1; i < P.length - 1; i++) { const mx = (P[i][0] + P[i + 1][0]) / 2, mz = (P[i][1] + P[i + 1][1]) / 2; q.quadraticCurveTo(P[i][0], P[i][1], mx, mz); }
      q.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
      q.lineJoin = 'round'; q.lineCap = 'round';
      if (edge) { q.strokeStyle = edge; q.lineWidth = (w + .8) * k; q.stroke(); }
      q.strokeStyle = col; q.lineWidth = w * k; q.stroke();
    };
    for (const key in PATHS) { const P = PATHS[key]; stroke(P.p, P.w, P.t === 'stone' ? '#ebe1cf' : '#f3e7ca', 'rgba(132,113,84,.42)'); }

    // 기찻길과 코끝역 승강장
    q.lineCap = 'butt';
    q.strokeStyle = '#7f7062'; q.lineWidth = 1.0 * k; q.beginPath(); q.moveTo(px(-30), pz(-66)); q.lineTo(px(98), pz(-66)); q.stroke();
    q.setLineDash([1.4 * k, 1.2 * k]); q.strokeStyle = 'rgba(255,252,244,.92)'; q.lineWidth = .32 * k; q.beginPath(); q.moveTo(px(-30), pz(-66)); q.lineTo(px(98), pz(-66)); q.stroke(); q.setLineDash([]);
    q.fillStyle = '#d9d1c3'; rr(px(-4), pz(-63.7), 34 * k, 2.6 * k, .8 * k); q.fill();

    // 항구 부두
    q.fillStyle = 'rgba(80,70,55,.2)'; rr(px(-96) + 2, pz(27) + 3, 41 * k, 7.6 * k, 1.4 * k); q.fill();
    q.fillStyle = '#d8d0c2'; rr(px(-96), pz(27), 41 * k, 7.6 * k, 1.4 * k); q.fill();

    // 나무 숲(작은 점)
    const trees = g.world?.info?.all || g.world?.info?.trees || [];
    for (const t of trees) {
      q.globalAlpha = .5; q.fillStyle = t.c || '#7a8a4a';
      q.beginPath(); q.arc(px(t.x), pz(t.z), (.9 * (t.s || 1) + .45) * k * .62, 0, TAU); q.fill();
    }
    q.globalAlpha = 1;

    // 건물들 — 실제 마을 배치 그대로
    const box = (o, col) => {
      q.save(); q.translate(px(o.x), pz(o.z)); q.rotate(-(o.ry || 0));
      const w = o.w * k, d = o.d * k, r = Math.min(.9 * k, w * .2, d * .2);
      q.fillStyle = 'rgba(56,50,42,.24)'; rr(-w / 2 + 1.7, -d / 2 + 2.2, w, d, r); q.fill();
      q.fillStyle = col; rr(-w / 2, -d / 2, w, d, r); q.fill();
      q.fillStyle = 'rgba(255,255,255,.24)'; rr(-w / 2 + .2 * k, -d / 2 + .2 * k, w - .4 * k, d * .44, r * .8); q.fill();
      q.restore();
    };
    const pl = g.world?.plan; if (pl) for (const o of [...Object.values(pl.L), ...pl.H, pl.home]) box(o, o.roof === 'flat' ? '#a9bdb0' : (o.roof || '#d2683a'));
    box({ x: 13, z: -58, ry: 0, w: 9.2, d: 5.4 }, '#c05c46');   // 코끝역

    // 랜드마크 표식들
    const dot = (x, z, r, col, a = 1) => { q.globalAlpha = a; q.fillStyle = col; q.beginPath(); q.arc(px(x), pz(z), r * k, 0, TAU); q.fill(); q.globalAlpha = 1; };
    // 등대
    dot(-101, 31, 6.6, '#d9d2c5', .9); dot(-101, 31, 3.4, '#e0483a'); dot(-101, 31, 1.15, '#fff3c9');
    // 큰 은행나무
    dot(48, 53, 12.5, '#fbbf1f', .22); dot(48, 53, 8.6, '#fbbf1f', .92); dot(47, 52, 4.2, '#ffd45c', .7);
    // 대숲
    for (let i = 0; i < 150; i++) {
      const a = i * 2.399, d = Math.sqrt(((i * .37) % 1)) * 14.5, x = -43 + cos(a) * d * 1.05, z = -60 + sin(a) * d * .8;
      if (z < -74 || x < shoreX(z) + 4 || (z < -62.6 && x > -30)) continue;
      q.globalAlpha = .78; q.fillStyle = i % 2 ? '#7d9a3c' : '#6c8a3a';
      q.beginPath(); q.arc(px(x), pz(z), (.8 + ((i * 13) % 7) / 8 * .9) * k * .52, 0, TAU); q.fill();
    }
    q.globalAlpha = 1;
    // 언덕 정자
    dot(82, -13.6, 4.5, '#4d5a62'); dot(82, -13.6, 1.9, '#c9684a', .9);
    // 코스모스 들판 꽃점
    for (let i = 0; i < 70; i++) {
      const a = i * 2.4, d = Math.sqrt(i / 70) * 13, x = 39 + cos(a) * d * 1.4, z = -51 + sin(a) * d * .72;
      if (x < shoreX(z) + 5) continue;
      q.fillStyle = i % 3 ? 'rgba(240,143,164,.7)' : 'rgba(255,241,244,.85)';
      q.beginPath(); q.arc(px(x), pz(z), .42 * k, 0, TAU); q.fill();
    }
  }

  /* ───── 매 프레임: 작은 창이나 전체 지도 위에 표시를 얹는다 ───── */
  update(dt) {
    const g = this.g, p = g.dogP;
    if (!this.ok || !this.size || !p) return;
    if (g.mode !== 'play' && g.mode !== 'photo') return;
    if (this.px == null) { this.px = p.x; this.pz = p.z; this.pa = g.yaw; }
    const k = 1 - Math.exp(-dt * 11);
    this.px += (p.x - this.px) * k; this.pz += (p.z - this.pz) * k;
    this.pa += angDiff(this.pa, g.yaw) * (1 - Math.exp(-dt * 13));
    this.draw();
  }

  draw() {
    const g = this.g, ctx = this.ctx, size = this.size, dpr = this.dpr, big = this.big, t = g.t || 0, sv = g.save;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    let vx0, vz0, span;
    if (big) { vx0 = VIEW.x0; vz0 = VIEW.z0; span = VIEW.size; }
    else { span = SMALL; vx0 = clamp(this.px - span / 2, X0, X0 + SPAN - span); vz0 = clamp(this.pz - span / 2, Z0, Z0 + SPAN - span); }
    const sc = size / span;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.worldC, (vx0 - X0) * K, (vz0 - Z0) * K, span * K, span * K, 0, 0, size, size);
    const SX = x => (x - vx0) * sc, SZ = z => (z - vz0) * sc;
    const inView = (x, y, m) => x > -m && y > -m && x < size + m && y < size + m;

    // 크게 볼 때: 장소 이름
    if (big) {
      const fs = clamp(size * .04, 10.5, 15);
      ctx.font = `700 ${fs}px "YM Gaegu","YM Batang",cursive`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      for (const [txt, x, z] of LABELS) {
        const hw = ctx.measureText(txt).width / 2 + 4;
        const tx = clamp(SX(x), hw, size - hw), ty = clamp(SZ(z), fs * 2.6, size - fs * 2.2);
        ctx.strokeStyle = 'rgba(255,253,246,.95)'; ctx.lineWidth = fs * .34; ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = '#3d4f4a'; ctx.fillText(txt, tx, ty);
      }
    }

    // 냄새 포인트(킁킁 메모)와 숨은 보물
    const pr = size * (big ? .0125 : .027), pulse = .5 + .5 * sin(t * 3.2);
    const found = (x, y, col) => {
      if (big) {
        ctx.beginPath(); ctx.arc(x, y, pr * 1.05, 0, TAU); ctx.fillStyle = 'rgba(255,253,246,.82)'; ctx.fill();
        ctx.lineWidth = Math.max(1, pr * .34); ctx.strokeStyle = col; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - pr * .48, y + pr * .02); ctx.lineTo(x - pr * .1, y + pr * .42); ctx.lineTo(x + pr * .56, y - pr * .42);
        ctx.lineWidth = Math.max(1.1, pr * .4); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.stroke();
      } else { ctx.beginPath(); ctx.arc(x, y, pr * .62, 0, TAU); ctx.fillStyle = hexA(col, .6); ctx.fill(); }
    };
    for (const m of g.memos) {
      const x = SX(m[2][0]), y = SZ(m[2][1]); if (!inView(x, y, pr * 4)) continue;
      if (sv.memo[m[0]]) found(x, y, '#6f8880');
      else {
        ctx.beginPath(); ctx.arc(x, y, pr * (2.2 + .55 * pulse), 0, TAU); ctx.fillStyle = hexA(m[4], .15 + .17 * pulse); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, pr, 0, TAU); ctx.fillStyle = m[4]; ctx.fill();
        ctx.lineWidth = pr * .52; ctx.strokeStyle = 'rgba(255,253,246,.96)'; ctx.stroke();
      }
    }
    for (const m of g.digs) {
      const x = SX(m[2][0]), y = SZ(m[2][1]); if (!inView(x, y, pr * 4)) continue;
      if (sv.dig[m[0]]) found(x, y, '#b28a3c');
      else {
        const r = pr * (1.28 + .14 * pulse);
        ctx.save(); ctx.translate(x, y); ctx.rotate(PI / 4);
        ctx.fillStyle = `rgba(255,200,58,${.18 + .2 * pulse})`; ctx.fillRect(-r * 2.3, -r * 2.3, r * 4.6, r * 4.6);
        ctx.fillStyle = '#ffc83a'; ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.lineWidth = pr * .52; ctx.strokeStyle = 'rgba(255,253,246,.96)'; ctx.strokeRect(-r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }

    // 율무 위치 + 바라보는 방향
    const dx = SX(this.px), dy = SZ(this.pz), fx = sin(this.pa), fz = cos(this.pa), len = size * (big ? .027 : .05);
    ctx.beginPath(); ctx.arc(dx, dy, len * (1.5 + .3 * sin(t * 3)), 0, TAU); ctx.strokeStyle = 'rgba(232,95,128,.32)'; ctx.lineWidth = Math.max(1, len * .16); ctx.stroke();
    ctx.beginPath(); ctx.arc(dx, dy, len * .98, 0, TAU); ctx.fillStyle = 'rgba(255,253,248,.95)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dx + fx * len * 1.6, dy + fz * len * 1.6);
    ctx.lineTo(dx - fx * len * .58 - fz * len * .86, dy - fz * len * .58 + fx * len * .86);
    ctx.lineTo(dx - fx * len * .58 + fz * len * .86, dy - fz * len * .58 - fx * len * .86);
    ctx.closePath(); ctx.fillStyle = '#e85f80'; ctx.fill();
    ctx.lineWidth = Math.max(1.1, len * .3); ctx.strokeStyle = 'rgba(255,253,248,.95)'; ctx.lineJoin = 'round'; ctx.stroke();

    // 크게 볼 때: 모은 수
    if (big) {
      const fm = g.memos.filter(m => sv.memo[m[0]]).length, fd = g.digs.filter(m => sv.dig[m[0]]).length;
      const txt = `냄새 ${fm}/${g.memos.length} · 보물 ${fd}/${g.digs.length}`;
      const fs = clamp(size * .036, 10.5, 13.5);
      ctx.font = `700 ${fs}px "YM Dodum","Apple SD Gothic Neo",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255,253,246,.95)'; ctx.lineWidth = fs * .42; ctx.strokeText(txt, size / 2, size - fs * .85);
      ctx.fillStyle = '#3d4f4a'; ctx.fillText(txt, size / 2, size - fs * .85);
    }

    // 북쪽(N) 표시
    const nr = big ? clamp(size * .033, 8, 12.5) : clamp(size * .085, 8, 13), nx = size / 2, ny = nr + 4;
    ctx.beginPath(); ctx.arc(nx, ny, nr, 0, TAU); ctx.fillStyle = 'rgba(251,252,248,.94)'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(23,72,76,.28)'; ctx.stroke();
    ctx.fillStyle = '#17484c'; ctx.font = `700 ${nr * 1.2}px "YM Batang","Apple SD Gothic Neo",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + nr * .05);
  }
}
