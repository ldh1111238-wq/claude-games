// 이야기: 율무의 첫 겨울. 여섯 가지 냄새와 집으로 가는 길
import { v3, clamp, lerp, smooth, sin, cos, atan2, hypot, PI, TAU } from './core.js';
import { spots, dyn, local } from './build.js';
import { heightAt, groundAt } from './terrain.js';

/* ───── 냄새 수첩: 여섯 냄새와 집 ───── */
export const SCENTS = [
  { id: 'sweet', n: '달콤한 냄새', c: '#ff9a4a', t: '팥과 반죽, 그리고 김', p: '겨울보다 먼저 도착하는 냄새.\n꼬리부터 먹으면 하루가 조금 길어진다.' },
  { id: 'paper', n: '바람 묻은 종이 냄새', c: '#6fd0ff', t: '접은 편지와 소금기', p: '마음을 두 번 접으면\n이런 냄새가 난다.' },
  { id: 'fur', n: '젖은 털 냄새', c: '#ff9ec4', t: '우유와 대숲, 아기 셋', p: '누가 기다리는 쪽으로 걸으면\n길을 잃지 않는다.' },
  { id: 'tree', n: '오래된 나무 냄새', c: '#ffd34a', t: '은행잎과 녹슨 상자', p: '나무는 다 듣고 있었다.\n그래서 노랗게 웃는다.' },
  { id: 'salt', n: '짭짤한 냄새', c: '#37e0c8', t: '바다와 등대, 오래된 약속', p: '오래 기다린 것들은\n조금씩 짠맛이 난다.' },
  { id: 'white', n: '하얀 냄새', c: '#eef6ff', t: '차갑고, 하얗고, 조용한 것', p: '세상에서 제일 먼저\n겨울을 찾은 코.' },
  { id: 'home', n: '집 냄새', c: '#ffb2bf', t: '이불, 밥, 그리고 우리', p: '냄새는 세상에 참 많다.\n제일 좋은 건 언제나 집에서 난다.' },
];

