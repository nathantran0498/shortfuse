import {baitGuide} from './hivemind-guide.js';
import {distance} from '../../maps/arena.js';
import {uv} from './scenario-stages.js';

export const finaleSeconds=8;
export const vents=[
  {gate:1,side:'trái',x:-21.4,z:-9,dx:1,dz:0},
  {gate:2,side:'phải',x:21.4,z:-9,dx:-1,dz:0},
  {gate:5,side:'sau',x:0,z:21.4,dx:0,dz:-1}
];
export const feeds=[-1,1].map((k,i)=>({x:k*8.6,z:-3.6,id:'feed'+i,icon:'strand',anchor:1.48,seconds:3}));
export const coils=[-1,1].map((k,i)=>({x:k*8.6,z:-9.6,sign:i?'B':'A',icon:'coil',anchor:3.44}));
export const warningSeconds=1.8;
export const bandHalf=2.2;
const closest=(p,items)=>items.reduce((a,b)=>!a||distance(p,b)<distance(p,a)?b:a,null);
const decay=(v,t)=>Math.max(0,v-t);
const point=(p,x,z)=>({x:p.x+x,z:p.z+z});
const canReach=(s,p,q,r)=>p.hp>0&&p.height<.18&&distance(p,q)<r&&s.arena.open(p,q);
const isFree=p=>p.hp&&!p.remote&&!p.action&&!p.kit.channel&&!p.kit.stun;
const plateMarkers=uv.pads.map((q,i)=>({...q,label:'Máy UV '+(i?'B':'A'),icon:'uv'}));

