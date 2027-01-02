import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.min.js';
import {distance} from '../src/maps/arena.js';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {dockPlans,doors,spawners,stations} from '../src/modes/campaign/dock-layout.js';

function setup(wave=0){
  const s=scenario('Warden',undefined,()=>.42);
  s.wave=wave;s.cleared=wave;
  s.buy('damage');assert(s.start());return s;
}
function use(s,q,seconds){
  s.me.x=q.x;s.me.z=q.z;
  for(let i=0;i<30*seconds;i++)s.dock.advance(1/30,true);
}
test('DOCK 07 gates agree with walkable regions, sight, skill casts and spawn routes',()=>{
  const first=setup();
  const hubs=[stations.radio,stations.generator,stations.winch,stations.beacon];
  for(let wave=0;wave<4;wave++){
    const s=setup(wave),a=s.arena;
    assert.equal(s.layout,dockPlans[wave]);
    for(const [x,z] of [...spawners[wave],...s.layout.spawns]){
      assert(a.clear(x,z));
      assert(a.next({x,z},s.me));
    }
    for(const [i,q] of hubs.entries()){
      assert.equal(a.clear(q.x,q.z),i<=wave,q.id);
      assert.equal(!!a.next(s.me,q),i<=wave,q.id);
    }
    for(const {wave:unlock,box:[x,z,w,d]} of doors){
      const dx=w<d?1:0,dz=1-dx;
      assert.equal(a.clear(x,z),wave>=unlock);
      assert.equal(a.open({x:x-2*dx,z:z-2*dz},{x:x+2*dx,z:z+2*dz}),wave>=unlock);
      if(wave>=unlock){
        const hit=s.skills.wallHit(new Vector3(x,1.6,z),new Vector3(0,1,0),8);
        assert(hit&&Math.abs(hit.pos.y-5)<.001);
      }
    }
  }
  assert(!first.arena.clear(-16,-9));
  assert(first.skills.wallHit(new Vector3(-10,1.6,-18),new Vector3(0,1,0),5));
});
test('A delayed SOS keeps the yard under attack. Releasing F cancels the radio call',()=>{
  const s=setup();
  for(let i=0;i<900;i++){
    for(const z of s.mobs)if(z.hp)s.hit(z,s.me,5000);
    s.tick(1/30);
  }
  assert(s.kills>s.wavePlan.total);assert.equal(s.cleared,0);
  use(s,stations.radio,2);
  s.dock.advance(.1,false);use(s,stations.radio,2);
  assert(!s.dock.done);
  s.interact=true;
  for(let i=0;i<120&&!s.intermission;i++){
    for(const z of s.mobs)if(z.hp)s.hit(z,s.me,5000);
    s.tick(1/30);
  }
  assert(s.dock.done);assert.equal(s.intermission,5);
});
test('Fuel can be dropped, collected once, or recovered after its carrier falls',()=>{
  const s=setup(1),d=s.dock;
  use(s,stations.fuelA,1);assert(d.carried);
  assert(d.drop(s.me));assert(!d.drop(s.me));
  use(s,stations.fuelA,1);assert(d.carried);
  const helper=s.bots[0];
  Object.assign(helper,{x:stations.fuelB.x,z:stations.fuelB.z});
  assert.equal(d.guard(helper),stations.tankB);
  helper.hp=0;d.advance(.1,false);
  assert(!d.cans[1].owner);
  use(s,stations.tankA,4);assert.equal(d.delivered,1);
  use(s,stations.fuelB,1);use(s,stations.tankB,4);
  assert.equal(d.delivered,2);
  assert(d.done);assert.deepEqual(d.targets(),[]);
});
test('The crane and beacon pause on damage, resume after repair and require extraction',()=>{
  for(const i of [2,3]){
    const s=setup(i),d=s.dock;
    if(i===2){
      use(s,stations.winch,2);assert(!d.active);
      use(s,stations.pinA,1.5);use(s,stations.pinB,1.5);
    }
    const q=i===2?stations.winch:stations.beacon;
    use(s,q,2);assert(d.active);
    d.advance(4,false);d.damage(2500);
    const t=d.elapsed;
    d.advance(15,false);assert.equal(d.elapsed,t);
    use(s,q,3);assert.equal(d.device.hp,300);assert(d.elapsed>=t);
    d.advance(60,false);
    if(i===3){
      assert(!d.done);assert(d.arrived);
      s.remaining=1; // One living zombie blocks boarding.
      use(s,stations.boat,2);assert(!d.done);
      s.remaining=0;use(s,stations.boat,1);
    }
    assert(d.done);
  }
});
test('A squad traverses the full dock without teleporting, extracts and leaves its mission behind',()=>{
  const s=setup();
  for(let wave=0;wave<4;wave++){
    if(wave){s.buy('health');assert(s.start());}
    const me=s.me;
    for(let n=0;n<150*30&&s.phase==='wave';n++){
      const q=s.dock.targets()[0];
      s.interact=!!s.dock.near();
      if(q&&!s.interact&&me.hp){
        const v=s.arena.next(me,q);
        assert(v,'No path to '+q.id);
        const angle=Math.atan2(v.z-me.z,v.x-me.x)+(n%80>58?.23:0);
        const step=Math.min(4.5/30,distance(v,me));
        s.arena.move(me,step*Math.cos(angle),step*Math.sin(angle));
      }
      if(n%4===0&&me.hp&&!s.interact){
        const z=s.mobs.filter(z=>z.hp&&s.arena.open(me,z)).sort((a,b)=>distance(me,a)-distance(me,b))[0];
        if(z)s.hit(z,me,34);
      }
      s.tick(1/30);
    }
    assert.equal(s.phase,wave===3?'won':'shop');
  }
  assert.equal(s.kills,s.party.reduce((n,p)=>n+p.kills,0));assert.equal(s.remaining,0);
  assert(s.nextStage());assert.equal(s.dock,null);assert.equal(s.layout,stages[1].layout);
  assert(s.start());assert.equal(s.dock,null);
});

