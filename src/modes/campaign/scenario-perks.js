// Effects are local to one campaign. A wave owns its timers and effects,
// while cards and actual purchases stay with the agent across transfers.
import {agents} from '../../agents/agents.js';
import {armDrones,advanceDrones} from './scenario-drones.js';
import {trait} from './scenario-kit.js';
import {distance} from '../../maps/arena.js';
import {guns,magazineSize} from '../../weapons/loadout.js';
import {types,attacks} from './scenario-stages.js';
import {inCyclone} from '../../agents/bruma/bruma.js';

const boss=z=>types[z.type]?.boss;
const has=(p,id,key)=>p.cards.some(c=>c.id===id&&(!key||c.key===key));
const heal=(p,n)=>{if(p.hp)p.hp=Math.min(p.maxHP,p.hp+n);};
const mark=(z,t)=>{z.kit.reveal=Math.max(z.kit.reveal,t);};
const center=o=>({x:o.x,z:o.z});
function shorten(p,key,t){
  const q=p.kit.refills[key];
  if(!q?.length)return false;
  q[0]=Math.max(0,q[0]-t);
  return true;
}
function longest(p,t,omit){
  const key=['Q','C','E'].filter(k=>k!==omit&&p.kit.refills[k].length)
    .sort((a,b)=>p.kit.refills[b][0]-p.kit.refills[a][0])[0];
  if(key)shorten(p,key,t);
}
function segment(o){
  if(o.end)return [center(o),center(o.end)];
  const dx=Math.cos(o.yaw)*o.w/2,dz=-Math.sin(o.yaw)*o.w/2;
  return [{x:o.x-dx,z:o.z-dz},{x:o.x+dx,z:o.z+dz}];
}
function gap([a,b],q){
  const x=b.x-a.x,z=b.z-a.z,t=Math.max(0,Math.min(1,((q.x-a.x)*x+(q.z-a.z)*z)/(x*x+z*z||1)));
  return Math.hypot(q.x-a.x-t*x,q.z-a.z-t*z);
}
// Return only charges which are already on cooldown (e.g. not a deployed Warden gate).
function recharge(p,key,amount){
  const k=p.kit,queue=k.refills[key];
  shorten(p,key,amount);
  while(queue.length&&queue[0]<=1e-8){
    queue.shift();
    k[key]=Math.min(agents[p.hero][key].max,k[key]+1);
    if(amount===Infinity&&queue.length)queue[0]=0;
  }
}
export function wavePerks(s,hit,event,random=Math.random){
  let jobs=[],fields=[],seen=new WeakMap();
  const after=(seconds,fn)=>jobs.push({at:s.time+seconds,fn});
  function reset(){
    jobs=[];fields=[];seen=new WeakMap();
    for(const p of s.party){
      p.perk={cd:{},shield:0,buffs:{},marks:new WeakMap()};
      armDrones(p);
      p.kit.cardKick=p.kit.cardSpread=1;
    }
  }
  function once(o,id,q=o){
    let used=seen.get(o);
    if(!used){used={};seen.set(o,used);}
    const set=used[id]??=new WeakSet();
    if(set.has(q))return false;
    set.add(q);return true;
  }
  function ready(p,id,t){
    if(p.perk.cd[id]>s.time)return false;
    p.perk.cd[id]=s.time+t;return true;
  }
  function buff(p,name,t,n=1){
    if(!p.hp)return;
    const b=p.perk.buffs[name];
    p.perk.buffs[name]={until:s.time+t,n:Math.max(n,b?.until>s.time?b.n:0)};
  }
  function value(p,name){
    const b=p.perk.buffs[name];return b?.until>s.time?b.n:0;
  }
  function shield(p,n,t){
    if(!p.hp)return;
    const a=p.perk;
    a.shield=Math.min(50-(a.view?.shield||0),Math.max(a.shield,n));a.protectedUntil=s.time+t;
  }
  // Keep spatial cues at the trigger point unless the effect follows an actor.
  function cue(kind,at,data){
    if(!s.intermission&&!s.collapse)event('cardFx',{kind,...center(at),...data});
  }
  function damage(z,p,n){
    const hp=z.hp;
    if(hp)hit(z,p,n,'body','card');
    return z.hp<hp;
  }
  function nearby(o,r){
    return s.mobs.filter(z=>z.hp&&distance(o,z)<=r&&!s.skills.separated(o,z)&&s.arena.open(o,z));
  }
  function slow(z,duration,amount=.35){
    z.hinderedUntil=s.time+duration;z.hindered=boss(z)?.15:amount;
  }
  function burst(p,key,o){
    const at=center(o);
    const victims=nearby(at,3.75);
    if(has(p,3,key)&&victims.length>=3)shorten(p,key,5);
    if(has(p,0,key)){
      for(const z of victims)damage(z,p,75);
      event('splash',{...at,y:.25},p,3.75);
    }
    if(has(p,1,key)){
      const r=2.5;
      cue('heat',at,{r,life:3});
      for(let i=1;i<=3;i++)after(i,()=>{
        for(const z of nearby(at,r))damage(z,p,18);
      });
    }
    if(has(p,2,key)){
      const r=4;
      cue('pull',at,{r,life:.35});
      after(.35,()=>{
        for(const z of nearby(at,r)){
          if(boss(z)){damage(z,p,60);continue;}
          const f=Math.min(1,1.4/(distance(z,at)||1));
          s.arena.move(z,(at.x-z.x)*f,(at.z-z.z)*f);
          cue('drag',z,{target:z});
        }
      });
    }
  }
  function moved(p,q){
    if(!q.hp)return;
    if(has(p,4,'E')){buff(q,'kick',4,.4);buff(q,'spread',4,.2);}
    if(has(p,5,'E')){
      const gun=q.guns[q.motion?.slot]??q.guns[1];
      const size=magazineSize(q,guns[gun.id]);
      gun.ammo=Math.min(size,gun.ammo+Math.ceil(size*.3));
    }
    if(has(p,6,'E')){
      const pulse={...center(q),r:3};
      event('landingPulse',pulse);
      event('sound','landingPulse',pulse);
      for(const z of nearby(q,pulse.r)){
        damage(z,p,55);
        const f=1.25/(distance(z,q)||1);
        if(z.hp&&!boss(z))s.arena.move(z,(z.x-q.x)*f,(z.z-q.z)*f);
      }
    }
    if(has(p,7,'E'))shield(q,q.hp<q.maxHP*.4?45:30,4);
  }
  function spend(p,key,kind){
    p.castCounts[key]=(p.castCounts[key]||0)+1;
    if(key==='X'){
      if(has(p,trait.magic))for(const k of ['Q','C','E'])recharge(p,k,Infinity);
      if(has(p,52))for(const k of ['Q','C','E'])shorten(p,k,6);
      if(has(p,53))for(const q of s.party)if(distance(p,q)<=10)shield(q,35,6);
      if(has(p,54))buff(p,'slayer',8);
      if(has(p,55))for(const q of s.party){buff(q,'reload',6,.25);buff(q,'haste',6,.12);}
    }else{
      for(const q of s.party)if(q!==p&&q.hp&&q.perk.link>s.time&&distance(q,p)<=5){
        q.perk.link=0;shield(p,20,5);shield(q,20,5);
        cue('link',p,{target:p,ally:q});
      }
      if(has(p,48,key)&&ready(p,48,8))longest(p,3,key);
      if(has(p,49,key))buff(p,'revive',6);
      if(has(p,50,key))buff(p,'mag',6,.35);
      if(has(p,51,key)&&ready(p,51,12))p.perk.link=s.time+3;
    }
    if(kind==='jump'||kind==='dash')p.perk.move=kind;
    if(!['reflect','armor','boost','haste','calm'].includes(kind))return;
    if(has(p,28,key)){
      for(const k of ['chill','slow','pressure','gateSlow','quicksand'])p.kit[k]=0;
      buff(p,'resist',5);
    }
    if(has(p,29,key)){buff(p,'extra',5);p.perk.extra=6;}
    if(has(p,30,key)){
      const ally=s.bots.concat(s.me).filter(q=>q!==p&&q.hp&&distance(p,q)<=8).sort((a,b)=>a.hp-b.hp)[0];
      shield(ally||p,ally?35:20,5);
    }
    if(has(p,31,key)){
      // Myth's ultimate has no expiry during combat.
      if(kind==='boost')regenerate(p);
      else p.perk.healing=kind;
    }
  }
  function regenerate(p){
    for(let i=1;i<=4;i++)after(i,()=>heal(p,5));
  }
  function control(p,key,o,z){
    if(!once(o,'cc',z))return;
    if(has(p,8,key))z.followUp={p,until:s.time+3};
    if(has(p,10,key)&&!z.action?.fired&&attacks[z.action?.name]){
      z.counter=s.time+4;cue('counter',z,{target:z});
    }
    const duration=Math.max(z.kit.cocoon||0,z.kit.flash||0,z.kit.stun||0,z.kit.suppressed||0,z.kit.disarmed||0);
    if(has(p,9,key)||has(p,11,key))after(duration,()=>{
      if(!z.hp)return;
      if(has(p,9,key))slow(z,2.5,.3);
      if(has(p,11,key))z.weakened=s.time+4;
    });
  }
  function snare(p,key,o,z){
    if(!once(o,'held',z))return;
    if(has(p,12,key)){
      // Account for the fractional last tick, e.g. 0.75 s crossing Bruma's smoke.
      const held=()=>Math.max(...['magnet','slow','quicksand','chill','gateSlow','intoxicated','pressure'].map(k=>z.kit[k]||0));
      function tick(seconds){
        const span=Math.min(1,held(),3-seconds);
        if(!span)return;
        after(span,()=>{
          if(!z.hp)return;
          damage(z,p,Math.round(22*(seconds+span))-Math.round(22*seconds));
          if(seconds+span<3)tick(seconds+span);
        });
      }
      tick(0);
    }
    if(has(p,13,key)&&once(o,'spread')){
      const r=3;
      cue('spread',z,{r});
      for(const q of nearby(z,r))if(q!==z&&!boss(q)){
        slow(q,2);cue('slow',q,{target:q});
      }
    }
    if(has(p,14,key)){
      z.focusUntil=s.time+3;z.focusShots=5;cue('focus',z,{target:z});
    }
    if(has(p,15,key))mark(z,4);
  }
  function beam(p,key,o,z){
    if(!once(o,'beam',z))return;
    o.cardHits=(o.cardHits||0)+1;
    if(has(p,37,key)&&(o.cardHits>=3||boss(z))&&once(o,'rapid'))buff(p,'haste',5,.2);
    if(has(p,38,key)&&o.cardHits===1){
      const r=3.5;
      cue('charge',z,{target:z,life:1});
      after(1,()=>{
        cue('echo',z,{r});
        for(const q of nearby(z,r)){damage(q,p,50);if(!boss(q))slow(q,2,.25);}
      });
    }
    if(has(p,39,key)){z.crack=s.time+5;cue('crack',z,{target:z});}
    if(has(p,36,key))damage(z,p,o.cardHits>=4?65:35);
  }
  function detect(p,key,z){
    const last=p.perk.marks.get(z)??{};
    if(last[key]>s.time)return;
    last[key]=s.time+8;p.perk.marks.set(z,last);
    if(has(p,20,key))z.precision={p,until:s.time+4,left:3};
    if(has(p,21,key)&&ready(p,21,6))for(const q of nearby(z,4.5).filter(q=>q!==z).slice(0,3))mark(q,2.5);
    if(has(p,22,key))(z.hunters??=new Map()).set(p,s.time+4);
    if(has(p,23,key))mark(z,3);
  }
  function device(p,key,o,q){
    if(!once(o,'trigger'))return;
    const at=center(q||o);
    if(has(p,24,key)){
      const r=3.5;
      cue('trigger',at,{r});
      for(const z of nearby(at,r))damage(z,p,85);
    }
    if(has(p,25,key))for(const z of nearby(at,6))mark(z,4);
    if(has(p,26,key)){
      if(o.kind==='gate')o.refillBonus=true;
      else shorten(p,key,5);
    }
    if(has(p,27,key)){
      const r=4,life=6,aid=new Set();
      fields.push({at,r,until:s.time+life,aid});
      cue('aid',at,{r,life,aid});
    }
  }
  function screen(o,q,inside){
    const p=o.owner,k=o.key;
    const contacts=o.screenContacts??=new WeakSet();
    if(inside===contacts.has(q))return;
    if(inside){
      contacts.add(q);
      if(!once(o,'enter',q))return;
      if(!q.team&&has(p,18,k))buff(q,'speed',3,.2);
      if(q.team&&has(p,16,k))for(let i=1;i<=4;i++)after(i,()=>damage(q,p,15));
    }else{
      contacts.delete(q);
      if(!q.team||!once(o,'exit',q))return;
      if(has(p,17,k))mark(q,3);
      if(has(p,19,k))slow(q,2);
    }
  }
  function areaEffects(o){
    const p=o.owner,key=o.key;
    if(!p?.cards?.length||o.disabled||o.flying||!p.hp||o.kind==='gateEnd')return;
    if(o.kind==='wall'||o.barrier||(o.kind==='gate'&&o.age>=.34)){
      if(!o.cardLine&&p.cards.some(c=>c.group===8&&c.key===key)){
        o.cardLine=segment(o);
        const line=o.cardLine,cover=has(p,32,key),support=has(p,34,key);
        if(cover||support)cue('wall',o,{wall:o,line,r:3,cover,support,life:support?10:8});
        if(has(p,33,key)){
          const r=2.5;
          cue('fireline',o,{line,r});
          for(const z of s.mobs)if(z.hp&&gap(line,z)<=r)damage(z,p,65);
        }
      }
      if(o.cardLine&&o.age<=10)for(const q of s.party)if(q.hp&&gap(o.cardLine,q)<=3){
        if(o.age<=8&&has(p,32,key))buff(q,'cover',.06,.18);
        if(has(p,34,key)){buff(q,'support',.06);buff(q,'kick',.06,.25);buff(q,'reload',.06,.2);}
      }
      return;
    }
    if(o.kind==='pressure'||o.kind==='quicksand'){
      for(const z of s.mobs)if(z.hp&&o.contacts?.[o.kind==='pressure'?'chill':'quicksand']?.get(z.kit))snare(p,key,o,z);
      return;
    }
    if(!['smoke','wild','cyclone','sandwall','sandstorm','staticField'].includes(o.kind))return;
    for(const q of [...s.party,...s.mobs]){
      if(!q.hp)continue;
      let inside=distance(o,q)<=o.radius;
      if(o.kind==='smoke'&&o.cold)inside=o.inside.has(q.kit)||(!q.team&&inside);
      if(o.perfume&&q.team)inside=o.inside.has(q);
      if(o.kind==='wild')inside=!!o.contacts?.nearsight?.get(q.kit);
      if(o.kind==='cyclone')inside=!!inCyclone([o],q);
      if(o.kind==='sandwall'){
        const dx=q.x-o.x,dz=q.z-o.z;
        inside=Math.abs(dx*o.dir.x+dz*o.dir.z)<.38&&Math.abs(dx*o.dir.z-dz*o.dir.x)<o.w/2;
      }
      if(o.kind==='sandstorm'){
        const prior=o.stormSide??=new WeakMap();
        if(prior.has(q)&&prior.get(q)!==inside){screen(o,q,true);screen(o,q,false);}
        prior.set(q,inside);continue;
      }
      if(q.team&&(o.perfume&&inside||o.cold&&(inside||o.screenContacts?.has(q))))snare(p,key,o,q);
      screen(o,q,inside);
    }
  }
  function signal(kind,o,q){
    const p=o.owner;
    if(!p?.cards||s.phase!=='wave'||s.collapse)return;
    const key=o.key??(o.kind==='optic'?'X':'C');
    if(kind==='spend'){spend(p,key,o.kind);return;}
    if(!p.cards.length)return;
    if(kind==='remove'){
      if(o.refillBonus)shorten(p,key,5);
      if(o.cardLine&&has(p,35,key)){
        const line=o.cardLine,r=1,life=4;
        fields.push({line,r,until:s.time+life});
        cue('fence',o,{line,r,life});
      }
      if(o.lured){
        if(has(p,40,key)){
          const r=3.5;
          cue('decoy',o,{r});
          for(const z of nearby(o,r))damage(z,p,95);
        }
        if(has(p,41,key))for(const z of s.mobs)if(z.target===o&&!boss(z))z.recover=Math.max(z.recover,2);
      }
      return;
    }
    if(kind==='burst'){if(once(o,'burst'))burst(p,key,o);return;}
    if(kind==='moved'){moved(p,q);return;}
    if(kind==='device'){device(p,key,o,q);return;}
    if(!q?.hp||!q.type||q.team!==1)return;
    if(kind==='control')control(p,key,o,q);
    if(kind==='beam')beam(p,key,o,q);
    if(kind==='snare')snare(p,key,o,q);
    if(kind==='detect'){
      if(p.remote===o){
        const view=remoteView(p);
        view.targets.set(q,s.time);
        if(view.targets.size===3&&has(p,46,key)&&!view.aided&&ready(p,46,15)){
          view.aided=true;
          const b=s.party.filter(b=>b.hp&&b.hp<b.maxHP&&b!==p).sort((a,b)=>distance(a,p)-distance(b,p))[0];
          if(b)heal(b,20);
        }
      }
      detect(p,key,q);
    }
    if(kind==='lure'&&!o.lured){
      o.lured=true;
      if(has(p,40,key))cue('armed',o,{target:o});
      if(has(p,42,key))for(const z of nearby(o,8).sort((a,b)=>distance(a,o)-distance(b,o)).slice(0,6))mark(z,4);
      if(has(p,43,key)){buff(p,'ambush',6);p.perk.ambush=5;}
    }
  }
  function remoteView(p){
    return p.perk.view??={device:p.remote,at:s.time,targets:new Map()};
  }
  function advance(dt){
    for(const job of jobs.filter(j=>j.at<=s.time))job.fn();
    jobs=jobs.filter(j=>j.at>s.time);
    for(const o of s.skills.objects)areaEffects(o);
    fields=fields.filter(f=>f.until>s.time);
    for(const f of fields){
      if(f.line){
        for(const z of s.mobs)if(z.hp&&gap(f.line,z)<=f.r){
          if(once(f,'contact',z))cue('slow',z,{target:z});
          slow(z,.06);
        }
      }
      else for(const q of s.party)if(q.hp&&!f.aid.has(q)&&distance(q,f.at)<=f.r){
        const before=q.hp;
        heal(q,15);f.aid.add(q);
        if(q.hp>before){
          const prior=q.perk.mending;
          q.perk.mending={at:s.time,amount:q.hp-before+(prior?.at===s.time?prior.amount:0)};
          cue('heal',q,{target:q});
        }
      }
    }
    for(const p of s.party){
      const a=p.perk,k=p.kit;
      if(!p.hp){a.view=a.move=a.healing=null;a.shield=0;continue;}
      advanceDrones(s,p,dt,hit);
      if(s.collapse)return;
      if(a.protectedUntil<=s.time)a.shield=0;
      if(a.move==='jump'&&!k.flight&&!p.height&&!p.rise||a.move==='dash'&&!k.dash){a.move=null;moved(p,p);}
      if(a.healing&&!k[a.healing]){
        a.healing=null;regenerate(p);
      }
      if(p.remote){
        const view=remoteView(p);
        if(has(p,44)&&!view.granted&&s.time-view.at>=.5&&ready(p,44,15)){
          view.granted=true;view.shield=Math.min(35,50-a.shield);
        }
      }else if(a.view){
        const v=a.view;a.view=null;
        if(v.targets.size&&has(p,45)&&ready(p,45,10)){buff(p,'speed',4,.25);buff(p,'kick',4,.35);}
        if(v.targets.size&&has(p,47)&&ready(p,47,15)){
          const recent=[...v.targets].filter(([z,t])=>z.hp&&s.time-t<=2).sort((a,b)=>b[1]-a[1]);
          for(const [z] of recent.slice(0,4))if(damage(z,p,45))cue('shock',z,{target:z,owner:p});
        }
      }
      if(value(p,'resist'))for(const k0 of ['chill','gateSlow','slow'])k[k0]=Math.max(0,k[k0]-dt);
      k.cardKick=1-value(p,'kick');k.cardSpread=1-value(p,'spread');
    }
  }
  function incoming(p,amount,z){
    if(z?.weakened>s.time)amount*=boss(z)?.88:.75;
    const cover=value(p,'cover');
    if(cover&&z?.action&&['AttackL','AttackR','Pounce','Cleave'].includes(z.action.name)){
      amount*=1-cover;cue('guard',p,{target:p});
    }
    for(const a of [p.perk.view,p.perk]){
      if(!a?.shield)continue;
      const blocked=Math.min(a.shield,amount);a.shield-=blocked;amount-=blocked;
    }
    return amount;
  }
  function bullet(z,p,zone){
    let mult=0,bonus=0;
    if(z.counter>s.time)mult+=.12;
    if(z.crack>s.time)mult+=.08;
    const marked=mult>0||z.focusUntil>s.time&&z.focusShots>0;
    if(value(p,'slayer'))mult+=boss(z)?.18:.08;
    if(z.followUp?.p===p&&z.followUp.until>s.time){bonus+=45;z.followUp=null;}
    if(z.focusUntil>s.time&&z.focusShots>0){bonus+=10;z.focusShots--;}
    const mark=z.precision;
    if(mark?.p===p&&mark.until>s.time&&mark.left>0&&['head','core'].includes(zone)){bonus+=25;mark.left--;}
    if(value(p,'extra')&&p.perk.extra>0){bonus+=15;p.perk.extra--;}
    if(value(p,'ambush')&&p.perk.ambush>0){bonus+=20;p.perk.ambush--;}
    if(marked)cue('markedHit',z,{target:z});
    return {multiplier:1+Math.min(.25,mult),bonus};
  }
  function killed(z,source){
    if(z.hunters)for(const [p,time] of z.hunters)if(time>s.time&&ready(p,22,5))longest(p,2);
    if(!source?.hp||!source.cards)return;
    if(has(source,trait.ghost)&&random()<.15){
      const item=source.guns[source.slot?source.botSlot:source.motion?.slot??1];
      if(item&&!item.infinite){
        const size=magazineSize(source,guns[item.id]);
        item.ammo=Math.min(size,item.ammo+Math.ceil(size*.2));
      }
    }
    if(has(source,trait.magic)&&random()<.1){
      const keys=['Q','C','E'].filter(k=>source.kit.refills[k]?.length);
      if(keys.length)recharge(source,keys[Math.min(keys.length-1,Math.floor(random()*keys.length))],.5);
    }
  }
  function reloadTime(p){
    const cut=Math.max(value(p,'mag'),value(p,'reload'));
    delete p.perk.buffs.mag;
    return 1-cut;
  }
  reset();
  return {signal,advance,reset,value,incoming,bullet,killed,reloadTime};
}
