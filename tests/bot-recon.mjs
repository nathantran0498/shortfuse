import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from '../vendor/three.module.min.js';
import {createBrain} from '../src/bots/bot-ai.js';
import {createArena,distance} from '../src/maps/arena.js';
import {startKit} from '../src/agents/agents.js';
import {createSkills} from '../src/agents/skills.js';
import {createSpotting} from '../src/bots/spotting.js';
import {teamCast,keepWeapon,safeCast,checkedCasts} from '../src/bots/bot-utility.js';

const bend=[[0,5,5,1,3]];
function scenario(hero='Scout',walls=[],mastery=1) {
  const layout={bounds:[30,30],walls,spawns:[]};
  const roster=[hero,'Myth','Miro'].map((hero,i)=>{
    const p={hero,mastery,team:i===2?0:1,x:i===1?2:0,z:i===2?0:10,group:{rotation:{y:0}},
      ground:0,duck:0,height:0,rise:0,slot:i,hp:100,brain:createBrain()};
    startKit(p,true,true);
    Object.assign(p.kit,{Q:1,C:1,X:0,wait:0});
    return p;
  });
  const [p,ally,enemy]=roster,map=createArena(layout,roster);
  const boxes=map.boxes.map(r=>new Box3(new Vector3(r.left,r.base,r.near),new Vector3(r.right,r.height,r.far)));
  const skills=createSkills({roster,layout,arena:map,walls:boxes,sound(){},damage(){},alert(){},fx(){}});
  const site={name:'A',x:0,z:0},call={execute:4},objective={layout:{sites:[site]}};
  const order={main:site,calls:[{},call],assignments:new Map([[p,{site}]])};
  let now=4;
  function turn(clue=null,kit=skills) {
    teamCast(p,order,objective,kit,map,null,clue,now,.05,roster);
    now+=.05;
    skills.tick(.05);
  }
  return {turn,p,roster,ally,enemy,skills,map,objective,order,site,call};
}

test('Scout scouts around solid cover, shares a copied sighting and rejoins the push',()=>{
  const {turn,p,roster,ally,enemy,skills,map,site,call}=scenario('Scout',bend);
  assert(!map.open(p,site));
  turn();
  const drone=p.remote;
  assert(drone?.patrol);
  assert.notEqual(drone.patrol.goal,site);
  let widest=0;
  for(let i=0;i<65 && p.remote && distance(drone,site)>2;i++) {
    turn();
    widest=Math.max(widest,Math.abs(drone.x));
    assert(map.clear(drone.x,drone.z));
  }
  assert(widest>2.5 && p.remote && distance(drone,site)<=2);
  const feed=createSpotting();
  feed.update([ally,p,enemy],(a,b)=>b===enemy && a===ally,.05);
  assert(!drone.patrol.seen);
  feed.update([ally,p,enemy],(a,b)=>b===enemy && (a===ally || a===p),.05);
  assert.equal(drone.patrol.seen.x,0);
  enemy.x=15;
  assert.equal(feed.nearest(ally).x,0);
  assert.equal(drone.patrol.seen.x,0);
  for(let i=0;i<13 && p.remote;i++) turn();
  assert(!p.remote && !skills.objects.has(drone) && call.pressUntil>4);
});

test('A drone needs protection in an open lane and cannot delay planting or a late retake',()=>{
  for(const why of ['alone','carrier','retake','fire']) {
    const {turn,p,ally,skills,objective,site,call}=scenario();
    if(why==='alone') ally.hp=0;
    if(why==='carrier') objective.carrier=p;
    if(why==='retake') {
      p.team=ally.team=0;
      Object.assign(objective,{site,position:site,fuse:6});
      call.planted=3;
    }
    turn(site,why==='fire'?keepWeapon(skills):skills);
    assert(!p.remote && p.kit.C===1,why);
  }
});

test('Drone waits out interference and disengages when the pilot takes damage',()=>{
  const {turn,p,skills}=scenario();
  turn();
  const o=p.remote;
  assert(o);
  o.kit.flash=.5;
  const start={x:o.x,z:o.z};
  turn();
  assert.equal(distance(start,o),0);
  p.hp-=10;
  turn();
  assert(!p.remote && !skills.objects.has(o));
});

test('Entry buffs, ally-safe beams and predicted grenade paths are checked before spending a charge',()=>{
  for(const hero of ['Myth','Vitra','Bastion','Amore']) {
    const {turn,p,site}=scenario(hero);
    turn(site);
    assert.equal(p.kit.Q,0,hero);
  }
  for(const hero of ['Bruma','Suture']) {
    const {turn,p,ally,site,call}=scenario(hero);
    call.execute=0;
    Object.assign(ally,{x:0,z:4});
    turn(site);
    assert.equal(p.kit.Q,1,hero);
    const clear=scenario(hero);
    clear.call.execute=0;
    clear.turn(clear.site);
    assert.equal(clear.p.kit.Q,0,hero);
  }
  const {ally,p,site,map}=scenario('Miro');
  Object.assign(ally,{x:0,z:6});
  ally.brain.vz=-5;
  assert(safeCast('grenade',p,site,[ally],map));
  assert(!safeCast('grenade',p,site,[ally],map,.6));
});

test('In either mode, reject a blocked grenade without spending it and throw again from a clear angle',()=>{
  for(const call of [undefined,{}]) {
    const s=scenario('Miro',bend);
    const cast=(actor,now)=>{
      const {skills,map,roster,site}=s;
      return checkedCasts(skills,map,roster,now,site,call).cast(actor,'C',0,-Math.atan2(1.53,10),false,site);
    };
    assert(!cast(s.p,1));
    assert.equal(s.p.kit.C,1);
    assert.equal(s.skills.objects.size,0);
    assert(!call?.reserved);
    s.p.x=s.site.x=6;
    assert(cast(s.p,2));
    assert.equal(s.p.kit.C,0);
    if(call) assert(call.reserved.damage.until>2);
  }
});

test('A reveal does not count as a camera sighting or a reason to start a push',()=>{
  const {turn,roster,enemy,p,call}=scenario();
  turn();
  enemy.kit.reveal=1;
  createSpotting().update(roster,(_,q)=>!!q.kit.reveal,.05);
  assert(!p.remote.patrol.seen);
  for(let i=0;i<8;i++) turn();
  assert(!call.pressUntil);
});

test('Scout waits for an ally to clear a planted satchel before detonating from a shared report',()=>{
  const {turn,p,ally,site,skills}=scenario();
  p.kit.C=0;
  assert(skills.cast(p,'Q',0,-Math.atan2(1.53,10)));
  const charge=skills.owned(p,'satchel');
  for(let i=0;i<30;i++) skills.tick(.05);
  assert(!charge.flying && distance(charge,site)<.5);
  ally.z=0;
  turn(site,keepWeapon(skills));
  assert(skills.objects.has(charge));
  ally.z=9;
  turn(site,keepWeapon(skills));
  assert(!skills.objects.has(charge));
});
