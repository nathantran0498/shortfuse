import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages,types} from '../src/modes/campaign/scenario-rules.js';
import {reinforcements} from '../src/modes/campaign/scenario-spawns.js';
import {wavePlan,difficulties} from '../src/modes/campaign/scenario-stages.js';
import {stations} from '../src/modes/campaign/dock-layout.js';
import {stops} from '../src/modes/campaign/station-layout.js';

for(const level of difficulties)test('Every unfinished phase loops past its last formation, without repeating bosses · '+level.id,()=>{
  for(const stage of stages)for(const [wave,source] of stage.waves.entries()){
    if(source.final)continue;
    const mission={wave,active:true,elapsed:0,device:{hp:100}};
    const key=['dock','station','garden','nest'][stage.id-1];
    const w=wavePlan(source,level);
    const s={stage,wave,wavePlan:w,objective:mission,[key]:mission,mobs:[],clock:0};
    const seen=[];
    const groups=reinforcements(s,z=>{seen.push(z.type);s.remaining--;});
    const advance=seconds=>{
      for(let i=0;i<Math.ceil(seconds*60);i++){s.clock+=1/60;groups.advance();}
    };
    advance(w.interval*(w.groups.length*2+1)+3);
    assert(seen.length>w.total,stage.name+' '+wave);
    assert.deepEqual(seen.filter(id=>types[id].boss),w.threats.filter(id=>types[id].boss));
    const committed=seen.length; // Only enemies already on the map survive the cutoff.
    if(wave<3)mission.done=true;
    else if(s.garden)mission.powered=true;
    else mission.arrived=true;
    advance(20);
    assert.equal(s.remaining,0);
    assert.equal(seen.length,committed);
  }
});

function setup(stage,wave){
  const arrivals=[];
  const s=scenario('Scout',(kind,z)=>{
    if(kind==='spawn'){arrivals.push(z.type);if(z.type!=='hive')z.recover=200;}
  },()=>.45,null,stages[stage-1]);
  s.wave=s.cleared=wave;
  s.start();
  for(const b of s.bots){b.hp=0;b.downAt=0;}
  const step=frames=>{
    for(let i=0;i<frames;i++){
      s.me.guard=3;
      for(const z of s.mobs)if(z.hp&&z.type!=='hive')s.hit(z,s.me,100000);
      s.tick(1/30);
    }
  };
  function hold(q,frames){
    Object.assign(s.me,{x:q.x,z:q.z});s.interact=true;step(frames);s.interact=false;
  }
  return {s,arrivals,step,hold};
}
test('Crane stops between packs and restarts on each first repair, even after several blackouts',()=>{
  const {s,arrivals,hold,step}=setup(1,2);
  const d=s.dock;
  hold(stations.pinA,36);hold(stations.pinB,36);hold(stations.winch,60);
  assert(d.active);
  for(let i=0;i<3;i++){
    step(45);d.damage(3000);
    const at=d.elapsed;
    step(100);
    const n=arrivals.length;
    step(360);hold(stations.winch,89);
    assert.equal(d.elapsed,at);assert.equal(arrivals.length,n);
    hold(stations.winch,1);
    assert.equal(d.device.hp,300);assert.equal(arrivals.length,n+1);
  }
  step(30*35);
  assert.equal(s.phase,'shop');
});
test('Ticket collection continues pressure until the reader, then only the committed pack remains',()=>{
  const {s,arrivals,hold,step}=setup(2,0);
  step(30*38);
  assert(arrivals.length>s.wavePlan.total);
  hold(stops.pass,21);assert(s.station.pass);
  const n=arrivals.length;step(30*32);
  assert(arrivals.length>n);
  hold(stops.reader,60);assert(s.station.done);
  const total=arrivals.length;
  step(30*10);
  assert.equal(arrivals.length,total);
  assert.equal(s.phase,'shop');
});
test('Finishing the two vent switches early still releases the mandatory Brute, but no future groups',()=>{
  const {s,arrivals,step}=setup(4,0);
  for(const q of s.nest.panels.slice(0,2)){
    Object.assign(s.me,{x:q.x,z:q.z});s.nest.operate(s.me,3,true);
  }
  assert(s.nest.done);step(30*12);
  assert.equal(arrivals.filter(id=>id==='brute').length,1);
  assert.deepEqual(arrivals,['brute']);
  assert.equal(s.phase,'shop');
});
test('A long fight at full HP keeps Hive calls interruptible and never duplicates the queen',()=>{
  const {s,arrivals,step}=setup(4,3);
  step(30*53);
  assert.equal(arrivals.filter(id=>id==='hive').length,1);
  assert.equal(s.nest.boss.phase,1);
  assert(arrivals.length>1+s.wavePlan.guards[0].length);
  const n=arrivals.length;
  s.hit(s.nest.boss,s.me,100000);
  step(30*12);
  assert.equal(arrivals.length,n);
  assert.equal(s.phase,'won');
});

for(const level of difficulties)test('DOCK 07 / '+level.id+' / fuel is not the switch, activation cancels unspawned members only',()=>{
  const seen=[];
  const s=scenario('Scout',(k,z)=>{if(k==='spawn'){seen.push(z);z.recover=999}},()=>.45,null,stages[0],level.id);
  s.wave=s.cleared=1;s.start();
  for(const p of s.bots){p.hp=0;p.downAt=0}
  function step(n,kill=true){
    for(let j=0;j<n;j++){
      if(kill)for(const z of s.mobs)if(z.hp)s.hit(z,s.me,1e5);
      s.tick(1/60);
    }
  }
  for(const id of ['A','B']){
    const take=q=>Object.assign(s.me,{x:q.x,z:q.z});
    take(stations['fuel'+id]);s.interact=true;step(36);
    take(stations['tank'+id]);step(450);
    if(id==='B')assert.equal(s.interact,false);
    s.interact=false;
  }
  assert.ok(s.dock.generatorPending);
  assert.ok(s.remaining>0);
  const first=seen.length;
  step(60*50);
  assert.ok(seen.length>first+s.wavePlan.total);
  assert.equal(s.cleared,1);assert.equal(s.phase,'wave');
  Object.assign(s.me,{x:stations.generator.x,z:stations.generator.z});
  s.interact=true;step(239,false);assert.ok(!s.dock.done);
  step(1,false);assert.ok(s.dock.done);
  const n=seen.length;
  assert.ok(s.remaining>0);
  assert.equal(s.remaining,s.mobs.filter(z=>z.hp).length);
  step(60*8,false);assert.equal(seen.length,n);assert.equal(s.intermission,0);
  step(60*6);assert.equal(s.phase,'shop');assert.equal(seen.length,n);
});
