import test from 'node:test';
import assert from 'node:assert/strict';
import {zoneState,isZone,zoneLabel,lockWarning} from '../src/effects/zones.js';
import {createSkills,metre,radii} from '../src/agents/skills.js';
import {startKit,full} from '../src/agents/agents.js';

function demo(hero) {
  const owner={team:0,x:0,z:0,hero,hp:100,height:0,duck:0};
  const observer={...owner,team:1};
  const roster=[owner,observer],damage=[];
  for(const p of roster) startKit(p,true,true);
  owner.kit.X=full(owner);
  const s=createSkills({roster,arena:{clear:()=>true,open:()=>true},walls:[],
    damage:(q,p,amount)=>damage.push(amount),fx:()=>{},sound:()=>{}});
  assert(s.cast(owner,'X',0,-.6,false,{x:0,z:0}));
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
  assert.equal(zone.radius,12.5*metre);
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

test('Only Miro devices notify allies and opponents, regardless of distance',()=>{
  const {zone,owner,observer}=demo('Miro');
  assert.equal(zoneLabel(zone,owner),'MIRO ĐỒNG MINH');
  assert.equal(zoneLabel(zone,{...owner,x:100}),'MIRO ĐỒNG MINH');
  assert.equal(zoneLabel(zone,observer),'MIRO ĐỐI PHƯƠNG');
  assert.equal(zoneLabel(demo('Bastion').zone,observer),null);
});

test('Miro measures the same 12.5 m sphere for a jumper, a bridge and a device above a target',()=>{
  for(const [base,ground,jump,inside] of [[0,3.2,0,false],[3.2,0,0,false],[0,0,3,false],[3.2,3.2,0,true]]) {
    const {observer,s,zone}=demo('Miro');
    zone.y=base;
    Object.assign(observer,{x:zone.x+zone.radius-.1,z:zone.z,ground,height:jump});
    const state=zoneState(zone,observer);
    assert.equal(state.inside,inside);
    assert.equal(state.slice>=zone.radius-.1,inside);
    s.tick(10,false);
    assert.equal(observer.kit.slow,inside?4:0);
  }
});

test('warning follows entry, exit, re-entry and device destruction without marking allies',()=>{
  const {owner,observer,s,zone}=demo('Miro');
  Object.assign(observer,{x:zone.x,z:zone.z});
  s.tick(3,false);
  assert.equal(lockWarning(s.objects,observer),.7);
  assert.equal(lockWarning(s.objects,owner),0);
  observer.x+=zone.radius+1;
  assert.equal(lockWarning(s.objects,observer),0);
  observer.x-=2;
  assert.equal(lockWarning(s.objects,observer),.7);
  s.hitObject(zone,250,1-zone.owner.team);
  assert.equal(lockWarning(s.objects,observer),0);
});
