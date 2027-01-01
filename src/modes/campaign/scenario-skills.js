import {acidAt,travelTime} from './infected-acid.js';
import {concealed} from './scenario-hunters.js';
// PvE shares the standard casting, projectile, cover and device simulation.
import {agents,keys,full,startKit} from '../../agents/agents.js';
import {createSkills,kindOf,satchelReady} from '../../agents/skills.js';
import {Box3,Vector3} from '../../../vendor/three.module.min.js';
import {distance} from '../../maps/arena.js';
import {wardenSpec} from '../../agents/warden/warden-devices.js';
import {handsBusy} from '../../agents/hand-actions.js';
import {usesDevice,castMotion} from '../../agents/cast-motion.js';
import {metre} from '../../effects/sand.js';
import {advanceJump} from '../../core/movement.js';

const changes={
  Scout:{C:'Lái drone bằng WASD để đánh dấu zombie ở phía trước. Bấm lại C để thoát.'},
  Coda:{Q:'Đĩa bước chân dụ zombie chạy theo âm thanh. Kích hoạt lại để dừng.',C:'Xung ngắt đòn đặc biệt và áp chế zombie trong vùng trong 4 giây. Vật chắn chặn xung.'},
  Warden:{Q:'Đặt rồi tái kích hoạt để bắn hạ tối đa 3 quả axit của Spitter trong 8 giây.',X:'Sau 6 giây, quét 12,5 m. Khóa đòn tấn công của zombie trong 8 giây và làm lộ chúng trong 2 giây.'},
  Suture:{X:'Bắn tia tối đa 25 m, giam một zombie trong 7 giây. Nếu trúng địa hình, kén bắt zombie gần tâm nhất trong bán kính 2,5 m, kể cả sau tường.'},
  Amore:{E:'Đặt máy rồi tái kích hoạt để phun khói. Zombie mất dấu con mồi và đánh chậm hơn.',X:'Cả đội chỉ bị Cận Thị khi ở trong vùng hương. Zombie bị Cận Thị và Hoang Tưởng, có thể tấn công lẫn nhau.'},
  Miro:{E:'Gắn camera lên tường, bấm E để quan sát và đánh dấu zombie trong tầm nhìn.',X:'Đặt thiết bị phát xung làm chậm di chuyển và tốc độ tấn công của zombie.'},
  Vitra:{Q:'Khiên chặn hiệu ứng bất lợi đầu tiên, kể cả một lần trúng axit.'}
};
export function scenarioDescription(hero,key){
  const a=agents[hero][key];
  const cost=key==='X'?a.max+' điểm':a.max+' lượt';
  return '<div class="skillCopy"><b>'+a.name+' · '+cost+'</b><p>'+(changes[hero]?.[key]??a.text)+'</p></div>';
}
export function equipWave(p,refillSeconds=20){
  const points=p.kit.X??3;
  startKit(p,true,false);
  const k=p.kit;
  for(const key of keys)k[key]=key==='X'?points:agents[p.hero][key].max;
  k.refillSeconds=refillSeconds;k.refills={Q:[],C:[],E:[]};k.wait=.4+p.slot*.45;
  p.remote=null;p.lookYaw=0;p.lookPitch=0;p.casting=0;
}
const face=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
export function squadSkills(s,units,layout,event,hit){
  const {arena,me,party}=s;
  const walls=arena.boxes.map(b=>new Box3(new Vector3(b.left,b.base,b.near),new Vector3(b.right,b.height,b.far)));
  // Perimeter warehouses also accept wall-mounted equipment.
  const [w,d]=layout.bounds,wallHeight=layout.roof?.[5]??6.4;
  for(const sign of [-1,1]){
    const x=w*sign,z=d*sign;
    walls.push(new Box3(new Vector3(Math.min(x,x+sign),0,-d),new Vector3(Math.max(x,x+sign),wallHeight,d)),
      new Box3(new Vector3(-w,0,Math.min(z,z+sign)),new Vector3(w,wallHeight,Math.max(z,z+sign))));
  }
  const speak=(p,key)=>event('skillVoice',p,key);
  const skills=createSkills({roster:units,arena,layout,walls,onAbility:s.perks.signal,
    damage(q,p,value){if(q.team===1)hit(q,p,value);},
    onDetect:speak,onFollowUp:speak,
    onInvalidPlacement(p){if(p===me)speak(p,'invalid');},
    onCast(p,key,voiceKey){
      if(p!==me){p.casting=.48;p.fireIn=Math.max(p.fireIn,.48);}
      event('skill',p,key);
      speak(p,voiceKey);
    },
    sound:(name,o,id)=>event('sound',name,o,id),
    fx:(kind,o,r)=>event('effect',kind,o,r),
    alert:(team,msg)=>{if(!team)event('notice',msg);}
  });
  function cancelBot(p){
    if(!p.action)return;
    p.action.gesture.restore();
    p.pose?.(null);
    p.motion?.equip(1,true);
    p.action=null;
  }
  function equipBot(p,key,yaw,pitch,at){
    const kind=kindOf(p,key);
    if(!usesDevice(kind)||(['interceptor','perfume','anchor'].includes(kind)&&skills.owned(p,kind)))
      return skills.cast(p,key,yaw,pitch,false,at);
    if(!p.kit[key])return false;
    const gesture=castMotion(kind,p.motion?p:null);
    gesture.commit();
    skills.equipCue(p,kind);
    p.action={gesture,key,kind,yaw,pitch,at:at===p?p:at&&{x:at.x,z:at.z}};
    return true;
  }
  function equipGrenade(p,{at,yaw,pitch},launch){
    const gesture=castMotion('grenade',p.motion?p:null);
    gesture.commit();
    p.action={gesture,kind:'grenade',grenadeAt:at,yaw,pitch,launch};
    p.kit.wait=1.2;
  }
  function stepBot(p,dt){
    const {gesture,key,kind,yaw,pitch,at,launch}=p.action;
    const lowering=gesture.lowering;
    p.yaw=yaw-Math.PI;
    if(p.kit.stun||p.kit.suppressed||!gesture.advance(dt,launch||(()=>skills.cast(p,key,yaw,pitch,false,at)))){
      cancelBot(p);return;
    }
    if(gesture.lowering||!p.motion)return;
    if(lowering){p.motion.reset();p.motion.onEquip(2);}
    p.pose(kind,p.team,dt,gesture.sample(),launch?p.grenadeModel:null);
  }
  function useBot(p,target,dt){
    if(p.action)return;
    const k=p.kit;
    if(p.remote){
      const o=p.remote;
      if(o.kind==='drone')skills.drive(o,dt,0,-1);
      if(o.kind==='camera'){
        o.yaw=o.base+Math.sin(o.age*2)*Math.PI/4;
        if(target||o.age>=o.stopScan||o.disabled)p.remote=null;
        return;
      }
      if(target&&distance(p,target)<6||o.age>3){
        if(o.kind==='drone')skills.remove(o);
        p.remote=null;
      }
      return;
    }
    if(k.wait>0||p.loading||p.casting||handsBusy(p)||k.channel||k.dash||k.pulling||k.stun||k.flash||k.suppressed)return;
    const goal=target||s.mobs.find(z=>z.hp&&!concealed(z)&&z.kit.reveal)||{x:0,z:-15};
    const yaw=face(p,goal),d=distance(p,goal),down=-Math.atan2(1.6,Math.max(1,d));
    const use=(key,pitch=down,at=goal,a=yaw)=>equipBot(p,key,a,pitch,at);
    const owned=kind=>skills.owned(p,kind);
    k.wait=.65;
    if(k.tether&&p.hp<40&&skills.pull(p))return;
    if(target&&(p.hero!=='Suture'||d<=25*metre&&!target.kit.cocoon)&&k.X>=full(p)&&!k.boost&&(target.type===s.stage.boss||s.mobs.filter(z=>z.hp).length>=3)){
      if(use('X',p.hero==='Warden'?down: p.hero==='Miro'?-.58:p.hero==='Suture'?Math.atan2((target.ground||0)-(p.ground||0)-.55,d):0)){k.wait=1.75;return;}
    }
    if(p.hero==='Warden'&&owned('interceptor')&&s.mobs.some(z=>z.hp&&z.type==='spitter')&&use('Q'))return;
    // Review the camera in safe intervals instead of leaving Miro's E unused.
    const camera=p.hero==='Miro'&&!target&&owned('camera');
    if(camera&&!camera.disabled&&camera.age>=(camera.nextScan??.5)){
      camera.stopScan=camera.age+1.5;camera.nextScan=camera.age+9;
      p.remote=camera;return;
    }
    const satchel=owned('satchel');
    if(satchel&&target&&satchelReady(satchel)&&distance(target,satchel)<4&&!party.some(q=>q.hp&&distance(q,satchel)<4.5)){
      skills.burst(satchel);return;
    }
    if(p.hero==='Vitra'&&owned('anchor')&&p.hp<44&&use('E'))return;
    if(p.hero==='Amore'&&owned('perfume')&&target&&d>6&&use('E'))return;
    // Scout and setup during quiet intervals, keep the gun up at melee range.
    const plan={
      Scout:target?['Q']:['E','C'],Bastion:target?(p.hp<65?['Q','C']:['Q','E']):[],
      Myth:target?(d<5?['E','Q']:['Q','C']):[],Miro:target?['C']:['Q','E'],
      Suture:target?['Q']:['C','E'],Speare:target?(d<4?['E']:['Q','C']):[],
      Bruma:target?['C','Q','E']:[],Dune:target?['C','Q','E']:[],
      Amore:target?['Q']:['C','E'],Vitra:target?['Q','C']:['E'],
      Coda:target?['C','Q']:['E'],Warden:target?['C']:['E','Q']
    }[p.hero];
    for(const key of plan){
      const kind=kindOf(p,key);
      if(!k[key]||owned(kind))continue;
      if(['camera','gate','rift','atomizer'].includes(kind)){
        for(const off of [0,.65,-.65,1.57,-1.57,Math.PI]){
          if(skills.preview(p,kind,yaw+off,-.05).valid&&use(key,-.05,null,yaw+off))return;
        }
      }else if(kind==='tether'){if(use(key,0,p))return;}
      else if(kind==='dash'){if(use(key,0,null,yaw+Math.PI))return;}
      else if(['trap','alarm','wall','sensor','perfume','interceptor'].includes(kind)){
        if(use(key,-.55))return;
      }else if(['jump','armor','reflect','haste','calm','anchor','drone','mistJet','warp','footdisc','sandwall'].includes(kind)){
        if(use(key,0))return;
      }else if(d>4&&d<18&&use(key))return;
    }
  }
  function advance(dt){
    for(const p of units){
      if(!p.hp)continue;
      if(p.team===0&&p.action)stepBot(p,dt);
      if(p!==me){p.lookYaw=p.yaw+Math.PI;if(p.action?.name!=='Leap')advanceJump(p,dt);}
      if(p.team&&p.travel>0&&((p.stride=(p.stride||0)+p.travel)>1.5)){
        skills.listen('step',p);p.stride=0;
      }
    }
    skills.tick(dt,false);
    for(const w of skills.blasts)if(w.kind==='interrupter'){
      for(const z of s.mobs)if(z.hp&&distance(z,w)<w.radius*Math.min(1,w.age/w.sweep)&&arena.open(w,z)){
        z.kit.suppressed=4;s.perks.signal('control',w,z);
      }
    }
    for(const p of party)if(p.remote&&p.hp){
      const o=p.remote;
      for(const z of s.mobs)if(z.hp&&distance(z,o)<19&&Math.cos(face(o,z)-o.yaw)>.7&&arena.open(o,z)&&!skills.blocked(o,z,o)){
        z.kit.reveal=Math.max(2,z.kit.reveal);s.perks.signal('detect',o,z);
      }
    }
  }
  function intercept(a){
    if(a.contact||a.age>=travelTime)return false;
    const at=a.point?.clone()??acidAt(a,a.age);
    if(skills.separated({x:a.sx,z:a.sz},at))return true;
    const {Q}=wardenSpec;
    for(const o of skills.objects){
      if(o.kind!=='interceptor'||o.activateAt==null||o.disabled||!o.owner.hp||o.hits.length>=Q.capacity||
        o.age-o.activateAt>=Q.duration||o.age-(o.hits.at(-1)?.at??-1)<Q.interval||!skills.canIntercept(o,at))continue;
      o.hits.push({at:o.age,to:at.sub(o).divideScalar(metre)});
      if(o.hits.length===1){speak(o.owner,'q-first-intercept');s.perks.signal('device',o);}
      event('sound','wd-zap',o);return true;
    }
    return false;
  }
  return Object.assign(skills,{useBot,equipGrenade,advance,intercept,cancelBot,hasSurface:box=>walls.includes(box)});
}