/* ───── 킁킁 메모: 율무의 코로 쓴 마을 ───── */
export const memoList = () => [
  ['pole', '전봇대', spots.pole, '어제 다녀간 초롱이.\n그리고 모르는 애 하나.', '#ffe08a'],
  ['trafo', '변압기 전봇대', spots.trafo, '위에서 웅- 하는 소리가 난다.\n전기 냄새는 파란색이다.', '#8fc8ff'],
  ['jars', '장독대', spots.jars, '된장이 잔다. 아주 오래 잔다.\n깨우지 말아야겠다.', '#d99a5a'],
  ['persim', '감나무', [36.2, 17.6], '맨 꼭대기 감은 까치 거라고 했다.\n까치는 아직 모르는 눈치다.', '#ff9a4a'],
  ['laundry', '빨래', spots.laundry, '햇볕 냄새.\n그런데 양말이 한 짝 모자란다.', '#d8ecff'],
  ['vending', '자판기', spots.vending, '따뜻한 캔 냄새.\n율무는 동전이 없다.', '#8fdcff'],
  ['book', '책갈피 책방', spots.book, '종이와 먼지,\n그리고 주인아저씨의 낮잠.', '#e9c48d'],
  ['barber', '단정 이발소', spots.barber, '머리카락 냄새.\n율무는 조금 빨리 걷기로 했다.', '#cfe6ff'],
  ['mart', '배추 더미', spots.cabbage, '김장하는 날이 가까워졌다.\n집집마다 매운 냄새를 준비 중이다.', '#bfe88a'],
  ['cafe', '커피 한 모금', spots.cafe, '쓴 냄새인데\n사람들은 웃으면서 나온다.', '#d8a274'],
  ['pepper', '말린 고추', spots.pepper, '여름이 납작하게 누워 있다.\n에취.', '#ff7a5a'],
  ['bus', '버스 정류장', spots.bus, '기다리는 냄새가 제일 진한 곳.\n의자가 닳아 있다.', '#bfe3d8'],
  ['bench', '코끝역 의자', spots.bench, '떠나는 냄새와 돌아오는 냄새가\n나란히 앉아 있다.', '#ffcf9a'],
  ['sign', '역 이름판', spots.stationSign, '귀밑, 코끝, 꼬리.\n누가 지은 이름인지 마음에 든다.', '#c9e6ff'],
  ['scare', '허수아비', spots.scare, '사람인 줄 알고 인사했다.\n아니어도 뭐, 인사는 좋은 거니까.', '#ffe08a'],
  ['bale', '하얀 짚단', spots.bale, '다들 공룡알이라고 부른다.\n냄새는 그냥 볏짚이다. 비밀로 하자.', '#f6f3e6'],
  ['pagoda', '돌탑', spots.pagoda, '돌마다 소원이 하나씩.\n제일 위에 건 아주 작다.', '#d8d3c8'],
  ['shell', '조개껍데기', spots.shell, '귀를 대면 바다 소리가 난다는데\n율무 귀는 접혀 있다.', '#ffd6c4'],
  ['net', '그물', spots.net, '어제의 바다가 걸려 있다.', '#7fd8d0'],
  ['boat', '고깃배', spots.boat, '새벽 세 시의 냄새.\n아무도 안 깬 시간에도 누군가는 나간다.', '#9ad4ff'],
  ['pbench', '공원 의자', spots.parkBench, '할아버지 두 분이 장기를 두다\n한 수 물러 달라고 다툰 냄새.', '#ffcf7a'],
  ['swing', '그네', spots.swing, '웃음소리가 아직 매달려 있다.', '#ffb2c8'],
  ['duck', '연못가', [27.4, 36.6], '오리는 물 냄새밖에 안 난다.\n일부러 그러는 것 같다.', '#8fe0c8'],
  ['pillar', '정자 기둥', spots.pillar, '먼 데 냄새가 다 올라온다.\n바다, 골목, 그리고 집.', '#ff9a8a'],
];
/* ───── 숨은 보물 ───── */
export const digList = () => [
  ['sock', '양말 한 짝', [35.9, 22.9], '훔친 게 아니다.\n맡아 둔 거다.', '#9ec4dc'],
  ['pumpkin', '호박 장난감', [26.6, -35.6], '웃고 있다.\n묻혀 있는 동안에도 웃고 있었나 보다.', '#e2703a'],
  ['fish', '붕어빵 장난감', [-20.6, -26.2], '먹어 봤다.\n고무다.', '#d9a860'],
  ['coin', '오백 원', [-46.4, 2.6], '자판기가 좋아하는 것.\n학이 날고 있다.', '#d8dde2'],
  ['marble', '유리구슬', [55.6, 50.6], '안에 작은 하늘이 들어 있다.', '#8fd0ff'],
  ['key', '낡은 열쇠', [-45.6, -54.8], '어디를 여는 걸까.\n냄새로는 이미 열렸다.', '#c9a35b'],
  ['button', '조개 단추', [-49.4, 52.5], '바다가 달고 있던 단추.\n그래서 파도가 자꾸 풀린다.', '#ffe3ef'],
  ['bone', '뼈다귀', [86.6, -8.6], '드디어.', '#fff6e2'],
];

const P = { alley: [[34, 11], [26, 9], [16, 6], [6, 3], [-6, 1], [-18, 4], [-30, 10], [-41, 17], [-51, 23]], hill: [[46, 7], [55, 2], [63, -5], [71, -9], [77.4, -12]] };
const kid1 = { x: -14.6, z: -23.9 }, kid2 = { x: 3.4, z: -35.8 }, kid3 = { x: -41.2, z: -28.6 };

