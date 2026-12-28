import {Vector3,Quaternion,Euler,MathUtils} from '../../vendor/three.module.min.js';
import {strideCycle} from './locomotion.js';

const {lerp,damp,clamp,smoothstep}=MathUtils;
const tau=2*Math.PI;
// Toe and heel overhang from the ankle, in the native rig's metre frame.
const boots={
  Scout:[.21,.086],Bastion:[.23,.096],Myth:[.214,.073],Miro:[.138,.052],
  Suture:[.229,.083],Speare:[.167,.061],Bruma:[.137,.119],Dune:[.192,.072],
  Amore:[.18,.084],Vitra:[.144,.087],Coda:[.166,.06],Warden:[.222,.081]
};
const v=()=>new Vector3(),q=()=>new Quaternion();
function curve(a,b,da,db,t) {
  return lerp(a,b,t*t*(3-2*t))+t*(1-t)*(da*(1-t)-db*t);
}

// The support foot travels backwards at floor speed. During recovery the
// heel leads, the knee comes through and the foot slows before contact.
function stride(p,length,run) {
  const stance=lerp(.54,.195,run),end=stance*.5,reach=length*end;
  if(p<=end || p>=1-end) return length*(p<=end?-p:1-p);
  const u=(p-end)/(1-stance),over=reach+lerp(.037,.158,run);
  const k=.15,brake=k*(1-stance)*length;
  if(u<k) return curve(-reach,-over,-brake,0,u/k);
  if(u>1-k) return curve(over,reach,0,-brake,(u-1+k)/k);
  return lerp(-over,over,smoothstep(u,k,1-k));
}

