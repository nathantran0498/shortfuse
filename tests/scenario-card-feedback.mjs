import {tile} from '../src/modes/campaign/card-sprites.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {scenario} from '../src/modes/campaign/scenario-rules.js';
import {agentCards} from '../src/modes/campaign/scenario-cards.js';
import {cardEffects} from '../src/modes/campaign/scenario-card-effects.js';
import {cardMark,cardBuff,linked,rescueHint} from '../src/modes/campaign/scenario-card-status.js';
import {synthesize} from '../src/audio/weapon-audio.js';

function trial(hero,ids,key){
  const cues=[],hits=[],audio=[],root=new T.Group();
  let view;
  const s=scenario(hero,(kind,e,...data)=>{
    if(kind==='cardFx')cues.push(e);
    if(kind==='hit')hits.push([e,...data]);
    view?.receive(kind,e,data[2]);
  },()=>.42);
  const p=s.me;
  for(const id of ids){
    const card=agentCards(hero).find(c=>c.id===id&&c.key===key);
    assert(card,hero+' '+id);p.cards.push(card);
  }
  view=cardEffects(root,s,{play:name=>audio.push(name)});
  s.start();
  for(const b of s.bots)b.kit.wait=b.fireIn=999;
  const o={x:p.x,z:p.z,owner:p,key};
  const enemy=(dx=1,type='walker')=>{
    const z={type,team:1,x:p.x+dx,z:p.z,hp:400,kit:{},yaw:0,height:0};
    s.mobs.push(z);return z;
  };
  const draw=()=>view.update(p);
  const step=dt=>{s.time+=dt;s.perks.advance(dt);draw();};
  const signal=(kind,q)=>s.perks.signal(kind,o,q);
  return {s,p,o,cues,hits,signal,enemy,view,audio,step,draw,batch:root.getObjectByName('Card cues')};
}

test('Heat ticks only three times. Pull starts at the burst and bosses take damage at 350 ms',()=>{
  const {p,signal,step,cues,enemy,hits,batch}=trial('Myth',[1,2],'C');
  const near=enemy(),boss=enemy(-3,'brute');
  signal('burst');signal('burst');
  assert.deepEqual(cues.map(e=>[e.kind,e.r,e.life]),[['heat',2.5,3],['pull',4,.35]]);
  step(.34);assert(batch.visible);assert.equal(hits.length,0);
  step(.01);assert.equal(boss.hp,340);assert(near.x<p.x+1);
  assert.equal(cues.at(-1).kind,'drag');
  step(.65);step(1);step(1);step(.23);
  assert.deepEqual(hits.map(h=>h.slice(2)),[[60,'card'],[18,'card'],[18,'card'],[18,'card']]);
  assert(!batch.visible);
});

test('Spread affects bystanders once. Focus counts shared shots and marks only actual hits',()=>{
  const {p,s,signal,enemy,cues}=trial('Warden',[13,14],'C');
  const a=enemy(),b=enemy(-1);
  signal('snare',a);signal('snare',b);signal('snare',a);
  assert.equal(cues.filter(e=>e.kind==='spread').length,1);assert.equal(b.hindered,.35);
  assert.match(cardMark(a,s.time),/5\/5/);
  for(let i=0;i<6;i++)s.bullet(a,i%2?p:s.bots[0],1);
  assert.equal(cues.filter(e=>e.kind==='markedHit').length,5);
  assert.equal(a.hp,344);assert.equal(cardMark(a,s.time),'');
});

test('Counter needs an interrupted attack. Crack and counter share one expiring marker and hit accent',()=>{
  const {s,p,signal,enemy,cues}=trial('Warden',[10,39],'X');
  const a=enemy(),b=enemy(-1);
  a.action={name:'Leap'};b.action={name:'Leap',fired:true};
  signal('control',a);signal('control',b);signal('beam',a);
  assert.deepEqual(cues.map(c=>c.kind),['counter','crack']);
  assert.match(cardMark(a,0),/12%/);assert.match(cardMark(a,4),/8%/);assert(!cardMark(a,5));
  s.bullet(a,p,100);assert.equal(a.hp,280);
  assert.equal(cues.filter(e=>e.kind==='markedHit').length,1);
});

test('Trap and aid share a device trigger. Aid fades per recipient, heals once and expires after six seconds',()=>{
  const {signal,p,enemy,step,cues,batch}=trial('Scout',[24,27],'E');
  p.hp=94;const z=enemy();
  signal('device');signal('device');step(.1);
  const aid=cues.find(c=>c.kind==='aid');
  assert.equal(cues.filter(c=>c.kind==='trigger').length,1);assert.equal(z.hp,315);
  assert(aid.aid.has(p));assert.equal(p.perk.mending.amount,6);assert.equal(p.hp,100);
  p.hp=50;step(1);assert.equal(p.hp,50);assert(batch.visible);
  assert.equal(cues.filter(c=>c.kind==='heal').length,1);
  step(5);assert(!batch.visible);
});

