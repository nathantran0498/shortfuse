import {operateDock} from './dock-driver.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {kindOf} from '../src/agents/skills.js';
import {agents,keys} from '../src/agents/agents.js';
import {readFileSync,existsSync} from 'node:fs';
import {scenario,waves,gates,types,stages} from '../src/modes/campaign/scenario-rules.js';
import {distance} from '../src/maps/arena.js';
import {teamBanter} from '../src/modes/campaign/scenario-voices.js';
import {createAbilityVoices} from '../src/audio/ability-voices.js';
import {advanceWeapon,fireGun} from '../src/weapons/inventory.js';
import {guns} from '../src/weapons/loadout.js';
import {cleanOptions} from '../src/core/controls.js';
const sim=(hero,notify=()=>{},stage)=>{
  let seed=115;
  return scenario(hero,notify,()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),null,stage);
};
const step=(s,t)=>{for(let i=0;i<Math.ceil(t*60);i++)s.tick(1/60);};
test('Campaign stage names follow the playable order and keep the final boss distinct',()=>{
  assert.deepEqual(stages.map(s=>s.name),['DOCK 07','STATION','GREENHOUSE','HIVEMIND']);
  assert.equal(types[stages.at(-1).boss].name,'The Hive');
});

test('4 allies, nav and fresh wallet after replay',()=>{
  for(const hero of Object.keys(agents)){
    const s=sim(hero);
    assert.equal(s.me.hero,hero);assert.equal(s.party.length,4);assert.equal(s.bots.length,3);
    assert.equal(new Set(s.party.map(p=>p.hero)).size,4);
    for(const [x,z] of gates){
      assert(s.arena.clear(x,z));
      for(const p of s.party)assert(s.arena.next({x,z},p));
    }
    assert(s.buy('health'));assert.equal(s.me.maxHP,130);
    assert(!s.buy('health'));assert(!s.buy('ak'));
    assert(s.buy('med'));assert.equal(s.cash,100);
    assert(s.start());assert(!s.start());assert(!s.buy('med'));assert.equal(s.cash,100);
    assert(!s.use('med'));s.me.hp=20;assert(s.use('med'));assert.equal(s.me.hp,80);
    const fresh=sim(hero);assert.equal(fresh.cash,900);assert.equal(fresh.me.hp,100);
  }
});
test('Bot support, player interaction, invulnerability and loss',()=>{
  const s=sim('Scout');s.start();
  s.me.hp=0;s.me.downAt=0;
  step(s,4.2);assert.equal(s.me.hp,50);assert(s.me.guard>0);
  assert.equal(s.bots.reduce((k,b)=>b.saves+k,0),1);
  const down=s.bots[0];
  Object.assign(down,{x:s.me.x+1,z:s.me.z,hp:0,downAt:s.time});
  s.interact=true;step(s,1.3);assert(down.revive>1);
  s.interact=false;step(s,.2);assert.equal(down.reviver!==s.me,true);
  s.interact=true;step(s,2.1);
  assert.equal(s.me.saves,1);assert(down.hp>0);
  for(const p of s.party){p.hp=0;p.downAt=s.time;}
  step(s,.1);assert.equal(s.phase,'lost');assert(!s.start());assert(!s.use('med'));
  assert.equal(s.mobs.length,0);assert.equal(s.pools.length,0);
});
test('Mob attacks use the impact times from the rig and cannot hurt through cover',()=>{
  const tracks={};
  for(const type of new Set(stages.flatMap(s=>s.models))){
    const b=readFileSync(new URL('../assets/models/outbreak/'+type+'.glb',import.meta.url));
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    tracks[type]=Object.fromEntries(gltf.animations.map(c=>[c.name,c.extras]));
  }
  const s=sim('Miro');s.start();step(s,1.61);
  for(const b of s.bots)b.kit.wait=b.fireIn=1000;
  const z=s.mobs[0];Object.assign(z,{x:0,z:2.7,recover:0});
  s.tick(1/60);assert(z.action);
  assert(Math.abs(z.action.impact-tracks.walker[z.action.name].actionTime)<.0001);
  step(s,.24);assert.equal(s.me.hp,100);
  step(s,.26);assert.equal(s.me.hp,86);
  z.kit.stun=2;step(s,.02);assert.equal(z.action,null);
  Object.assign(z,{x:5.5,z:.8});
  assert(!s.arena.open(z,{x:5.5,z:3.4}));
  s.me.x=5.5;s.me.z=3.4;step(s,.6);assert.equal(z.hp,175);assert.equal(s.me.hp,86);
});
test('Brute slam can be dodged and acid is delayed and expires',()=>{
  for(const type of ['brute','spitter']){
    const s=sim('Scout');s.start();step(s,1.61);
    const z=s.mobs[0];
    Object.assign(z,{type,hp:5000,x:0,z:type==='brute'?2:-4,recover:0,target:s.me,rethink:100});
    for(const b of s.bots)b.kit.wait=b.fireIn=1000;
    s.tick(1/60);
    assert.equal(z.action.name,type==='brute'?'GroundSlam':'AcidSpit');
    step(s,.74);assert.equal(s.me.hp,100);
    if(type==='brute'){
      s.me.z=8;step(s,.41);assert.equal(s.me.hp,100);
    }else{
      assert.equal(s.pools.length,1);step(s,.87);assert.equal(s.me.hp,91);
      s.me.z=8;step(s,2.6);assert.equal(s.pools.length,0);assert.equal(s.me.hp,91);
    }
  }
});
test('Play all waves, keep upgrades, count one bounty per kill, empty wave entities',()=>{
  let total=0,bounty=0;
  const seen=new Set(),s=sim('Myth',(kind,z)=>{
    if(kind==='spawn')seen.add(z.type);
    // Refuelling can end the wave with survivors. Only lethal hits pay.
    if(kind==='hit'&&!z.hp){total++;bounty+=types[z.type].bounty;}
  });
  s.buy('damage');
  for(let i=0;i<4;i++){
    const wallet=s.cash;
    bounty=0;
    assert.equal(s.wave,i);assert(s.start());assert.equal(s.damage,1);
    for(let frame=0;frame<60*120&&s.phase==='wave';frame++){
      operateDock(s);
      if(frame%13===0&&s.me.hp){
        const z=s.mobs.filter(z=>z.hp&&s.arena.open(s.me,z)).sort((a,b)=>distance(a,s.me)-distance(b,s.me))[0];
        if(z){
          if(s.mobs.length>=4&&s.me.kit.Q)s.skills.cast(s.me,'Q',0,0);
          s.hit(z,s.me,49);
          if(!z.hp){const paid=s.cash;s.hit(z,s.me,99);assert.equal(s.cash,paid);}
        }
      }
      s.tick(1/60);
    }
    assert.equal(s.phase,i<3?'shop':'won');
    assert.equal(s.remaining,0);assert.equal(s.mobs.length,0);assert.equal(s.pools.length,0);
    assert.equal(s.cash,wallet+bounty+(i<3?s.stage.waveBonus:0));
    if(i===0){assert.equal(s.cash,430);assert(!s.buy('m700'));}
    if(i===2){assert(s.buy('m700'));assert.equal(s.me.guns[1].id,'m700');}
  }
  assert.equal(seen.size,4);assert.equal(s.kills,total);assert.equal(s.cleared,4);
  assert(s.bots.every(b=>b.kills>0));
  assert.equal(s.kills,s.party.reduce((k,p)=>k+p.kills,0));
});


