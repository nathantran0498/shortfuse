import * as T from '../../../vendor/three.module.min.js';
import {surge} from './speare.js';

const gold=0xffb536,mint=0x47ffd7,ember=0xff5635;
const sphere=new T.SphereGeometry(1,24,16),gem=new T.OctahedronGeometry(1);
const hoop=new T.TorusGeometry(1,.027,6,48),bar=new T.BoxGeometry();
const materials=new Map();
function part(g,shape,color,opacity=1) {
  const key=color+'-'+opacity;
  if(!materials.has(key)) materials.set(key,new T.MeshBasicMaterial({color,toneMapped:false,
    ...(opacity<1 && {opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending})}));
  const m=new T.Mesh(shape,materials.get(key));
  g.add(m);return m;
}

export const energyTool=k=>k==='shockorb'||k==='scrambler'||k==='surge';

// Same core in flight, in both sets of hands, and in the gallery. Only the
// charging X has filaments. Keep their size independent of the core's scale.
export function energyModel(kind) {
  const g=new T.Group(),core=new T.Group();
  const unstable=kind==='scrambler',ult=kind==='surge';
  const hue=unstable?mint:ult?ember:gold;
  g.name='Energy_'+kind;
  g.add(core);
  const heart=part(core,unstable?gem:sphere,unstable?0x6cffef:ult?0xff783e:0xffc15e);
  const halos=[.52,.22,.085,.04].map((alpha,i)=>{
    const shell=part(core,sphere,hue,alpha);
    shell.scale.setScalar(1+.27*i);return shell;
  });
  const bands=[0,1,2].map(i=>{
    const m=part(core,hoop,i===1?gold:hue);
    m.scale.setScalar(1.07+.17*i);
    return m;
  });
  const sparks=Array.from({length:ult?24:unstable?15:7},(_,i)=>part(core,gem,i%3?hue:0xffffcb));
  const streams=[];
  if(ult) for(const side of [-1,1]) {
    for(let i=0;i<10;i++) streams.push({side,i,ray:part(g,bar,i%2?gold:0xffefad)});
  }
  let age=0;
  function sample(t,wind=-1,span=0) {
    const u=ult?T.MathUtils.clamp(wind/surge.delay,0,1):0;
    const detonate=ult?T.MathUtils.smoothstep(wind,surge.delay-.055,surge.delay+.035):0;
    const chaos=unstable?1:u*u;
    const pulse=Math.sin(7*t)+chaos*(Math.sin(32*t)+.7*Math.sin(61*t));
    const radius=(unstable?.045:ult?.043+.084*u:.035)*(1+.052*pulse);
    core.scale.setScalar(radius);
    core.position.set(.005*Math.sin(t*52),.006*Math.sin(t*37),.005*Math.cos(t*19)).multiplyScalar(chaos);
    heart.scale.setScalar((.74+.09*pulse)*(1-detonate));
    heart.rotation.set(3*t,5*t,2*t);
    halos.forEach((m,i)=>m.scale.setScalar((.94+.23*i+.085*pulse)*(1-detonate)));
    bands.forEach((m,i)=>{
      m.rotation.set(t*(1.4+i)+i,1.2*i+t*(.8+chaos*3),t*(i-1)*2);
      m.scale.setScalar((1.09+.16*i+.13*chaos*Math.cos(t*27+i*4))*(1+2*detonate));
    });
    sparks.forEach((m,i)=>{
      const a=i*2.4+t*(1.8+i%3)+u*u*9;
      const r=1.2+.25*Math.cos(t*5+i)+chaos*(.36+.4*Math.sin(t*17+i))+detonate*3;
      m.position.set(Math.sin(a)*r,Math.sin(a*.77+i)*r*.77,Math.cos(a)*r);
      m.rotation.set(a,i+3*t,t*2);
      m.scale.set(.05,.11+.12*chaos,.05);
    });
    for(const {ray,i,side} of streams) {
      const f=(i/10+t*(1.35+u))%1;
      ray.visible=wind>=0 && detonate<.2;
      ray.position.set(side*span*(1-f),.02*Math.sin(t*13+i*1.9)*f,.016*Math.cos(t*13+i)*f);
      ray.scale.set(.014+.026*u,.002+.002*u,.003);
      ray.rotation.z=.32*Math.sin(i+t*17);
    }
  }
  g.userData.sample=sample;
  g.userData.animate=dt=>sample(age+=dt);
  sample(0);
  return g;
}