test('Both inlets take 4 independent seconds. Releasing F, moving and switching operators preserve fuel',()=>{
  const s=setup(1),d=s.dock,[a,b]=d.cans;
  const bot=s.bots[0];
  use(s,stations.fuelA,.6);
  const go=(p,q)=>Object.assign(p,{x:q.x,z:q.z});
  go(bot,stations.fuelB);
  assert.equal(d.guard(bot),stations.tankB);
  go(s.me,stations.tankB);assert(!d.near());
  go(s.me,stations.tankA);go(bot,stations.tankB);
  d.advance(2.5,true);assert(d.refuelBot(bot,2.5,true));
  assert.deepEqual([a.filled,b.filled],[2.5,2.5]);
  assert(d.filling(s.me)&&d.filling(bot));
  d.advance(1,false);assert(!d.filling(s.me));assert(!d.carried);
  d.refuelBot(bot,1,true);
  go(s.me,stations.tankB);assert(!d.near());
  d.advance(1,true);assert.equal(b.filled,3.5);
  bot.hp=0;d.advance(.5,false);
  assert.equal(b.filled,3.5);assert(!b.worker);assert(b.connected);
  d.advance(.49,true);assert.equal(d.delivered,0);
  d.advance(.01,true);assert.equal(d.delivered,1);
  go(s.me,stations.tankA);d.advance(1.49,true);
  assert.equal(d.delivered,1);
  go(s.me,stations.generator);d.advance(2,true);assert.equal(d.delivered,1);
  go(s.me,stations.tankA);d.advance(.01,true);
  assert.equal(d.delivered,2);
  assert.deepEqual([a.filled,b.filled],[4,4]);
  assert(d.done);assert(!d.filling(s.me));
});
test('A bot stops pouring for a nearby zombie, fires, resumes and never shoots while pouring',()=>{
  const s=setup(1),d=s.dock,bot=s.bots[0];
  for(const p of s.bots)p.kit.wait=p.fireIn=999;
  for(let i=0;i<55;i++)s.tick(1/30);
  const z=s.mobs[0];
  Object.assign(z,{x:-22.83,z:6.1,hp:1000,action:null,recover:90});
  use(s,stations.fuelA,.6);
  Object.assign(bot,{x:stations.fuelB.x,z:stations.fuelB.z});
  d.guard(bot);
  Object.assign(bot,{x:stations.tankB.x,z:stations.tankB.z,fireIn:0,loading:0,yaw:Math.PI});
  use(s,stations.tankA,1);
  assert(d.refuelBot(bot,2,true));
  const initial=z.hp;
  s.bullet(z,s.me,50);s.bullet(z,bot,50);assert.equal(z.hp,initial);
  d.interrupt(s.me);s.bullet(z,s.me,50);assert(z.hp<initial);
  const gun=bot.guns[1],ammo=gun.ammo;
  for(let i=0;i<27;i++)s.tick(1/30);
  assert(!d.filling(bot));assert.equal(d.cans[1].filled,2);
  assert(gun.ammo<ammo);
  for(const mob of s.mobs)if(mob.hp)s.hit(mob,s.me,5000);
  for(let i=0;i<75;i++)s.tick(1/30);
  assert(d.filling(bot));assert(d.cans[1].filled>2);
  const last=gun.ammo;
  for(let i=0;i<10;i++)s.tick(1/30);
  assert.equal(gun.ammo,last);
});
test('Fuel support can pass an occupied generator corner, revive a teammate and resume',()=>{
  const s=setup(1),d=s.dock,[helper,down,other]=s.bots;
  use(s,stations.fuelA,.6);
  Object.assign(helper,{x:stations.fuelB.x,z:stations.fuelB.z});
  d.guard(helper);
  Object.assign(helper,{x:stations.tankB.x,z:stations.tankB.z});
  use(s,stations.tankA,1);
  assert(d.refuelBot(helper,3,true));
  Object.assign(s.me,{x:-18.02,z:10.15});
  Object.assign(down,{hp:0,x:-16.65,z:19.1,downAt:-1});
  Object.assign(other,{hp:0,x:-16.65,z:19.1,downAt:-1});
  for(let i=0;i<30*24;i++){
    for(const z of s.mobs)if(z.hp)s.hit(z,s.me,5000);
    s.tick(1/30);
    if(d.cans[1].filled>3)break;
  }
  assert(down.hp>0&&other.hp>0,'teammates were revived');
  assert(d.cans[1].filled>3,'fueling resumed');
});
test('Switching to a paused inlet frees the old inlet for a teammate without losing progress',()=>{
  const s=setup(1),d=s.dock,[a,b]=d.cans,bot=s.bots[0];
  use(s,stations.fuelA,.6);use(s,stations.tankA,3);
  Object.assign(bot,{x:stations.fuelB.x,z:stations.fuelB.z});d.guard(bot);
  Object.assign(bot,{x:stations.tankB.x,z:stations.tankB.z});
  assert(d.refuelBot(bot,2,true));
  d.refuelBot(bot,.1,false);
  use(s,stations.tankB,1);
  assert.equal(b.worker,s.me);
  assert.equal(d.guard(bot),stations.tankA);
  assert.equal(a.worker,bot);
  assert(Math.abs(a.filled-3)<1e-7&&Math.abs(b.filled-3)<1e-7);
});