export class Story {
  constructor(g) { this.g = g; this.run = 0; this.wait = []; this.kits = []; }
  /* 기다리기 도구: 되돌리거나 다시 시작하면 옛 이야기는 조용히 멈춘다 */
  until(f) { const run = this.run; return new Promise(r => this.wait.push({ f, r, run })); }
  sec(t) { const e = this.g.t + t; return this.until(() => this.g.t >= e); }
  near(x, z, r) { const p = this.g.dogP; return this.until(() => hypot(p.x - x, p.z - z) < r); }
  update() { for (let i = this.wait.length - 1; i >= 0; i--) { const w = this.wait[i]; if (w.run !== this.run) { this.wait.splice(i, 1); continue; } if (w.f()) { this.wait.splice(i, 1); w.r(); } } this.tickers?.forEach(f => f()); }
  async begin(ch) { this.run++; this.wait.length = 0; this.tickers = []; const run = this.run, S = [this.c1, this.c2, this.c3, this.c4, this.c5, this.c6, this.c7, this.free]; for (let i = ch; i < S.length; i++) { this.g.setChapter(i); await S[i].call(this); if (run !== this.run) return; } }
  /* 인물 자리: 장마다 있어야 할 곳 */
  stage(ch) {
    const { N } = this.g, c = spots.cartP, L = local({ x: c[0], z: c[2], ry: c[3] }, 1.72, .12); const show = (k, v) => { N[k].group.visible = v; }; N.grandma.place(L[0], L[1], c[3]); N.grandma.busy = true; N.mail.place(9.3, -6.2, PI + .5); N.grandpa.place(-97.0, 32.0, -PI / 2 + .4); for (const k of ['grandma', 'grandpa', 'mail']) show(k, true); this.kits = [];
    if (ch >= 2) N.mail.place(11.0, -47.2, -PI / 2 + .3); if (ch >= 5) { const [px, py, pz] = spots.pavC; N.grandma.busy = false; const f = ch === 5 ? 1 : 0; N.grandma.place(px - 2.70 + 3.7 * f, pz + .50 + .45 * f, -PI / 2 + .15, py); N.grandpa.place(px - 2.65 + 3.7 * f, pz - .45 - .35 * f, -PI / 2 - .10, py); }
    N.cmom.place(spots.den[0], spots.den[1] + .5, .5); const K = [['ccheese', kid1, 1.2], ['ctux', kid2, -1.9], ['cmack', kid3, 2.2]]; K.forEach(([k, p, ry], i) => { if (ch < 2) { N[k].place(spots.den[0] + .5 + i * .34, spots.den[1] + .9 - i * .1, .5 + i * .3); show(k, ch !== 1); } else if (ch === 2) { N[k].place(p.x, p.z, ry); N[k].mode = 'loaf'; show(k, true); } else { N[k].place(spots.den[0] + .45 + i * .34, spots.den[1] + .95 - i * .12, .6 + i * .3); N[k].mode = i === 1 ? 'loaf' : 'sit'; show(k, true); } });
    this.g.world.light.fill = 1; this.g.letter.visible = false; this.g.carry(null); this.g.dog.scarf.visible = ch >= 6; this.g.dog.collar.visible = ch < 6; this.g.power = ch >= 5 ? 400 : 0; this.g.beamOn = ch >= 5; this.g.snowT = this.g.snow = ch >= 6 ? 1 : 0;
  }

  async c1() { // 달콤한 냄새
    const g = this.g; this.stage(0); g.place(36.2, 19.2, PI); g.setHour(8.3, 0); g.music('morning'); g.mode_('sit');
    await g.say(['아침이었다.\n코끝이 간질간질했다.', '처음 맡는 냄새였다.\n차갑고, 하얗고, 아주 조용한 냄새.', '무슨 냄새지?'], { cam: 'face' }); g.act('tilt'); g.chapterCard(0);
    g.goal('킁킁 해서 냄새를 찾아보자', SCENTS[0].c); g.tip('sniff'); const T = g.trail([[36.3, 17.8], [36.75, 13.6], ...P.alley.slice(0, 3), [9.5, 4.0], [4.8, 3.3], [1.7, 2.7], [-.2, 2.95]], SCENTS[0].c); await this.until(() => g.sniffOn || T.head > 6 || hypot(g.dogP.x - spots.cart[0], g.dogP.z - spots.cart[1]) < 9); g.goal('주황색 냄새를 따라가자', SCENTS[0].c); g.tip('move');
    await this.near(.1, 2.9, 1.5); T.end(); g.bell(); const N = g.N.grandma; N.wave = 2;
    await g.say([['할머니', '아이고, 율무 왔구나. 코가 빨개졌네.'], ['할머니', '냄새 맡고 왔지? 첫 번째로 구운 건 늘 네 거란다.'], () => { g.carry('fish'); g.fx('find'); }, ['할머니', '꼬리부터 먹으렴. 거기가 제일 바삭하거든.'], () => { g.act('eat'); g.fx('munch'); }, '바삭. 따끈. 달콤.', () => { g.carry(null); g.hearts(6); }, ['할머니', '어째 바람이 차다. 이런 날은 꼭 무슨 일이 생기지.'], '정말 좋은 냄새였다.\n하지만 아침의 그 냄새는 아니었다.'], { who: N });
    await g.entry(0);
  }

