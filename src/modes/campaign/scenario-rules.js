import {restoreCampaign,stageState,restoreParty} from './scenario-checkpoint.js';
import {reinforcements} from './scenario-spawns.js';
import {spit,advanceAcid,inAcid} from './infected-acid.js';
import {hiveMission,finaleSeconds} from './hivemind-mission.js';
import {boarding,filmDuration} from './station-boarding.js';
// The campaign simulation deliberately has no renderer, profile or ranked-economy state.
import {createArena,distance} from '../../maps/arena.js';
import {dockPlans,spawners} from './dock-layout.js';
import {greenhouseMission,descentSeconds} from './greenhouse-mission.js';
import {stationMission} from './station-mission.js';
import {stationPlans,stationGates} from './station-layout.js';
import {dockMission} from './dock-mission.js';
import {cardDraft} from './scenario-cards.js';
import {wavePerks} from './scenario-perks.js';
import {squadSkills,equipWave} from './scenario-skills.js';
import {reflected} from '../../agents/vitra/vitra.js';
import {handsBusy} from '../../agents/hand-actions.js';
import {agents,startKit,pointFor,full,pace,rate} from '../../agents/agents.js';
import {guns,freshGun,purchase,applyDamage,magazineSize} from '../../weapons/loadout.js';

import {jump,gait,movementSpeed,moveAgent} from '../../core/movement.js';
import {combatLane} from './scenario-tactics.js';
import {hunter,concealed,scan,threatened,huntMotion} from './scenario-hunters.js';
import {stages,types,attacks,tracks,uv,hivePhases,findDifficulty,wavePlan} from './scenario-stages.js';
export {stages,layout,gates,waves,types} from './scenario-stages.js';
import {shotDelay} from '../../weapons/inventory.js';
import {strikes,knifeDamage,chamberTime,weaponClip,actionRate} from '../../agents/hand-motion.js';
import {shopItems,levels,upgrade,equipBots,supplyLimit,trait,hasTrait,pistolScale} from './scenario-kit.js';
import {ammunition} from './scenario-ammo.js';
export {shopItems};
const clamp=(x,a,b)=>Math.min(b,Math.max(x,a));
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const decay=(v,dt)=>Math.max(0,v-dt);
const spawn=(hero,slot,layout)=>({
  hero,slot,team:0,upgrades:levels(),planStep:0,med:1,grenade:0,cash:900,armorTier:null,spent:0,hp:100,maxHP:100,armor:0,kills:0,regularKills:0,damage:0,saves:0,duck:0,duckTime:0,height:0,rise:0,ground:0,
  x:layout.spawns[slot][0],z:layout.spawns[slot][1],yaw:Math.PI,kit:{},cooldown:0,bolt:0,
  guns:{1:freshGun('mp5'),2:freshGun('usp')},revive:0,guard:0,fireIn:.4,burst:0,loading:0,life:0,travel:0
});
export function scenario(hero='Scout',event=()=>{},random=Math.random,lineup=null,stage=stages[0],difficultyId='normal',singleStage=false,resume=null){
  const difficulty=findDifficulty(difficultyId)??findDifficulty('normal');
  let {layout,gates,waves}=stage;
  let plans=waves.map(w=>wavePlan(w,difficulty));
  const base=['Scout','Bastion','Myth','Miro'];
  const party=(lineup??[hero,...base.filter(k=>agents[k].role!==agents[hero].role)]).map((id,i)=>spawn(id,i,layout));
  const me=party[0],bots=party.slice(1),units=[...party];
  let arena=createArena(layout,units);
  const s={me,party,bots,stage,arena,difficulty,campaignStart:singleStage?0:stage.id,get destination(){return singleStage?undefined:stages[stage.id];},rail:null,uv:null,collapse:0,mobs:[],pools:[],phase:'shop',wave:0,time:0,clock:0,get cash(){return me.cash;},
    get extractionTime(){
      if(s.stage.id===4&&s.cleared===waves.length)return finaleSeconds;
      if(s.stage.id===3&&s.cleared===waves.length)return descentSeconds;
      return s.station?.boarding&&s.station.done?filmDuration:s.dock?.arrived&&s.dock.done?13:0;
    },
    get layout(){return layout;},dock:null,station:null,garden:null,nest:null,get objective(){return s.dock??s.station??s.garden??s.nest;},get wavePlan(){return plans[s.wave];},intermission:0,
    get damage(){return me.upgrades.damage;},get health(){return me.upgrades.health;},get med(){return me.med;},get grenade(){return me.grenade;},receipts:{},cleared:0,remaining:0,kills:0,railKills:0,interact:false};
  for(const p of party)equipWave(p,difficulty.refill);
  // Standalone practice supplies a modest loadout in lieu of the port's rewards.
  if(stage.id>1&&!resume){
    for(const p of party){
      p.cash=5000+2000*(stage.id-2);
      upgrade(p,'health',stage.id-1);upgrade(p,'damage',stage.id-1);
    }
  }
  const draft=cardDraft(s,stages,random);
  s.offerCards=()=>{
    if(s.phase==='shop'&&!s.time&&!s.wave&&!me.cards.length)s.phase='cards';
    return draft.offer();
  };
  s.pickOpeningCard=choice=>{
    if(s.phase!=='cards'||!draft.commit(choice))return false;
    s.phase='shop';
    s.entry=stageState(s);
    return true;
  };
  const perks=s.perks=wavePerks(s,hit,event,random);
  let skills=s.skills=squadSkills(s,units,layout,event,hit);
  const ammo=ammunition(s,event,hit);
  function nextStage(choice){
    const next=s.destination;
    if(s.phase!=='won'||!next||!draft.commit(choice))return false;
    stage=s.stage=next;s.dock=s.station=s.garden=null;
    ({layout,gates,waves}=stage);
    plans=waves.map(w=>wavePlan(w,difficulty));
    arena=s.arena=createArena(layout,units);
    skills=s.skills=squadSkills(s,units,layout,event,hit);
    Object.assign(s,{phase:'shop',cleared:0,wave:0,clock:0});
    for(const p of party){
      p.cash+=stage.entryBonus;
      const [x,z]=layout.spawns[p.slot];
      Object.assign(p,{x,z,height:0,rise:0,duck:0,revive:0,guard:0,reviver:null,goal:null,via:null,focus:null});
      p.kit.X=Math.min(full(p),p.kit.X+2);
      equipWave(p,difficulty.refill);
    }
    resetShop();
    s.entry=stageState(s);
    return true;
  }
  let spawns,serial=0,nextSurge=0;
  const limit=id=>supplyLimit(me,id);
  // Purchases are limited by carried inventory. Only refunds use this shop's receipts.
  const count=id=>shopItems[id]?.prices?me.upgrades[id]:me[id];
  function price(id,level=count(id)){
    if(level>=limit(id))return 0;
    const item=shopItems[id];
    return item?.prices?.[level]??item?.price??0;
  }
  function refundPrice(id){
    return s.phase==='shop'&&s.receipts[id]?price(id,count(id)-1):0;
  }
  function buy(id){
    if(s.phase!=='shop')return false;
    const item=shopItems[id];
    if(!item){
      const slot=guns[id]?.slot,prior=me.guns[slot];
      if(!purchase(me,id))return false;
      if(slot)carried[slot]=prior;
    }else{
      const cost=price(id);
      if(!cost||cost>me.cash)return false;
      if(item.prices)upgrade(me,id);else me[id]++;
      s.receipts[id]=(s.receipts[id]||0)+1;
      me.cash-=cost;
    }
    return true;
  }
  const carried={};
  function refund(id){
    const paid=refundPrice(id);
    if(!paid)return false;
    s.receipts[id]--;me.cash+=paid;
    if(shopItems[id].prices)upgrade(me,id,-1);else me[id]--;
    return true;
  }
  function restoreGun(slot){
    if(slot)me.guns[slot]=carried[slot];
  }
  function resetShop(){
    me.gunReceipts={};me.vestReceipt=null;me.armorBought=false;
    Object.assign(carried,me.guns);
    // Survivors keep their actual HP, including during transfers. Only downed
    // squadmates return, with the same HP as an in-wave revive.
    for(const p of party)if(!p.hp)p.hp=Math.ceil(p.maxHP/2);
    s.receipts={};equipBots(s);
  }
  function advanceShop(){
    s.wave++;
    for(const p of party){
      p.cash+=stage.waveBonus;
      p.revive=0;p.kit.X=Math.min(full(p),p.kit.X+2);
    }
    resetShop();
  }
  if(resume)restoreCampaign(s,resume);
  if(resume?.defeated)s.phase='lost';
  else if(s.cleared===waves.length)s.phase='won';
  else if(resume?.cleared)advanceShop();
  else resetShop();
  // Older saves have no entry data. Use the earliest available shop once.
  if(resume&&!s.entry&&s.phase==='shop')s.entry=stageState(s);
  function retryStage(){
    if(s.phase!=='lost'||s.settled||!s.entry)return false;
    ({layout,gates}=stage);
    Object.assign(s,{phase:'shop',wave:0,cleared:0,clock:0,remaining:0,sealed:new Set(),
      dock:null,station:null,garden:null,nest:null});
    restoreParty(s,s.entry,(stage.id-1)*4);
    for(const p of party){
      const [x,z]=layout.spawns[p.slot];
      Object.assign(p,{x,z,height:0,rise:0,duck:0,revive:0,guard:0,healAt:0,hinderedUntil:0,downAt:0,
        navAt:0,spent:0,boughtPrimary:false,goal:null,via:null,focus:null});
      equipWave(p,difficulty.refill);
    }
    arena=s.arena=createArena(layout,units);
    skills=s.skills=squadSkills(s,units,layout,event,hit);
    perks.reset();
    resetShop();
    return true;
  }
  function start(){
    if(s.phase!=='shop')return false;
    s.entry??=stageState(s);
    const w=s.wavePlan;s.phase='wave';s.clock=0;s.interact=false;
    if(stage.id<=2){
      const port=stage.id===1;
      gates=(port?spawners:stationGates)[s.wave];
      const plan=(port?dockPlans:stationPlans)[s.wave];
      if(layout!==plan){
        layout=plan;
        arena=s.arena=createArena(layout,units);
        skills=s.skills=squadSkills(s,units,layout,event,hit);
      }
      if(port)s.dock=dockMission(s,event);
      else s.station=stationMission(s,event);
    }
    nextSurge=6;
    if(w.uv)s.uv={index:s.wave%2,progress:0,cooldown:0,active:0,helper:null};
    if(stage.id===4)s.nest=hiveMission(s,event,hurt,inBurst);
    if(stage.id===3)s.garden=greenhouseMission(s,event);
    spawns=reinforcements(s,add);
    for(const p of party){
      equipWave(p,difficulty.refill);
      const [x,z]=(s.garden?.spawns??layout.spawns)[p.slot];
      Object.assign(p,{x,z,guard:0,revive:0,loading:0,fireIn:chamberTime.AKDraw,burst:0,cooldown:0,bolt:0,
        yaw:Math.PI,height:0,rise:0,duck:0,duckTime:0,travel:0,focus:null,strafe:null});
      if(p.slot){
        p.guns[1]=freshGun(stage!==stages[0]||s.wave>=2?(p.slot===2?'ak':'acr'):'mp5');
        if(stage.id>=2)p.armor=Math.max(stage.id>=3?50:25,p.armor);
      }
      p.botSlot=1;p.slash=null;
      p.guns[2].infinite=hasTrait(p,trait.frenzy);
      for(const item of Object.values(p.guns)){
        delete item.spentCase;
        item.ammo=magazineSize(p,guns[item.id]);item.reserve=Infinity;
      }
    }
    perks.reset();
    event('start',s);return true;
  }
  function endDefense(){
    // Expire hazards and active casts before choosing surviving passengers.
    for(const p of bots)skills.cancelBot(p);
    skills.clear();ammo.grenades.length=0;s.pools.length=0;s.rail=null;s.interact=false;
    clearMobs();
  }
  function clearMobs(){
    // Delayed card damage and melee attacks may still reference these targets.
    for(const z of s.mobs){z.hp=0;event('remove',z);}
    s.mobs.length=0;units.length=party.length;
  }
  function beginBoarding(){
    endDefense();
    s.station.boarding=boarding(s);
    event('boarding',s);
  }
  function complete(){
    // Only stage transitions take control from the squad. Regular
    // intermissions still allow five seconds of movement and purchases later.
    if(s.dock?.arrived||s.garden?.arrived||s.wavePlan.final)endDefense();
    s.cleared++;s.intermission=s.extractionTime||5;
    s.pools.length=0;s.rail=null;s.uv=null;
    event('waveComplete',s);
  }
  function finish(win){
    s.intermission=0;
    s.phase=!win?'lost':s.cleared===waves.length?'won':'shop';
    for(const b of bots)skills.cancelBot(b);
    skills.clear();perks.reset();
    ammo.grenades.length=0;s.pools.length=0;s.rail=null;s.uv=null;s.collapse=0;spawns=null;s.interact=false;
    s.garden=s.nest=null;
    s.mobs.length=0;units.length=party.length;
    for(const p of party){p.goal=p.via=p.focus=p.reviver=p.strafe=null;}
    if(s.phase==='shop'){
      event('beforeShop',s);
      advanceShop();
    }
    event('end',s);
  }
  function add({type,gate,brood,lesson}){
    // Don't materialise on a camper or inside another zombie.
    const ids=brood?[gate]:[gate,...gates.slice(0,waves[s.wave].doors).map((_,i)=>i).filter(i=>i!==gate)].filter(i=>!s.sealed?.has(i));
    const door=ids.find(i=>party.every(p=>!p.hp||distance(p,{x:gates[i][0],z:gates[i][1]})>5))??ids[0];
    const [x,z]=lesson&&s.garden?.tutorial?[-9,-2.7]:gates[door],d=types[type];
    const hp=Math.round(d.hp*(type==='hive'?difficulty.hiveHP:difficulty.hp));
    const mob={type,lesson,team:1,id:++serial,x,z,hp,maxHP:hp,height:0,yaw:Math.atan2(-x,-z),
      rage:0,speed:d.speed*difficulty.speed*(.93+random()*.14),action:null,dead:0,special:0,stun:0,recover:.22,flinch:0,travel:0,life:0};
    Object.assign(mob,{slot:mob.id+3,confused:false,lookPitch:0,ground:0,rise:0,duck:0});
    startKit(mob,true,false);
    if(d.cloak){
      mob.uvField=s.uv;
      mob.kit.reveal=s.uv?.active||0;
    }
    units.push(mob);s.mobs.push(mob);arena.separate(mob);
    if(type==='hive'){
      s.nest.boss=mob;mob.phase=0;mob.coreOpen=0;mob.callAt=s.clock+1.5;
      mob.action={name:'Rise',age:0,duration:1.66,impact:Infinity,fired:false};
    }
    event('spawn',mob);
  }
  function melee(z,p,value){
    if(!p.hp||!z.hp)return;
    const assassin=hasTrait(p,trait.assassin);
    hit(z,p,value*(assassin?1.5:1));
    if(assassin&&!z.hp)p.hp=Math.min(p.maxHP,p.hp+5);
  }
  function hit(z,source,value,zone='body',secondary=null,extra=0,side=0){
    if(s.phase!=='wave'||s.collapse||!z.hp||concealed(z)||(!secondary&&source&&!source.hp))return;
    if(zone==='core'&&z.type==='hive')value*=z.coreOpen?2.5:1.65;
    // Secondary hits have fixed values and can finish after their owner falls.
    const scale=secondary?1:(1+.2*(source?.upgrades?.damage||0))*(z.kit.weak?2:1);
    const amount=Math.min(z.hp,Math.round(value*scale+extra));
    z.hp-=amount;if(source)source.damage+=amount;
    if(amount>0&&(!secondary||!z.hp||(secondary==='area'||secondary==='card')&&s.time-(z.wound?.at??-1)>.18)){
      const lateral=source?(source.x-z.x)*Math.cos(z.yaw)-(source.z-z.z)*Math.sin(z.yaw):0;
      z.wound={at:s.time,zone,side:side||Math.sign(lateral)||(z.id%2?1:-1),force:Math.min(1.22,.66+amount/120)};
    }
    if(z.hp&&zone==='core'&&z.type==='hive')s.nest.registerHit(z,amount);
    if(!z.hp){
      s.nest?.fell(z);
      if(z.type==='alpha')s.garden?.fell(z);
      perks.killed(z,source);
      if(source){
        source.kills++;
        // Boss kills award a point without consuming an unfinished group of five.
        if(types[z.type].boss || ++source.regularKills%5===0)pointFor(source,'kill');
      }else s.railKills++;
      s.kills++;s.remaining--;z.dead=1.8;z.action=null;z.height=0;
      for(const p of party)p.cash+=types[z.type].bounty;
      if(z.type==='hive'){
        // No bounties or kill credit for the brood collapsing with the queen.
        s.collapse=1;spawns=null;s.remaining=0;s.pools.length=0;
        for(const add of s.mobs)if(add.hp){add.hp=0;add.action=null;add.dead=1.8;add.height=0;}
        event('collapse',z);
      }
    }else if(zone==='head'&&!types[z.type].boss&&!z.action&&z.flinch===0){
      z.flinch=1.25;z.recover=Math.max(.21,z.recover);event('flinch',z);
    }
    event('hit',z,source,amount,secondary||zone);
  }
  const damageFactor=from=>from?.type==='hive'?difficulty.hiveDamage:difficulty.damage;
  function hurt(p,amount,from){
    if(!p.hp||p.guard>0||s.collapse||s.intermission)return;
    if(from?.r&&reflected(p,'acid'))return;
    p.kit.regen=2.25;
    // Electric rails are environmental. Acid and attacks scale together.
    if(from!==s.rail)amount*=damageFactor(from);
    applyDamage(p,perks.incoming(p,amount*(p.kit.armor?.5:1),from));
    if(!p.hp){
      s.objective?.interrupt?.(p);
      skills.cancelBot(p);skills.onDeath(p);
      p.remote=null;p.kit.boost=false;
      p.height=p.rise=p.revive=0;p.downAt=s.time;p.focus=null;p.slash=null;p.botSlot=1;
    }
    event('hurt',p,from);
  }
  function useSupply(p,id,yaw,pitch,aim){
    if(s.phase!=='wave'||s.collapse||s.extractionTime||s.station?.boarding||!p.hp||!shopItems[id]?.key||!p[id])return false;
    if(id==='med'){
      if(p.hp>=p.maxHP)return false;
      p.hp=Math.min(p.maxHP,p.hp+60);
    }else{
      if(p.remote||p.kit.channel||p.kit.stun||p.kit.dash||handsBusy(p))return false;
      ammo.launch(p,yaw,pitch,aim);
    }
    p[id]--;event('used',id,p);return true;
  }
  function use(id,yaw=me.lookYaw??0,pitch=me.lookPitch??0){
    return useSupply(me,id,yaw,pitch);
  }
  function nearestDown(p){
    return party.filter(q=>!q.hp&&distance(p,q)<2.25&&arena.open(p,q)).sort((a,b)=>distance(p,a)-distance(p,b))[0];
  }
  function travelSpeed(p,dt,keys){
    const speed=keys?gait(p,keys,dt):movementSpeed(p);
    return speed*(1+perks.value(p,'speed'));
  }
  function move(p,dest,speed,dt){
    const dx=dest.x-p.x,dz=dest.z-p.z,d=Math.hypot(dx,dz);
    if(d<.01)return;
    if(p.team&&p.hinderedUntil>s.time)speed*=1-p.hindered;
    const step=speed*dt,x=p.x,z=p.z;
    moveAgent(p,arena,dx,dz,speed,dt,d);
    // Split a queue instead of continually walking into a blocked corner.
    const moved=Math.hypot(p.x-x,p.z-z);
    if(moved<step*.2){
      const dir=(p.id||p.slot)%2?1:-1;
      const available=p.team?step:step-moved;
      moveAgent(p,arena,-dir*dz,dir*dx,speed,dt,Math.min(d,available));
    }
  }
  function route(p,dest,speed,dt){
    if(!p.via||distance(p,p.via)<.11||p.navAt<s.time||dest!==p.goal){
      p.goal=dest;p.via=arena.next(p,dest);p.navAt=s.time+.26;
      if(s.dock?.wave===1&&!p.team)p.via=s.dock.serviceRoute(p,p.via);
    }
    if(p.via)move(p,p.via,speed,dt);
  }
  function restore(p,q,dt){
    if(!q.revive){
      q.fastRescue=!!perks.value(p,'revive');
      if(q.fastRescue)event('cardFx',{kind:'rescue',x:q.x,z:q.z,target:q,owner:p});
    }
    p.yaw=angle(p,q);q.reviver=p;q.revive+=dt*(q.fastRescue?2/1.25:1);
    if(q.revive>=2){
      skills.onRespawn(q);
      q.hp=Math.ceil(q.maxHP*.5);q.guard=2.5;q.revive=0;p.saves++;arena.separate(q);event('save',q,p);
    }
  }
  function onRail(p,pad=0){
    return s.rail&&Math.abs(p.x-s.rail.x)<tracks.half+pad&&Math.abs(p.z)<tracks.length;
  }
  function power(dt){
    if(!waves[s.wave].liveRails)return;
    if(s.clock>=nextSurge){
      const side=((nextSurge-6)/12+s.wave)%2?1:-1;
      s.rail={x:side*tracks.x,age:0,next:tracks.delay,live:false};
      nextSurge+=12;event('warning',s.rail);
    }
    const r=s.rail;if(!r)return;
    r.age+=dt;
    if(r.age>=tracks.delay+tracks.duration){s.rail=null;return;}
    if(r.age<r.next)return;
    if(!r.live){r.live=true;event('power',r);}
    r.next+=.5;
    for(const p of party)if(onRail(p)&&p.height<.24)hurt(p,12,r);
    for(const z of s.mobs)if(z.hp&&onRail(z)&&z.height<.24)hit(z,null,100);
  }
  function inBurst(z,p,pad=0){
    const a=z.action,spec=attacks[a.name];
    return distance(z,p)<=spec.radius+pad&&
      (!spec.halfAngle||Math.cos(angle(z,p)-z.yaw)>=Math.cos(spec.halfAngle))&&arena.open(z,p);
  }
  function bot(p,dt,rescue,down){
    const squad=s.dock?.squad,station=s.station;
    // Recovery must keep ticking while rescuing, on assignment or evading.
    p.casting=decay(p.casting,dt);
    const nest=s.nest;
    const working=nest?.worker===p||s.dock?.wave===1||squad?.mechanic===p||station?.worker===p;
    let item=p.guns[1],gun=guns[item.id];
    if(p.slash){
      const a=p.slash;
      a.age+=dt;
      if(!a.hit&&a.age>=strikes.Slash.impact){
        a.hit=true;
        if(!p.kit.stun&&a.target.hp&&distance(p,a.target)<=strikes.Slash.range&&arena.open(p,a.target)){
          melee(a.target,p,knifeDamage(strikes.Slash,p,a.target,a.target.yaw+Math.PI));
        }
      }
      if(a.age<.43)return;
      p.slash=null;p.botSlot=1;event('weapon',p);
    }
    // Deliberate pauses between bursts are separate from the weapon clock.
    p.fireIn=decay(p.fireIn,dt);
    const ready=!p.action&&!p.remote&&!p.kit.stun&&!p.kit.channel&&!handsBusy(p);
    if(ready&&p.med&&p.hp<=p.maxHP*.62&&p.maxHP-p.hp>=Math.min(60,p.maxHP*.5)&&s.time>=(p.healAt||0)){
      if(useSupply(p,'med'))p.healAt=s.time+3;
    }
    const visible=[];
    let threat=null,cost=Infinity,contact=null,nearby=0,nearest=null,gap=Infinity,close=0;
    for(const z of s.mobs)if(z.hp&&!concealed(z)&&!p.kit.flash&&arena.open(p,z)&&!skills.separated(p,z)&&(!skills.blocked(p,z)||z.kit.reveal||distance(p,z)<2.1)){
      visible.push(z);
      const d=distance(p,z);
      if(d<11)nearby++;
      if(d<8)close++;
      if(d<gap&&!(nest?.bait===p&&z.type==='butcher')){gap=d;nearest=z;}
      if(working&&d<(z.type==='runner'?7:5)&&(!contact||d<distance(p,contact)))contact=z;
      const priority=d-({spitter:4,runner:2,screamer:5,bloater:3,leap:4,stalker:7,alpha:12}[z.type]||0)-(z.target===me?2:0)-(z.action?2:0)
        -(p.focus===z?1.5:0)-(d<2.7&&z.target===p?12:0)
        -(down&&distance(z,down)<4.5?6:0)
        -(me.hp&&z.target===me&&distance(z,me)<5?5:0)
        -(squad?.bonus(p,z,d)||station?.bonus(p,z)||nest?.priority(p,z)||0);
      if(priority<cost){threat=z;cost=priority;}
    }
    const quake=s.mobs.find(z=>z.action?.name==='Quake'&&!z.action.fired&&inBurst(z,p,.25));
    if(quake&&quake.action.impact-quake.action.age<.32&&!p.kit.stun&&!p.remote)jump(p);
    const unsafe=onRail(p,.38);
    const incoming=s.mobs.find(z=>z.action&&!z.action.fired&&threatened(z.action,p,.45));
    const danger=s.pools.find(a=>inAcid(arena,a,p,.55));
    const retreat=nest?.avoid(p)||station?.retreat(p);
    const urgent=gap<4.2||gap<6.2&&(close>=2||p.loading||p.hp<p.maxHP*.4||nearest.type==='runner');
    // Finish a short step before turning back towards an occupied post.
    const pressured=urgent||gap<7&&p.strafe?.retreat&&p.strafe.until>s.time;
    const safe=!rescue&&!unsafe&&!incoming&&!quake&&!danger&&!retreat;
    if(working){
      // Interrupt the task before considering fire, rescue, evasion or a new cast.
      // Close Runners need more reaction distance than ordinary Walkers.
      const quiet=safe&&ready&&nearby<3&&!contact&&!p.loading&&!p.casting&&!p.kit.dash&&!p.kit.pulling;
      if(nest?nest.operate(p,dt,quiet):station?station.operate(p,dt,quiet):s.dock.refuelBot(p,dt,quiet)||squad.mend(p,dt,quiet))return;
      if(contact&&(nest||station||squad.porter===p||squad.mechanic===p))threat=contact;
    }
    const canThrow=ready&&p.grenade&&!p.kit.wait&&!p.loading&&!p.casting&&!p.kit.suppressed&&!p.kit.dash&&!p.kit.pulling;
    if(safe&&!pressured&&canThrow&&visible.length>=2&&s.uv?.helper!==p){
      const plan=ammo.aim(p,visible);
      if(plan)skills.equipGrenade(p,plan,()=>useSupply(p,'grenade',plan.yaw,plan.pitch,plan.at));
    }
    if((!safe||pressured)&&p.remote?.kind==='camera')p.remote=null;
    const onTask=nest?.assigned(p)||s.uv?.helper===p||s.garden?.tutorial||s.garden?.assigned(p);
    const firingWindow=threat&&hunter(threat)&&item.ammo;
    if((safe&&!pressured&&!s.intermission&&!onTask&&!firingWindow)||p.remote)skills.useBot(p,threat,dt);
    if(p.remote||p.kit.channel||p.kit.dash||p.kit.pulling)return;
    const busy=p.action||handsBusy(p);
    const speed=travelSpeed(p,dt);
    if(!threat?.hp)threat=null;
    const evade=s.mobs.find(z=>z.action&&!z.action.fired&&
      ['Cleave','GroundSlam','Rupture'].includes(z.action.name)&&inBurst(z,p,.4))||danger;
    const post=safe&&s.objective?.guard(p);
    const canSave=rescue&&!rescue.hp&&distance(p,rescue)<2.1&&arena.open(p,rescue);
    const saveWindow=!busy&&canSave&&gap>(rescue.revive>0?2.5:close>=2?5:3.8);
    const charging=s.uv?.progress&&distance(p,uv.pads[s.uv.index])<=uv.radius;
    const claiming=s.uv?.helper===p||charging;
    if(unsafe){
      const dir=Math.sign(p.x-s.rail.x)||-Math.sign(p.x);
      move(p,{x:p.x+dir,z:p.z},speed,dt);
    }else if(incoming){
      const a=incoming.action;
      let dir=angle(a,p);
      if(a.name==='Ambush'||a.name==='Charge'){
        const side=(p.x-a.sx)*Math.cos(a.yaw)-(p.z-a.sz)*Math.sin(a.yaw);
        dir=a.yaw+(side<0?-1:1)*Math.PI/2;
      }
      move(p,{x:p.x+Math.sin(dir),z:p.z+Math.cos(dir)},speed,dt);
    }else if(quake){
      const dir=angle(quake,p);
      move(p,{x:p.x+Math.sin(dir),z:p.z+Math.cos(dir)},speed,dt);
    }else if(evade){
      let a=angle(evade,p);
      if(evade.action?.name==='Cleave'&&distance(evade,p)<3.2){
        // The boss cannot turn mid-swing. Sidestep the closer edge of the fan.
        a=evade.yaw+Math.sign(Math.sin(a-evade.yaw)||1)*Math.PI/2;
      }
      move(p,{x:p.x+Math.sin(a),z:p.z+Math.cos(a)},speed,dt);
    }else if(retreat)move(p,retreat,speed,dt);
    else if(saveWindow){
      restore(p,rescue,dt);return;
    }else if(pressured&&(!charging||gap<2.5)){
      const lane=combatLane(s,p,nearest,visible,true,onRail);
      if(!lane.wait)move(p,lane,speed,dt);
    }else if(busy)return;
    else if(rescue&&!rescue.hp){
      route(p,rescue,speed,dt);
    }else if(post&&!claiming){
      if(post.yaw==null||distance(p,post)>1.25)route(p,post,speed,dt);
      else if(!threat)p.yaw=post.yaw;
    }else if(s.uv?.helper===p){
      route(p,uv.pads[s.uv.index],speed,dt);
    }else if(!charging){
      const leader=me.hp?me:party.find(q=>q.hp);
      if(leader&&distance(leader,p)>7.2)route(p,leader,speed,dt);
      else if(threat){
        const lane=combatLane(s,p,threat,visible,false,onRail);
        if(!lane.wait)move(p,lane,speed,dt);
      }else{
        // Regroup instead of chasing an unseen pack. Sweep for stragglers
        // when the wave is almost clear.
        const find=(s.objective?.done||s.dock?.arrived||station?.arrived||s.garden?.powered)&&s.remaining<=2&&s.mobs.find(z=>z.hp&&!concealed(z));
        if(find)route(p,find,speed,dt);
        else if(me.hp){
          const spawns=s.garden?.spawns??layout.spawns;
          const [dx,dz]=spawns[p.slot],post={x:me.x+dx-spawns[0][0],z:me.z+dz-spawns[0][1]};
          if(arena.clear(post.x,post.z)&&distance(p,post)>.45)route(p,post,speed,dt);
        }
      }
    }
    if(busy)return;
    if(nest?.bait&&threat?.type==='butcher'&&distance(p,threat)>2)threat=null;
    const bloom=safe&&!pressured&&!p.kit.flash&&(nest??s.garden)?.aim(p,threat);
    if(bloom)threat=bloom;
    const backup=threat&&!item.ammo&&!p.loading&&p.guns[2].infinite;
    if(p.botSlot!==(backup?2:1)){
      p.botSlot=backup?2:1;event('weapon',p);
      p.fireIn=Math.max(p.fireIn,backup?chamberTime.Draw:chamberTime.AKDraw);
    }
    if(backup){item=p.guns[2];gun=guns[item.id];}
    if(!item.ammo||(!threat&&item.ammo<magazineSize(p,gun)*.5)){
      if(!p.loading){
        p.perk.reloadScale=perks.reloadTime(p);
        p.loading=chamberTime[weaponClip('AKReload',item.id)]/actionRate('AKReload',item.id);
        event('reload',p);
      }
      return;
    }
    if(!threat){p.focus=null;return;}
    const diff=angle(p,threat)-p.yaw;
    // Track a rush through the same lane without restarting a full target
    // acquisition delay. Use automatic fire at close range while covering.
    const covering=station?.active||station?.wave===1||s.dock&&(s.dock.defending||s.dock.wave===1);
    const focusUV=hunter(threat);
    const rush=threat.type==='hive'&&(threat.coreOpen||threat.action?.name==='HiveCall')||focusUV||urgent||down&&distance(threat,down)<5||covering&&(nearby>=2||distance(p,threat)<7);
    if(p.focus!==threat){
      const snap=rush&&Math.cos(diff)>.65;
      p.focus=threat;p.fireIn=Math.max(p.fireIn,snap?.11+random()*.09:.25+random()*.28);
    }
    p.yaw+=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-5.5*dt,5.5*dt);
    if(p.fireIn||p.cooldown>1e-8||p.loading||p.casting||p.motion?.fireBlocked||Math.cos(angle(p,threat)-p.yaw)<.975)return;
    if(!bloom&&!evade&&hasTrait(p,trait.assassin)&&distance(p,threat)<=1.55&&threat.hp<=75*(1+.2*p.upgrades.damage)){
      p.botSlot=3;p.slash={age:0,target:threat};event('slash',p);
      return;
    }
    if(!item.infinite)item.ammo--;
    if(!rush&&--p.burst<=0){p.burst=4+Math.floor(random()*4);p.fireIn=.45+random()*.38;}
    p.cooldown=shotDelay(gun,p.cooldown,gun.mode==='auto');
    event('shot',p,threat);
    if(bloom){(nest??s.garden).shoot(bloom,gun.damage.body*pistolScale(p,p.botSlot),p);return;}
    const d=distance(p,threat);
    const hitChance=clamp((focusUV?.82:.65)-d*.021+(p.kit.calm?.15:0),.22,.74)+.18*perks.value(p,'kick')+.15*perks.value(p,'spread');
    if(random()<hitChance){
      const core=threat.type==='hive'&&random()<(threat.coreOpen?.78:threat.action?.name==='HiveCall'?.46:.13);
      const head=!core&&threat.precision?.p===p&&threat.precision.until>s.time&&random()<.35;
      ammo.bullet(threat,p,head?gun.damage.head:gun.damage.body,core?'core':head?'head':'body');
    }
  }
  function act(z,name,target,duration,impact){
    z.action={name,target,duration,impact,age:0,fired:false,x:target.x,z:target.z};
    z.yaw=angle(z,target);
    if(name==='Leap'||name==='Ambush'||name==='Charge'){
      Object.assign(z.action,{yaw:z.yaw,sx:z.x,sz:z.z,length:distance(z,target),launch:name==='Leap'?.34:name==='Charge'?.43:.32});
    }
    if(name==='Charge')s.nest.extend(z.action);
    event('act',z);
  }
  function special(z,name,p,cooldown){
    // Preserve the warning duration and the authored impact frame.
    z.special=cooldown*difficulty.special;
    const {duration,impact}=attacks[name];
    act(z,name,p,duration,impact);
  }
  function resolve(z,a){
    const tgt=a.target,info=types[z.type];
    if(z.kit.disarmed||tgt.kind&&!skills.objects.has(tgt))return;
    if(a.name==='HiveCall'){
      // Consume a call only once, at the animation's release frame. A stun
      // during the wind-up can therefore deny this particular reinforcement.
      spawns.brood(z);event('brood',z);return;
    }
    if(a.name==='Quake'){
      for(const p of party)if(p.hp&&p.height<.62&&inBurst(z,p))hurt(p,58,z);
      z.coreOpen=2.65;event('quake',z);return;
    }
    if(tgt.structure){
      if(distance(tgt,z)<info.reach+.45&&arena.open(z,tgt))s.dock.damage(info.damage*damageFactor(z)*4);
      return;
    }
    if(tgt.kind){
      if(tgt.hp&&distance(tgt,z)<info.reach+(tgt.kind==='wall'?1.75:.45))skills.hitObject(tgt,info.damage*damageFactor(z),1);
      return;
    }
    if(tgt.team===1){
      if(tgt.hp&&distance(tgt,z)<info.reach+.45)hit(tgt,z.confuser||me,info.damage*2*damageFactor(z));
      return;
    }
    if(a.name==='Leap'||a.name==='Ambush'||a.name==='Charge'){
      const leap=a.name==='Leap';
      const impact=leap?a:z;
      // Newly built walls can interrupt a planned jump or a charge.
      if(leap&&distance(z,a)>1.25)return;
      if(!leap)a.length=Math.min(a.length,distance(z,{x:a.sx,z:a.sz})+.65);
      for(const p of party)if(p.hp&&p.height<(leap?.79:1.32)&&threatened(a,p)&&arena.open(impact,p)&&
        (leap||arena.open({x:a.sx,z:a.sz},p))){
        hurt(p,leap?29:a.name==='Charge'?55:z.type==='alpha'?46:26,z);
      }
      if(a.name==='Charge'){if(!s.nest.crash(z,a)){z.coreOpen=2.35;event('crash',z);}}
      else event(leap?'landed':'slice',z);
    }else if(a.name==='Rupture'){
      event('rupture',z);
      for(const p of party)if(p.hp&&inBurst(z,p)&&!reflected(p,'chill')){
        hurt(p,32,z);p.kit.chillDuration=p.kit.chill=Math.max(p.kit.chill,1.5);
      }
    }else if(a.name==='Shriek'||a.name==='Roar'){
      const howl=a.name==='Roar';
      if(howl)z.enraged=true;
      for(const q of s.mobs)if(q.hp&&inBurst(z,q)&&!skills.separated(z,q))q.rage=howl?6:4;
      if(!howl)for(const p of party)for(const q of [p,p.remote]){
        if(!p.hp||!q?.kit||!inBurst(z,q)||skills.separated(z,q)||reflected(q,'deaf'))continue;
        q.kit.deafDuration=q.kit.deaf=Math.max(q.kit.deaf||0,2.6);
        q.kit.chillDuration=q.kit.chill=Math.max(q.kit.chill||0,1.25);
      }
      event('howl',z);
    }else if(a.name==='GroundSlam'||a.name==='Cleave'){
      const chop=a.name==='Cleave';
      if(chop&&s.nest){
        const q=s.nest.wires.find(q=>inBurst(z,q));
        if(q)s.nest.cut(q,z);
      }
      event('slam',z);
      for(const p of party)if(p.height<(chop?1.55:.9)&&inBurst(z,p))hurt(p,chop?58:40,z);
    }else if(a.name==='AcidSpit'){
      s.pools.push(spit(z,a));
    }else if(tgt.hp&&tgt.height<1.5&&distance(z,tgt)<=info.reach+.4&&arena.open(z,tgt)&&Math.cos(angle(z,tgt)-z.yaw)>.05){
      hurt(tgt,info.damage+(a.name==='Pounce'?5:0),z);
    }
  }
  function hunt(z,dt){
    if(z.lesson&&s.garden?.tutorial)return;
    z.special=decay(z.special,dt);z.recover=decay(z.recover,dt);z.flinch=decay(z.flinch,dt);z.stun=decay(z.stun,dt);
    const k=z.kit;z.rage=decay(z.rage,dt);
    if(z.type==='hive'){
      z.coreOpen=decay(z.coreOpen,dt);
      if(z.action?.name==='Rise'){
        z.action.age+=dt;
        if(z.action.age>=z.action.duration){z.action=null;z.recover=.12;}
        return;
      }
    }
    if(z.type==='alpha'&&!z.enraged&&z.hp<=z.maxHP/2){
      z.enraged=true;z.special=Math.min(z.special,.6);event('enrage',z);
    }
    if(k.disarmed||k.flash||k.stun||k.suppressed&&z.action&&attacks[z.action.name]){
      if(z.action?.name==='Leap'){z.height=0;z.rise=0;arena.separate(z);}
      if(z.action?.name==='HiveCall'&&!z.action.fired)event('silenced',z);
      z.action=null;z.combo=false;
      if(k.flash||k.stun||k.disarmed)return;
    }
    if(z.action){
      const a=z.action;a.age+=dt*(k.slow||k.intoxicated?.5:1);
      if((a.name==='Leap'||a.name==='Ambush'||a.name==='Charge')&&!a.fired)huntMotion(z,a,arena);
      if(a.name==='Pounce'&&a.age>.19&&a.age<.61)move(z,a,7.6,dt);
      if(!a.fired&&a.age>=a.impact){a.fired=true;resolve(z,a);}
      if(a.age>=a.duration){
        if(a.name==='Charge'&&z.enraged&&z.action){
          z.combo=!z.combo;
          if(z.combo)z.special=0;
        }
        if(a.name==='Ambush'&&z.enraged){
          z.combo=!z.combo;
          if(z.combo)z.special=0;
        }
        z.action=null;z.recover=.16;
      }
      return;
    }
    if(z.recover)return;
    const nextCall=z.type==='hive'&&hivePhases[z.phase];
    // Threshold calls take precedence. During a long fight the queen can
    // repeat the current brood, with the same warning and interrupt window.
    const threshold=nextCall&&z.hp/z.maxHP<=nextCall.threshold;
    const repeat=z.type==='hive'&&z.phase&&s.clock>=z.nextBrood&&s.remaining<s.wavePlan.liveLimit;
    if((threshold||repeat)&&!k.suppressed&&!k.jammed){
      if(!z.callAt){
        z.callAt=s.clock+1.5;event('nest','The Hive sắp gọi đàn · Chuẩn bị ngắt','stormWarning');
      }
      if(s.clock<z.callAt)return;
      z.callAt=0;z.combo=false;
      if(threshold)z.phase++;
      z.nextBrood=s.clock+s.wavePlan.interval;
      z.enraged=z.phase===hivePhases.length;
      return special(z,'HiveCall',party.find(p=>p.hp)||me,2.15);
    }
    if(!z.target||!z.target.kind&&!z.target.hp||z.target.kind&&!skills.objects.has(z.target)||z.rethink<s.time||z.confused!==!!k.paranoia){
      z.confused=!!k.paranoia;
      const cost=p=>distance(z,p)+(arena.open(z,p)?0:4)-(p===z.target?1.6:0);
      const nearest=list=>list.sort((a,b)=>cost(a)-cost(b))[0];
      const devices=[...skills.objects].filter(o=>o.owner.hp&&!o.disabled);
      const lure=devices.find(o=>['footdisc','echo'].includes(o.kind)&&distance(z,o)<10&&!k.deaf);
      if(k.paranoia)z.confuser=party.find(p=>p.hero==='Amore');
      const bait=nearest(devices.filter(o=>o.hp&&distance(z,o)<2.4&&['wall','disarm','lock','drone','alarm'].includes(o.kind)));
      const victim=k.paranoia&&nearest(s.mobs.filter(q=>q.hp&&q!==z&&distance(q,z)<12));
      z.target=victim||lure||bait||s.dock?.attackTarget(z)||nearest(party.filter(p=>p.hp&&!skills.blocked(z,p)))||nearest(party.filter(p=>p.hp));
      if(lure&&z.target===lure)perks.signal('lure',lure,z);
      z.rethink=s.time+.36;
    }
    const p=z.target;if(!p)return;
    const d=distance(z,p),info=types[z.type];
    const screened=!p.structure&&!p.kind&&skills.blocked(z,p);
    if(arena.open(z,p)||p.kind==='wall'&&d<info.reach+1.4){
      const roar=z.type==='butcher'&&!z.enraged&&z.hp<=z.maxHP/2;
      if((!z.special||roar)&&!screened&&!p.kind&&p.team===0&&!k.suppressed&&!k.quicksand&&!k.jammed){
        if(z.type==='hive'){
          if(z.combo){
            if(d<=16&&arena.open(z,p,.33))return special(z,'Charge',p,3.35);
            z.combo=false;
          }
          if(d<=6.3&&!s.nest.storm)return special(z,'Quake',p,z.enraged?3.9:5.1);
          if(d>6.3&&d<=16&&arena.open(z,p,.66))return special(z,'Charge',p,z.enraged?3.35:4.3);
        }
        if(z.type==='leap'&&d>3.25&&d<10.6&&arena.open(z,p,.32))return special(z,'Leap',p,4.8);
        if(hunter(z)&&d<(info.boss?8.4:6.2)&&arena.open(z,p,.32)){
          return special(z,'Ambush',p,info.boss?3.4:4.25);
        }
        if(z.type==='spitter'&&d>3&&d<17)return special(z,'AcidSpit',p,4.2);
        if(z.type==='runner'&&d>2.1&&d<4.35)return special(z,'Pounce',p,4);
        if(z.type==='brute'&&d<3.4)return special(z,'GroundSlam',p,5);
        if(z.type==='bloater'&&d<2.9)return special(z,'Rupture',p,4.5);
        if(z.type==='screamer'&&d<9.7)return special(z,'Shriek',p,6);
        if(z.type==='butcher'){
          if(roar)return special(z,'Roar',p,2.1);
          if(d<4.15)return special(z,'Cleave',p,z.enraged?2.9:4);
        }
      }
      if(d<info.reach+(p.kind==='wall'?1.3:0)){
        if(p.kind==='echo'||p.kind==='footdisc'){z.recover=.4;return;}
        const right=z.type!=='butcher'&&random()<.5;
        const t=({runner:.72,leap:.72,stalker:.72,alpha:.72,brute:1.24,bloater:1.24,butcher:1.24,hive:1.24}[z.type]||.87)*(right?.94:1);
        act(z,right?'AttackR':'AttackL',p,t,t*.49);return;
      }
    }
    route(z,p,z.speed*pace(z)*(z.rage?1.45:z.enraged?1.2:1)*(screened?(k.deaf?.28:.53):1),dt);
    if(z.via)z.yaw=angle(z,z.via);
  }
  // Only the fire interval and shot animation run faster. A bolt-action rifle
  // must finish cycling in the same shortened interval, even on the last shot.
  function weaponStep(dt,p=me){
    const elapsed=dt*(1+.1*p.upgrades.rapid)*rate(p)*(1+perks.value(p,'haste'));
    p.cooldown=Math.max(0,p.cooldown)-elapsed;
    if(p.loading||p.motion?.reloading){
      p.perk.reloadScale??=perks.reloadTime(p);
      return dt/p.perk.reloadScale;
    }
    p.perk.reloadScale=null;
    return p.bolt||['Fire','AKFire'].includes(p.motion?.active)?elapsed:dt;
  }
  function advanceBotWeapon(p,dt){
    const step=weaponStep(dt,p);
    if(p.action||p.remote||handsBusy(p))return;
    p.motion?.advance(step);
    if(!p.loading)return;
    p.loading=p.loading>step+1e-8?p.loading-step:0;
    if(!p.loading)p.guns[1].ammo=magazineSize(p,guns[p.guns[1].id]);
  }
  function tick(dt,elapsed=dt){
    if(s.phase!=='wave')return;
    // Traversal and combat are timed. Playback advances only the cutscene clock.
    if(s.intermission&&s.extractionTime){
      s.intermission=decay(s.intermission,elapsed);
      if(s.intermission<1e-8)finish(true);
      return;
    }
    s.time+=dt;s.clock+=dt;
    if(s.station?.boarding){
      if(!party.some(p=>p.hp))return finish(false);
      if(s.station.boarding.advance(dt)){
        s.station.done=true;
        complete();
      }
      return;
    }
    if(s.collapse){
      s.collapse=0;complete();
      return;
    }
    if(s.intermission){
      s.intermission=decay(s.intermission,elapsed);
      if(s.intermission<1e-8)return finish(true);
    }
    // Drive the rig on the same substeps as input, even at low frame rates.
    for(const p of bots)if(p.hp)advanceBotWeapon(p,dt);
    scan(s,dt,event,random);
    skills.advance(dt);if(s.collapse)return;
    perks.advance(dt);if(s.collapse)return;
    ammo.advance(dt);if(s.collapse)return;
    if(!s.intermission)power(dt);
    if(s.collapse)return;
    const ongoing=party.find(q=>!q.hp&&q.reviver?.slot&&q.reviver.hp);
    const medic=ongoing?.reviver;
    for(const p of party){
      p.guard=decay(p.guard,dt);
      p.reviver=null;
    }
    const helping=s.interact&&me.hp&&nearestDown(me);
    if(helping)restore(me,helping,dt);
    if(!s.intermission)s.objective?.advance(dt,s.interact&&!helping&&!me.kit.stun&&!me.kit.channel&&!me.remote&&!me.kit.dash&&!me.kit.pulling);
    const down=party.find(p=>!p.hp&&!p.reviver&&s.time-p.downAt>.7&&!s.nest?.danger(p,.25)&&
      !(s.nest&&s.mobs.some(z=>z.action&&!z.action.fired&&(threatened(z.action,p,.4)||z.action.name==='Quake'&&inBurst(z,p)))));
    const rescuer=down&&(ongoing===down?medic:bots.filter(b=>b.hp&&!b.action&&!b.remote&&!b.kit.channel&&!b.kit.dash&&!b.kit.pulling)
      .sort((a,b)=>distance(a,down)-distance(b,down))[0]);
    s.objective?.plan(rescuer);
    for(const p of bots)if(p.hp&&!s.collapse){
      const {x,z}=p;
      bot(p,dt,p===rescuer?down:null,down);p.travel=distance(p,{x,z});
    }
    for(const p of party)if(!p.reviver)p.revive=0;
    // Either operator can finish refuelling. Retire the current pack and
    // queued arrivals without awarding kills or cancelling player abilities.
    if(!s.intermission&&s.dock?.wave===1&&s.dock.done){
      spawns=null;s.remaining=0;clearMobs();
      complete();return;
    }
    for(const mob of s.mobs){
      if(mob.hp){
        const {x,z}=mob;mob.life+=dt;hunt(mob,dt);mob.travel=distance(mob,{x,z});
        if(dt>0){mob.vx=(mob.x-x)/dt;mob.vz=(mob.z-z)/dt;}
      }else mob.dead-=dt;
    }
    for(let i=s.pools.length-1;i>=0;i--){
      if(!advanceAcid(s,s.pools[i],dt,event,hurt))s.pools.splice(i,1);
    }
    for(let i=s.mobs.length-1;i>=0;i--){
      const z=s.mobs[i];
      if(!z.hp&&z.dead<=0){s.mobs.splice(i,1);units.splice(units.indexOf(z),1);event('remove',z);}
    }
    if(!s.intermission&&!s.collapse&&party.some(p=>p.hp))spawns.advance();
    s.nest?.updateGuide();
    if(!party.some(p=>p.hp))finish(false);
    else if(!s.remaining&&s.dock?.arrived&&!me.hp){
      s.dock.done=true;
      complete();
    }
    else if(!s.remaining&&s.station?.arrived&&s.station.doorTime>=.67)beginBoarding();
    else if(!s.remaining&&!s.collapse&&!s.intermission&&(!s.objective||s.objective.done))complete();
  }
  return Object.assign(s,{nextStage,retryStage,start,buy,price,limit,count,bullet:ammo.bullet,grenades:ammo.grenades,refundPrice,refund,restoreGun,use,hit,melee,travelSpeed,weaponStep,tick,nearestDown});
}