test('Wall benefits share a boundary and expire separately. Fire flashes once and the fence starts on removal',()=>{
  const {s,o,p,enemy,cues,signal,step,batch}=trial('Bastion',[32,33,34,35],'C');
  Object.assign(o,{kind:'wall',w:4,yaw:0,age:.1});
  s.skills.objects.add(o);
  const z=enemy();
  step(.1);step(.1);
  assert.deepEqual(cues.map(c=>c.kind),['wall','fireline']);assert.equal(z.hp,335);
  assert.match(cardBuff(s),/Hầm trú · Điểm tựa/);
  assert.equal(Math.round(s.perks.incoming(p,100,{action:{name:'Cleave'}})),82);
  assert.equal(cues.at(-1).kind,'guard');
  o.age=8.3;step(8.1);assert.equal(cardBuff(s),'Điểm tựa');
  assert.equal(s.perks.incoming(p,100,{action:{name:'Cleave'}}),100);
  s.skills.objects.delete(o);signal('remove');step(.1);
  assert.deepEqual(cues.slice(-2).map(c=>c.kind),['fence','slow']);assert.equal(z.hindered,.35);
  assert(batch.visible);assert(!cardBuff(s));
  step(.1);assert.equal(cardMark(z,s.time),'Chậm');
  assert.equal(cues.filter(e=>e.kind==='slow').length,1);
  step(4);assert(!batch.visible);assert.equal(cardMark(z,s.time),'');
});

test('Echo follows only the first target for one second and detonates at its latest position',()=>{
  const {signal,step,enemy,cues,batch}=trial('Vitra',[38],'X');
  const z=enemy(),other=enemy(-1);
  signal('beam',z);signal('beam',other);step(.5);
  assert.deepEqual(cues.map(c=>c.kind),['charge']);assert(batch.visible);
  z.z-=1;step(.5);
  assert.equal(cues.at(-1).kind,'echo');assert.equal(cues.at(-1).z,z.z);
  assert.equal(z.hp,350);assert.equal(other.hp,350);
});

test('Only lured decoys explode, at their final position',()=>{
  const {signal,o,enemy,cues}=trial('Coda',[40],'Q');
  const z=enemy();
  signal('remove');assert.equal(cues.length,0);
  signal('lure',z);signal('lure',z);o.z-=1;signal('remove');
  assert.deepEqual(cues.map(c=>c.kind),['armed','decoy']);
  assert.equal(cues.at(-1).z,o.z);assert.equal(z.hp,305);
});

test('Remote shock flashes at most four recent victims and never plays a hit for a concealed hunter',()=>{
  const {p,o,signal,step,cues,enemy,hits}=trial('Scout',[47],'C');
  p.remote=o;
  signal('detect',enemy(1,'stalker'));step(.1);p.remote=null;step(.1);
  assert.equal(cues.length,0);assert.equal(hits.length,0);
  step(16);p.remote=o;
  for(let i=0;i<6;i++)signal('detect',enemy(i));
  p.remote=null;step(.1);
  assert.equal(cues.filter(c=>c.kind==='shock').length,4);assert.equal(hits.length,4);
});

test('Link and rescue show only available actions. A fast rescue keeps its original duration after expiry',()=>{
  const {p,s,signal,cues}=trial('Myth',[49,51],'Q');
  const [a,b]=s.bots;
  Object.assign(a,{x:p.x+2,z:p.z});Object.assign(b,{x:p.x-1,z:p.z,hp:0,downAt:0});
  signal('spend');assert(linked(s,a));assert.match(cardBuff(s),/Cấp cứu 6s · Sát cánh 3s/);
  s.perks.signal('spend',{owner:a,key:'Q'});
  assert(!linked(s,a));assert.equal(p.perk.shield,20);assert.equal(a.perk.shield,20);
  assert.match(rescueHint(s,b),/1,25s/);
  s.time=5.94;s.interact=true;s.tick(.04);s.tick(.04);
  assert.deepEqual(cues.map(e=>e.kind),['link','rescue']);
  assert.equal(cardBuff(s),'');assert.match(rescueHint(s,b),/1,25s/);
  assert(b.revive>.12);s.tick(1.18);assert(b.hp);
});

test('A crowd of simultaneous cues is bounded, respects cover, and leaves no delayed audio or particles',()=>{
  const {s,view,draw,batch,audio,enemy,p}=trial('Scout',[],'C');
  const emit=(kind,data={})=>view.receive('cardFx',{kind,x:p.x,z:p.z,r:3,...data});
  for(let i=0;i<80;i++)emit('trigger',{x:i%12,z:i%7});
  for(let i=0;i<20;i++)emit('crack',{target:enemy(i)});
  draw();assert.equal(audio.length,1);assert(batch.count>0&&batch.count<=batch.instanceMatrix.count);
  assert(batch.instanceMatrix.array.every(Number.isFinite));
  s.time+=.1;emit('heat');draw();assert.equal(audio.length,1);
  view.receive('waveComplete');draw();assert(!batch.visible);assert.equal(batch.count,0);
  s.arena.open=()=>false;emit('heat');draw();assert.equal(batch.count,0);
  view.receive('end');draw();assert(!batch.visible);
});

