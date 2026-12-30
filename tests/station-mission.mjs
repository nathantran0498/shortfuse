import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {distance} from '../src/maps/arena.js';
import {stops,stationGates,trainSeconds,escortSeconds} from '../src/modes/campaign/station-layout.js';
import {stationTask} from '../src/modes/campaign/station-hud.js';
import {settleScenario} from '../src/modes/campaign/scenario-rewards.js';

const move=(p,q)=>Object.assign(p,{x:q.x,z:q.z});
function setup(wave,difficulty='normal',singleStage=true){
  const spawns=[];
  const s=scenario('Warden',(kind,z)=>{
    if(kind==='spawn'){spawns.push(z.type);z.recover=300;}
  },()=>.48,null,stages[1],difficulty,singleStage);
  s.wave=s.cleared=wave;assert(s.start());
  const m=s.station;
  function step(frames,clear=false){
    for(let i=0;i<frames;i++){
      if(clear)for(const z of s.mobs)if(z.hp)s.hit(z,s.me,20000);
      s.tick(1/30);
    }
  }
  function use(q,t=q.seconds){
    move(s.me,q);
    for(let i=0;i<Math.round(t*30);i++)m.advance(1/30,true);
  }
  return {s,m,step,use,spawns};
}

test('STATION · changing shutters align with navigation, spawn lanes, collision and marker reach',()=>{
  for(let wave=0;wave<4;wave++){
    const {s,m}=setup(wave);
    const {arena}=s;
    assert.equal(s.objective,m);assert.equal(s.dock,null);
    for(const [x,z] of [...s.layout.spawns,...stationGates[wave]]){
      assert(arena.clear(x,z),'blocked '+[wave,x,z]);
      assert(arena.next({x,z},m.targets()[0]),'no route from '+[wave,x,z]);
    }
    for(const q of m.targets()){
      assert(arena.clear(q.x,q.z));assert.equal(arena.ceiling(q.x,q.z),6.4);
      assert(arena.next(s.me,q));
    }
    for(const k of [-1,1])assert.equal(arena.open({x:k*14,z:0},{x:k*18,z:0}),wave>=1);
    assert.equal(arena.open({x:0,z:-21},stops.socket),wave>=2);
    if(wave>=2)assert.equal(arena.open(stops.socket,stops.train),wave===3);
    if(wave===3)assert(!arena.clear(9,-32));
  }
});

test('STATION · clearing the hall alone does not unlock the shop, the pass survives a casualty',()=>{
  const {s,m,step,use}=setup(0);
  step(35*30,true);
  assert.equal(s.remaining,0);assert(!s.intermission);
  use(stops.reader);assert(!m.done&&!m.pass);
  use(stops.pass,.3);m.advance(1,false);assert.equal(m.progress,0);
  use(stops.pass);m.interrupt(s.me);
  assert.equal(stationTask(s).icon,'reader');
  use(stops.reader);assert(m.done);
  step(1);assert.equal(s.intermission,5);
  step(150);assert.equal(s.phase,'shop');assert(s.start());
  assert(!s.station.pass);assert.equal(s.station.charged,0);
});

test('STATION · switches bank work per wing, disallow double operation and allow solo completion',()=>{
  const {s,m,use}=setup(1);
  const [a,b]=m.switches;
  use(a,2);
  assert.equal(a.operator,s.me);assert.equal(m.charged,0);
  m.plan();assert.equal(m.guard(m.worker),b);
  const helper=m.worker;move(helper,b);
  assert(!m.operate(helper,1,false));assert.equal(b.held,0);
  assert(m.operate(helper,1,true));assert.equal(b.held,1);
  assert(!m.operate(helper,1,true));assert.equal(b.held,1);
  m.interrupt(helper);helper.hp=0;m.advance(.1,false);
  assert(!m.action&&!a.operator&&!b.operator);
  m.plan();assert.notEqual(m.worker,helper);
  for(const p of s.bots)p.hp=0;
  use(b,5);assert.equal(m.charged,1);assert(!m.done);
  use(a,4);assert(m.done);assert.equal(m.charged,2);
});

test('STATION · a bot takes the other wing under its own power for either player choice',()=>{
  for(const side of [0,1]){
    const {s,m,step}=setup(1);
    move(s.me,m.switches[side]);s.interact=true;
    let operator;
    for(let i=0;i<30*25&&!m.done;i++){
      step(1,true);
      operator=m.switches[1-side].operator||operator;
    }
    assert(s.bots.includes(operator));
    assert(m.done);assert.equal(m.charged,2);
  }
});

test('STATION · drone waits for the squad and for threats to clear, allies can escort alone',()=>{
  const {s,m,step,use,spawns}=setup(2);
  step(300,true);
  assert(spawns.length>s.wavePlan.groups[0].length);
  use(stops.drone);
  for(const p of s.party)move(p,{x:0,z:19});
  m.advance(7,false);assert.equal(m.elapsed,0);
  assert.equal(stationTask(s).title,'Quay lại vòng sáng');
  move(s.bots[1],m.drone);m.advance(2,false);
  assert.equal(m.elapsed,2);assert(m.drone.z<stops.drone.z);
  const runner={type:'runner',hp:1,x:0,z:m.drone.z+1.8};
  s.mobs.push(runner);m.advance(4,false);
  assert.equal(m.elapsed,2);assert(m.blocked);assert(stationTask(s).danger);
  s.mobs.pop();
  for(let i=2;i<escortSeconds;i++){
    move(s.bots[1],m.drone);m.advance(1,false);
    assert(s.arena.clear(m.drone.x,m.drone.z));
  }
  assert(m.done);assert.equal(m.drone.z,stops.socket.z);
});

