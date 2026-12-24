// 화면 마무리: 번짐, 얕은 심도, 색 보정
import { THREE, U, max, floor, srgb, v3 } from './core.js';

const VS = `varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const pass = (fs, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

export class Post {
  constructor(renderer, { samples = 4, dof = true, fxaa = true } = {}) {
    this.r = renderer; this.samples = samples; const ext = renderer.extensions; this.type = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const t = () => ({ value: null }), px = () => ({ value: new THREE.Vector2() });
    this.down = pass(`uniform sampler2D t;uniform vec2 px;void main(){vec4 a=texture2D(t,vUv+px*vec2(-.5,-.5)),b=texture2D(t,vUv+px*vec2(.5,-.5)),c=texture2D(t,vUv+px*vec2(-.5,.5)),d=texture2D(t,vUv+px*vec2(.5,.5));vec4 w=vec4(1.)/(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));vec3 k=(a.rgb*w.x+b.rgb*w.y+c.rgb*w.z+d.rgb*w.w)/(w.x+w.y+w.z+w.w);if(!(k.r+k.g+k.b<1e5&&k.r+k.g+k.b>-1.))k=vec3(0.);gl_FragColor=vec4(clamp(k,vec3(0.),vec3(24.)),(a.a+b.a+c.a+d.a)*.25);}`, { t: t(), px: px() });
    this.blur = pass(`uniform sampler2D t;uniform vec2 d;void main(){vec4 s=texture2D(t,vUv)*.227;s+=(texture2D(t,vUv+d*1.385)+texture2D(t,vUv-d*1.385))*.3162;s+=(texture2D(t,vUv+d*3.231)+texture2D(t,vUv-d*3.231))*.0703;gl_FragColor=s;}`, { t: t(), d: px() });
    this.bright = pass(`uniform sampler2D t;uniform float th;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(th,th*2.4,l),1.);}`, { t: t(), th: { value: 1.1 } });
    this.up = pass(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=texture2D(t,vUv).rgb*4.;s+=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*2.;s+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb;gl_FragColor=vec4(texture2D(b,vUv).rgb+s/16.*k,1.);}`, { t: t(), b: t(), px: px(), k: { value: 1 } });
    this.u = {
      px: px(), tS: t(), tH: t(), tQ: t(), tB: t(), uTime: U.uTime, uSniff: U.uSniff, asp: { value: 1 }, exposure: { value: 1 }, bloom: { value: .55 }, lift: { value: v3(0, 0, 0) }, gain: { value: v3(1, 1, 1) }, sat: { value: 1.06 }, vig: { value: .28 },
      focus: { value: 5 }, range: { value: 30 }, nearK: { value: 0 }, farK: { value: .5 }, tilt: { value: .55 }, fade: { value: new THREE.Vector4(1, 1, 1, 0) }, frost: { value: 0 },
    };
    this.comp = pass(`uniform sampler2D tS,tH,tQ,tB;uniform float uTime,uSniff,asp,exposure,bloom,sat,vig,focus,range,nearK,farK,tilt,frost;uniform vec3 lift,gain;uniform vec4 fade;
     vec3 film(vec3 c){c*=.60*exposure;vec3 a=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);float l=dot(c,vec3(.27,.6,.13));vec3 b=c/max(l,1e-4)*((l*(2.51*l+.03))/(l*(2.43*l+.59)+.14));return clamp(mix(a,b,.28),0.,1.);}
     float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
     uniform vec2 px;float lm(vec3 c){c=c/(1.+c);return dot(c,vec3(.3,.59,.11));}
     void main(){vec4 s=texture2D(tS,vUv);vec3 c=s.rgb;
     #ifdef FXAA
      vec3 nw=texture2D(tS,vUv+px*vec2(-1.,-1.)).rgb,ne=texture2D(tS,vUv+px*vec2(1.,-1.)).rgb,sw=texture2D(tS,vUv+px*vec2(-1.,1.)).rgb,se=texture2D(tS,vUv+px).rgb;float a=lm(nw),b=lm(ne),e=lm(sw),g=lm(se),m=lm(c),mn=min(m,min(min(a,b),min(e,g))),mx=max(m,max(max(a,b),max(e,g)));
      if(mx-mn>max(.022,mx*.09)){vec2 dr=vec2(-((a+b)-(e+g)),((a+e)-(b+g)));float rd=max((a+b+e+g)*.03,.008);float r=1./(min(abs(dr.x),abs(dr.y))+rd);dr=clamp(dr*r,-7.,7.)*px;vec3 A=.5*(texture2D(tS,vUv+dr*(-.1667)).rgb+texture2D(tS,vUv+dr*.1667).rgb);vec3 B=A*.5+.25*(texture2D(tS,vUv+dr*-.5).rgb+texture2D(tS,vUv+dr*.5).rgb);float lb=lm(B);c=(lb<mn||lb>mx)?A:B;}
     #endif
     #ifdef DOF
      float d=-log(max(1.-min(s.a,.9995),.0005))*50.;float co=clamp((d-focus-range)/(range*1.6+8.),0.,1.)*farK+clamp((focus*.55-d)/(focus*.55),0.,1.)*nearK;
      float ty=vUv.y-.46;co=max(co,smoothstep(.30,.56,abs(ty))*tilt*smoothstep(1.5,6.,abs(d-focus)));co=clamp(co,0.,1.);
      vec3 b1=texture2D(tH,vUv).rgb,b2=texture2D(tQ,vUv).rgb;c=mix(c,b1,smoothstep(0.,.45,co));c=mix(c,b2,smoothstep(.35,1.,co));
     #endif
      c+=texture2D(tB,vUv).rgb*bloom;c=film(c);c=c*gain+lift*(1.-c);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);
      vec2 q=(vUv-.5)*vec2(min(asp,1.35),min(1./asp,1.35));float v=dot(q,q);c*=1.-vig*smoothstep(.10,.95,v*1.7);c=mix(c,c*vec3(.70,.86,1.12),uSniff*smoothstep(.12,.75,v*1.9)*.75);
      c=pow(max(c,0.),vec3(.4545));c+=(h(vUv*917.+fract(uTime))-.5)*.018;c=mix(c,fade.rgb,fade.a);gl_FragColor=vec4(c,1.);}`, this.u, { ...(dof ? { DOF: 1 } : {}), ...(fxaa ? { FXAA: 1 } : {}) });
    this.dof = dof; this.w = this.h = 0;
  }
  setSize(w, h) {
    w = max(2, floor(w)); h = max(2, floor(h)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; for (const k of ['rS', 'rH', 'rQ', 'rQ2', 'b1', 'b2', 'b3', 'u2', 'u1']) this[k]?.dispose();
    const mk = (d, o = {}) => new THREE.WebGLRenderTarget(max(1, floor(w / d)), max(1, floor(h / d)), { type: this.type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.rS = mk(1, { depthBuffer: true, samples: this.samples }); this.rH = mk(2); this.rQ = mk(4); this.rQ2 = mk(4); this.b1 = mk(4); this.b2 = mk(8); this.b3 = mk(16); this.u2 = mk(8); this.u1 = mk(4); this.u.asp.value = w / h; this.u.px.value.set(1 / w, 1 / h);
  }
  run(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  dn(src, dst) { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.run(this.down, dst); }
  render(scene, camera, target = null) {
    const r = this.r, sh = r.shadowMap.autoUpdate; r.setRenderTarget(this.rS); r.clear(); r.render(scene, camera); r.shadowMap.autoUpdate = false;
    this.dn(this.rS, this.rH); this.dn(this.rH, this.rQ);
    this.bright.uniforms.t.value = this.rQ.texture; this.run(this.bright, this.b1); this.dn(this.b1, this.b2); this.dn(this.b2, this.b3);
    const up = (lo, hi, dst, k) => { const q = this.up.uniforms; q.t.value = lo.texture; q.b.value = hi.texture; q.px.value.set(1 / lo.width, 1 / lo.height); q.k.value = k; this.run(this.up, dst); }; up(this.b3, this.b2, this.u2, 1.1); up(this.u2, this.b1, this.u1, 1);
    if (this.dof) { const q = this.blur.uniforms; q.t.value = this.rQ.texture; q.d.value.set(1.15 / this.rQ.width, 0); this.run(this.blur, this.rQ2); q.t.value = this.rQ2.texture; q.d.value.set(0, 1.15 / this.rQ.height); this.run(this.blur, this.rQ); }
    const c = this.u; c.tS.value = this.rS.texture; c.tH.value = this.rH.texture; c.tQ.value = this.rQ.texture; c.tB.value = this.u1.texture; this.run(this.comp, target); r.shadowMap.autoUpdate = sh; r.setRenderTarget(null);
  }
}
