import test from 'node:test';
import assert from 'node:assert/strict';
import {zoneState,isZone,exitAngle} from '../zones.js';
import {createSkills,metre,radii} from '../skills.js';
import {startKit,full} from '../agents.js';

function demo(hero) {
  const owner={team:0,x:0,z:0,hero,hp:100,height:0,duck:0};
  const observer={...owner,team:1};
  const roster=[owner,observer],damage=[];
  for(const p of roster) startKit(p,true,true);
  owner.kit.R=full(owner);
  const s=createSkills({roster,arena:{clear:()=>true,open:()=>true},walls:[],
    damage:(q,p,amount)=>damage.push(amount),fx:()=>{},sound:()=>{}});
  assert(s.cast(owner,'R',0,-.6,false,{x:0,z:0}));
  return {owner,observer,damage,s,zone:[...s.objects][0]};
}

test('Barrage warning changes phase on the first strike and ends after 12 impacts',()=>{
  const {owner,s,zone,damage}=demo('Bastion');
  assert(isZone(zone));
  assert(!isZone({kind:'smoke'}));
  const start=zoneState(zone,owner);
  assert(start.ally && start.inside && start.dangerous);
  assert.equal(start.remaining,2);
  s.tick(1.99,false);
  assert(!zoneState(zone,owner).firing);
  assert(!damage.length);
  s.tick(.01,false);
  const fire=zoneState(zone,owner);
  assert(fire.firing && fire.color!==start.color);
  assert.equal(fire.remaining,4);
  assert.equal(fire.fraction,1);
  assert.deepEqual(damage,[15,30]);
  s.tick(4,false);
  assert.equal(damage.length,24);
  assert.equal(zoneState(zone,owner).remaining,0);
  assert.equal(s.objects.size,0);
});

test('Lock countdown follows the same time as its effect and ignores allies',()=>{
  const {owner,observer,s,zone}=demo('Miro');
  const friendly=zoneState(zone,owner);
  assert(!friendly.dangerous && friendly.inside);
  assert.equal(friendly.remaining,10);
  observer.x=zone.x+radii.lock*metre;observer.z=zone.z;
  const enemy=zoneState(zone,observer);
  assert(enemy.inside && enemy.dangerous && enemy.color!==friendly.color);
  s.tick(8,false);
  assert.equal(zoneState(zone,observer).fraction,.2);
  s.tick(2,false);
  assert.equal(owner.kit.slow,0);
  assert.equal(observer.kit.slow,4);
  assert.equal(s.objects.size,0);
});

test('Crossing either rim updates distance and danger without changing the radius',()=>{
  for(const hero of ['Miro','Bastion']) {
    const {observer,zone}=demo(hero);
    const radius=zone.radius;
    observer.z=zone.z;
    for(const offset of [-1,0,1]) {
      observer.x=zone.x+radius+offset*metre;
      const state=zoneState(zone,observer);
      assert.equal(state.inside,offset<=0);
      assert(Math.abs(state.edge/metre-offset)<1e-6);
    }
    assert.equal(zone.radius,radius);
  }
});

test('Exit arrow points away from the centre relative to the current view',()=>{
  const origin={x:0,z:0};
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const forward={x:-Math.sin(yaw),z:-Math.cos(yaw)};
    assert(Math.cos(exitAngle(origin,forward,yaw))>.999);
    const right={x:Math.cos(yaw),z:-Math.sin(yaw)};
    assert(Math.sin(exitAngle(origin,right,yaw))>.999);
  }
  assert.equal(exitAngle(origin,origin,0),null);
});
