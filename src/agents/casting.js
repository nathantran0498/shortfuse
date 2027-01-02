import {castCocoon} from '../bots/bot-cocoon.js';
import {throwHeight} from './throw-motion.js';
import {launchDrone,pilotDrone} from '../bots/bot-drone.js';
import {wardenDecision} from '../bots/warden-bot.js';
import {setupRanges,placementRange} from './setup-ranges.js';
import {keyLabel} from '../core/controls.js';
import {lensY} from '../effects/remote-effects.js';
import {aftershock,sensor} from './coda/coda-motion.js';
import {handsBusy} from './hand-actions.js';
import {beams} from '../effects/beams.js';
import {castMotion,usesDevice} from './cast-motion.js';
import {MathUtils} from '../../vendor/three.module.min.js';
import {agents,full,useSkill} from './agents.js';
import {optics} from './vitra/vitra.js';
import {canUseDuringBuy,satchelReady,laserTime,kindOf,throwRange,metre,bastionRange,inCastRange,pruneTargets} from './skills.js';
import {holdDevice} from '../effects/skill-view.js';
import {distance} from '../maps/arena.js';

function watchCamera(p,camera) {
  p.remote=camera;
  camera.cameraGrace=setupRanges.camera.linger;
}

export function remoteView(o,camera) {
  camera.position.set(o.x,lensY(o),o.z);
  camera.rotation.set(o.pitch,o.yaw,0,'YXZ');
  camera.updateMatrixWorld();
}