export function floorMotion(rig,root,hero,rotate) {
  const bone=n=>root.getObjectByName(n),base=bone('BoneRoot'),pelvis=bone('Pelvis');
  const waist=bone('Waist'),back=bone('Spine01'),neck=bone('Head');
  const chest=bone('Spine02'),aim=q();
  const origin=base.position.clone(),actorQ=q(),inv=q(),tmp=q(),angle=new Euler();
  const local=o=>rig.worldToLocal(o.getWorldPosition(v()));
  rig.getWorldQuaternion(actorQ);inv.copy(actorQ).invert();
  const orientation=o=>o.getWorldQuaternion(q()).premultiply(inv);
  const toParent=orientation(base.parent).invert(),size=rig.getWorldScale(v()).x/base.parent.getWorldScale(v()).x;
  const [toe,heel]=boots[hero];
  // Set the thicker Warden boot on the floor without raising the eyes.
  const soleOffset=hero==='Warden'?.009:0;
  // Lower panels share a pelvis pivot. Fan the hem behind the bent knees
  // instead of driving a long coat into the floor with the hips.
  const panels=root.getObjectByName('R_Train0')?['L','R'].flatMap((side,i)=>
    [0,1,2].map(j=>({joint:bone(side+'_Train'+j),s:i?1:-1,j}))):[];
  const delta=v(),dir=v(),bend=v(),aQ=q(),bQ=q(),pelvisInv=q(),point=v();
  const legs=[-1,1].map(s=>{
    const joint=n=>bone((s<0?'L_':'R_')+n);
    const thigh=joint('Thigh'),shin=joint('Calf'),foot=joint('Foot');
    const rest=local(foot),u=local(shin).sub(local(thigh)),l=rest.clone().sub(local(shin));
    const a=u.length(),b=l.length();
    return {s,thigh,shin,foot,rest,goal:v(),hip:v(),pitch:0,yaw:0,a,b,
      upper:u.normalize(),lower:l.normalize(),thighQ:orientation(thigh),shinQ:orientation(shin),footQ:orientation(foot)};
  });
  let phase,amount,run,length,x,z;
  function reset() {phase=amount=run=x=0;length=1.42;z=-1;}
  reset();
  function travel(dt,speed,low=0,heading) {
    const moving=speed>.12,cycle=strideCycle(speed,low);
    if(moving) {
      const k=amount<.01?1:1-Math.exp(-18*dt);
      // Matches pass a displacement per tick. The viewer passes a unit vector.
      const dx=heading?.x??0,dz=heading?.z??-1,n=Math.hypot(dx,dz)||1;
      x=lerp(x,dx/n,k);z=lerp(z,dz/n,k);
      phase=(phase+dt*speed/cycle)%1;
      run=lerp(run,smoothstep(speed,2.65,5.4)*(1-low),k);
      length=lerp(length,cycle,k);
    }
    amount=damp(amount,moving?1:0,moving?19:24,dt);
    if(amount<.001) amount=0;
  }
  function apply(duck,freeArms) {
    if(!amount && !duck && !soleOffset) return;
    const side=Math.abs(x),m=amount,r=m*run;
    const wave=Math.cos(tau*phase),swing=Math.sin(tau*phase),compression=wave*wave;
    const strafe=side*side;
    const sway=-wave*m*lerp(.042,.014,run)*(1-.35*strafe);
    // Pelvis sinks behind the planted heels. Keep shoulders facing the aim.
    const drop=.383*duck+m*lerp(.018,.053,run)+m*compression*lerp(.027,.057,run)*(1-.55*duck);
    const shift=.13*duck+.018*r;
    const lean=.32*duck+.163*r+.045*m+.018*m*compression;
    const turn=.117*m*swing*(-z);
    const offset=(down)=>base.position.copy(origin).add(delta.set(sway,-down,shift).applyQuaternion(toParent).multiplyScalar(size));
    offset(drop);
    rotate(pelvis,0,turn,-.028*m*wave);
    for(const {joint,s,j} of panels) {
      const fold=hero==='Dune'||hero==='Miro'?.155+.235*j:.085+.117*j;
      rotate(joint,-fold*duck-(j+1)*(.062*r+.024*s*wave*m),0,s*.026*duck);
    }
    if(!freeArms) chest.getWorldQuaternion(aim);
    rotate(waist,-lean,-turn*.51,-x*.074*r+.023*m*wave);
    rotate(back,.235*lean,turn*.29,0);
    if(freeArms) rotate(neck,.68*lean,turn*.22,0);
    // Preserve the authored sight line and socket orientation while the
    // waist carries weight forward under a rifle, pistol or device.
    else chest.quaternion.copy(chest.parent.getWorldQuaternion(tmp).invert()).multiply(aim);
    rig.getWorldQuaternion(actorQ);inv.copy(actorQ).invert();
    pelvis.getWorldQuaternion(pelvisInv).premultiply(inv).invert();
    const strideSize=length/rig.getWorldScale(point).x;
    let extra=0;
    for(const leg of legs) {
      const {s,rest,goal,hip,thigh,a,b}=leg;
      const p=(phase+(s>0?.5:0))%1;
      const duty=lerp(.54,.195,run),t=clamp((p-.5*duty)/(1-duty),0,1);
      const arch=Math.sin(Math.PI*t),lift=arch*arch;
      const distance=stride(p,strideSize,run)*m;
      const push=lerp(.22,.94,run)*(1-.55*duck)*(1-.65*side);
      const pitch=m*(-push*smoothstep(t,0,.28)*(1-smoothstep(t,.32,.78))+.115*lift*smoothstep(t,.55,.8))+
        (s>0?-.235*duck*(1-m):0);
      leg.pitch=pitch;leg.yaw=s*(.024*m-.14*duck);
      const clearance=Math.max(0,(pitch<0?toe:heel)*Math.abs(Math.sin(pitch))+rest.y*(Math.cos(pitch)-1));
      const height=lift*(1+.45*run*Math.cos(Math.PI*t))*lerp(.093,.267,run)*(1-.37*duck)*(1-.38*side);
      goal.set(lerp(rest.x,s*(.108+.074*side),m)+s*duck*.057+x*distance*.61,
        rest.y+soleOffset+clearance+m*height,
        lerp(rest.z,s*.128*side+.025,m)+s*.056*duck+z*distance);
      rig.worldToLocal(thigh.getWorldPosition(hip));
      const dx=goal.x-hip.x,dz=goal.z-hip.z;
      const reach=Math.sqrt(Math.max(0,(a+b-.005)**2-dx*dx-dz*dz));
      extra=Math.max(extra,hip.y-goal.y-reach);
    }
    if(extra>0) offset(drop+extra);
    for(const leg of legs) {
      const {hip,goal,thigh,shin,foot,a,b,s}=leg;
      hip.y-=extra;dir.subVectors(goal,hip);
      const d=clamp(dir.length(),Math.abs(a-b)+.001,a+b-.001);
      dir.normalize();
      const along=(a*a-b*b+d*d)/(2*d);
      bend.set(s*(.16+.34*duck)+x*.16,0,-1);
      bend.addScaledVector(dir,-bend.dot(dir)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(dir,along);
      point.copy(dir).multiplyScalar(d).sub(bend).normalize();
      aQ.setFromUnitVectors(leg.upper,bend.normalize()).multiply(leg.thighQ);
      bQ.setFromUnitVectors(leg.lower,point).multiply(leg.shinQ);
      thigh.quaternion.multiplyQuaternions(pelvisInv,aQ);
      shin.quaternion.copy(aQ).invert().multiply(bQ);
      tmp.setFromEuler(angle.set(leg.pitch,leg.yaw,0,'YXZ'));
      foot.quaternion.copy(bQ).invert().multiply(tmp).multiply(leg.footQ);
    }
  }
  function sway(pos,bob) {
    const t=tau*phase,w=bob*amount;
    pos.x=lerp(pos.x,Math.sin(t)*.012*w,amount);
    pos.y=lerp(pos.y,-Math.cos(2*t)*.006*w,amount);
    pos.z=lerp(pos.z,.004*w*Math.sin(2*t),amount);
  }
  return {reset,travel,apply,sway,get swing(){return amount*z*Math.sin(tau*phase);}};
}
