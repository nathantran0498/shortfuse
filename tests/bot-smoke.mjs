import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBrain,hear} from '../src/bots/bot-ai.js';
import {guardPlant,smokeResponse,suppress} from '../src/bots/bot-concealment.js';
import {chooseAction} from '../src/bots/bot-turn.js';
import {navigate} from '../src/bots/bot-movement.js';
import {fireGun} from '../src/weapons/inventory.js';
import {freshGun} from '../src/weapons/loadout.js';
import {createArena} from '../src/maps/arena.js';
import {createSkills} from '../src/agents/skills.js';
import {startKit,full} from '../src/agents/agents.js';
import {checkpoint,defuseTime} from '../src/modes/pvp/objective.js';
import {segments} from '../src/agents/amore/amore.js';

function scenario(field={},walls=[]) {
  const layout={bounds:[30,30],walls},roster=[];
  const map=createArena(layout,roster);
  const sounds=[],casts=[];
  const skills=createSkills({arena:map,layout,roster,walls:[],fx(){},damage(){},
    sound:name=>sounds.push(name),onCast:(p,key)=>casts.push([p.hero,key])});
  const position={x:0,z:0},bomb={position,site:{...position,name:'A'}};
  const cloud={...position,y:0,age:2,radius:3,kind:'smoke',...field};
  skills.objects.add(cloud);
  const enemy={...position,team:0,hp:100,slot:0,height:0,duck:1};
  const call={},order={calls:[{},call],assignments:new Map()};
  function bot(z,hero='Scout') {
    const p={x:0,z,team:1,hp:100,slot:roster.length,hero,brain:createBrain(),
      motion:{slot:1,play(){},equip(i){this.slot=i;}},guns:{1:freshGun('ak'),2:freshGun('usp')},
      group:{rotation:{y:0}},recoil:{pitch:0,yaw:0},pitch:0,cooldown:0,
      mastery:.8,ground:0,height:0,duck:0,plan:0,castSkills:skills,sees:q=>!skills.blocked(p,q)};
    startKit(p,true,true);
    roster.push(p);
    order.assignments.set(p,{holdBomb:true});
    return p;
  }
  const guard=t=>guardPlant(call,roster,position,map,t);
  const tap=(p,half=false)=>hear(p,enemy,'bomb',1,map,()=>.35,half?'defuseHalf':'defuseStart');
  const decide=(p,t)=>smokeResponse(p,call,bomb,map,t);
  const turn=(p,t,mission={x:4,z:6},left=20)=>chooseAction(p,order,bomb,mission,map,[...roster,enemy],{nearest(){}},t,left,.1);
  return {casts,sounds,call,bot,enemy,map,bomb,cloud,guard,tap,decide,turn,order,roster,skills};
}

for(const [name,field] of Object.entries({
  Bastion:{},Bruma:{cold:true,duration:13},Amore:{perfume:true},Dune:{sand:true},
  sandstorm:{kind:'sandstorm'},sandwall:{kind:'sandwall',dir:{x:0,z:1},w:8,h:3,z:3},
  wild:{kind:'wild',opacity:1,reach:3,h:4,edges:Array(segments).fill(3)},Speare:{kind:'staticField'}
})) test(name+' screen: one pushes, one fires at the estimated tap, never a live target',()=>{
  const {bot,enemy,map,bomb,guard,tap,turn,order,roster}=scenario(field);
  const near=bot(6),far=bot(9);
  tap(far);
  guard(1.3);
  const push=turn(near,1.3);
  assert.equal(push.push,bomb.position);
  assert.equal(push.mode,'rush');
  near.kit.pressure=.7;
  navigate(near,push.push,.1,push.mode,push.clue,map,map,roster,order,bomb,1.3,20);
  assert.ok(near.z<6);
  const {target,spray}=turn(far,1.3);
  assert.equal(target,undefined);
  assert.ok(spray.firing);
  assert.notEqual(spray.aim.x,enemy.x);
  enemy.x=1.4;
  assert.deepEqual(turn(far,1.32).spray.aim,spray.aim);
  const shot=suppress(far,spray,.1,map);
  const ammo=far.guns[1].ammo;
  assert.ok(shot.error && fireGun(far,shot.gun.mode==='auto'));
  assert.equal(far.guns[1].ammo,ammo-1);
});

test('A silent cyclone prompts a physical check, never a shot through either boundary',()=>{
  const {bot,bomb,guard,turn,skills,enemy,call}=scenario({kind:'cyclone'});
  const p=bot(14);
  assert.ok(skills.separated(p,enemy));
  guard(1);
  assert.equal(call.tap,undefined);
  const act=turn(p,1.2);
  assert.equal(act.push,bomb.position);
  assert.equal(act.spray,undefined);
  p.z=10;
  guard(1.6);
  assert.equal(turn(p,1.6).push,bomb.position);
  p.z=6;
  assert.equal(turn(p,2).target,enemy);
});

