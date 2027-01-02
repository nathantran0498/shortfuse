import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {stations} from '../src/modes/campaign/dock-layout.js';
import {dockTask} from '../src/modes/campaign/dock-hud.js';

function pier(level){
  const spawns=[];
  const s=scenario('Warden',(kind,z)=>{
    if(kind!=='spawn')return;
    z.recover=999; // Keep combat from changing the light during the timing checks.
    const d=s.dock;
    spawns.push({type:z.type,elapsed:d.elapsed,active:d.active,hp:d.device.hp});
  },()=>.44,null,stages[0],level);
  s.wave=s.cleared=3;
  assert(s.start());
  for(const bot of s.bots){bot.hp=0;bot.downAt=0;}
  function clear(){
    for(const z of s.mobs)if(z.hp)s.hit(z,s.me,10000);
  }
  function step(frames,shoot=false){
    for(let i=0;i<frames;i++){
      s.tick(1/30);
      if(shoot)clear();
    }
  }
  function hold(at,frames){
    s.me.x=at.x;s.me.z=at.z;s.interact=true;
    step(frames);
    s.interact=false;
  }
  return {s,d:s.dock,spawns,clear,step,hold};
}

for(const [level,size,interval] of [['normal',4,8],['hard',5,7.2],['nightmare',7,5.2]]){
  test('DOCK 07 · '+level+' freezes arrivals immediately on blackout and starts a fresh pack on repair',()=>{
    const {s,d,spawns,step,hold}=pier(level);
    step(Math.round((1.6+interval+2)*30),true);
    assert.equal(spawns.length,2*size);
    assert.equal(s.remaining,0);
    assert(!spawns.some(z=>z.type==='brute'));
    hold(stations.beacon,60);
    assert(d.active);
    step(13);
    const t=d.elapsed,n=spawns.length;
    assert(n>2*size&&n<3*size+1);
    d.damage(d.device.maxHP);
    assert(dockTask(s).paused);
    step(15*30);
    hold(stations.beacon,89);
    assert.equal(d.elapsed,t);
    assert.equal(spawns.length,n);
    assert.equal(s.remaining,n-2*size);
    assert.equal(s.mobs.filter(z=>z.hp).length,s.remaining);
    hold(stations.beacon,1);
    assert(d.device.hp>0&&!dockTask(s).paused);
    assert.equal(spawns.length,n+1);
    step(65*30,true);
    assert(d.arrived&&!d.done);
    const arrivals=spawns.filter(z=>z.active);
    assert.equal(arrivals.filter(z=>z.type==='brute').length,1);
    const afterRepair=arrivals.slice(n-2*size);
    const groups=Math.ceil((60-t)/interval);
    // No member of the final formation is allowed to arrive after extraction.
    assert.equal(afterRepair.length,Array.from({length:groups},(_,idx)=>
      Array.from({length:size},(_,j)=>t+idx*interval+j*s.wavePlan.spawnSpacing).filter(v=>v<60-1e-6).length
    ).reduce((a,b)=>a+b,0));
    for(let i=0;i<afterRepair.length;i+=size){
      assert(Math.abs(afterRepair[i].elapsed-t-interval*(i/size))<.05);
      assert(afterRepair[i].hp>0);
    }
    assert.equal(s.remaining,0);
    assert.deepEqual(d.targets(),[stations.boat]);
    hold(stations.boat,30);
    assert(d.done&&s.intermission===13);
    const snapshot=()=>[s.time,s.clock,s.kills,s.me.kit.X,s.me.damage,s.cash,s.me.hp];
    const after=snapshot();
    s.tick(.1,12.9);
    assert.equal(s.phase,'wave');assert(!s.nextStage());
    assert(!s.use('med'));assert.equal(s.mobs.length,0);
    s.tick(.1,.1);
    assert.equal(s.phase,'won');
    assert.deepEqual(snapshot(),after);
    assert(s.nextStage());
    assert.equal(s.stage.name,'STATION');
  });
}

test('DOCK 07 · a saturated pier never banks missed slots or strands the boat',()=>{
  const {s,d,spawns,clear,step,hold}=pier('nightmare');
  step(120);
  hold(stations.beacon,60);
  step(26*30);
  assert.equal(s.remaining,s.wavePlan.liveLimit);
  d.damage(9999);
  clear();
  step(10*30);
  hold(stations.beacon,90);
  step(30);
  assert.equal(s.remaining,7); // Only the fresh repair pack, no backlog.
  step(40*30);
  assert(d.arrived);
  assert.equal(s.remaining,s.wavePlan.liveLimit);
  assert.deepEqual(d.targets(),[]);
  const n=spawns.length;
  clear();step(8*30);
  assert.equal(spawns.length,n);
  assert.equal(s.remaining,0);
  assert.deepEqual(d.targets(),[stations.boat]);
});

test('DOCK 07 · a group due on the exact frame of a blackout waits for the repair',()=>{
  const {d,spawns,step,hold}=pier('normal');
  step(120,true);
  hold(stations.beacon,60);
  step(90,true);
  const n=spawns.length;
  d.advance(8-d.elapsed,false);
  d.damage(d.device.maxHP);
  step(120);
  assert.equal(d.elapsed,8);
  assert.equal(spawns.length,n);
  hold(stations.beacon,90);
  step(1);
  assert.equal(spawns.length,n+1);
  assert(spawns.at(-1).hp>0);
});

test('DOCK 07 · the squad makes room for a direct approach after the last kill',()=>{
  const {s,d,step,hold}=pier('hard');
  step(4*30,true);
  hold(stations.beacon,60);
  step(62*30,true);
  const put=(p,x,z)=>Object.assign(p,{x,z,hp:p.maxHP});
  put(s.me,25,-19);
  put(s.bots[0],25.81,-23.24);
  put(s.bots[1],26.86,-23.65);
  put(s.bots[2],24.80,-23.03);
  step(90);
  assert.equal(new Set(d.squad.posts.values()).size,3);
  for(const p of s.bots)assert(Math.abs(p.x-stations.boat.x)>1.5);
  for(let i=0;i<60&&!d.near();i++)s.arena.move(s.me,0,-.15);
  assert.equal(d.near(),stations.boat);
  s.interact=true;step(30);
  assert(d.done);
});
