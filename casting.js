import {isSandTool,sandAction} from './dune-motion.js';
import {isSutureAction} from './suture-motion.js?v=suture1';
import {MathUtils} from './vendor/three.module.min.js';
import {agents,full} from './agents.js?v=dune1';
import {canUseDuringBuy,kindOf,metre,bastionRange,inCastRange,pruneTargets} from './skills.js?v=dune1';
import {holdDevice} from './skill-view.js?v=rise1';
import {distance} from './arena.js?v=temple1';

export function remoteView(o,camera) {
  camera.position.set(o.x,o.y+(o.kind==='camera'?.15:.36),o.z);
  camera.rotation.set(o.pitch,o.yaw,0,'YXZ');
  camera.updateMatrixWorld();
}

export function casting(player,skills,visual,arena,hands,notify,match) {
  const rigs=[hands,player.model.scene].map(holdDevice);
  let active;
  function cancel() {
    if(!active) return;
    const {slot}=active;
    if(active.kind==='laser') player.kit.X=0;
    active=null;
    for(const rig of rigs) rig(null);
    player.motion.equip(slot,true);
  }
  function putAway() {
    player.showCase?.(false);
    player.motion.reset();
    player.motion.onEquip(2);
  }
  function retract() {
    if(active.sand && !active.sand.lowering) {
      active.sand.retract();
      active.release=true;
    } else cancel();
  }
  function update(dt,yaw,pitch) {
    if(!active) return;
    if(player.kit.suppressed) {cancel();return;}
    if(active.sand) {
      const {sand,key,kind}=active;
      const lowering=sand.lowering;
      if(player.kit.stun || !sand.advance(dt,()=>skills.cast(player,key,yaw,pitch,match?.buying))) {
        cancel();return;
      }
      if(sand.lowering) return;
      if(lowering) putAway();
      const pose=sand.sample();
      for(const rig of rigs) rig(kind,player.team,dt,0,pose);
      return;
    }
    if(active.release && (active.release+=dt/active.length)>=1) {cancel();return;}
    if(active.map) pruneTargets(player,active.targets);
    if(active.time && (active.time-=dt)<=0) {
      player.kit.X=0;
      cancel();notify('Đã hết thời gian bắn laser');
      return;
    }
    for(const rig of rigs) rig(active.kind,player.team,dt,active.release);
  }
  function press(key,yaw,pitch) {
    const k=player.kit,kind=kindOf(player,key);
    if(k.suppressed) {notify('Đang bị áp chế');return;}
    if(player.remote) {
      if(player.remote.key===key) {
        if(player.remote.kind==='drone') skills.remove(player.remote);
        player.remote=null;
      }
      return;
    }
    if(kind==='sandwall' && skills.stopWall(player)) return;
    if(active?.time || active?.release) return;
    if(active?.key===key) {retract();return;}
    cancel();
    const live=skills.owned(player,kind);
    if(kind==='camera' && live) {player.remote=live;return;}
    if(kind==='satchel' && live) {
      if(!live.flying && live.age>=.5 && !match?.buying) skills.burst(live);
      else notify(match?.buying?'Chờ rào mở':'Đợi túi bám đủ 0,5 giây');
      return;
    }
    if(!k[key] || (key==='X' && k.X<full(player))) {
      notify(key==='X'?'Cần '+full(player)+' điểm chiêu cuối':key==='E'?'Kỹ năng chưa hồi':'B · Mua '+agents[player.hero][key].name);
      return;
    }
    if(match?.buying && !canUseDuringBuy(kind)) {
      notify('Chờ rào mở để dùng kỹ năng này');return;
    }
    if(['armor','haste','boost','jump'].includes(kind)) {
      skills.cast(player,key,yaw,pitch,match?.buying);return;
    }
    active={key,kind,slot:player.motion.slot,map:kind==='smoke'||kind==='barrage',x:0,y:0,targets:[],time:kind==='laser'?10:0};
    if(isSandTool(kind)) {active.sand=sandAction(kind,player);return;}
    if(active.map) visual.beginMap(active);
    putAway();
    update(0);
  }
  function release() {
    if(!isSutureAction(active.kind)) {cancel();return;}
    active.length={warp:.24,rift:.32,tether:.29,echo:.43}[active.kind];
    active.release=.001;
  }
  function invalidPoint(message) {
    skills.rejectPlacement(player);
    notify(message);
  }
  function click(e,yaw,pitch) {
    if(!active || active.release || player.kit.suppressed || player.kit.stun) return;
    if(active.sand) {
      if(e.button===2) retract();
      else {
        active.sand.commit();
        active.release=true;
      }
      return;
    }
    const {key,map,targets}=active;
    if(map) {
      pruneTargets(player,targets);
      if(e.button===0) {
        const target=visual.cursor(active,0,0,e);
        if(!inCastRange(player,target)) {invalidPoint('Ngoài tầm '+bastionRange+' m');return;}
        const i=targets.findIndex(t=>distance(t,target)<.9*metre);
        if(i!==-1) targets.splice(i,1);
        else if(arena.clear(target.x,target.z)) {
          if(targets.length>= (key==='X'?1:player.kit.E)) targets.shift();
          targets.push(target);
        } else invalidPoint('Hãy chọn phần sân trống');
        return;
      }
      if(!targets.length) {notify('Chọn vị trí trước');return;}
      if(targets.some(t=>!arena.clear(t.x,t.z))) {
        active.targets=targets.filter(t=>arena.clear(t.x,t.z));invalidPoint('Điểm đã bị chắn');return;
      }
      skills.cast(player,key,yaw,pitch,false,targets);
      cancel();
    } else if(active.kind==='tether') {
      if(skills.cast(player,key,yaw,pitch,match?.buying,e.button===2?player:null)) release();
      else notify('Đứng trên mặt đất và ngắm đồng đội trong 5 m');
    } else if(e.button===2) {
      if(!active.time) cancel();
    } else if(skills.cast(player,key,yaw,pitch,match?.buying)) release();
    else notify(active.kind==='camera'?'Ngắm tường trong tầm, cao tối đa 2,75 m':'Không thể đặt ở đây');
  }
  function turn(dx,dy,e) {
    const o=player.remote;
    if(active?.map) {visual.cursor(active,dx,dy,e);return true;}
    if(!o) return false;
    o.yaw-=dx*.003;
    if(o.kind==='camera') o.yaw=MathUtils.clamp(o.yaw,o.base-Math.PI/4,o.base+Math.PI/4);
    o.pitch=MathUtils.clamp(o.pitch-dy*.003,-1.15,.87);
    return true;
  }
  return {press,cancel,click,turn,update,get active(){return active;}};
}

