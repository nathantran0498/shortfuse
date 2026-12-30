import {nestView} from './hivemind-view.js';
import * as T from 'three';
import {paint,scenery} from './scenario-scenery.js';
import {pad} from './scenario-greenhouse.js';
import {uv} from './scenario-stages.js';

const tau=Math.PI*2;
function deck(stage,rnd){
  return paint(2048,2048,(c,n)=>{
    c.scale(n/48,n/48);c.translate(24,24);
    c.fillStyle='#0c1523';c.fillRect(-24,-24,48,48);
    for(let x=-24;x<24;x+=3)for(let z=-24;z<24;z+=3){
      c.fillStyle=rnd()<.55?'#263343':'#24313e';
      c.fillRect(x+.023,z+.023,2.95,2.95);
      c.strokeStyle='#49607970';c.lineWidth=.025;c.strokeRect(x+.06,z+.06,2.88,2.88);
      for(const i of [.18,2.82])for(const j of [.18,2.82]){
        c.fillStyle='#0c1b28';c.fillRect(x+i-.04,z+j-.04,.08,.08);
      }
    }
    for(const r of [5.7,6,11.9,12.2,19]){
      c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=r===6?.19:.055;
      c.strokeStyle=r===6?'#0e1723':'#c89756b0';c.stroke();
    }
    c.save();
    for(let j=0;j<120;j++){
      c.fillStyle=j%5?'#a9d2e568':'#fee3a4ce';
      c.fillRect(-.048,-5.57,.096,j%5?.16:.41);c.rotate(tau/120);
    }
    c.restore();
    c.textAlign='center';c.font='900 1.55px sans-serif';c.fillStyle='#e0be8ab0';
    c.fillText(stage.name,0,.4,7.5);c.fillText(stage.name,0,-14,4);
    for(const k of [-1,1]){
      c.fillStyle='#0e1721';c.fillRect(k*2.36-.21,-24,.42,17.8);
      for(let z=-24;z<-6.5;z+=.16){
        c.fillStyle='#52718363';c.fillRect(k*2.36-.2,z,.4,.05);
      }
      for(let i=0;i<5;i++){
        c.strokeStyle='#fbc06198';c.lineWidth=.1;c.beginPath();
        c.moveTo(k*.1,-10+i*.68);c.lineTo(k*1.26,-9.42+i*.68);c.stroke();
      }
    }
    for(const [x,z,w,d] of stage.layout.walls){
      c.shadowColor='#040811';c.shadowBlur=60;c.shadowOffsetY=12;
      c.fillStyle='#0b1420';c.fillRect(x-w/2,z-d/2,w,d);c.fillRect(x-w/2,z-d/2,w,d);
      c.shadowBlur=c.shadowOffsetY=0;
      c.strokeStyle='#f1ba698a';c.lineWidth=.048;c.strokeRect(x-w/2-.27,z-d/2-.27,w+.54,d+.54);
    }
    c.globalCompositeOperation='lighter';
    const spill=(x,z,w,d,tint)=>{
      c.save();c.translate(x,z);c.scale(w,d);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,tint);g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    };
    spill(0,-21,9,20,'#fa682376');spill(1,1,9,14,'#2978a642');
    for(const [x,z] of stage.gates)spill(x,z,5,5,'#ff652855');
    for(const [x,z,w,d,,kind] of stage.layout.walls)spill(x,z,w+2,d+2,kind==='pylon'?'#178ceb77':'#ff8d383b');
    c.globalCompositeOperation='source-over';
    for(let i=0;i<86000;i++){
      c.fillStyle=i%2?'#00091238':'#e5faff16';c.fillRect(rnd()*48-24,rnd()*48-24,.02+rnd()*.07,.023);
    }
  });
}