test('All 495 squads play only available ally interactions about a living teammate',()=>{
  const heroes=Object.keys(agents),clips=new Set();
  const silent=[];let count=0;
  function visit(squad,start){
    if(squad.length<4){
      for(let i=start;i<heroes.length;i++)visit([...squad,{hero:heroes[i],hp:100,team:0}],i+1);
      return;
    }
    count++;
    const line=teamBanter(squad,()=>0);
    for(let i=0;i<4;i++){
      const call=line();
      if(!call){silent.push(squad.map(p=>p.hero).sort());break;}
      const {name,p}=call;
      assert(squad.includes(p));
      const [speaker,kind,...subjects]=name.slice('round/'.length).split('-');
      assert.equal(speaker,p.hero.toLowerCase());assert.equal(kind,'ally');
      assert(squad.some(q=>q!==p&&subjects.includes(q.hero.toLowerCase())));
      clips.add(name);
    }
  }
  visit([],0);assert.equal(count,495);
  assert.deepEqual(silent,[['Dune','Miro','Speare','Suture']]);
  for(const name of clips)assert(existsSync(new URL('../assets/voices/'+name+'.mp3',import.meta.url)),name);
  const s=sim('Bruma');
  for(const bot of s.bots)bot.hp=0;
  assert.equal(teamBanter(s.party)(),undefined);
});
test('Only medkits and demolition grenades are consumables. Respect caps and refunds',()=>{
  const s=sim('Miro');
  assert(!s.refund('rapid'));assert(!s.use('med'));
  assert(!s.buy('repair'));assert(s.buy('med'));assert(s.buy('med'));assert(!s.buy('med'));
  assert(s.refund('med'));assert.equal(s.med,2);assert.equal(s.cash,600);
  assert(s.buy('health'));assert(s.refund('health'));assert.equal(s.me.hp,100);
  assert(s.start());assert(!s.refund('med'));
  assert(!s.use('med'));assert.equal(s.med,2);
  s.me.hp=88;assert(s.use('med'));assert.equal(s.me.hp,100);
  assert(!s.use('repair'));assert(!s.use('rapid'));
  s.me.hp=0;assert(!s.use('med'));
});
test('Unlimited reserve survives repeated reloads on both slots while magazine stays finite',()=>{
  for(const gun of Object.values(guns)){
    const s=sim('Scout'),p=s.me;
    p.cash=10000;
    for(let i=0;i<3;i++)assert(s.buy('rapid'));
    if(p.guns[gun.slot].id!==gun.id)assert(s.buy(gun.id));
    s.start();
    const item=p.guns[gun.slot];
    p.motion={slot:gun.slot,play(action){this.active=action;this.reloading=action.endsWith('Reload');},
      advance(){this.active=null;this.reloading=false;}};
    for(let i=0;i<12;i++){
      item.ammo=0;
      assert.equal(fireGun(p),false);advanceWeapon(p,.01);
      assert(p.motion.reloading);advanceWeapon(p,.01);
      assert.equal(item.ammo,gun.capacity);assert.equal(item.reserve,Infinity);
    }
    assert.equal(p.upgrades.rapid,3);
    assert(fireGun(p));assert.equal(item.ammo,gun.capacity-1);
    const elapsed=s.weaponStep(gun.delay/1.3);
    assert(Math.abs(elapsed-gun.delay)<1e-8);
    advanceWeapon(p,elapsed);
    assert(fireGun(p));
    p.bolt=0;p.motion.active='AKReload';
    assert.equal(s.weaponStep(.01),.01);
  }
});
test('Old custom numeric controls survive the addition of quick slots',()=>{
  const options=cleanOptions();
  for(const id of ['Digit5','Digit6','Digit7'])delete options.bindings[id];
  options.bindings.KeyR='Digit7';
  const keys=cleanOptions(options).bindings;
  assert.equal(keys.KeyR,'Digit7');assert.equal(keys.Digit7,undefined);
  assert.equal(keys.Digit5,'Digit5');assert.equal(keys.Digit6,undefined);
});
test('Upgrades have independent price ladders, exact undo and no cross-wave refunds',()=>{
  const s=sim('Warden');
  s.me.cash=12000;
  for(const [id,costs] of [['health',[500,750,1250,2000,3750]],['magazine',[500,750,1250,2000,3750]],['damage',[650,1000,1800,3000,5250]],['rapid',[500,1250,3000]],['fire',[1250,3000,6000]],['blast',[1250,3000,6000]]]){
    for(const cost of costs){
      const before=s.cash;
      assert.equal(s.price(id),cost);assert(s.buy(id));
      assert.equal(s.cash,before-cost);assert.equal(s.refundPrice(id),cost);
      assert.equal(s.price('med'),300);
    }
    assert(!s.buy(id));assert.equal(s.price(id),0);
    for(const cost of costs.reverse()){
      const before=s.cash;
      assert(s.refund(id));assert.equal(s.cash,before+cost);
      assert.equal(s.price(id),cost);
    }
    assert(!s.refund(id));
  }
  assert.equal(s.me.maxHP,100);assert.equal(s.me.hp,100);assert.equal(s.cash,12000);
  s.me.cash=1249;assert(s.buy('health'));assert(!s.buy('health'));assert.equal(s.cash,749);
  assert(s.start());
  while(s.phase==='wave'&&s.clock<60){
    operateDock(s);
    for(const z of s.mobs)if(z.hp)s.hit(z,s.me,1000);
    s.tick(1/60);
  }
  assert.equal(s.phase,'shop');assert.equal(s.health,1);
  assert(!s.refund('health'));assert.equal(s.price('health'),750);
  assert(s.buy('health'));assert(s.refund('health'));assert(!s.refund('health'));
  assert.equal(s.me.maxHP,130);
});
for(const stage of stages)test(stage.name+' · all 48 native abilities cast, spend charges and tick',()=>{
  for(const hero of Object.keys(agents))for(const key of keys){
    const calls=[];
    const s=sim(hero,(kind,p,voice)=>{if(kind==='skillVoice')calls.push([p,voice]);},stage),p=s.me,a=s.skills;
    s.start();
    for(const b of s.bots)b.kit.wait=b.fireIn=999;
    p.kit.X=agents[hero].X.max;
    const kind=kindOf(p,key),wall=['atomizer','camera','rift','gate'].includes(kind);
    if(wall)p.z=stage.id===2?0:2;
    const at=kind==='tether'?p:{x:0,z:-5};
    assert(a.cast(p,key,wall?-Math.PI/2:0,wall?-.15:-.45,false,at),hero+' '+key);
    assert.equal(calls.length,1);assert.equal(calls[0][0],p);assert.equal(calls[0][1],key);
    assert.equal(p.kit[key],key==='X'?0:agents[hero][key].max-1);
    step(s,8);assert(s.mobs.length>0||s.kills>0);
    assert(s.party.every(q=>Number.isFinite(q.x+q.z+q.hp)),kind);
    a.clear();assert.equal(a.objects.size,0);assert.equal(a.pings.size,0);
    assert.equal(s.arena.boxes.length,stage.layout.walls.length);
  }
});
test('Regular charges refill after 20 seconds. Ultimate points carry across waves',()=>{
  const s=sim('Bastion');s.start();
  const {me,skills}=s;
  assert.equal(me.kit.X,3);assert.equal(me.kit.E,2);
  assert(skills.cast(me,'E',0,0,false,{x:0,z:0}));
  for(let i=0;i<1199;i++)skills.advance(1/60);
  assert.equal(me.kit.E,1);skills.advance(1/60);assert.equal(me.kit.E,2);
  step(s,1.7);
  s.hit(s.mobs[0],me,500);assert.equal(me.kit.X,3);
  me.kit.X=8;assert(skills.cast(me,'X',0,0,false,{x:0,z:-3}));assert.equal(me.kit.X,0);
  let before;
  while(s.phase==='wave'&&s.clock<60){
    operateDock(s);
    for(const z of s.mobs)if(z.hp)s.hit(z,s.bots[0],500);
    before=me.kit.X;s.tick(1/60);
  }
  assert.equal(s.phase,'shop');assert(s.start());assert.equal(me.kit.X,Math.min(before+2,8));
  assert.equal(me.kit.E,2);
});
test('Warden intercepts acid only while active, up to three times with a delay',()=>{
  const lines=[];
  const s=sim('Warden',(kind,p,key)=>{if(kind==='skillVoice'&&p===s.me)lines.push(key);});s.start();
  const {me,skills}=s;
  assert(skills.cast(me,'Q',0,-.96));
  const o=skills.owned(me,'interceptor');
  const acid={x:0,z:1,sx:0,sz:-5,age:.54};
  assert(!skills.intercept(acid));step(s,.8);
  assert(skills.cast(me,'Q',0,0));assert(skills.intercept(acid));
  assert(!skills.intercept(acid));step(s,.67);assert(skills.intercept(acid));
  step(s,.67);assert(skills.intercept(acid));step(s,.67);assert(!skills.intercept(acid));
  assert.equal(o.hits.length,3);assert.deepEqual(lines,['Q','q-first-intercept']);
});

