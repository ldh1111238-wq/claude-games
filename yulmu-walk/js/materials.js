// 건물·소품·인물이 함께 쓰는 재질. 무늬는 텍스처 없이 셰이더가 그린다.
import { THREE, U, soft, G_COMMON } from './core.js';

const PATTERNS = /* glsl */`
varying vec2 vU2;varying vec4 vMt;
float boxl(float x,float w){return smoothstep(0.,w,x)*smoothstep(1.,1.-w,x);}
vec3 paint(vec3 c,float id,vec2 uv,vec3 wp,vec3 n){
 vec4 g=texture2D(tNoise,wp.xz*.043+wp.y*.031);float soft=.93+.14*g.r;
 if(id<.5)return c*soft;
 if(id<1.5){vec4 s=texture2D(tCell,uv*vec2(.155,.215)+vec2(.13,.41));float e=smoothstep(.02,.20,s.r);float b=texture2D(tNoise,uv*.41).r;return c*mix(.42,1.,e)*(.78+.40*s.g)*(.86+.28*b)*mix(1.06,.94,s.b);}
 if(id<2.5){float a=fract(uv.x/.30),b=fract(uv.y/.36);float r=sqrt(max(0.,1.-pow(abs(a-.5)*2.6,2.)));float t=mix(.66,1.12,r);t*=mix(.74,1.,smoothstep(0.,.16,b))*(.96+.12*b);float v=hash2(floor(uv/vec2(.30,.36)));return c*t*(.9+.18*v)*soft;}
 if(id<3.5){float a=uv.y/.19,b=fract(a);float l=smoothstep(0.,.07,b)*smoothstep(1.,.95,b);float v=hash2(vec2(floor(a),3.));float gr=texture2D(tNoise,vec2(uv.x*.06,uv.y*.9)).g;return c*mix(.58,1.,l)*(.86+.2*v)*(.84+.3*gr);}
 if(id<4.5){float r=uv.y/.12;float x=uv.x/.26+floor(r)*.5;float m=boxl(fract(r),.12)*boxl(fract(x),.06);float v=hash2(vec2(floor(x),floor(r)));return mix(vec3(.62,.58,.54)*.8,c*(.82+.32*v),m);}
 if(id<5.5){float s=texture2D(tNoise,uv*vec2(.09,.05)).r;float d=smoothstep(.0,.7,uv.y);return c*(.9+.17*s)*mix(.8,1.,d);}
 if(id<6.5){float a=fract(uv.x/.17);float r=sin(a*6.2831)*.5+.5;float v=texture2D(tNoise,uv*vec2(.2,.02)).r;return c*mix(.74,1.1,r)*(.88+.22*v);}
 if(id<7.5){float s=texture2D(tNoise,uv*.12).r;vec2 q=fract(uv/2.4);float l=smoothstep(0.,.012,q.x)*smoothstep(0.,.012,q.y);return c*mix(.7,1.,l)*(.84+.26*s);}
 if(id<8.5){float a=step(.5,fract(uv.x/.62));return mix(c,vec3(.96,.95,.92),a)*soft;}
 if(id<9.5){float y=clamp(uv.y*.55,0.,1.);return mix(c*.55,mix(c,uSkyHor*.9,.55),y*.8)+.05*step(.96,fract((uv.x+uv.y)*.8));}
 if(id<10.5){float a=texture2D(tNoise,vec2(uv.x*.9,uv.y*.10)).r;float b=texture2D(tNoise,vec2(uv.x*2.,uv.y*.35)).g;return c*(.52+.62*a)*(.8+.35*b);}
 if(id<11.5){float a=texture2D(tNoise,vec2(uv.x*1.3,uv.y*.08)).r;return c*(.6+.65*a)*mix(.78,1.05,fract(uv.y/.45));}
 if(id<12.5||id>13.5)return c;
 float a=fract((uv.x+uv.y)*9.);return c*mix(.62,1.08,smoothstep(0.,.5,a)*smoothstep(1.,.5,a)*2.);}
`;
let cache = {};
/* o: char 인물용, side 양면, flat, em 밝기 배율 */
export function propMat(o = {}) {
  const key = JSON.stringify(o); if (cache[key]) return cache[key];
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: o.side ? THREE.DoubleSide : THREE.FrontSide });
  soft(m, {
    key: 'prop' + key, see: !o.char, char: o.char, noSnow: o.noSnow, rim: o.rim, snowK: 'vMt.z', noRim: o.noRim,
    vpars: `attribute vec4 aMat;varying vec2 vU2;varying vec4 vMt;`,
    vert: `vU2=uv;vMt=aMat;if(aMat.w>0.){float t=uTime*1.7+position.x*.9+position.z*1.3;transformed.z+=sin(t)*aMat.w*.14;transformed.x+=cos(t*.8)*aMat.w*.1;transformed.y+=sin(t*1.3)*aMat.w*.04;}`,
    vnormal: '',
    fpars: PATTERNS,
    albedo: `diffuseColor.rgb=paint(diffuseColor.rgb,vMt.x,vU2,vWP,wN);`,
    emit: `if(vMt.x>15.5){vec3 _r=reflect(_v,wN);float _k=pow(1.-clamp(dot(wN,-_v),0.,1.),4.);outgoingLight+=mix(uFogCol,uSkyTop,clamp(_r.y,0.,1.))*(smoothstep(.15,.95,_r.y)*.075+smoothstep(-.1,.5,_r.y)*_k*.5);}else if(vMt.x>14.5){vec3 _h=normalize(normalize(uSunDir*.6+vec3(0.,.9,0.))-_v);float _s=pow(max(dot(wN,_h),0.),22.);float _lu=smoothstep(.0045,.0095,vColor.r);outgoingLight+=(uSkyTop*.5+vec3(.35,.32,.31))*(_s*.34+pow(1.-clamp(dot(wN,-_v),0.,1.),3.)*.10)*_lu;}else if(vMt.x>13.5){vec3 _r=reflect(_v,wN);float _k=.05+.95*pow(1.-clamp(dot(wN,-_v),0.,1.),4.);outgoingLight+=mix(uFogCol,uSkyTop,clamp(_r.y,0.,1.))*smoothstep(-.05,.5,_r.y)*(_k*.75+.035);outgoingLight+=uRim*smoothstep(.955,.985,dot(_r,normalize(uSunDir+vec3(0.,.35,0.))))*.8;}
     if(vMt.y>0.){float _on=vMt.y>1.5?1.:uNight*power(vWP.xz);float _fl=.94+.06*sin(uTime*7.+vWP.x*3.);outgoingLight+=vColor*(vMt.y>1.5?vMt.y-1.:vMt.y)*_on*_fl*1.9;}`,
  });
  return cache[key] = m;
}