// Recessed wax cells form a continuous band behind the retaining ribs.
function comb(rnd){
  const map=paint(1024,886,(c,w,h)=>{
    c.fillStyle='#281424';c.fillRect(0,0,w,h);
    const r=w/12;
    for(let i=-1;i<=8;i++)for(let j=-1;j<=6;j++){
      const x=i*r*1.5,y=(j+(i&1)*.5)*h/6;
      const gold=rnd()<.42;
      const g=c.createRadialGradient(x-9,y+24,2,x,y,r);
      const colors=gold?['#ffec91','#ff8a12','#a5400a','#411514','#7e3c23']:['#3b1721','#180f22','#351923','#44251d','#9c5028'];
      colors.forEach((v,n)=>g.addColorStop([0,.29,.63,.8,1][n],v));
      c.fillStyle=g;c.strokeStyle='#bf754463';c.lineWidth=4;c.beginPath();
      for(let k=0;k<6;k++)c.lineTo(x+.964*r*Math.cos(k*tau/6),y+.964*r*Math.sin(k*tau/6));
      c.closePath();c.fill();c.stroke();
      c.strokeStyle=gold?'#ffed8a78':'#f0ad903d';c.lineWidth=3;
      c.beginPath();c.arc(x,y,r*.67,3.54,4.52);c.stroke();
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(6,1.6);return map;
}

export function core(scene,stage,fromLift=false){
  let seed=314;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  scene.background=new T.Color(0x120f1d);scene.fog=new T.FogExp2(0x20233a,.021);
  const blue=new T.DirectionalLight(0x99ddff,1.72),gold=new T.DirectionalLight(0xffb268,2.18);
  blue.position.set(4,12,14);gold.position.set(-5,9,-15);
  scene.add(blue,gold,new T.HemisphereLight(0xf2f0ff,0xae6955,1.21));
  const {box,sign,light,finish}=scenery(scene);
  const steel=0x192337,rim=0x42546a,brass=0xba7035,cold=0x68dcff,hot=0xff9036;
  const slab=new T.Mesh(new T.PlaneGeometry(48,48),new T.MeshBasicMaterial({map:deck(stage,rnd)}));
  slab.rotation.x=-Math.PI/2;scene.add(slab);
  const cells=new T.MeshBasicMaterial({map:comb(rnd)});
  const plane=new T.PlaneGeometry(48,11.2);
  const vents=[],bands=[];
  for(let j=0;j<4;j++){
    // During the arrival shot the lift corridor replaces the south wall.
    if(fromLift&&j===2)continue;
    const a=j*tau/4,c=Math.cos(a),s=Math.sin(a);
    const band=cells.clone();
    bands.push({band,side:j===1?0:j===3?1:-1,delay:j===0?0:j===1?.29:.55});
    const wall=new T.Mesh(plane,band);wall.position.set(-s*24.52,5.6,-c*24.52);wall.rotation.y=a;scene.add(wall);
    function panel(x,y,z,w,h,d,col,on=false){
      box(x*c-(24-z)*s,y,-x*s-(24-z)*c,w,h,d,col,a,0,on);
    }
    for(const y of [.82,5.03,9.62])panel(0,y,-.28,48,y===.82?1.64:.4,.51,steel);
    panel(0,1.6,-.04,48,.07,.07,cold,true);
    for(let i=-24;i<=24;i+=4){
      panel(i,5.6,-.18,.46,11.2,.32,steel);
      panel(i,6.8,.01,.09,3.5,.04,brass);
      for(const y of [2,8.9])panel(i,y,-.05,.84,.37,.14,rim);
    }
    if(!j)continue;
    sign(-23.9*s,7.22,-23.9*c,a,5.3,1.32,stage.name,'#10283a','#96edff');
  }
  box(0,11.4,0,49,.4,49,steel);
  for(let k=-24;k<=24;k+=6){
    box(k,11.18,0,.52,.12,48,rim);box(0,11.18,k,48,.12,.52,rim);
    for(const u of [-1,1]){
      box(k,11.105,u*17,.12,.03,5,cold,0,0,true);
      box(u*17,11.105,k,5,.03,.12,cold,0,0,true);
    }
  }
  // Lower service bridges span the two pylon pairs. Their undersides
  // double as close-range mounts while the central chamber stays tall.
  for(const [x,z,w,d,top,bottom] of stage.layout.overhangs){
    box(x,(top+bottom)/2,z,w,top-bottom,d,steel);
    for(const k of [-1,1]){
      box(x+k*(w/2-.08),bottom+.12,z,.18,.24,d,brass);
      box(x+k*(w/2-.46),bottom-.01,z,.085,.02,d,cold,0,0,true);
      box(x+k*(w/2-.07),top+.78,z,.11,.1,d,rim);
      for(let n=-8;n<=8;n+=2)box(x+k*(w/2-.07),top+.39,z+n,.1,.78,.1,rim);
    }
  }
  // The main breach anchors the long sightline. The inner rotor pulses
  // on a call and dims during the final collapse.
  function ring(x,y,z,r,w,color,flat=false,arc=tau){
    const m=new T.Mesh(new T.RingGeometry(r-w,r,80,1,0,arc),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    m.position.set(x,y,z);if(flat)m.rotation.x=Math.PI/2;scene.add(m);return m;
  }
  for(const [r,w,col] of [[10.4,.25,brass],[10,.06,hot],[7.9,.38,steel],[7.6,.14,cold],[4.2,.08,cold]])ring(0,11.06,0,r,w,col,true);
  for(const [r,w,col] of [[5.42,.7,steel],[5.28,.094,0xffc64d],[4.81,.23,brass],[4.54,.05,hot],[4.27,.82,0x0f1320],[3.58,.14,0xffbd46]]){
    ring(0,5.58,-23.77+r*.01,r,w,col);
  }
  const turbine=ring(0,5.58,-23.58,4.04,.28,0xff6621,false,tau*.33);
  const halo=light(0,5.58,-22.6,0xff700b,14);
  for(let k=0;k<24;k++){
    const a=tau*k/24;
    box(5*Math.sin(a),5.58+5*Math.cos(a),-23.54,.23,.71,.29,rim,0,-a);
    box(5*Math.sin(a),5.58+5*Math.cos(a),-23.35,.085,.36,.1,hot,0,-a,true);
  }
  for(const [i,[x,z]] of stage.gates.entries()){
    if(fromLift&&z===23)continue;
    const a=Math.abs(x)===23?-Math.sign(x)*Math.PI/2:z<0?0:Math.PI;
    const dx=Math.cos(a),dz=-Math.sin(a),gx=x+dz*(i?1:2),gz=z-dx*(i?1:2);
    box(gx,2.57,gz,5.6,5.14,.42,steel,a);
    box(gx-dz*.24,2.15,gz+dx*.24,4.5,4.3,.08,0x090a14,a);
    for(const k of [-1,1]){
      box(gx+dx*k*2.32-dz*.25,2.21,gz+dz*k*2.32+dx*.25,.29,4.42,.25,brass,a);
      box(gx+dx*k*2.19-dz*.44,2.11,gz+dz*k*2.19+dx*.44,.09,4.22,.06,hot,a,0,true);
    }
    sign(gx-dz*.52,4.71,gz+dx*.52,a,2.87,.69,i?'VENT 0'+i:stage.name,'#631f15','#ffe79b');
    vents.push(light(gx-dz*.67,4.3,gz+dx*.67,0xff5322,3.4));
  }
  for(const [x,z,w,d,h,kind] of stage.layout.walls){
    const pier=kind==='pylon';
    box(x,h/2,z,w-.09,h,d-.09,steel);
    for(const y of (pier?[.35,1.04,5.25,9.8,10.66]:[.19,h-.23])){
      box(x,y,z,w,.31,d,rim);
      box(x,y+.17,z,w,.044,d,pier?cold:hot,0,0,true);
    }
    for(const k of [-1,1])for(const j of [-1,1]){
      box(x+k*(w/2-.139),h/2,z+j*(d/2-.139),.29,h,.29,pier?rim:brass);
      if(pier){
        box(x+k*1.32,5.38,z+j*1.77,.082,7.92,.08,cold,0,0,true);
        box(x+k*1.77,5.38,z+j*1.32,.08,7.92,.082,cold,0,0,true);
      }
    }
    for(const k of [-1,1]){
      if(pier)for(let n=0;n<11;n++){
        box(x,6.08+n*.268,z+k*1.765,1.82,.112,.068,brass);
        box(x+k*1.765,6.08+n*.268,z,.068,.112,1.82,brass);
      }
      const label=pier?stage.name:'CAUTION';
      sign(x,pier?3:h*.5,z+k*(d*.5+.01),k===1?0:Math.PI,w*.62,w*.155,label,'#162a39','#ffe4a6');
      sign(x+k*(w*.5+.01),pier?3:h*.5,z,k*Math.PI/2,d*.62,d*.155,label,'#162a39','#ffe4a6');
    }
  }
  finish();
  const pads=uv.pads.map((p,i)=>pad(scene,p,i));
  const motes=new T.BufferGeometry();
  motes.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:1050},(_,i)=>i%3===1?rnd()*9+.2:rnd()*46-23),3));
  const embers=new T.Points(motes,new T.PointsMaterial({size:.039,color:0xffba57,transparent:true,depthWrite:false}));
  scene.add(embers);
  const drawNest=fromLift?null:nestView(scene);
  return (time,rail,lamp,boss,mission)=>{
    drawNest?.(mission?.clock,mission);
    for(const update of pads)update(time,lamp);
    const call=boss?.action?.name==='HiveCall',dark=boss&&!boss.hp;
    turbine.rotation.z=-time*.35;halo.material.opacity=dark?0:call?1:.46+.13*Math.sin(time*3);
    cells.color.setScalar(dark?.12:call?1.1:.62+.065*Math.sin(time*2.6));
    for(const {band,delay,side} of bands){
      const fade=T.MathUtils.smoothstep(boss?.blackout||0,delay,delay+.42);
      const feed=mission?.strands?.[side];
      const lit=feed?.cut?1-.78*T.MathUtils.smoothstep(mission.clock-(feed.cutAt??-1),0,.82):1;
      band.color.setScalar(dark?.62-.58*fade:cells.color.r*lit);
    }
    for(const v of vents)v.material.opacity=call?.85+.15*Math.sin(time*24):.42;
    embers.position.set(.42*Math.cos(time*.45),.45*Math.sin(time*.72),.35*Math.sin(time*.57));
  };
}
