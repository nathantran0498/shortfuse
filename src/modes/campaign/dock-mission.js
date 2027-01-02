import {distance} from '../../maps/arena.js';
import {dockSquad} from './dock-squad.js';
import {stations as at,beaconSeconds} from './dock-layout.js';

// The world and the HUD only read this run's state. Every advance (including
// repairs and extraction) goes through the same simulation as a regular wave.
export function dockMission(s,event){
  const {wave,me,arena}=s;
  // Fuel is banked per inlet, not on the agent. A connected can stays at
  // the generator even when its operator leaves, fights or gets downed.
  const cans=[at.fuelA,at.fuelB].map((c,i)=>({...c,port:i?at.tankB:at.tankA,
    filled:0,connected:false,delivered:false,owner:null,worker:null,filling:null}));
  const waiting={...at.generator,label:'Máy phát'};
  const pins=new Set([at.pinA,at.pinB]);
  const rig=wave===2;
  const device=rig?at.winch:at.beacon;
  const max=rig?1200:2000;
  const target={x:device.x,z:device.z,hp:max,maxHP:max,structure:true};
  const repair={...device,id:'repair',label:rig?'Sửa tủ điều khiển':'Sửa đèn hiệu',seconds:3};
  const duration=rig?25:beaconSeconds;
  const d={wave,cans,pins,device:target,duration,elapsed:0,active:false,done:false,
    action:null,progress:0,targets,markers,near,drop,advance,plan,guard,serviceRoute,interrupt,refuelBot,damage,attackTarget,
    filling:p=>wave===1&&cans.some(c=>c.filling===p),
    get carried(){return cans.find(c=>c.owner===me);},
    get delivered(){return cans.filter(c=>c.delivered).length;},
    get generatorPending(){return wave===1&&d.delivered===2&&!d.done;},
    get defending(){return d.active&&d.elapsed<duration;},
    get arrived(){return wave===3&&d.elapsed>=duration;}
  };
  function targets(){
    if(d.done)return [];
    if(wave===0)return [at.radio];
    if(wave===1){
      if(d.delivered===2)return [at.generator];
      if(d.carried)return [d.carried.port];
      const free=cans.filter(c=>!c.delivered&&!c.owner&&(!c.filling||c.filling===me));
      return free.sort((a,b)=>Number(b.connected)-Number(a.connected)).map(c=>c.connected?c.port:c);
    }
    if(rig&&pins.size)return [...pins];
    if(!d.active)return [device];
    if(d.arrived)return s.remaining?[]:[at.boat];
    return target.hp<max?[repair]:[];
  }
  function markers(){
    const goals=targets();
    if(d.defending&&!goals.length)return [target];
    if(wave===1&&!d.done&&!goals.length)return [waiting];
    return goals;
  }
  const close=(p,q)=>distance(p,q)<=(q===at.tankA||q===at.tankB?1.55:2.05)&&arena.open(p,q);
  function near(){
    if(!me.hp)return;
    return targets().filter(q=>close(me,q)).sort((a,b)=>distance(me,a)-distance(me,b))[0];
  }
  function drop(p){
    const c=cans.find(c=>c.owner===p);
    if(!c)return false;
    const pos=arena.clear(p.x,p.z)?p:at[c.id];
    Object.assign(c,{owner:null,x:pos.x,z:pos.z});
    event('dock','Đã thả can nhiên liệu');
    return true;
  }
  function interrupt(p){
    d.squad.release(p);
    if(p===me){d.action=null;d.progress=0;}
    for(const c of cans)if(c.filling===p)c.filling=null;
  }
  function releaseOther(c,p){
    for(const other of cans)if(other!==c&&other.worker===p)other.worker=null;
  }
  function fill(c,p,dt){
    if(c.delivered||c.filling&&c.filling!==p)return;
    if(!c.connected){
      c.owner=null;c.connected=true;
      if(p===me)event('dock','Đã nối can · Nhả phím để chiến đấu','connect');
    }
    if(c.worker!==p)releaseOther(c,p);
    c.worker=c.filling=p;
    c.filled=Math.min(c.port.seconds,c.filled+dt);
    if(p===me)d.progress=c.filled;
    if(c.filled+1e-8<c.port.seconds)return;
    c.filled=c.port.seconds;c.delivered=true;c.worker=null;
    interrupt(p);
    if(d.generatorPending){
      // A bot can also finish the second tank while the player is holding F.
      s.interact=false;
      event('dock','Đã đầy hai bình · Khởi động máy phát để chặn tiếp viện','power-ready');
    }else event('dock','Bình '+c.id.at(-1)+' đã đầy · '+d.delivered+'/2');
  }
  // One bot can service its inlet independently of the player. Only a
  // completed interaction frame spends time here, never a shooting frame.
  function refuelBot(p,dt,safe){
    if(wave!==1)return false;
    const c=cans.find(c=>c.owner===p||c.worker===p);
    if(!c)return false;
    if(!safe){interrupt(p);c.retry=.85;return false;}
    if(c.retry>0||!close(p,c.port))return false;
    p.yaw=Math.atan2(c.port.x-p.x,10.5-p.z);
    fill(c,p,dt);
    return true;
  }
  function finish(q,operator=me){
    if(q===at.radio){
      d.done=true;event('dock','Đã gửi SOS · Đội cứu hộ cần đèn dẫn đường');
    }else if(cans.includes(q)){
      releaseOther(q,me);q.owner=me;event('dock','Đưa can về máy phát','carry');
    }else if(q===at.generator){
      d.done=true;event('dock','Nguồn điện đã khôi phục');
    }else if(pins.has(q)){
      pins.delete(q);event('dock',pins.size?'Đã tháo một chốt':'Đã mở cả hai chốt');
    }else if(q===device){
      d.active=true;event('dock',rig?'Giữ tủ điều khiển trong 25 giây':'Thuyền đã nhận tín hiệu · Giữ đèn sáng 60 giây');
    }else if(q===repair){
      target.hp=Math.min(max,target.hp+300);
      event('dock',(operator===me?'Đã sửa':operator.hero+' đã sửa')+' · '+target.hp+' / '+max,'repair',operator);
    }else if(q===at.boat){
      d.done=true;event('dock','Rút lên thuyền · Yểm trợ đồng đội');
    }
  }
  function damage(amount){
    if(!d.defending||!target.hp)return;
    target.hp=Math.max(0,target.hp-Math.round(amount));
    if(!target.hp)event('dock',rig?'Tủ điện bị hỏng · Sửa để tiếp tục':'Đèn tắt · Tạm ngừng tiếp viện. Sửa đèn để tiếp tục.','alarm');
  }
  function attackTarget(z){
    if(!d.defending||!target.hp||z.type==='spitter')return;
    if(z.id%2&&z.type!=='brute'&&distance(z,target)>5)return;
    if(!s.party.some(p=>p.hp&&distance(z,p)<2&&arena.open(z,p)))return target;
  }
  // The shortest path around the generator can run straight through
  // a stationary operator. Take the wider lane on the same side instead.
  function serviceRoute(p,via){
    if(!via||wave!==1||via===p.goal||distance(via,at.generator)>3.4)return via;
    if(!s.party.some(q=>q!==p&&q.hp&&distance(q,via)<.8))return via;
    const lane={x:via.x+Math.sign(via.x-at.generator.x)*.95,z:via.z-.95};
    return arena.open(p,lane,.33)&&arena.clear(lane.x,lane.z)?lane:via;
  }
  d.squad=dockSquad(s,d,repair,finish,close);
  let planned=false;
  function plan(rescuer){
    d.squad.plan(rescuer);planned=true;
  }
  function guard(p){
    if(!planned)plan();
    return d.squad.post(p);
  }
  function advance(dt,using){
    planned=false;
    const q=using&&near();
    if(wave===1)for(const c of cans){
      c.filling=null;
      if(c.retry>0)c.retry-=dt;
      if(c.owner&&!c.owner.hp)drop(c.owner);
      if(c.worker&&!c.worker.hp)c.worker=null;
    }
    if(!q||q!==d.action)d.progress=0;
    d.action=q||null;
    if(q){
      const inlet=wave===1&&cans.find(c=>c.port===q);
      if(inlet){fill(inlet,me,dt);return;}
      d.progress+=dt;
      if(d.progress+1e-8>=q.seconds){
        d.action=null;d.progress=0;finish(q);
      }
    }
    if(d.defending&&target.hp){
      d.elapsed=Math.min(duration,d.elapsed+dt);
      if(d.elapsed===duration){
        d.done=rig;
        event('dock',rig?'Đã mở khóa cần cẩu · Cầu tàu mở ở đợt tiếp theo':s.remaining?'Thuyền đã cập bến · Dọn sạch bầy còn lại':'Thuyền đã cập bến · Lên thuyền');
      }
    }
  }
  return d;
}