  async c2() { // 바람 묻은 종이 냄새
    const g = this.g, N = g.N.mail; this.stage(1); g.setHour(10.6, 12); g.music('day'); g.goal('윗길에서 누가 소리친다. 가 보자', SCENTS[1].c); let T = g.trail([[4.4, 3.6], [6.6, .5], [7.6, -4.2]], SCENTS[1].c); await this.near(9.3, -6.2, 3.3); T.end();
    const l = g.letter; l.visible = true; const from = v3(N.group.position.x - .4, N.group.position.y + 1.0, N.group.position.z + .3); l.position.copy(from); N.wave = 3; await g.say([['집배원', '아이쿠, 편지가!'], () => { g.fx('gust'); g.fx('flap'); g.letterTo([7.4, -19], 1.0, 3.2); }, ['집배원', '바람이 낚아채 갔어! 율무야, 부탁한다!']], { who: N });
    const hop = [[7.4, -19, .55], [8.2, -33, .6], [20.5, -45.2, .75], [34, -45.5, .8], [31.5, -36.5, 1.45]]; g.goal('날아간 편지를 쫓아가자', SCENTS[1].c);
    for (let i = 0; i < hop.length; i++) {
      const h = hop[i]; if (i) { g.letterTo(h, h[2], 2.4 + i * .2); g.fx('flap'); g.fx('gust'); } await this.until(() => !g.letterFly); const d = g.dogP; T?.end(); T = g.trail([[d.x, d.z], [lerp(d.x, h[0], .5) + 1.2, lerp(d.z, h[1], .5)], [h[0], h[1], .9]], SCENTS[1].c, { motes: 30 });
      if (i < hop.length - 1) { await this.until(() => hypot(g.dogP.x - h[0], g.dogP.z - h[1]) < 1.7); g.say_('앗!', 1); if (i === 0) g.say_('바람이 장난을 친다', 2.2); } else { g.goal('높이 떠 있다. 점프해서 물자', SCENTS[1].c); g.tip('jump'); await this.until(() => hypot(g.dogP.x - h[0], g.dogP.z - h[1]) < 1.5 && (g.dog_y > .34 || g.pressed('act'))); }
    }
    T.end(); l.visible = false; g.carry('letter'); g.fx('paper'); g.fx('find'); g.sparkle(g.dogP, SCENTS[1].c, 16); await this.until(() => g.grounded); N.place(11.0, -47.2, -PI / 2 + .3); g.say_('잡았다. 종이에서 짠 바람 냄새가 난다', 3.2);
    g.goal('코끝역 앞 집배원에게 가져다주자', SCENTS[1].c); const e = [10.2, -46.6]; T = g.trail([[g.dogP.x, g.dogP.z], [33, -41.5], [22, -46.4], [14, -49], e], SCENTS[1].c); await this.near(...e, 2.6); T.end(); g.trainNow();
    await g.say([['집배원', '세상에, 물어 왔구나! 침도 거의 안 묻었네.'], () => { g.carry(null); g.fx('paper'); }, ['집배원', '비에 번져서 이것밖에 안 보이는데…'], ['편지', '첫눈 오는 날, 언덕에서.'], ['집배원', '받는 사람이 ‘붕어빵 잘 굽는 이에게’라. 하하, 누군지 알겠다.'], ['집배원', '보낸 사람 이름은 없네. 바닷가 쪽 우체통에서 나온 건데 말이야.'], () => { g.hearts(5); }, '첫눈이 뭘까.\n율무는 아직 한 번도 본 적이 없다.'], { who: N });
    await g.entry(1);
  }

