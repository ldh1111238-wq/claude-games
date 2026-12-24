// 마을 전체를 조립하고 매 순간의 그림자·풀·물을 돌본다
import { THREE, U, WORLD, floor, min, max, hypot, clamp, v3, makeNoiseTexture, makeCellTexture, patchShadow, nextFrame, sin, cos, PI } from './core.js';
import * as T from './terrain.js';
import * as B from './build.js';
import { plantTrees, plantFlowers, grassPatch, fallenLeaves, groves } from './flora.js';
import { skyDome, mountains, water, Daylight, SEA } from './sky.js';

export class World {
  constructor(renderer, scene, post, quality) { this.r = renderer; this.s = scene; this.q = quality; this.post = post; }
  async build(step) {
    const S = this.s, q = this.q; patchShadow(); U.tNoise.value = makeNoiseTexture(); U.tCell.value = makeCellTexture(); await step(.06);
    const plan = this.plan = B.plan(); B.setLots(plan.L); T.buildHeights(); await step(.12); T.buildMasks(); await step(.20);
    this.town = B.buildTown(plan); await step(.34); this.trees = new THREE.Group(); this.info = plantTrees(this.trees, q); await step(.46); plantFlowers(this.trees, q); await step(.54);
    T.buildMasks(); // 낙엽과 풀 자리를 반영
    T.buildLampMap(B.lamps, T.solids.filter(o => !o.r && o.y0 < -3)); this.ground = T.groundMesh(); await step(.62);
    this.leaves = fallenLeaves(this.info, [900, 2600, 4200][q]); this.grass = grassPatch([4200, 11000, 19000][q], [15, 21, 26][q]); this.sky = skyDome(); this.mount = mountains(); this.water = water();
    S.add(this.sky, this.mount, this.ground, this.water.group, this.town, this.trees, this.leaves, this.grass, B.dyn.tetra); for (const b of B.dyn.boats) S.add(b);
    this.light = new Daylight(S, this.post); const sun = this.light.sun, sz = [1024, 2048, 2048][q]; sun.castShadow = true; sun.shadow.mapSize.set(sz, sz); this.ext = [17, 21, 24][q]; Object.assign(sun.shadow.camera, { left: -this.ext, right: this.ext, top: this.ext, bottom: -this.ext, near: 1, far: 150 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 2.4; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.BasicShadowMap;
    // 멀리 있는 그림자: 마을 전체를 가끔 한 번씩 그린다
    this.farRT = new THREE.WebGLRenderTarget(q ? 2048 : 1024, q ? 2048 : 1024, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.farCam = new THREE.OrthographicCamera(-125, 125, 125, -125, 1, 420); this.farCam.layers.set(1); this.farMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); this.farT = 9; U.tFar.value = this.farRT.texture;
    SEA.uLights.value.forEach((L, i) => { const l = [[-101, 3.4, 31, 1.6], [-68, 3.9, 32.4, 1.2], [-77, 3.9, 32.4, 1.2], [-86, 3.9, 32.4, 1.2], [-95, 3.9, 32.4, 1.0], [-55.3, 4.6, 18.5, 1.2], [-55.3, 4.6, 40, 1.2], [-65.3, 3.2, 20.5, .8], [-65.2, 3.2, 38.5, .8], [32, 6.2, 38.6, .8], [27.5, 6.2, 62.2, .8], [6.8, 6.2, 40, .8]][i]; L.set(...l); });
    await step(.70); return this;
  }
  cull(cam) { // 보이는 나무만 남긴다
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _f.setFromProjectionMatrix(_m); for (const g of groves) g.cull(_f.planes, this.lb);
  }
  farShadow() { // 정적 그림자 지도 갱신
    for (const g of groves) g.full();
    const d = this.light.lastDir, c = this.farCam; c.position.set(d.x * 200, d.y * 200 + 4, d.z * 200); c.up.set(0, 1, 0); c.lookAt(0, 4, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); U.uFarM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const s = this.s, au = this.r.shadowMap.autoUpdate; if (!this.casters) { this.casters = []; s.traverse(o => { if (o.isMesh && o.layers.isEnabled(1)) this.casters.push(o); }); } for (const o of this.casters) { o._m = o.material; o.material = o.customDepthMaterial || this.farMat; } this.r.shadowMap.autoUpdate = false; this.r.setRenderTarget(this.farRT); this.r.setClearColor(0xffffff, 1); this.r.clear(); this.r.render(s, c); this.r.setRenderTarget(null); this.r.setClearColor(0, 0); for (const o of this.casters) o.material = o._m; this.r.shadowMap.autoUpdate = au; U.uFarOn.value = 1; this.light.dirty = 0; this.farT = 0;
  }
  update(dt, focus, cam, fwd) {
    const L = this.light, sun = L.sun, d = L.dir, t = this.ext * 2 / sun.shadow.mapSize.x; this.farT += dt; if (L.dirty && this.farT > .5) this.farShadow();
    // 그림자 상자를 격자에 맞춰 옮긴다(떨림 방지)
    const cx = focus.x + fwd.x * this.ext * .45, cz = focus.z + fwd.z * this.ext * .45, cy = focus.y; const f = d, rgt = _a.set(0, 1, 0).cross(f).normalize(), up = _b.copy(f).cross(rgt).normalize(); let u = _c.set(cx, cy, cz).dot(rgt), v = _c.dot(up), w = _c.dot(f); u = floor(u / t) * t; v = floor(v / t) * t; _c.set(0, 0, 0).addScaledVector(rgt, u).addScaledVector(up, v).addScaledVector(f, w); sun.target.position.copy(_c); sun.position.copy(_c).addScaledVector(f, 80); sun.target.updateMatrixWorld(); const lb = this.lb ||= { r: v3(), p: v3() }; lb.r.copy(rgt); lb.p.copy(up); lb.u = u; lb.v = v; lb.e = this.ext + 1;
    const g = this.grass.userData.uni, R = g.uL.value; g.uC.value.set(focus.x + fwd.x * R * .20, focus.z + fwd.z * R * .20);
    const T0 = U.uTime.value; for (const b of B.dyn.boats) { const p = b.userData.p; b.position.y = -.02 + sin(T0 * .9 + p) * .07; b.rotation.z = sin(T0 * .7 + p) * .035; b.rotation.x = cos(T0 * .8 + p * 2) * .02; }
    this.sky.position.copy(cam.position);
  }
}
const _a = v3(), _b = v3(), _c = v3(), _m = new THREE.Matrix4(), _f = new THREE.Frustum();