test('PvE preloads recorded ability lines, allied ultimates and only local invalid placements',()=>{
  for(const hero of Object.keys(agents)){
    const s=sim(hero),loaded=new Set(),heard=[];
    const voices=createAbilityVoices({
      preloadAnnouncement:name=>loaded.add(name),
      announce:(name,level,far,p)=>{heard.push({name,p});return {pause(){}};}
    },s.me);
    voices.preload([...s.party,{hero,team:1}],{skillsOnly:true});
    for(const name of loaded){
      assert.match(name,/^(abilities\/|ultimate-v2\/.*-ally$)/);
      assert(existsSync(new URL('../assets/voices/'+name+'.mp3',import.meta.url)),name);
      if(name.includes('-invalid-'))assert(name.startsWith('abilities/'+hero.toLowerCase()+'-'));
    }
    for(const player of s.party)for(const key of keys){
      voices.speak(player,key);
      const last=heard.at(-1),id=player.hero.toLowerCase();
      assert.equal(last.p,player);
      assert.equal(last.name,key==='X'?'ultimate-v2/'+id+'-ally':'abilities/'+id+'-'+key.toLowerCase()+'-a');
      assert(loaded.has(last.name));
    }
  }
});

test('A bot casts with its own voice, Vitra recalls and a failed cast never plays a success line',()=>{
  const lines=[];
  const s=sim('Vitra',(kind,p,key)=>{if(kind==='skillVoice')lines.push([p.hero,key]);});
  s.start();
  const p=s.me;
  assert(s.skills.cast(p,'E',0,0));assert(s.skills.cast(p,'E',0,0));
  assert(!s.skills.cast(p,'E',0,0));
  assert.deepEqual(lines,[['Vitra','E'],['Vitra','e-recast']]);
  step(s,3);
  assert(lines.some(([hero])=>hero!=='Vitra'));
});

