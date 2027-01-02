// Keep ECHO's world, actors and targeting. Share the campaign economy, gear,
// loadout and drone simulations with OUTBREAK.
import {agents} from '../../agents/agents.js';
import {guns,store,offer,purchase,refundPrice,refundItem,freshGun,magazineSize} from '../../weapons/loadout.js';
import {shopItems,upgrades,levels,upgrade,equipBots,supplyLimit,hasTrait,trait} from './scenario-kit.js';
import {stages,difficulties} from './scenario-stages.js';
import {armDrones,advanceDrones} from './scenario-drones.js';
import {agentCards,awardCard} from './scenario-cards.js';
import {d,raised} from './breach-path.js';
export const cardKey=c=>'card'+c.id+(c.key||'');
const skillIDs=[48,50,52,53,54,55];
const library=new Map();
export function pool(hero){
  if(!library.has(hero)){
    const cards=agentCards(hero).filter(c=>c.id>=56||skillIDs.includes(c.id));
    library.set(hero,Object.fromEntries(cards.map(c=>[cardKey(c),c])));
  }
  return library.get(hero);
}
export function freshMember(hero){
  return {hero,chips:[],seen:[],gun:'mp5',sidearm:'usp',money:900,armor:0,hp:100,damage:0,kills:0,saves:0,
    regularKills:0,ultimate:3,med:1,frag:0,upgrades:levels(),planStep:0,lastShop:-1,slot:1,armorTier:null};
}
function aliases(p){
  for(const [key,field] of [['maxHP','max'],['cash','money'],['grenade','frag']])
    Object.defineProperty(p,key,{configurable:true,get(){return this[field]},set(n){this[field]=n}});
}
export function grant(p,key,rng){
  const card=pool(p.hero)[key];
  if(card){
    const actor={...p,cash:p.money,cards:[],maxHP:100+p.upgrades.health*30};
    awardCard(actor,card,rng);
    p.money=actor.cash;
    for(const k of ['hp','armor','armorTier','medicCycle'])if(actor[k]!=null)p[k]=actor[k];
  }
  p.chips.push(key);
}
export const cap=(p,slot=p.slot)=>magazineSize(p,guns[slot===2?p.sidearm||'usp':p.gun]);
export const scaled=(g,list)=>{
  if(!g.rules)return list;
  const n=Math.round(list.length*g.rules.count);
  return Array.from({length:n},(_,i)=>list[i%list.length]);
};
export function adapt(g,p){
  aliases(p);p.team=0;
  p.max=100+30*p.upgrades.health;
  p.cards=p.chips.map(k=>pool(p.hero)[k]).filter(Boolean);
  p.guns={1:freshGun(p.gun),2:freshGun(p.sidearm)};
  p.perk={};p.duck=0;p.ultMax=agents[p.hero].X.max;
  p.cd={Q:0,C:0,E:0};p.refills={Q:[],C:[],E:[]};
  armDrones(p);
  p.refresh=()=>{
    p.mags=[0,cap(p,1),cap(p,2)];p.ammo=p.mags[1];
    p.armed=false;p.trap=null;p.shieldHP=0;p.boost=false;
    for(const k in p.cd){p.cd[k]=0;p.refills[k]=[]}
  };
  p.refresh();
}
export function openStore(g,entry){
  const p=g.me,stage=stages[g.mapIndex],wave=entry?g.s.phase-1:g.s.phase;
  for(const a of g.party){
    if(!entry){
      a.money+=stage.waveBonus;
      a.ultimate=Math.min(a.ultMax,a.ultimate+2);
    }
    if(!a.hp)a.hp=Math.ceil(a.max/2);
    a.refresh();
  }
  const bots=g.party.slice(1);
  for(const a of bots){
    a.slot=a.id;
    a.gun=g.mapIndex||wave>=2?(a.id===2?'ak':'acr'):'mp5';
    if(a.guns[1].id!==a.gun)a.guns[1]=freshGun(a.gun);
    if(g.mapIndex)a.armor=Math.max(a.armor,g.mapIndex>=2?50:25);
  }
  equipBots({stage,wave,bots,destination:stages[g.mapIndex+1],wavePlan:{final:g.mapIndex===3&&wave===3,groups:[['a','b','c','d']]}});
  for(const a of bots)a.refresh();
  p.gunReceipts={};p.vestReceipt=null;p.armorBought=false;p.spent=0;
  if(p.armor&&!p.armorTier)p.armorTier=p.armor>25?'heavy':'light';
  const receipts={},carried={...p.guns};
  const count=k=>shopItems[k].prices?p.upgrades[k]:p[k];
  g.count=count;
  g.price=k=>store[k]?offer(p,k).cost:count(k)>=supplyLimit(p,k)?0:shopItems[k].prices?.[count(k)]??shopItems[k].price;
  g.refundable=k=>store[k]?refundPrice(p,k):receipts[k]?(shopItems[k].prices?.[count(k)-1]??shopItems[k].price):0;
  g.available=k=>{
    if(store[k]){const q=offer(p,k);return !q.blocked&&!q.owned&&!q.missing}
    return !!shopItems[k]&&g.price(k)>0&&p.money>=g.price(k);
  };
  g.buy=(k,refund=false)=>{
    if(g.mode!=='shop'||(!store[k]&&!shopItems[k]))return false;
    if(refund?!g.refundable(k):!g.available(k))return false;
    if(store[k]){
      const slot=store[k].slot;
      if(refund){refundItem(p,k);if(slot)p.guns[slot]=carried[slot]}
      else{
        if(slot)carried[slot]=p.guns[slot];
        if(!purchase(p,k))return false;
      }
      p.gun=p.guns[1].id;p.sidearm=p.guns[2].id;
      if(slot)g.swap(slot,true);
    }else{
      const sign=refund?-1:1;
      p.money+=refund?g.refundable(k):-g.price(k);
      if(shopItems[k].prices)upgrade(p,k,sign);else p[k]+=sign;
      receipts[k]=(receipts[k]||0)+sign;
    }
    p.refresh();return true;
  };
}
export function equip(g,index,level){
  g.mapIndex=index;g.rules=difficulties[level];
  if(index!==2){
    const b=g.boss;
    b.hp=b.max=Math.round(b.max*(g.nexus?g.rules.hiveHP:g.rules.hp));
  }
  g.bossCredit=(p,amount)=>{
    p.ultimate=Math.min(p.ultMax,p.ultimate+1);
    for(const member of g.party)member.money+=amount;
  };
  const scale=e=>{
    Object.defineProperty(e,'height',{get(){return this.y},configurable:true});
    if(e.copy||e.twin||e.adjusted)return;
    e.hp=e.max=Math.round(e.max*g.rules.hp);e.speed*=g.rules.speed;e.adjusted=true;
  };
  g.enemies.forEach(scale);
  const spawn=g.spawn;
  g.spawn=(...args)=>{const e=spawn(...args);scale(e);return e};
  g.openStore=entry=>openStore(g,entry);
  g.droneState={
    get time(){return g.time},get phase(){return g.mode==='live'&&(!g.queue||g.cleaning)?'wave':'shop'},
    get grenades(){return g.shots.filter(q=>q.kind==='grenade')},
    party:g.party,mobs:g.enemies,skills:{separated:()=>false},
    arena:{open:(p,e)=>e.y==null?g.nav.sight(p,{...e,y:p.y}):g.nav.sight(raised(p,1.4),raised(e,e.eye*.8)),ground:()=>0}
  };
  for(const p of g.party){
    Object.defineProperty(p,'height',{get(){return this.y},configurable:true});
  }
}
export function spendCharge(g,p,k){
  const cooldown=g.rules.refill*(p.overclock?.8:1);
  if(k!=='X'){
    p.refills[k].push(cooldown);
    if(p.refills[k].length>=agents[p.hero][k].max)p.cd[k]=p.refills[k][0];
    if(p['card48'+k]&&!(p.shorten>g.time)){
      const id=Object.keys(p.cd).filter(id=>id!==k&&p.refills[id].length).sort((a,b)=>p.refills[b][0]-p.refills[a][0])[0];
      if(id){p.refills[id][0]-=3;p.shorten=g.time+8}
    }
    if(p['card50'+k])p.fastLoad=g.time+6;
  }else{
    p.ultimate=0;
    for(const id in p.cd){
      if(hasTrait(p,trait.magic)){p.cd[id]=0;p.refills[id]=[]}
      else if(p.card52X&&p.refills[id].length)p.refills[id][0]-=6;
    }
    if(p.card54X)p.power=g.time+8;
    for(const ally of g.party)if(ally.hp){
      if(p.card55X)ally.hasteFire=g.time+6;
      if(p.card53X&&d(p,ally)<=10){ally.shieldHP=35;ally.shieldUntil=g.time+6}
    }
  }
}
const bounty={Trooper:10,Sentry:25,Wasp:25,Engineer:35,Marksman:35,Bulwark:50,Specter:50,Juggernaut:100,Replica:100};
export function kill(g,p,e){
  if(!e.twin)for(const a of g.party)a.money+=bounty[e.type]||10;
  if(e.twin||++p.regularKills%5===0)p.ultimate=Math.min(p.ultMax,p.ultimate+1);
  if(p.card63&&g.rand()<.15){
    if(p.id)p.ammo=Math.min(cap(p,1),p.ammo+Math.ceil(.2*cap(p,1)));
    else if(p.slot<3)p.mags[p.slot]=Math.min(cap(p),p.mags[p.slot]+Math.ceil(.2*cap(p)));
  }
  if(p.card65&&g.rand()<.1){
    const keys=Object.keys(p.cd).filter(k=>p.refills[k].length);
    if(keys.length)p.refills[keys[Math.floor(g.rand()*keys.length)]][0]-=.5;
  }
}
export function shotEffect(g,e,p,zone,n,pos){
  const {fire,blast}=p.upgrades;
  const direct=n*(1+.2*p.upgrades.damage)*(g.time<p.power?(e.twin||e===g.boss?1.18:1.08):1);
  if(e===g.boss)g.boss.hurt(g,zone,direct,p);else g.harm(e,zone,direct,p,pos);
  if(blast){
    for(const o of g.enemies)if(o.hp&&d(o,pos)<=1.6&&Math.abs(o.y-pos.y)<3&&g.nav.sight(pos,raised(o,o.eye*.7)))g.harm(o,'body',5*blast,p,raised(o,o.eye*.7));
    g.emit('splash',{pos,r:1.6});
    if(e===g.boss&&e.hp)e.hurt(g,zone,5*blast,p);
  }
  if(fire&&e.hp){
    const burns=e.burns??=new Map();
    burns.set(p,{left:4,next:burns.get(p)?.next??.5,zone});
  }
}
export function upkeep(g,dt){
  for(const p of g.party){
    for(const k in p.cd){
      const left=p.refills[k];
      for(let i=0;i<left.length;i++)left[i]-=dt;
      while(left.length&&left[0]<=1e-8)left.shift();
      p.cd[k]=left.length>=agents[p.hero][k].max?left[0]:0;
    }
    if(!p.hp)continue;
    advanceDrones(g.droneState,p,dt,(e,who,n)=>g.harm(e,'body',n,who,raised(e,e.eye*.8)));
    if(!p.id||p.action||p.saving)continue;
    if(p.med&&p.hp<=p.max*.52){p.med--;p.hp=Math.min(p.max,p.hp+60)}
    if(p.frag&&!(g.time<p.nextFrag)){
      const target=g.enemies.find(e=>e.hp&&d(e,p)>4&&d(e,p)<16&&g.nav.sight(raised(p),raised(e))&&g.enemies.filter(q=>q.hp&&d(q,e)<3.5).length>=2);
      if(target){p.frag--;p.nextFrag=g.time+3;g.throwable(p,'grenade',target)}
    }
  }
  for(const e of [...g.enemies,g.boss])if(e.hp&&e.burns)for(const [p,b] of e.burns){
    b.next-=dt;
    if(b.next<=0){
      const n=3*p.upgrades.fire;
      if(e===g.boss)e.hurt(g,b.zone,n,p);else g.harm(e,'body',n,p,raised(e,e.eye*.8));
      b.next+=.5;if(!--b.left)e.burns.delete(p);
    }
  }
}