test('STATION · a close Butcher makes a bot retreat without stepping into a wall or acid',()=>{
  const {s,m,use}=setup(3);
  use(stops.dispatch);
  const p=s.bots[1],boss={x:0,z:-32,hp:1000,type:'butcher'};
  move(p,{x:2.55,z:-32});
  s.mobs.push(boss);
  const to=m.retreat(p);assert(to);
  assert(s.arena.open(p,to,.33)&&s.arena.clear(to.x,to.z));
  assert(distance(to,boss)>distance(p,boss));
  boss.hp=0;assert(!m.retreat(p));
});

for(const difficulty of ['normal','hard','nightmare'])test('STATION · '+difficulty+' requires dispatch, one Butcher, a stopped train, cleanup and boarding',()=>{
  const {s,m,step,use,spawns}=setup(3,difficulty);
  for(const p of s.bots)p.hp=0;
  step(15*30,true);
  assert(!m.active);assert(!spawns.includes('butcher'));assert(!s.intermission);
  use(stops.dispatch);
  step((trainSeconds-3)*30,true);
  assert(!m.arrived);assert(!m.targets().length);
  step(150);
  assert(m.arrived);assert.equal(spawns.filter(t=>t==='butcher').length,1);
  if(s.remaining)assert.deepEqual(m.targets(),[]);
  step(30*4,true);
  assert.equal(s.remaining,0);assert.equal(spawns.length,s.kills);
  const onPlatform=spawns.length;step(30*5);assert.equal(spawns.length,onPlatform);
  assert.deepEqual(m.targets(),[stops.train]);assert(!s.intermission);
  move(s.me,stops.train);step(6);
  assert(!m.done&&m.boarding.committed&&!m.boarding.aboard);
  step(30*16);
  assert.equal(s.phase,'won');assert(!s.destination);assert.equal(settleScenario(s),null);
});

test('STATION · F on the platform never ends the wave, even after all bots board',()=>{
  const {s,m,step,use}=setup(3);
  use(stops.dispatch);step(30*39,true);
  assert(m.boarding);
  Object.assign(s.me,{x:5.89,z:-32});
  for(const [i,b] of s.bots.entries()){
    const [x,z]=[[-24,2.9],[0,19],[25,.24]][i];Object.assign(b,{x,z});
    assert(s.arena.clear(x,z));
  }
  s.interact=true;step(30*26);
  assert(!m.near()&&!m.done&&!s.intermission);
  assert.equal(m.boarding.aboard,3);assert.equal(m.boarding.total,4);
  assert.equal(stationTask(s).title,'Đã lên tàu · 3/4');
  for(const p of s.bots)assert(p.x>8.65&&Math.abs(p.height-.902)<.01);
  move(s.me,stops.train);step(8);
  assert(!m.done&&s.me.height>0&&s.me.x<8.1);
  step(112);
  assert(m.done&&s.intermission>0);
  assert.equal(m.boarding.aboard,4);
  assert.equal(new Set([...m.boarding.passengers.values()].map(o=>o.mark)).size,4);
  const result=[s.kills,s.me.damage,s.cash,s.time-s.clock];
  step(390);
  assert.equal(s.phase,'won');
  assert.deepEqual([s.kills,s.me.damage,s.cash,s.time-s.clock],result);
});
test('STATION · a downed human spectates the last two bots and cannot stall departure',()=>{
  const {s,m,step,use}=setup(3);
  use(stops.dispatch);step(30*36,true);
  s.me.hp=s.bots[1].hp=0;s.me.downAt=s.bots[1].downAt=s.time+99;
  step(30*14,true);
  assert(m.done);assert.equal(m.boarding.aboard,2);assert(!m.boarding.committed);
  assert.equal(m.boarding.total,2);assert(!m.boarding.passengers.has(s.bots[1]));
  step(30*13);assert.equal(s.phase,'won');
});

test('STATION · a campaign keeps its team, picks one card and starts GREENHOUSE on the ground',()=>{
  const {s,m,step,use}=setup(3,'normal',false);
  const roster=s.party.slice();
  use(stops.dispatch);step(36*30,true);
  Object.assign(s.me.kit,{stun:4,nearsight:8});
  step(4*30,true);
  assert.equal(s.me.kit.nearsight,0);
  move(s.me,stops.train);
  for(let i=0;i<600&&!m.done;i++)step(1);
  assert(m.done&&s.intermission>11);
  assert.equal(s.phase,'wave');
  assert(!s.nextStage(0));
  step(350);
  assert.equal(s.phase,'won');
  assert.equal(s.destination.name,'GREENHOUSE');
  assert.equal(s.offerCards().length,2);
  assert(s.nextStage(0));
  assert.equal(s.phase,'shop');
  assert.equal(s.station,null);
  assert.equal(s.me.cards.length,1);
  assert(s.start());
  for(const [i,p] of roster.entries()){
    assert.equal(p,s.party[i]);
    assert.deepEqual([p.x,p.z],s.layout.spawns[i]);
    assert.equal(p.height,0);
  }
});