test('A silent smoke is checked without shooting. A solid wall requires a route around it',()=>{
  const s=scenario();
  const p=s.bot(7);
  s.guard(1);
  assert.equal(s.turn(p,1).push,s.bomb.position);
  assert.equal(s.turn(p,1).spray,undefined);
  const w=scenario({},[[0,4,3,1,4]]);
  const q=w.bot(7);
  w.guard(.8);
  assert.equal(w.decide(q,.8),undefined);
  w.tap(q);
  w.guard(1.2);
  assert.equal(w.turn(q,1.4).push,w.bomb.position);
});

test('A solo guard bursts, then enters sooner for a checkpoint. Fake taps expire without renewal',()=>{
  for(const half of [true,false]) {
    const {bot,guard,decide,tap,call,bomb}=scenario();
    const p=bot(7);
    tap(p,half);
    guard(1.15);
    assert.ok(decide(p,1.4).spray.firing);
    assert.equal(!!decide(p,1.8).push,half);
    assert.equal(decide(p,2).push,bomb.position);
    guard(1+(half?checkpoint:defuseTime));
    assert.equal(call.tap,null);
    assert.equal(decide(p,9).spray,undefined);
  }
});

test('No blind fire from footsteps, generic bomb sounds, deafened ears or fading smoke',()=>{
  const {bot,map,enemy,cloud,guard,decide,tap,call,bomb}=scenario();
  const p=bot(8);
  hear(p,enemy,'step',.5,map);
  hear(p,enemy,'bomb',.8,map);
  p.kit.deaf=1;
  tap(p);
  guard(1.3);
  assert.equal(call.tap,undefined);
  assert.equal(decide(p,1.3).spray,undefined);
  p.kit.deaf=0;
  bomb.site=null;
  hear(p,enemy,'shot',2,map);
  assert.ok(decide(p,2.3).spray.firing);
  p.kit.flash=1;
  assert.equal(decide(p,2.31),undefined);
  p.kit.flash=0;
  cloud.age=15.95;
  assert.equal(decide(p,2.34),undefined);
  cloud.age=3;
  assert.equal(decide(p,3),undefined);
});

test('Time pressure on a half defuse changes the decision when slowed',()=>{
  const {bot,guard,tap,decide,bomb}=scenario({cold:true});
  const p=bot(11);
  tap(p,true);
  guard(1.2);
  assert.ok(decide(p,1.4).spray.firing);
  p.kit.chill=1.7;
  assert.equal(decide(p,1.4).push,bomb.position);
});

test('Walk through both cyclone faces to recover a visible target before the defuse ends',()=>{
  const {bot,guard,turn,bomb,map,order,roster,enemy}=scenario({kind:'cyclone'});
  const p=bot(14);
  for(let i=0;i<35;i++) {
    const now=1+i*.1;
    if(i%3===0) guard(now);
    const act=turn(p,now);
    if(act.target) {
      assert.equal(act.target,enemy);
      assert.ok(p.z<7.5);
      return;
    }
    assert.equal(act.push,bomb.position);
    assert.equal(act.spray,undefined);
    navigate(p,act.push,.1,act.mode,act.clue,map,map,roster,order,bomb,now,20);
  }
  assert.fail('The guard never crossed the cyclone');
});

function armed(s,hero,key,z=10) {
  const p=s.bot(z,hero);
  p.kit.wait=0;
  p.kit[key]=key==='X'?full(p):1;
  return p;
}

test('The entry player clears a smoked tap with utility while the other keeps shooting',()=>{
  const s=scenario({cold:true});
  const p=armed(s,'Bruma','Q'),q=armed(s,'Speare','Q',13);
  q.x=3;
  s.tap(p);s.guard(1.3);
  s.turn(p,1.3);
  assert.deepEqual(s.casts,[['Bruma','Q']]);
  assert.equal(p.kit.Q,0);
  assert.ok(s.skills.owned(p,'mistJet'));
  assert.ok(s.turn(q,1.33).spray.firing);
  s.turn(q,2.2);
  assert.equal(q.kit.Q,1);
});

test('A predicted bouncing stun matches the actual detonation without emitting preview sounds',()=>{
  const s=scenario();
  const p=armed(s,'Speare','Q');
  const pitch=Math.atan2(.1-1.63,6.1);
  const at=s.skills.predictThrow(p,'shockorb',0,pitch);
  assert.ok(Math.abs(at.z)<1);
  assert.deepEqual(s.sounds,[]);
  assert.equal(s.skills.objects.size,1);
  assert.equal(p.kit.Q,1);
  s.tap(p);s.guard(1.3);
  s.turn(p,1.3);
  const orb=s.skills.owned(p,'shockorb');
  assert.ok(orb);
  const predicted=s.skills.predictThrow(p,'shockorb',orb.yaw,pitch);
  s.skills.objects.delete(s.cloud);
  for(let i=0;i<120 && s.skills.objects.has(orb);i++) s.skills.tick(1/60,false);
  assert.ok(!s.skills.objects.has(orb));
  assert.ok(Math.hypot(orb.x-predicted.x,orb.z-predicted.z)<.2);
});