test('Overlapping blasts keep the widest front, while a local rescue wins the sound slot',()=>{
  const {s,p,view,draw,batch,audio}=trial('Scout',[],'C');
  s.arena.open=()=>true;
  const emit=(kind,r,target)=>view.receive('cardFx',{kind,x:p.x,z:p.z,r,target});
  emit('trigger',3);emit('decoy',3.5);emit('spread',3);emit('rescue',undefined,p);
  s.time+=.15;draw();
  assert.deepEqual(audio,['cardRescue']);
  const merged=batch.instanceMatrix.array.slice(0,batch.count*16);
  view.receive('end');
  emit('decoy',3.5);s.time+=.15;draw();
  const single=batch.count;
  assert(merged.length>single*16); // Rescue still visible alongside the wave.
  assert.deepEqual(batch.instanceMatrix.array.slice(0,single*16),merged.slice(0,single*16));
  emit('rescue',undefined,p);draw();
  assert.equal(batch.count*16,merged.length);
  s.time+=.2;emit('decoy',3.5);draw();
  assert.deepEqual(audio,['cardRescue','cardDecoy']);
  s.time+=.2;emit('decoy',3.5);draw();
  assert.deepEqual(audio,['cardRescue','cardDecoy','cardDecoy']);
});

test('Every high priority card has a playable, short spatial sound and finite transforms',()=>{
  const {s,view,draw,batch,p,enemy,audio}=trial('Scout',[],'C');
  const wall={owner:p,age:1};s.skills.objects.add(wall);
  for(const kind of ['heat','pull','counter','spread','focus','trigger','aid','wall','fireline','support','fence','charge','echo','crack','decoy','shock','rescue','link','heal']){
    const e={kind:kind==='support'?'wall':kind,x:p.x,z:p.z,life:1};
    if(['heat','pull','spread','trigger','aid','echo','decoy'].includes(kind))e.r=3;
    if(['wall','support','fireline','fence'].includes(kind)){
      e.r=3;e.line=[p,{x:p.x+3,z:p.z}];
      if(e.kind==='wall')Object.assign(e,{wall,cover:kind==='wall',support:kind==='support',life:8});
    }
    if(kind==='aid')e.aid=new Set();
    if(['counter','focus','crack','charge','shock','rescue','link','heal'].includes(kind))Object.assign(e,{target:enemy(),owner:p,ally:p});
    const n=audio.length;
    view.receive('cardFx',e);
    s.time+=.12;draw();
    assert.equal(audio.length,n+1,kind);
    const samples=synthesize(audio.at(-1));
    assert(samples.length<44100*.7&&samples.every(Number.isFinite)&&samples.some(x=>Math.abs(x)>.05),kind);
    if(kind!=='heal'){
      assert(batch.visible,kind);
      const style=batch.geometry.getAttribute('style');
      // A missing floor direction once shifted an RGB value into the quad width.
      const matrix=new T.Matrix4();
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,matrix);
        assert(matrix.elements.every(Number.isFinite)&&matrix.getMaxScaleOnAxis()<12,kind);
        assert(style.getY(i)>0&&style.getY(i)<2,kind);
        assert(Object.values(tile).includes(style.getX(i)),kind);
      }
    }
    view.receive('end');
  }
});

test('Card impacts flash once per target, yield to a dedicated shock and expire after 220 ms',()=>{
  const {s,p,enemy,draw,step,batch,view}=trial('Scout',[],'C');
  const z=enemy(1);
  const styles=batch.geometry.getAttribute('style');
  const icons=()=>Array.from({length:batch.count},(_,i)=>styles.getX(i));
  s.hit(z,p,12,'body','card');s.hit(z,p,12,'body','card');draw();
  assert.deepEqual(icons(),[tile.impact,tile.glow]);
  view.receive('cardFx',{kind:'shock',target:z,owner:p,x:z.x,z:z.z});
  draw();assert(icons().includes(tile.bolt));assert(!icons().includes(tile.impact));
  step(.5);assert(!batch.visible);
  s.hit(z,p,12,'body','card');draw();assert(batch.visible);
  step(.23);assert(!batch.visible);
});

test('Crowds retain readable boundaries without stacking coals and blast dust over the floor',()=>{
  const {s,p,view,draw,batch}=trial('Scout',[],'C');
  s.arena.open=()=>true;
  const emit=(kind,x)=>view.receive('cardFx',{kind,x:p.x+x,z:p.z,r:2.5,life:3});
  const styles=batch.geometry.getAttribute('style');
  const count=kind=>Array.from({length:batch.count},(_,i)=>styles.getX(i)).filter(t=>t===kind).length;
  emit('heat',0);draw();
  assert(count(tile.coals)>0);
  const flames=count(tile.flame);
  for(let i=1;i<8;i++)emit('heat',i);
  for(let i=1;i<7;i++)emit('trigger',-i);
  s.time+=.1;draw();
  assert(!count(tile.coals)&&!count(tile.dust));
  assert.equal(count(tile.embers),6*32);assert.equal(count(tile.rim),4*32);
  assert(count(tile.flame)>0&&count(tile.flame)<6*flames);
  assert(styles.array.every(Number.isFinite));
  assert(batch.count<batch.instanceMatrix.count);
});