export function casting(player,skills,visual,arena,hands,notify,match,animations,body=player.model.scene) {
  const rigs=[holdDevice(hands,animations)];
  if(body) rigs.push(holdDevice(body));
  let active;
  function cancel() {
    if(!active) return;
    const {slot}=active;
    active.gesture.restore();
    if(active.kind==='laser' && !active.triggered) useSkill(player,'X');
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
    if(!active.gesture.lowering) {
      active.gesture.retract();
      active.release=true;
    } else cancel();
  }
  function update(dt,yaw,pitch) {
    if(!active) return;
    const {gesture,key,kind}=active;
    if(player.kit.cocoon || !player.kit.channel && ((!active.launch && player.kit.suppressed) || player.kit.stun)) {cancel();return;}
    if(active.map) pruneTargets(player,active.targets);
    if(active.time && !gesture.spent && (active.time-=dt)<=0) {
      cancel();notify('Đã hết thời gian bắn laser');return;
    }
    const lowering=gesture.lowering;
    const playing=gesture.advance(dt,()=>{
      const target=active.map?active.targets:active.target;
      if(active.triggered || skills.cast(player,key,yaw,pitch,match?.buying,target)) return true;
      active.release=false;
      const wallHint=`Ngắm tường trong ${placementRange} m`;
      notify(kind==='atomizer'?wallHint+', cao tối đa 2,8 m':kind==='camera'?wallHint+', cao tối đa 2,75 m':
        kind==='interceptor'||kind==='gate'?skills.preview(player,kind,yaw,pitch,match?.buying).reason??'Không thể đặt ở đây':kind==='rift'?wallHint:kind==='sensor'?`Ngắm bề mặt trong ${placementRange} m`:
        kind==='tether'?`Đứng trên mặt đất và ngắm đồng đội trong ${placementRange} m`:'Không thể đặt ở đây');
      return false;
    },true);
    if(!playing) {
      // Redraw only when the operator is back in the first-person view.
      if(kind==='drone' && player.remote) return;
      cancel();return;
    }
    if(gesture.lowering) return;
    if(lowering) putAway();
    const pose=gesture.sample();
    for(const rig of rigs) rig(kind,player.team,dt,pose,active.model);
  }
  // A carried PvE item shares the grenade pose and holster clock, but consumes
  // its own stock only when the throw actually leaves the player's hand.
  function equipThrowable(model,launch){
    if(active?.time||active?.release||player.remote||player.kit.channel||player.kit.stun||handsBusy(player))return false;
    if(active?.launch){retract();return true;}
    cancel();
    active={kind:'grenade',slot:player.motion.slot,gesture:castMotion('grenade',player),model,launch};
    return true;
  }
  function press(key,yaw,pitch,keys) {
    if(player.kit.cocoon) return;
    const k=player.kit,kind=kindOf(player,key);
    if(k.channel || handsBusy(player)) return;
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
    if(kind==='gate' && live) {notify('Cổng Từ đã được đặt');return;}
    if(kind==='interceptor' && live) {
      if(!skills.cast(player,key,yaw,pitch,match?.buying))
        notify(match?.buying?'Chờ rào mở':live.disabled?'Thiết bị bị ngắt mạch':live.activateAt!=null?'Đang đánh chặn':'Đang chuẩn bị thiết bị');
      return;
    }
    if(match?.buying && live && (kind==='camera'||kind==='perfume')) {
      notify('Chờ rào mở để kích hoạt');return;
    }
    if((kind==='anchor'||kind==='perfume') && live) {skills.cast(player,key,yaw,pitch,match?.buying);return;}
    if(kind==='footdisc' && live) {skills.cast(player,key,yaw,pitch,match?.buying);return;}
    if(kind==='camera' && live) {
      if(live.disabled) notify('Thiết bị bị ngắt mạch');
      else watchCamera(player,live);
      return;
    }
    if(kind==='satchel' && live) {
      if(satchelReady(live) && !match?.buying) skills.burst(live);
      else notify(match?.buying?'Chờ rào mở':'Đợi túi bám đủ 0,5 giây');
      return;
    }
    if(!k[key] || (key==='X' && k.X<full(player))) {
      notify(k.refills?.[key]?.length?'Hồi sau '+Math.ceil(k.refills[key][0])+' giây':key==='X'?'Cần '+full(player)+' điểm chiêu cuối':key==='E'?'Kỹ năng chưa hồi':keyLabel('KeyB')+' · Mua '+agents[player.hero][key].name);
      return;
    }
    if(match?.buying && !canUseDuringBuy(kind)) {
      notify('Chờ rào mở để dùng kỹ năng này');return;
    }
    if(!usesDevice(kind)) {
      skills.cast(player,key,yaw,pitch,match?.buying,kind==='dash'?keys:null);return;
    }
    active={key,kind,slot:player.motion.slot,map:kind==='coldSmoke'||kind==='smoke'||kind==='barrage',x:0,y:0,targets:[],time:kind==='laser'?laserTime:0};
    skills.equipCue?.(player,kind);
    active.gesture=castMotion(kind,player);
    if(active.map) visual.beginMap(active);
  }
  function release(target=null) {
    active.target=target;
    active.gesture.commit(active.triggered===true);
    active.release=true;
  }
  function invalidPoint(message) {
    skills.rejectPlacement(player);
    notify(message);
  }
  function click(e,yaw,pitch) {
    if(player.kit.cocoon || !active || active.release || (!active.launch && player.kit.suppressed) || player.kit.stun) return;
    const {map,targets,key}=active;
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
      release();
    } else if((active.kind==='cyclone'||active.kind==='mistJet'||active.kind==='aftershock'||active.kind==='surge'||active.kind==='optic'||active.kind==='laser') && e.button===0) {
      // Start the channel at the click, even during the draw.
      if(skills.cast(player,key,yaw,pitch,match?.buying)) {
        active.triggered=true;
        release();
      }
    } else if(active.gesture.tossing) {
      if(e.button===2 && active.kind==='prism') {active.bounce=!active.bounce;return;}
      if(e.button===2 && (active.launch || ['magnet','disarm','pressure','footdisc'].includes(active.kind))) {retract();return;}
      const short=e.button===2;
      const target=active.kind==='prism'?{bounce:active.bounce}:null;
      // Resolve aim, charge and launch together, before another mousemove
      // or simulation tick can change the direction or spend a second use.
      if(!(active.launch?active.launch(yaw,pitch):skills.cast(player,key,yaw,pitch,match?.buying,target,short))) {
        notify('Không thể dùng kỹ năng ở đây');
        return;
      }
      active.gesture.launched(short);
      active.release=true;
    } else if(active.kind==='wall') {
      active.wallYaw??=yaw;
      if(e.button===0) release({wallYaw:active.wallYaw});
    } else if(active.kind==='tether') {
      release(e.button===2?player:null);
    } else if(e.button===2) {
      if(!active.time) retract();
    } else release();
  }
  function turn(dx,dy,e) {
    if(active?.kind==='wall' && !active.release && (e?.buttons & 2)) {
      active.wallYaw=(active.wallYaw??player.lookYaw??0)-dx*.006;
      return true;
    }
    const o=player.remote;
    if(active?.map) {visual.cursor(active,dx,dy,e);return true;}
    if(!o) return false;
    if(o.kit?.suppressed) return true;
    const speed=o.kit?.stun ? .0015 : .003;
    o.yaw-=dx*speed;
    if(o.kind==='camera') o.yaw=MathUtils.clamp(o.yaw,o.base-Math.PI/4,o.base+Math.PI/4);
    o.pitch=MathUtils.clamp(o.pitch-dy*speed,-1.15,.87);
    return true;
  }
  function changeArena(nextArena,nextSkills) {
    cancel();arena=nextArena;skills=nextSkills;
  }
  return {press,equipThrowable,cancel,click,turn,update,changeArena,get active(){return active;}};
}