test('Scout remotely bursts a ready satchel at the cue, even after spending its charge',()=>{
  const s=scenario();
  const p=armed(s,'Scout','Q');
  s.tap(p);s.guard(1.3);s.turn(p,1.3);
  const bag=s.skills.owned(p,'satchel');
  assert.ok(bag && !p.kit.Q);
  Object.assign(bag,{x:0,z:0,y:.1,flying:false,age:.55});
  s.turn(p,2.15);
  assert.equal(s.skills.owned(p,'satchel'),undefined);
  assert.ok(s.sounds.includes('boom'));
});

test('Crossing an acoustic barrier permits a personal shield but never a flying ability',()=>{
  const s=scenario({kind:'cyclone'});
  const p=armed(s,'Vitra','Q',14);
  p.kit.C=1;
  s.guard(1);
  for(let i=0;i<20;i++) s.turn(p,1+i/60);
  assert.deepEqual(s.casts,[['Vitra','Q']]);
  assert.ok(p.kit.reflect);
  assert.equal(p.kit.C,1);
  assert.equal(s.skills.predictThrow(p,'prism',0,-.1),undefined);
});

test('Only appropriate non-projectile ultimates can follow a tap heard before the storm formed',()=>{
  for(const hero of ['Scout','Bastion','Coda','Speare','Suture','Bruma','Miro']) {
    const s=scenario();
    const p=armed(s,hero,'X',10);
    p.kit.Q=p.kit.C=1;
    s.tap(p);
    s.cloud.kind='cyclone';
    s.guard(1.3);s.turn(p,1.3);
    const permitted=['Scout','Bastion','Coda','Speare'].includes(hero);
    assert.deepEqual(s.casts,permitted?[[hero,'X']]:[],hero);
  }
});

test('A known solid panel admits Warp but not a grenade. A plain wall alone does not prompt a cast',()=>{
  const s=scenario();
  const p=armed(s,'Suture','Q',9);
  s.cloud.kind='wall';
  s.map.setWalls([[0,4,6,.25,3,'fortification',0,0]]);
  p.sees=()=>false;
  s.bomb.site=null;
  s.turn(p,1,s.bomb.position);
  s.turn(p,1.25,s.bomb.position);
  assert.ok(s.skills.owned(p,'warp'));
  const w=scenario({kind:'wall'},[[0,4,6,.25,3]]);
  const q=armed(w,'Miro','C');
  q.sees=()=>false;
  w.tap(q);w.guard(1.3);w.turn(q,1.3);
  assert.equal(q.kit.C,1);
});

test('A moving ally entering the blast and a nearly finished half defuse both veto a throw',()=>{
  for(const reason of ['ally','late','suppressed']) {
    const s=scenario();
    const p=armed(s,'Speare','Q');
    if(reason==='ally') {
      const q=s.bot(6);
      q.brain.vz=-5;
      q.remote={};
    }
    if(reason==='suppressed') p.kit.suppressed=2;
    s.tap(p,true);s.guard(1.3);
    s.turn(p,reason==='late'?4:1.4);
    assert.deepEqual(s.casts,[],reason);
  }
});

test('Before planting, screen handling uses the shared field query and respects rank reaction delay',()=>{
  const s=scenario({kind:'futureScreen'});
  const p=armed(s,'Myth','Q');
  s.skills.screened=()=>true;
  s.bomb.site=null;
  p.sees=()=>false;
  p.mastery=0;
  for(let i=0;i<20;i++) s.turn(p,1+i/60,s.bomb.position);
  assert.equal(s.casts.length,0);
  s.turn(p,1.42,s.bomb.position);
  assert.deepEqual(s.casts,[['Myth','Q']]);
});

test('An ally inside the cyclone cannot supply a new sound cue for an outside ultimate',()=>{
  const s=scenario({kind:'cyclone'});
  const outside=armed(s,'Coda','X',10),inside=s.bot(5);
  s.tap(inside);s.guard(1.3);
  s.turn(outside,1.3);s.turn(outside,1.7);
  assert.equal(outside.kit.X,full(outside));
  assert.deepEqual(s.casts,[]);
});

test('Defenders keep moving with guns when there is barely time to reach and defuse',()=>{
  const s=scenario({kind:'sandstorm'});
  const p=armed(s,'Bruma','Q',7);
  p.team=0;
  s.enemy.team=1;
  for(const t of [1,1.3,1.6]) s.turn(p,t,s.bomb.position,8.1);
  assert.equal(p.kit.Q,1);
  s.turn(p,2,s.bomb.position,18);s.turn(p,2.3,s.bomb.position,18);
  assert.equal(p.kit.Q,0);
});