// Bots spend the same charges and use only their own sight or squad contacts.
export function botCast(p,skills,target,clue,dt,tactical=false) {
  const k=p.kit;
  if(k.suppressed || k.pulling) return;
  if(k.tether && p.hp<44 && skills.pull(p)) return;
  if(p.remote) {
    const o=p.remote;
    if(o.kind==='camera') {
      o.yaw=o.base+Math.sin(o.age*2)*Math.PI/4;
      if(target || (o.scan-=dt)<=0) p.remote=null;
      return;
    }
    o.yaw+=Math.sin(o.age*2)*dt;
    skills.drive(o,dt,0,-1);
    if(target || o.age>3) skills.remove(o);
    return;
  }
  if(k.wait>0) return;
  k.wait=.65;
  const goal=target||clue;
  const yaw=goal?Math.atan2(p.x-goal.x,p.z-goal.z):p.group.rotation.y;
  const d=goal?distance(p,goal):Infinity;
  const use=(key,pitch=-.25)=>skills.cast(p,key,yaw,pitch,false,goal);
  if(target && k.X===full(p) && use('X',p.hero==='Suture'?0:p.hero==='Scout'?Math.atan2(-.45,d):-.4)) {k.wait=2;return;}
  if(p.hero==='Dune') {
    const wall=skills.owned(p,'sandwall');
    if(wall?.moving && (wall.age>2.5 || (goal && distance(wall,goal)<3))) skills.stopWall(p);
    if(goal && k.C && d>5 && d<13 && !skills.owned(p,'quicksand')) use('C',Math.atan2(.05*d*d-1.6,d)-.1);
    else if(goal && k.Q && d>8) use('Q');
    else if(!tactical && goal && k.E && d>6 && d<15 && !skills.owned(p,'smoke')) use('E',0);
  } else if(p.hero==='Suture') {
    if(goal && k.Q && d<=8*metre) use('Q',Math.atan2(-.45,d));
    else if(k.E && goal && d>6) skills.cast(p,'E',yaw,0,false,p);
    else if(!target && k.C) use('C',0);
  } else if(p.hero==='Myth') {
    if(target && k.Q) use('Q');
    else if(target && d>5 && d<14 && k.C) use('C',0);
    else if(k.E && target && d<11) use('E');
  } else if(p.hero==='Scout') {
    const satchel=skills.owned(p,'satchel');
    if(satchel && target && !satchel.flying && satchel.age>=.5 && distance(target,satchel)<4.5*metre) skills.burst(satchel);
    else if(target && d>6 && d<16 && k.Q) use('Q',.1);
    else if(!target && clue && k.C) use('C');
    else if(!target && k.E) use('E',-.65);
  } else if(p.hero==='Bastion') {
    if(target && k.Q) use('Q');
    else if(!tactical && !target && clue && d<=bastionRange*metre && k.E) use('E');
    else if(target && p.hp<50 && k.C) use('C',-.55);
  } else {
    if(target && k.C && d>4 && d<14) use('C',-.08);
    else if(!target && k.Q) use('Q',-.55);
    else if(!target && k.E) use('E',.08);
    else if(!target && !clue) {
      const camera=skills.owned(p,'camera');
      if(camera && camera.age>(camera.nextScan||4)) {
        camera.scan=1.4;camera.nextScan=camera.age+9;
        p.remote=camera;
      }
    }
  }
  k.wait=1.2;
}