// Bots spend the same charges and use only their own sight or squad contacts.
export function botCast(p,skills,target,clue,dt,tactical=false,context) {
  const k=p.kit;
  if(k.cocoon || handsBusy(p) || k.channel || k.suppressed || k.pulling) return;
  if(k.tether && p.hp<44 && skills.pull(p)) return;
  if(p.remote) {
    const o=p.remote;
    const speed=o.kit?.stun ? .5 : 1;
    if(o.kind==='camera') {
      if(o.kit?.suppressed) return;
      o.pan=(o.pan??o.age*2)+dt*2*speed;
      o.yaw=o.base+Math.sin(o.pan)*Math.PI/4;
      if(target || (o.scan-=dt)<=0) p.remote=null;
      return;
    }
    if(target) {skills.remove(o);return;}
    return pilotDrone(p,skills,dt,context);
  }
  if(p.hero==='Warden') return wardenDecision(p,skills,{target,clue,dt});
  if(k.wait>0) return;
  // Avoid exposing the hands at point-blank range. Instant defensive
  // actions and a ready ultimate are still available.
  const skill=p.mastery??.5;
  const goal=target||clue;
  const yaw=goal?Math.atan2(p.x-goal.x,p.z-goal.z):p.group.rotation.y;
  const d=goal?distance(p,goal):Infinity;
  const canThrow=d<=throwRange*metre;
  // Aim level on flat ground so a bot can use the full advertised range.
  const dy=(goal?.ground||0)+(goal?.height||0)-(p.ground||0)-(p.height||0)
    +.44*((p.duck||0)-(goal?.duck||0));
  const range=Math.hypot(d,dy);
  const floorPitch=Math.atan2(dy-throwHeight+.44*(goal?.duck||0),d);
  const use=(key,pitch=-.25,lead=false)=>{
    if(skill>.62 && target && d<5 && key!=='X' && usesDevice(kindOf(p,key))) return false;
    // Lead moving targets with thrown utility using the bot's own sight track.
    const track=target && p.brain?.tracks.get(target.slot);
    let angle=yaw;
    if(lead && p.mastery>.35 && track?.kind==='sight') {
      const t=Math.min(.42,d/22)*skill;
      angle=Math.atan2(p.x-goal.x-t*track.vx,p.z-goal.z-t*track.vz);
    }
    return skills.cast(p,key,angle,pitch,false,goal);
  };
  const throwAt=key=>use(key,floorPitch,true);
  if(target && k.X===full(p)) {
    const pitch=p.hero==='Scout'?Math.atan2(dy,d):-.4;
    const inReach=()=>{
      if(p.hero==='Miro') {
        const {valid,at,radius}=skills.preview(p,'lock',yaw,pitch);
        return valid && Math.hypot(distance(at,target),at.y-(target.ground||0)-(target.height||0))<=radius;
      }
      if(p.hero==='Vitra') return range<=optics.range*metre;
      if(p.hero==='Coda') return d<=aftershock.range && Math.abs(dy)<=aftershock.height;
      if(p.hero==='Speare') return d<=20*metre;
      if(p.hero==='Scout') return range<=beams.laser.range*metre;
      return true;
    };
    if(p.hero==='Suture'?castCocoon(p,skills,target,context):inReach() && use('X',pitch)) {k.wait=2;return;}
  }
  if(p.hero==='Suture' && skills.keepGun) return;
  if(p.hero==='Vitra') {
    const back=skills.owned(p,'anchor');
    if(back && p.hp<48 && distance(p,back)>2*metre) use('E');
    else if(target && k.Q) use('Q');
    else if(!back && k.E && goal && !target) use('E');
    else if(k.C && d>5*metre && canThrow) throwAt('C');
  } else if(p.hero==='Coda') {
    // A far contact can still be heard from a nearby floor mount.
    const pitch=Math.min(floorPitch,-Math.asin(Math.min(1,(1.64+(p.height||0)-.44*(p.duck||0))/sensor.castRange)));
    const mount=k.E && goal && d<=sensor.castRange+sensor.range && skills.preview(p,'sensor',yaw,pitch);
    const placed=mount?.valid && distance(mount.at,goal)<=sensor.range && use('E',pitch);
    if(!placed && k.C && goal && canThrow) throwAt('C');
    else if(!placed && k.Q && !target && !skills.owned(p,'footdisc')) use('Q');
  } else if(p.hero==='Amore') {
    const device=skills.owned(p,'perfume');
    if(target && k.Q) use('Q');
    else if(device && goal && distance(device,goal)<6) use('E');
    else if(k.E && goal && d<10) use('E',floorPitch);
    else if(k.C && !target) {
      for(const offset of [2.8,-2.8,1.9,-1.9]) {
        if(skills.preview(p,'atomizer',yaw+offset,.06).valid && skills.cast(p,'C',yaw+offset,.06)) break;
      }
    }
  } else if(p.hero==='Speare') {
    if(target && k.Q && d>6*metre && canThrow) throwAt('Q');
    else if(clue && !target && k.C && d>5 && canThrow) throwAt('C');
    else if(target && k.E && d>10 && d<18 && p.hp>45) use('E');
  } else if(p.hero==='Bruma') {
    if(target && k.Q && range<=12*metre) use('Q',Math.atan2(dy,d));
    else if(goal && k.C && d>4*metre && canThrow) throwAt('C');
    else if(!tactical && !target && clue && k.E && d<=bastionRange*metre && !skills.owned(p,'smoke')) use('E');
  } else if(p.hero==='Dune') {
    const wall=skills.owned(p,'sandwall');
    if(wall?.moving && (wall.age>2.5 || (goal && distance(wall,goal)<3))) skills.stopWall(p);
    if(goal && k.C && d>5 && canThrow && !skills.owned(p,'quicksand')) throwAt('C');
    else if(goal && k.Q && d>8) use('Q');
    else if(!tactical && goal && k.E && d>6 && canThrow && !skills.owned(p,'smoke')) use('E',floorPitch);
  } else if(p.hero==='Suture') {
    if(goal && k.Q && range<=beams.warp.range*metre) use('Q',Math.atan2(dy,d));
    else if(k.E && goal && d>6) skills.cast(p,'E',yaw,0,false,p);
    else if(!target && k.C) use('C',0);
  } else if(p.hero==='Myth') {
    if(target && k.Q) use('Q');
    else if(target && d>5 && canThrow && k.C) throwAt('C');
    else if(k.E && target && d<11) use('E');
  } else if(p.hero==='Scout') {
    const satchel=skills.owned(p,'satchel');
    if(!tactical && satchel && target && satchelReady(satchel) && distance(target,satchel)<satchel.radius &&
        !context?.roster?.some(q=>q.hp && q.team===p.team && distance(q,satchel)<satchel.radius)) skills.burst(satchel);
    else if(target && d>6 && canThrow && k.Q) throwAt('Q');
    else if(!tactical && !target && clue && k.C && d>5) {
      if(context?.map && context.roster) launchDrone(p,skills,context.map,clue,null,context.roster);
      else use('C',0);
    }
    else if(!target && k.E) use('E',-.65);
  } else if(p.hero==='Bastion') {
    if(target && k.Q) use('Q');
    else if(!tactical && !target && clue && d<=bastionRange*metre && k.E) use('E');
    else if(target && p.hp<50 && k.C) use('C',-.55);
  } else {
    if(target && k.C && d>4 && canThrow) throwAt('C');
    else if(!target && k.Q) use('Q',-.55);
    else if(!target && k.E) use('E',.08);
    else if(!target && !clue) {
      const camera=skills.owned(p,'camera');
      if(camera && !camera.disabled && camera.age>(camera.nextScan||4)) {
        camera.scan=1.4;camera.nextScan=camera.age+9;
        watchCamera(p,camera);
      }
    }
  }
  k.wait=2.05-1.7*skill;
}
