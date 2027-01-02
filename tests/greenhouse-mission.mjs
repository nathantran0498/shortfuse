import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {uv} from '../src/modes/campaign/scenario-stages.js';
import {concealed} from '../src/modes/campaign/scenario-hunters.js';
import {lift,relay,descentSeconds} from '../src/modes/campaign/greenhouse-mission.js';
import {gardenTask} from '../src/modes/campaign/greenhouse-hud.js';

function start(wave=0,onScan=()=>{}){
  const s=scenario('Myth',(k,z)=>{if(k==='spawn')z.recover=1e4;if(k==='scan')onScan();},()=>.45,null,stages[2]);
  s.wave=s.cleared=wave;
  assert(s.start());
  for(const b of s.bots)b.fireIn=b.kit.wait=999;
  return s;
}
const stand=(p,q)=>Object.assign(p,{x:q.x,z:q.z,height:0});
function tick(s,seconds){
  for(let i=0;i<Math.round(seconds*60);i++)s.tick(1/60);
}

test('The opening UV lesson reserves A while the other groups continue to enter',()=>{
  const s=start(),d=s.garden;
  assert.match(gardenTask(s).title,/Bước lên máy UV A/);
  assert.match(gardenTask(s).hint,/vô định hình.*miễn sát thương/);
  for(let i=0;i<12*60;i++){
    stand(s.bots[0],uv.pads[0]);s.tick(1/60);
  }
  assert(d.tutorial);assert(!s.uv.active);assert.equal(s.mobs.length,s.wavePlan.liveLimit);
  assert(concealed(s.mobs[0]));assert.equal(s.me.hp,s.me.maxHP);
  stand(s.me,uv.pads[0]);tick(s,.5);assert(s.uv.progress>.49);
  s.me.height=1;s.tick(1/60);assert.equal(s.uv.progress,0);
  s.me.height=0;tick(s,.85);
  assert(!d.tutorial);assert.equal(s.uv.active,8);assert.equal(s.uv.index,0);
  assert(!concealed(s.mobs[0]));tick(s,.6);assert(s.mobs.every(z=>!concealed(z)));
});

test('Stalker and Alpha require UV for bullets, secondary damage, skills, melee and burn ticks',()=>{
  for(const wave of [1,3]){
    const s=start(wave),p=s.me;
    tick(s,wave===3?6.8:1.7);
    const z=s.mobs.find(z=>z.type===(wave===3?'alpha':'stalker'));
    assert(z);
    s.uv.active=0;s.uv.cooldown=4;
    const total=p.damage,cash=s.cash;
    Object.assign(z.kit,{reveal:100,flash:1,suppressed:10,stun:1,disarmed:2});
    p.upgrades.fire=p.upgrades.blast=3;
    s.bullet(z,p,10000,'head');s.hit(z,p,10000);
    s.hit(z,p,150,'body','area');s.hit(z,p,45,'body','burn');
    assert.equal(z.hp,z.maxHP);assert.equal(p.damage,total);assert.equal(s.cash,cash);assert(!z.burns);
    s.uv.cooldown=0;stand(p,uv.pads[s.uv.index]);tick(s,.85);
    assert(!concealed(z));s.bullet(z,p,5);
    const hp=z.hp;assert(hp<z.maxHP);assert(z.burns.has(p));
    s.uv.active=.05;tick(s,.6);
    assert(concealed(z));assert.equal(z.hp,hp);
    s.hit(z,p,100000);assert.equal(z.hp,hp);
  }
});

test('Each of the three flower cores scales with the standard stage HP multiplier',()=>{
  for(const [mode,hp] of [['normal',800],['hard',920],['nightmare',1160]]){
    const s=scenario('Myth',()=>{},()=>.45,null,stages[2],mode);
    s.wave=s.cleared=1;s.start();
    assert.deepEqual(s.garden.flowers.map(f=>[f.hp,f.maxHP]),[[hp,hp],[hp,hp],[hp,hp]]);
  }
});

test('Flower cores only take hits while open, retain damage, and give no combat or bounty credit',()=>{
  const s=start(1),d=s.garden,p=s.me;
  const [f]=d.flowers,cash=p.cash;
  d.shoot(f,1000,p);assert.equal(f.hp,f.maxHP);
  stand(p,uv.pads[1]);tick(s,.86);assert.equal(d.markers().length,3);
  d.shoot(f,20,p);const hp=f.hp;assert(hp>0&&hp<f.maxHP);
  tick(s,8);d.shoot(f,1000,p);assert.equal(f.hp,hp);
  assert(!s.uv.active);assert.doesNotMatch(gardenTask(s).hint,/UV [AB]/);
  tick(s,3.5);assert.equal(s.uv.index,0);assert.match(gardenTask(s).hint,/UV A.*8 giây/);
  stand(p,uv.pads[0]);tick(s,.85);assert.equal(f.hp,hp);
  for(const f of d.flowers)d.shoot(f,1000,p);
  s.tick(1/60);assert(d.done);
  assert.equal(p.kills,0);assert.equal(p.damage,0);assert.equal(p.cash,cash);
  assert.equal(s.remaining,s.wavePlan.liveLimit);
});

