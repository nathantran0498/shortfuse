import {distance} from '../../maps/arena.js';
import {uv} from './scenario-stages.js';
import {concealed} from './scenario-hunters.js';

export const flowers=[[-9,-2.4],[0,-10],[9,-2.4]].map(([x,z],i)=>({
  x,z,y:2.45,id:'flower'+i,icon:'flower',label:'Lõi '+(i+1),radius:.58,anchor:3.55
}));
export const descentSeconds=24.6;
export const lift={x:0,z:-17.8,radius:2.75,id:'lift',icon:'lift',label:'Thang nâng'};
export const relay={start:10,end:-11,radius:1.68,seconds:15};
const pads=uv.pads.map((p,i)=>({...p,id:'uv'+i,icon:'uv',label:'Máy UV '+(i?'B':'A'),anchor:1.25}));
const grounded=(p,q)=>p.hp>0&&p.height<.12&&distance(p,q)<=q.radius;
const closest=(p,options)=>options.reduce((a,b)=>!a||distance(p,b)<distance(p,a)?b:a,null);
const berths=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>({x:x+lift.x,z:z+lift.z}));

export function greenhouseMission(s,event){
  const {me,party,wave}=s;
  const jobs=new Map(),sightline={x:0,z:0};
  let marksman=null;
  const tell=msg=>event('garden',msg);
  const d={
    spawns:wave===2?[[0,13.85],[-4.8,13],[4.8,13],[0,16.25]]:s.layout?.spawns,
    wave,tutorial:wave===0,introDelay:0,flowers:flowers.map(f=>({...f,hp:175,maxHP:175})),openedAt:null,
    beams:[-1,1].map((k,i)=>({x:k*1.96,z:relay.start,id:'beam'+i,icon:'beam',radius:relay.radius,
      label:i?'Tia cam':'Tia xanh',occupied:false,anchor:1.2})),
    progress:0,core:null,carrier:null,powered:false,done:false,
    get needsLight(){return wave===1&&d.flowers.some(f=>f.hp);},
    get arrived(){return d.powered&&!s.remaining;},
    get aboard(){return party.filter(p=>grounded(p,lift)).length;},
    get linked(){return d.beams.filter(q=>q.occupied).length;},
    get required(){return Math.min(2,party.filter(p=>p.hp).length);},
    get seekUV(){return s.uv&&!s.uv.cooldown&&(d.tutorial||d.needsLight||s.mobs.some(concealed));},
    near:()=>null,markers,plan,advance,shoot,aim,fell,
    guard:p=>jobs.get(p),assigned:p=>jobs.has(p)||p===marksman
  };
  function markers(){
    const goals=d.seekUV?[pads[s.uv.index]]:[];
    if(d.done)return goals;
    if(wave===1&&s.uv?.active)return d.flowers.filter(f=>f.hp);
    if(wave===2)goals.push(...d.beams.filter(b=>!b.occupied));
    if(d.core)goals.push(d.core);
    if(d.carrier||d.arrived)goals.push(lift);
    return goals;
  }
  function shoot(f,value,p){
    if(!s.uv?.active||!p.hp||!d.needsLight||!d.flowers.includes(f)||!f.hp)return;
    f.hp=Math.max(0,f.hp-Math.round(value*(1+.2*p.upgrades.damage)));
    f.flash=s.time;
    if(!f.hp){
      f.burst=s.time;
      tell(d.needsLight?'Đã phá '+d.flowers.filter(q=>!q.hp).length+'/3 lõi hoa':'Đường quang dẫn đã thông');
    }
  }
  function aim(p,enemy){
    if(!d.needsLight||p!==marksman||!s.uv?.active||(enemy&&distance(p,enemy)<6))return;
    // Allow the player the first shot. Back up the shooter from a clear lane.
    if(me.hp&&s.clock-d.openedAt<2.4)return;
    return closest(p,d.flowers.filter(f=>f.hp&&s.arena.open(p,f,0,1.55,f.y)&&!s.skills.separated(p,f)));
  }
  function fell(z){
    if(wave===3)drop(z);
  }
  function drop(at){
    d.carrier=null;
    d.core={id:'core',label:'Lõi Alpha',icon:'seed',x:at.x,z:at.z,radius:1.45,anchor:1.36,since:s.clock};
    tell('Lõi Alpha đã rơi · Chạy qua để nhặt');
  }
  function relayStep(dt){
    for(const b of d.beams)b.occupied=party.some(p=>grounded(p,b));
    const needed=d.required;
    if(!needed||d.linked<needed)return;
    d.progress=Math.min(1,d.progress+dt*(s.uv.active?1.5:1)/relay.seconds);
    for(const b of d.beams)b.z=relay.start+(relay.end-relay.start)*d.progress;
    if(d.progress===1){
      d.done=true;tell('Thang nâng đã nhận điện · Còn thiếu lõi Alpha');
    }
  }
  function extract(){
    if(d.carrier&&!d.carrier.hp)drop(d.carrier);
    if(d.core){
      const p=party.find(p=>grounded(p,d.core)&&s.arena.open(p,d.core));
      if(p){
        d.carrier=p;d.core=null;
        tell((p===me?'Bạn':p.hero)+' đã nhặt lõi · Mang tới thang nâng');
      }
    }
    if(d.carrier&&grounded(d.carrier,lift)){
      d.powered=true;d.carrier=null;tell(s.remaining?'Đã gắn lõi · Dọn sạch nhà kính':'Thang nâng sẵn sàng');
    }
    if(d.arrived){
      d.done=d.aboard>0&&party.every(p=>!p.hp||grounded(p,lift));
    }
  }
  function advance(dt){
    if(d.done)return;
    if(wave===0){
      if(d.tutorial)d.introDelay=Math.max(0,s.clock-1.6);
      else d.done=true;
    }else if(wave===1){
      if(s.uv.active)d.openedAt??=s.clock;
      d.done=!d.needsLight;
    }else if(wave===2)relayStep(dt);
    else extract();
  }
  function plan(rescuer){
    jobs.clear();marksman=null;
    if(d.arrived){
      for(const p of s.bots)if(p.hp)jobs.set(p,berths[p.slot]);
      return;
    }
    if(d.done)return;
    const free=s.bots.filter(p=>p.hp&&p!==rescuer&&p!==s.uv?.helper&&!p.remote&&!p.action&&!p.kit.stun);
    if(d.needsLight){
      marksman=free[0];
      if(marksman&&s.uv?.active&&!aim(marksman))jobs.set(marksman,sightline);
    }else if(wave===2){
      // Start with the opposite lane. Match the player's lane as soon as they enter it.
      const own=closest(me,d.beams);
      for(const b of [...d.beams].sort((a,b)=>(a===own)-(b===own))){
        if(grounded(me,b)||!free.length)continue;
        if(b===own&&me.hp&&s.clock<10)continue;
        const runner=closest(b,free);
        free.splice(free.indexOf(runner),1);jobs.set(runner,b);
      }
    }else if(d.carrier&&d.carrier!==me)jobs.set(d.carrier,lift);
    else if(d.core&&free.length&&(!me.hp||s.clock-d.core.since>6))jobs.set(closest(d.core,free),d.core);
  }
  d.interrupt=p=>{if(p===d.carrier)drop(p);};
  return d;
}