test('The second tank ends the wave even with live and queued zombies, without awarding free kills',()=>{
  const s=setup(1);
  for(const p of s.bots)p.kit.wait=p.fireIn=999;
  for(let i=0;i<51;i++)s.tick(1/30);
  assert(s.mobs.length&&s.remaining>s.mobs.length);
  const kills=s.kills,cash=s.me.cash;
  use(s,stations.fuelB,.6);use(s,stations.tankB,4);
  use(s,stations.fuelA,.6);use(s,stations.tankA,119/30);
  assert(!s.dock.done);
  s.interact=true;s.tick(1/30);
  assert(s.dock.done);assert.equal(s.intermission,5);
  assert.equal(s.cleared,2);assert.equal(s.remaining,0);assert.equal(s.mobs.length,0);
  assert.equal(s.kills,kills);assert.equal(s.me.cash,cash);
  for(let i=0;i<150;i++)s.tick(1/30);
  assert.equal(s.phase,'shop');assert.equal(s.wave,2);assert.equal(s.cleared,2);
});

test('Either operator can finish the last hundredth of a second on every difficulty',()=>{
  for(const level of ['normal','hard','nightmare'])for(const botLast of [true,false]){
    const s=scenario('Myth',undefined,()=>.42,null,stages[0],level);
    s.wave=s.cleared=1;s.start();
    const d=s.dock,helper=s.bots[0];
    const move=(p,q)=>Object.assign(p,{x:q.x,z:q.z});
    move(s.me,stations.fuelA);d.advance(.6,true);
    move(helper,stations.fuelB);d.guard(helper);
    move(s.me,stations.tankA);move(helper,stations.tankB);
    d.advance(botLast?4:3.99,true);d.refuelBot(helper,botLast?3.99:4,true);
    assert.equal(d.delivered,1);assert(!d.done);
    s.interact=!botLast;s.tick(.01);
    assert.equal(d.delivered,2);assert.equal(s.intermission,5);
    assert.equal(s.cleared,2);
  }
});