  async c3() { // 젖은 털 냄새
    const g = this.g, N = g.N; this.stage(2); g.setHour(13.2, 14); g.music('cats'); g.goal('대숲에서 누가 운다. 분홍 냄새를 따라가자', SCENTS[2].c); let T = g.trail([[9.4, -43], [7, -32], [4.6, -25.5], [-6, -32], [-18, -40], [-29, -47], [-35.2, -53.6], [-36.7, -55.5]], SCENTS[2].c); await this.near(spots.den[0], spots.den[1] + .5, 2.2); T.end(); g.fx('meow', .8);
    await g.say([['엄마 고양이', '야옹.'], '무슨 말인지 바로 알았다.\n아기들이 안 보인대.', '젖은 털 냄새가 세 갈래로 나 있다.'], { who: N.cmom });
    const K = [[N.ccheese, kid1, '치즈', '하얀 짚단 뒤에서 졸고 있었다', [[-33, -50], [-26, -42], [-20, -34], [-15.4, -26]]], [N.ctux, kid2, '턱시도', '버스를 기다리는 중이었다고 한다', [[-29, -47], [-18, -40], [-6, -32], [2, -34]]], [N.cmack, kid3, '고등어', '바다를 처음 봤다고 한다', [[-38.5, -51], [-38.4, -42], [-40, -34], [-41.2, -30]]]]; const TR = K.map(k => g.trail(k[4].concat([[k[1].x, k[1].z]]), SCENTS[2].c, { motes: 34, seen: 30 })); K.forEach(k => g.scentPrints(k[4].concat([[k[1].x, k[1].z]]), SCENTS[2].c)); this.kits = []; const chain = []; const goal = () => g.goal(`아기 고양이 찾기 ${chain.length}/3`, SCENTS[2].c, '짖으면 대답해 준다'); goal(); g.tip('bark');
    this.tickers.push(() => { chain.forEach((c, i) => { const tg = i ? chain[i - 1].group.position : g.dogP; c.follow(tg, i ? .55 : 1.05, g.dt); }); }); this.kits = K.map(k => k[0]);
    await this.until(() => { K.forEach((k, i) => { const c = k[0]; if (chain.includes(c)) return; const p = c.group.position; if (hypot(p.x - g.dogP.x, p.z - g.dogP.z) < 1.9) { chain.push(c); this.kits = this.kits.filter(q => q !== c); TR[i].end(); g.fx('meow', 1.45 + i * .12); g.fx('memo'); g.hearts(4, p); g.say_(`${k[2]} 찾았다. ${k[3]}`, 3.4); goal(); } }); return chain.length === 3; });
    await this.sec(1.2); g.goal('엄마에게 데려다주자', SCENTS[2].c); T = g.trail(this.route(g.dogP, [spots.den[0], spots.den[1] + 1.4]), SCENTS[2].c); await this.near(spots.den[0], spots.den[1] + .5, 2.2); T.end(); await this.sec(.8); this.tickers.length = 0; chain.forEach((c, i) => { c.sp = 0; c.mode = 'sit'; }); g.fx('purr');
    await g.say([['엄마 고양이', '골골골.'], '엄마 고양이가 율무의 귀를 한 번 핥아 주었다.', () => { g.act('shake'); g.hearts(8); g.fx('shake'); }, '귀에서 우유 냄새가 난다.\n따뜻하지만, 그 냄새는 아니었다.'], { who: N.cmom }); await g.entry(2);
  }

  async c4() { // 오래된 나무 냄새
    const g = this.g; this.stage(3); g.setHour(16.4, 26); g.music('old'); const X = [45.2, 50.2]; g.goal('노란 냄새가 멀리서 부른다', SCENTS[3].c); let T = g.trail([[-35.4, -52.6], [-29, -47], [-18, -40], [-6, -32], [4.4, -25], [7, -8], [6.4, 3.4], [10, 14], [18, 26], [28, 33], [38, 40], [44, 46.5], [X[0], X[1], .05]], SCENTS[3].c); await this.near(...X, 5.5); g.setHour(16.6, 6); g.goal('뿌리 옆을 파 보자', SCENTS[3].c); await g.digAt(X, '파기', 5); T.end(); g.fx('find'); g.carry('tin'); g.sparkle(v3(X[0], heightAt(...X) + .3, X[1]), SCENTS[3].c, 24);
    await g.say(['땅속에서 녹슨 과자 상자가 나왔다.'], { cam: 'face' }); await g.showPhoto(); await g.say(['사진 뒤에 삐뚤빼뚤한 글씨가 있다.', ['사진 뒷면', '첫눈 오면 여기 말고 언덕에서 또 만나. 꼭.'], '율무는 사진을 한참 맡았다.', '두 가지 냄새가 났다.\n하나는 달콤했고, 하나는 짭짤했다.', '달콤한 쪽은 안다.\n짭짤한 쪽은 바다다.'], { cam: 'face' }); await g.entry(3); g.carry('tin');
  }