test('The split relay stops when a beam is abandoned, accelerates with UV and adapts to one survivor',()=>{
  const s=start(2),d=s.garden;
  for(const p of s.party)assert(s.arena.clear(p.x,p.z));
  for(const b of d.beams)for(let i=0;i<=40;i++)assert(s.arena.clear(b.x,relay.start+(relay.end-relay.start)*i/40));
  const follow=()=>{stand(s.me,d.beams[0]);stand(s.bots[0],d.beams[1]);};
  follow();d.advance(1);assert.equal(d.progress,1/relay.seconds);
  stand(s.bots[0],lift);d.advance(1);assert.equal(d.progress,1/relay.seconds);
  follow();s.uv.active=6;d.advance(1);assert(Math.abs(d.progress-2.5/relay.seconds)<1e-6);
  s.uv.active=0;for(const b of s.bots)b.hp=0;
  for(let i=0;i<15;i++){stand(s.me,d.beams[0]);d.advance(1);}
  assert(d.done);assert.equal(d.beams[1].z,relay.end);
});

test('Bots can open and clear the flowers, run the other beam and operate the pads without scripted movement',()=>{
  for(const wave of [1,2]){
    let scans=0;
    const s=start(wave,()=>scans++),d=s.garden;
    for(const p of s.bots)p.fireIn=0;
    while(!d.done&&s.clock<68){
      if(wave===2)stand(s.me,d.beams[0]);
      s.tick(1/30);
    }
    assert(d.done,'Bots stalled in phase '+(wave+1));
    assert(scans>0);
  }
});

test('Only a real Alpha kill drops its core, which can be recovered after a loss and gates the group exit',()=>{
  const s=start(3),d=s.garden;
  tick(s,6.8);
  const z=s.mobs.find(z=>z.type==='alpha');
  assert(z);s.uv.active=0;s.hit(z,s.me,1e5);assert(!d.core);
  s.uv.active=1;s.hit(z,s.me,1e5);assert(d.core);
  stand(s.me,d.core);d.advance(.1);assert.equal(d.carrier,s.me);
  stand(s.me,{x:0,z:3});s.me.hp=0;d.interrupt(s.me);
  assert(!d.carrier);assert.equal(d.core.z,3);
  stand(s.bots[0],d.core);d.advance(.1);assert.equal(d.carrier,s.bots[0]);
  stand(s.bots[0],lift);d.advance(.1);assert(d.powered);assert(!d.arrived);
  s.remaining=0;d.advance(.1);assert(d.arrived);assert(!d.done);
  stand(s.bots[1],lift);stand(s.bots[2],lift);s.bots[2].height=1;
  d.advance(.1);assert(!d.done);
  s.bots[2].height=0;d.advance(.1);assert(d.done);assert.equal(d.aboard,3);
});


test('The freight lift waits for survivors, freezes combat and opens the last draft just once',()=>{
  for(const trial of [false,true]){
    const events=[];
    const s=scenario('Myth',e=>events.push(e),()=>.45,null,stages[2],'normal',trial);
    assert(s.stage.models.includes('hive'));
    assert(!s.stage.enemies.includes('hive'));
    s.offerCards();assert(s.pickOpeningCard(0));
    s.wave=s.cleared=3;
    assert(s.start());
    const d=s.garden;
    d.powered=true;s.remaining=0;
    for(const b of s.bots)stand(b,lift);
    s.tick(.01);
    assert(!s.intermission);assert(!s.extractionTime);
    stand(s.me,lift);
    s.tick(.01);
    assert.equal(s.intermission,descentSeconds);
    assert.equal(s.mobs.length,0);
    const {time,clock,cash,kills}=s;
    assert.equal(s.cleared,4);
    s.tick(.02,descentSeconds-.04);
    assert.equal(s.phase,'wave');assert.equal(s.time,time);assert.equal(s.clock,clock);
    assert.equal(s.kills,kills);assert.equal(s.cash,cash);assert(!s.nextStage(1));
    s.tick(.02,.04);
    assert.equal(s.phase,'won');assert(!s.garden);
    assert.equal(s.extractionTime,descentSeconds);
    assert.equal(events.filter(e=>e==='waveComplete').length,1);
    assert.equal(events.filter(e=>e==='end').length,1);
    if(trial){
      assert(!s.destination);assert(!s.nextStage());continue;
    }
    assert.equal(s.destination.name,'HIVEMIND');
    const pair=s.offerCards();
    assert.equal(pair.length,2);assert(s.nextStage(1));
    assert.equal(s.me.cards.at(-1),pair[1]);
    assert.equal(s.phase,'shop');assert.equal(s.wave,0);assert.equal(s.extractionTime,0);
    assert.equal(s.cash,cash+4000);assert(!s.nextStage(1));assert(s.start());
  }
});