test('Five regular kills or one boss grant a personal point. A boss does not spend partial progress across maps',()=>{
  const s=sim('Warden');
  s.wave=3;s.cleared=3;s.start();
  const [helper,other]=s.bots;
  for(const p of s.bots)p.kit.wait=p.fireIn=999;
  let regular=0,boss=0;
  while(s.phase==='wave'&&s.clock<70){
    operateDock(s);
    for(const z of s.mobs)if(z.hp){
      if(types[z.type].boss){
        assert.equal(regular,4);assert.equal(s.me.kit.X,3);
        s.hit(z,s.me,100000);s.hit(z,s.me,100000);
        assert.equal(s.me.kit.X,4);boss++;
      }else if(regular<4){
        s.hit(z,s.me,100000);regular++;
        assert.equal(s.me.kit.X,3);
      }else{
        const p=helper.kills<5?helper:other;
        s.hit(z,p,100000);
        if(p===helper)assert.equal(p.kit.X,p.kills===5?4:3);
      }
    }
    s.tick(1/30);
  }
  assert.equal(boss,1);assert.equal(s.me.kills,5);assert.equal(s.me.kit.X,4);
  assert(s.nextStage());assert(s.start());assert.equal(s.me.kit.X,6);
  for(const p of s.bots)p.kit.wait=p.fireIn=999;
  step(s,1.7);s.hit(s.mobs[0],s.me,100000);assert.equal(s.me.kit.X,7);
  assert.equal(s.me.kills,6);assert.equal(helper.kit.X,6);
  assert.equal(sim('Warden').me.regularKills,0);
});

test('Suture X interrupts an OUTBREAK attack and speaks once for the captured zombie',()=>{
  const calls=[];
  const s=sim('Suture',(type,p,event)=>{if(type==='skillVoice'&&p.hero==='Suture')calls.push(event);});
  s.start();
  for(const bot of s.bots)bot.kit.wait=bot.fireIn=999;
  step(s,1.61);
  const z=s.mobs[0],p=s.me;
  Object.assign(z,{x:p.x,z:p.z-1.1,recover:0});
  s.tick(1/60);assert(z.action);
  p.kit.X=8;
  assert(s.skills.cast(p,'X',0,0));
  step(s,.2);
  assert(z.kit.cocoon>6 && !z.action);
  const at=[z.x,z.z,p.hp];
  step(s,.8);
  assert.deepEqual([z.x,z.z,p.hp],at);
  assert.deepEqual(calls,['X','x-caught']);
});