// Only the two sealed vents carry across shops. Direct test starts simulate
// the earlier objectives and leave the left flank open.
export function hiveMission(s,event,hurt,inBurst){
  const {wave,me,party,arena}=s;
  const sealed=s.sealed??=new Set(wave?[2,5]:[]);
  const tell=(msg,sfx='confirm')=>event('nest',msg,sfx);
  const panels=vents.map((v,i)=>({...v,id:'port'+i,icon:'vent',label:'Khóa cửa '+v.side,held:0,seconds:2.5,
    x:v.x+v.dz*2.86,z:v.z-v.dx*2.86,anchor:2.06}));
  const strands=feeds.map((v,i)=>({...v,held:0,cut:wave>1,label:'Dây nuôi '+(i?'phải':'trái')}));
  const towers=coils.map((v,i)=>({...v,charge:wave===3?2:0,timer:0,shock:-10,label:'Trụ '+v.sign,
    locks:[0,1].map(j=>({x:v.x+(j?.63:-.63),z:v.z+2.09,y:1.57,radius:.39,icon:'lock',
      label:'Khóa '+v.sign+(j+1),anchor:2.63,hp:90}))}));
  const jobs=new Map();
  let task=null,marksman=null,stormAt=0,sequence=0;
  const d={
    wave,panels,strands,towers,sealed,done:false,axe:null,carrier:null,worker:null,order:null,
    action:null,storm:null,burst:null,proof:0,alphaKilled:false,boss:null,
    guide:null,
    updateGuide(){
      d.guide=baitGuide(s,d,inBurst);
      if(wave===1)for(const q of strands)q.targeted=!!d.guide?.locked&&d.guide.goal===q;
    },
    get clock(){return s.clock;},
    get openVent(){return sealed.size===2?vents.find(q=>!sealed.has(q.gate)):null;},
    get wires(){return strands.filter(q=>!q.cut);},
    get needsLight(){return wave===2&&towers.some(q=>q.charge<2);},
    get lock(){
      if(wave!==2||!s.uv?.active)return null;
      const q=towers[1-s.uv.index];return q.locks[q.charge]??null;
    },
    get targetsLeft(){return panels.filter(q=>!sealed.has(q.gate));},
    near,markers,advance,plan,operate,interrupt,fell,cut,shoot,orderBot,aim,
    guard:p=>jobs.get(p),assigned:p=>jobs.has(p)||p===marksman,
    extend,crash,registerHit,avoid,danger,priority,broodGate,
    targets:markers
  };
  function markers(){
    if(d.done)return [];
    if(!wave)return d.targetsLeft;
    const g=d.guide;
    if(g?.state==='place'){
      const pin={...g.stand,icon:'footprint',anchor:.26,label:'Đứng đây'};
      return wave===1?[pin,...d.wires.filter(q=>q!==g.goal)]:[pin];
    }
    if(g?.locked||g?.state==='ready')return [];
    if(wave===1)return d.axe?[d.axe]:d.wires;
    if(wave===2){
      if(d.lock)return [d.lock];
      if(s.uv&&!s.uv.cooldown&&(d.needsLight||!d.alphaKilled))return [plateMarkers[s.uv.index]];
      return [];
    }
    return d.boss?.callAt||d.boss?.action?.name==='HiveCall'?[{...d.openVent,icon:'vent',label:'Tiếp viện'}]:[];
  }
  function near(p=me){
    if(d.done||wave>1||!p.hp)return null;
    const options=!wave?d.targetsLeft:d.carrier===p?d.wires:[];
    const q=closest(p,options);
    return q&&canReach(s,p,q,2.05)?q:null;
  }
  function orderBot(){
    if(wave||d.done||!near()||!s.bots.some(isFree))return false;
    if(d.worker)interrupt(d.worker);
    d.order=near();tell('Đã giao đồng đội khóa cửa '+d.order.side);return true;
  }
  function interrupt(p){
    if(d.carrier===p&&!p.hp)drop(p);
    if(d.worker===p)d.worker=null;
    if(p===me)d.action=null;
    for(const q of [...panels,...strands])if(q.operator===p)q.operator=null;
  }
  function operate(p,dt,allow){
    const q=allow&&near(p);
    if(!q||p!==me&&(q!==task||p!==d.worker)||p!==me&&q.operator===me){
      if(p===me)d.action=null;
      for(const v of [...panels,...strands])if(v.operator===p)v.operator=null;
      return false;
    }
    if(p===me)d.action=q;
    q.operator=p;
    q.held=Math.min(q.seconds,q.held+dt);
    if(q.held>=q.seconds-1e-7){
      q.operator=null;
      if(p===me)d.action=null;
      if(q===task)d.worker=task=null;
      if(wave===1)cut(q,p);
      else{
        sealed.add(q.gate);q.closedAt=s.clock;d.done=sealed.size===2;
        if(d.order===q||d.done)d.order=null;
        if(d.done&&d.worker)interrupt(d.worker);
        tell(d.done?'Hộ vệ sẽ đến từ cửa '+d.openVent.side:'Đã khóa cửa '+q.side,'stationLatch');
      }
    }
    return true;
  }
  function cut(q,source){
    if(!q||q.cut)return;
    q.cut=true;q.cutAt=s.clock;q.operator=null;
    if(source)q.cutYaw=Math.atan2(source.z-q.z,q.x-source.x);
    d.done=!d.wires.length;
    if(d.done){d.axe=d.carrier=d.action=d.worker=null;}
    tell(d.done?'Giáp ngực đã vỡ · Lõi vàng lộ diện':'Dây nuôi đã đứt · Còn một dây','cut');
  }
  function drop(p){
    const at=arena.dropPoint?.(p)||p;
    d.axe={x:at.x,z:at.z,anchor:1.25,label:'Nhặt đao',icon:'cleaver',at:s.clock};
    d.carrier=null;
  }
  function fell(z){
    if(wave===1&&z.type==='butcher'&&!d.done){
      drop(z);tell('Nhặt đao của Butcher để cắt dây còn lại','ground');
    }
    if(wave===2&&z.type==='alpha')d.alphaKilled=true;
    if(z.type==='hive'){d.done=true;d.storm=d.burst=null;}
  }
  function shoot(q,amount,p){
    if(!q||q!==d.lock||!q.hp||!p.hp)return;
    q.hp=Math.max(0,q.hp-Math.round(amount*(1+.2*p.upgrades.damage)));
    q.flash=s.clock;
    if(!q.hp){
      const tower=towers[1-s.uv.index];
      tower.charge++;
      if(!d.needsLight){d.proof=1.24;tell('Hai trụ đã đồng bộ · Dụ The Hive lao vào trụ','uvScan');}
      else tell(tower.charge===2?'Trụ '+tower.sign+' đã có điện':'Đã phá khóa · Bắn khóa tiếp theo','stationRelay');
    }
  }
  function aim(p,enemy){
    const q=d.lock;
    return q&&p===marksman&&(!enemy||distance(enemy,p)>3.2)&&arena.open(p,q)?q:null;
  }

  // A charge can carry through the bait's original position to the face of
  // a live tower. Use the same endpoint for hit detection and the red lane.
  function extend(a){
    const dx=Math.sin(a.yaw),dz=Math.cos(a.yaw);
    for(const tower of towers){
      if(tower.timer||tower.charge!==2)continue;
      const x=tower.x-a.sx,z=tower.z-a.sz;
      const along=x*dx+z*dz;
      if(along<=0||along>a.length+6.5||Math.abs(x*dz-z*dx)>2.28)continue;
      // Intersect the expanded pylon directly, including oblique approaches.
      const entry=Math.max(Math.abs(dx)>1e-6?(x-Math.sign(dx)*2.17)/dx:-Infinity,Math.abs(dz)>1e-6?(z-Math.sign(dz)*2.17)/dz:-Infinity);
      if(entry<.1||entry>a.length+4.5||entry>along)continue;
      const end={x:a.sx+dx*entry,z:a.sz+dz*entry};
      if(Math.max(Math.abs(end.x-tower.x),Math.abs(end.z-tower.z))>2.18||!arena.open({x:a.sx,z:a.sz},end,.33))continue;
      Object.assign(a,end,{tower,length:entry});return;
    }
  }
  function crash(z,a){
    const q=a.tower;
    if(!q||q.timer||distance(z,a)>.96)return false;
    q.timer=party.filter(p=>p.hp).length===1?18:25;q.shock=s.clock;
    q.contact={x:z.x,z:z.z};
    z.combo=false;z.action=null;z.coreOpen=4;z.recover=3;z.special=4;
    z.kit.stun=Math.max(z.kit.stun||0,3);
    tell('Va trụ '+q.sign+' · Tập trung bắn lõi!','hiveImpact');return true;
  }
  function registerHit(boss,amount){
    const a=boss.action;
    if(a?.name!=='HiveCall'||a.fired)return;
    a.damage=(a.damage||0)+amount;
    if(a.damage>=Math.ceil(boss.maxHP*.02)){
      boss.action=null;boss.recover=.55;event('silenced',boss);
    }
  }
  function broodGate(){return d.openVent.gate;}
  function danger(p,pad=0){
    const w=d.storm;
    return !!w&&w.bands.some(n=>Math.abs(p[w.axis]-n)<bandHalf+pad);
  }
  function avoid(p){
    if(!danger(p,.32))return;
    const {axis,bands}=d.storm,other=axis==='x'?'z':'x';
    const n=bands.find(v=>Math.abs(v-p[axis])<bandHalf+.32);
    const dir=Math.sign(p[axis]-n)||1;
    for(const off of [0,1.6,-1.6,3,-3])for(const sign of [dir,-dir]){
      const dest={[axis]:n+sign*(bandHalf+.7),[other]:p[other]+off};
      if(arena.clear(dest.x,dest.z)&&arena.open(p,dest,.32))return dest;
    }
  }
  function pulse(dt){
    const boss=d.boss;if(!boss?.hp)return;
    for(const q of towers)q.timer=decay(q.timer,dt);
    if(d.burst&&s.clock>d.burst.until)d.burst=null;
    if(d.storm){
      d.storm.left-=dt;
      if(d.storm.left<=0){
        for(const p of party)if(p.hp&&danger(p))hurt(p,42,boss);
        d.burst={...d.storm,until:s.clock+.46};d.storm=null;
        event('rupture',boss);
      }
    }else if(boss.phase>=2){
      if(!stormAt)stormAt=s.clock+1.75;
      if(s.clock<stormAt||boss.action||boss.recover||boss.kit.stun||boss.callAt)return;
      const axis=sequence++%2?'z':'x';
      const bait=boss.target?.hp&&boss.target.team===0?boss.target:party.find(p=>p.hp);
      const n=Math.max(-20,Math.min(20,bait?.[axis]||0));
      const bands=[n,n+(n>0?-10:10)];
      if(boss.enraged&&Math.abs(n)>8)bands.push(n+(n>0?-20:20));
      d.storm={axis,bands,left:warningSeconds};
      stormAt=s.clock+(boss.enraged?6:8);
      tell('Sóng ký sinh · Rời vùng tổ ong','stormWarning');
    }
  }
  function advance(dt,interact){
    if(d.done)return;
    if(wave===3){pulse(dt);return;}
    if(wave===2){
      d.proof=decay(d.proof,dt);
      d.done=!d.needsLight&&d.alphaKilled&&!d.proof;return;
    }
    if(d.axe){
      const p=party.find(p=>canReach(s,p,d.axe,1.45));
      if(p){d.carrier=p;d.axe=null;tell(p===me?'Đã nhặt đao · Đến gần dây nuôi':p.hero+' đã nhặt đao');}
    }
    operate(me,dt,interact);
  }
  function priority(p,z){
    if(!wave&&!d.done&&(d.worker||d.action)&&distance(z,d.worker||me)<6)return 10;
    if(wave===1&&z.type==='butcher'&&!d.done)return -13;
    if(wave!==3)return 0;
    if(z.type==='hive')return z.coreOpen||z.action?.name==='HiveCall'?24:0;
    return p===d.sentinel?12:0;
  }
  function plan(rescuer){
    jobs.clear();marksman=null;task=null;d.bait=null;
    if(d.worker&&(d.worker===rescuer||!isFree(d.worker)))interrupt(d.worker);
    if(!wave&&!d.order&&me.hp&&d.worker)interrupt(d.worker);
    const allies=s.bots.filter(p=>p!==rescuer&&isFree(p));
    if(!allies.length||d.done)return;
    if(!wave){
      task=d.order||(!me.hp&&(d.targetsLeft.find(q=>q.gate===5)||closest(allies[0],d.targetsLeft)));
      const anchor=task||near()||me;
      if(task){
        d.worker=d.worker||closest(task,allies);
        jobs.set(d.worker,task);
      }
      const guards=allies.filter(p=>p!==d.worker);
      const escort=closest(anchor,guards);
      if(escort&&distance(escort,anchor)>4)jobs.set(escort,anchor);
      // Cover the route back to the centre instead of piling onto the switch.
      if(task||near()){
        const lane=closest({x:0,z:0},guards.filter(p=>p!==escort));
        if(lane)jobs.set(lane,{x:anchor.x*.16,z:-1.5});
      }
    }else if(wave===1){
      const b=s.mobs.find(z=>z.type==='butcher'&&z.hp);
      if(d.axe)jobs.set(closest(d.axe,allies),d.axe);
      if(d.carrier?.slot&&allies.includes(d.carrier)){
        d.worker=d.carrier;task=closest(d.carrier,d.wires);jobs.set(d.worker,task);
      }else if(b&&allies.includes(b.target)){
        d.bait=b.target;
        const q=closest(b,d.wires);
        const a=Math.atan2(q.x-b.x,q.z-b.z);
        jobs.set(b.target,point(q,Math.sin(a)*.86,Math.cos(a)*.86));
      }
    }else if(wave===2&&d.needsLight){
      const q=d.lock;
      if(q){
        marksman=closest(q,allies.filter(p=>arena.open(p,q)))||closest(q,allies);
        jobs.set(marksman,point(q,0,3.1));
      }
    }else if(wave===3&&d.boss?.hp){
      const b=d.boss,v=d.openVent;
      // Start staging during Rise. The northern barricades initially screen
      // the charge, so meet the boss between the barricade and the pylon.
      const staging=!b.target&&b.phase<=1;
      const q=closest(b.target||allies[0],towers.filter(q=>!q.timer&&distance(b,q)>7&&distance(b,q)<22));
      const target=staging&&q?closest(q,allies):b.target;
      if(q&&allies.includes(target)&&b.action?.name!=='Charge'){
        const r=distance(q,b);
        const bait=point(q,(b.x-q.x)*3.38/r,(b.z-q.z)*3.38/r);
        if(staging)Object.assign(bait,{x:Math.sign(q.x)*5.62,z:-11.3});
        if(arena.clear(bait.x,bait.z)&&(staging||arena.open(b,bait,.33)))jobs.set(target,bait);
      }
      d.sentinel=closest(v,allies.filter(p=>p!==target));
      if(d.sentinel&&allies.length>1&&!b.coreOpen&&(b.callAt||b.action?.name==='HiveCall'||s.remaining>1)){
        jobs.set(d.sentinel,point(v,v.dx*6,v.dz*6));
      }
    }
  }
  return d;
}