  async c5() { // 짭짤한 냄새
    const g = this.g, N = g.N.grandpa; this.stage(4); g.world.light.fill = 1.35; g.carry('tin'); g.setHour(17.42, 34); g.music('sea'); g.goal('바다 냄새를 따라 등대까지', SCENTS[4].c); let T = g.trail([[42, 44], [38, 40], [28, 33], [18.5, 27], [9.4, 34], [5.4, 43.4], [-8, 42], [-22, 34], [-34, 24], [-41, 17.6], [-50, 23.4], [-58, 29.4], [-68, 31], [-82, 30.8], [-93.6, 31]], SCENTS[4].c); await this.near(-97, 32, 4.2); T.end(); N.wave = 1.5;
    await g.say([['등대 할아버지', '오냐, 못 보던 손님이구나. 입에 문 건 뭐니?'], () => { g.carry(null); g.fx('paper'); }, ['등대 할아버지', '…이 사진을, 이걸 어디서 찾았니.'], ['등대 할아버지', '걔는 지금도 꼬리부터 먹나 몰라.'], ['등대 할아버지', '편지는 해마다 썼단다. 부친 건 올해가 처음이야.'], '할아버지한테서 사진이랑 똑같은 냄새가 났다.'], { who: N, shot: [[-93.3, 1.08, 35.3, -94.95, .78, 31.4, 44]] });
    g.setHour(18.15, 7); await this.sec(2.4); g.fx('land'); await g.say([['등대 할아버지', '저런. 하필 오늘 차단기가 또 내려갔구나.'], ['등대 할아버지', '등대도 골목도 언덕도 다 저 배전함에 물려 있거든.'], ['등대 할아버지', '내 무릎으로는 한참인데… 율무야, 네가 한번 올려 주겠니?']], { who: N, shot: [[-93.3, 1.08, 35.3, -94.95, .78, 31.4, 44]] });
    g.goal('배전함 차단기를 앞발로 올리자', SCENTS[4].c); T = g.trail([[g.dogP.x, g.dogP.z], [spots.breaker[0] + .6, spots.breaker[1] + 1.2], [...spots.breaker, .8]], SCENTS[4].c, { motes: 24 }); await g.pushBreaker(); T.end(); await g.lightsOn();
    await g.say(['등대가 먼저 눈을 떴다.\n그다음은 항구, 그다음은 골목.', ['등대 할아버지', '고맙다. 이제 길이 보이는구나.'], ['등대 할아버지', '바람 냄새가 달라졌지? 너도 맡았니? 오늘은… 정말 올지도 모르겠다.'], '할아버지는 목도리를 고쳐 매고\n먼저 언덕으로 갔다.'], { who: N, cut: 1, shot: [[-98.15, 1.2, 33.75, -95.35, .82, 31.1, 44], [-92.4, 1.62, 32.6, -96.5, .82, 30.9, 52]] }); await g.entry(4);
  }

  async c6() { // 하얀 냄새
    const g = this.g; this.stage(5); g.setHour(20.3, 16); g.music('night'); g.goal('하얀 냄새다! 이번엔 놓치지 말자', SCENTS[5].c); const a = [...P.alley].reverse(); const T = g.trail([[-92, 31], [-80, 31], [-68, 31], [-58, 29.2], ...a, ...P.hill], SCENTS[5].c, { motes: 70, seen: 30 }); let note = false; this.tickers.push(() => { if (!note && hypot(g.dogP.x - spots.cart[0], g.dogP.z - spots.cart[1]) < 3.4) { note = true; g.say_('붕어빵 수레에 쪽지가 붙어 있다.\n“오늘은 일찍 닫습니다. 약속이 있어서요.”', 5.5); g.fx('paper'); } });
    const D = (x, z) => hypot(g.dogP.x - x, g.dogP.z - z); await this.until(() => D(54, 2.4) < 6 || D(80, -13) < 14); g.say_('언덕 위에 불이 켜져 있다', 3); await this.until(() => D(77.2, -12) < 2.8 || D(82, -13.6) < 5.4); this.tickers.length = 0; T.end(); await g.firstSnow(); await g.entry(5);
  }

  async c7() { // 집 냄새
    const g = this.g; this.stage(6); g.setHour(23.4, 6); g.music('home'); g.goal('집으로 가자. 발자국을 남기면서', SCENTS[6].c); const T = g.trail([...[...P.hill].reverse(), [37.4, 11.2], [36.75, 13.6], [37.6, 17.6], [39.4, 19.8]], SCENTS[6].c, { motes: 60 }); await this.near(39.4, 19.9, 1.9); T.end(); await g.ending();
  }
  async free() { const g = this.g; this.stage(7); g.goal('', '#fff'); g.music(g.save.fsnow === false ? 'day' : 'snow'); await this.until(() => false); }
  /* 아무 데서나 대숲으로 돌아가는 길 */
  route(p, end) { const W = [[-38.2, -52.4], [-29, -47], [-18, -40], [-6, -32], [4.4, -26]], B = [[-38.2, -52.4], [-38.2, -42], [-41, -32]]; const d = q => hypot(q[0] - p.x, q[1] - p.z); let L = p.x < -31 && p.z > -46 ? B : W, i = 0; L.forEach((q, k) => { if (d(q) < d(L[i])) i = k; }); return [[p.x, p.z], ...L.slice(0, i + 1).reverse().filter(q => d(q) > 2), end]; }
}
export { hypot };
