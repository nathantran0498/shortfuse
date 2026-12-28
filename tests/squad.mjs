import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3,PerspectiveCamera} from '../vendor/three.module.min.js';
import {createBrain,turnToward,turnError,moveBot,laneVelocity,findTarget,bestClue,noticeDevice} from '../src/bots/bot-ai.js';
import {visibleDevice,inspectDevice,detourGoal,navigationMap} from '../src/bots/bot-perception.js';
import {reportLoss,coordinate} from '../src/bots/squad.js';
import {planRound,prepareDefense,botMission} from '../src/bots/tactics.js';
import {labLayout} from '../src/maps/lab-layout.js';
import {createArena} from '../src/maps/arena.js';
import {createSkills} from '../src/agents/skills.js';
import {startKit,heroes} from '../src/agents/agents.js';
import {cameraSees} from '../src/bots/spotting.js';

const open=createArena({bounds:[50,50],walls:[],spawns:[]});
function bot(team,slot=0) {
  const p={team,slot,hp:100,hero:heroes[slot],x:0,z:0,ground:0,height:0,duck:0,
    group:{rotation:{y:0}},brain:createBrain(),cooldown:0,eyes:new PerspectiveCamera(68,1,.01,120)};
  p.eyes.position.set(0,1.63,0);
  p.eyes.updateMatrixWorld();
  startKit(p,true,true);
  return p;
}

test('Turning is bounded across the yaw seam, and movement slows before reversing',()=>{
  const p=bot(0);
  p.group.rotation.y=Math.PI-.01;
  turnToward(p,-Math.PI+.3,.016);
  assert(p.group.rotation.y>Math.PI-.01 && p.group.rotation.y<Math.PI+.01);
  for(let i=0;i<75;i++) turnToward(p,0,.02,true);
  assert(Math.abs(turnError(0,p.group.rotation.y))<.005);
  const start=moveBot(p,open,6,0,.02);
  assert(start>0 && start<1);
  for(let i=0;i<12;i++)moveBot(p,open,6,0,.02);
  const x=p.x;
  moveBot(p,open,-6,0,.02);assert(p.x>x);
  for(let i=0;i<18;i++)moveBot(p,open,-6,0,.02);
  assert(p.x<x);
});

test('After occlusion a live enemy changing direction cannot steer the bot, even at contact from behind',()=>{
  const p=bot(0),e=bot(1),walls=[];
  e.z=-6;
  p.sees=q=>cameraSees(p.eyes,false,walls,q);
  assert.equal(findTarget(p,[p,e],open,1),e);
  walls.push(new Box3(new Vector3(-4,0,-4),new Vector3(4,6,-3)));
  e.x=-2;
  assert(!findTarget(p,[p,e],open,1.2));
  const guess=bestClue(p,1.3,open);
  e.x=2;e.z=-8;
  assert(!findTarget(p,[p,e],open,1.35));
  assert.deepEqual(bestClue(p,1.4,open),guess);
  e.x=0;e.z=.7;assert(!findTarget(p,[p,e],open,1.5));
  assert(!bestClue(p,6,open));
});

test('Devices respect cover, smoke, camera, concealment and actual time spent looking',()=>{
  const p=bot(1),owner=bot(0),walls=[];
  const skills=createSkills({layout:{},roster:[owner,p],arena:open,walls});
  const o={x:0,y:0,z:-3.5,age:4,kind:'alarm',hp:35,owner};
  o.box=new Box3(new Vector3(-.2,0,-3.7),new Vector3(.2,.2,-3.3));
  skills.objects.add(o);
  assert.equal(visibleDevice(p,skills),o);
  walls.push(new Box3(new Vector3(-1,0,-3),new Vector3(1,2,-2)));
  assert(!visibleDevice(p,skills));walls.length=0;
  p.eyes.rotation.y=Math.PI;p.eyes.updateMatrixWorld();
  assert(!visibleDevice(p,skills));p.eyes.rotation.y=0;p.eyes.updateMatrixWorld();
  p.z=3;p.eyes.position.z=3;p.eyes.updateMatrixWorld();
  assert(!visibleDevice(p,skills));p.z=p.eyes.position.z=0;p.eyes.updateMatrixWorld();
  const smoke={kind:'smoke',x:0,y:.3,z:-2,age:1,duration:16,radius:1.4,owner};
  skills.objects.add(smoke);assert(!visibleDevice(p,skills));skills.objects.delete(smoke);
  assert(!noticeDevice(p.brain,o,.28,'rush',()=>.5));
  noticeDevice(p.brain,null,.1,'rush');
  assert(!noticeDevice(p.brain,o,.28,'rush',()=>.5));
  noticeDevice(p.brain,null,.1,'quiet');
  assert.equal(inspectDevice(p,skills,open,5,.2,'quiet',()=>.9),o);
  p.brain.scan=null;
  assert.equal(inspectDevice(p,skills,open,6,.2,'quiet',()=>.2),undefined);
  assert(Math.abs(detourGoal(p,6).x)>1.35);
  const tight=createArena({bounds:[1,10],walls:[],spawns:[]});
  p.brain=createBrain();
  assert(!inspectDevice(p,skills,tight,7,.2,'quiet',()=>.2));
  assert(detourGoal(p,7).z>0);
  assert(!detourGoal(p,10));
});

test('Only allied losses and observed pressure prompt a rotation. Quiet rounds vary setup and keep a rear guard',()=>{
  const layout=labLayout(),arena=createArena(layout);
  const squad=team=>Array.from({length:5},(_,i)=>bot(team,i));
  const red=squad(1),blue=squad(0),roster=[...red,...blue];
  const [a,b]=layout.sites,order=planRound(layout,roster,arena,'slow',0,()=>.1);
  const alternate=planRound(layout,roster,arena,'slow',0,()=>.9);
  assert.notDeepEqual(order.assignments.get(blue[1]).hold,alternate.assignments.get(blue[1]).hold);
  assert(red.some(p=>order.assignments.get(p).rear));
  const fallen=red[1];Object.assign(fallen,{x:23,z:11,hp:0});
  reportLoss(roster,fallen,8);fallen.x=-18;
  assert.equal(red[0].brain.loss.x,23);assert(!blue[0].brain.loss);
  for(const p of blue) Object.assign(p,{x:a.x,z:a.z});
  for(const t of [8,10]) coordinate(order,1,red,[],layout.sites,t,65,red[0]);
  assert.equal(order.main,a);
  for(const t of [10.8,12.6]) coordinate(order,1,red,[{x:24,z:12,lost:0}],layout.sites,t,62,red[0]);
  assert.equal(order.main,b);
  assert.equal(botMission(red[0],order,{layout,carrier:red[0]},blue[0],roster,arena,13,60),b);
  coordinate(order,0,blue,[{x:23,z:15,lost:.4}],layout.sites,10,65,null);
  assert.equal(blue.filter(p=>order.assignments.get(p).support===a).length,1);
});

test('Hidden walls affect collision immediately, but only observed panels affect squad routes',()=>{
  const arena=createArena({bounds:[15,15],walls:[],spawns:[]});
  const p=bot(0),ally=bot(0,1),enemy=bot(1);
  const box=new Box3(new Vector3(-3,0,-4.1),new Vector3(3,2,-3.9));
  const panel={owner:enemy,kind:'wall',box,hp:600,x:0,z:-4};
  const walls=[box,new Box3(new Vector3(-2,0,-3),new Vector3(2,3,-2))];
  const skills=createSkills({layout:{},roster:[p,ally,enemy],arena,walls});
  skills.objects.add(panel);
  arena.setWalls([[0,-4,6,.2,2,'fortification']]);
  assert(!arena.clear(0,-4));
  assert(!navigationMap(enemy,skills,arena).clear(0,-4));
  assert(navigationMap(p,skills,arena).clear(0,-4));
  assert(!visibleDevice(p,skills));
  walls.pop();
  p.eyes.rotation.y=Math.PI;p.eyes.updateMatrixWorld();
  assert(navigationMap(p,skills,arena).clear(0,-4));
  p.eyes.rotation.y=0;p.eyes.updateMatrixWorld();
  assert.equal(visibleDevice(p,skills),panel);
  assert(!navigationMap(p,skills,arena).clear(0,-4));
  ally.eyes.rotation.y=Math.PI;ally.eyes.updateMatrixWorld();
  assert(!navigationMap(ally,skills,arena).clear(0,-4));
});


test('A bot gives a teammate room at a choke, ignoring hidden enemies',()=>{
  const p=bot(0),ally=bot(0,1),enemy=bot(1,1),waypoint={x:0,z:-7};
  enemy.z=ally.z=-.7;
  const alone=laneVelocity(p,[p],open,waypoint,6);
  assert.deepEqual(laneVelocity(p,[p,enemy],open,waypoint,6),alone);
  const {vx,vz}=laneVelocity(p,[p,ally],open,waypoint,6);
  assert(Math.abs(vx)>0 && vz>alone.vz && Math.hypot(vx,vz)<=6.0001);
});

test('A defender tight against the barrier shortens the placement to keep it legal',()=>{
  const p=bot(0);
  p.hero='Miro';p.kit.Q=1;p.z=12;
  const skills=createSkills({roster:[p],arena:open,layout:{},walls:[],sound(){}});
  prepareDefense(p,{hold:{x:0,z:12},watch:{x:0,z:6},setup:0,pitch:.5},skills,.02);
  assert(skills.owned(p,'alarm').z>10.85);
});

test('Bots can spot a nearby crack but cannot target the invisible trip line or fire on the seam',()=>{
  const p=bot(1),walls=[];
  const skills=createSkills({layout:{},roster:[p],arena:open,walls});
  const o={kind:'rift',owner:bot(0),age:0,seam:new Vector3(0,.15,-3),seamHeight:2,x:0,y:0,z:-1};
  skills.objects.add(o);
  assert(!visibleDevice(p,skills));
  o.seam.z=-1.8;
  assert.equal(visibleDevice(p,skills),o);
  assert(!inspectDevice(p,skills,open,2,1,'rush',()=>.9));
  walls.push(new Box3(new Vector3(-1,0,-1.5),new Vector3(1,3,-1)));
  assert(!visibleDevice(p,skills));
});

test('Ranked pincers put a pair in Mid, wait briefly for backup and keep a sentry on a light rotation',()=>{
  const layout=labLayout(),arena=createArena(layout);
  const squad=team=>Array.from({length:5},(_,i)=>({...bot(team,i),mastery:1}));
  const red=squad(1),blue=squad(0),roster=[...red,...blue];
  const [a,b]=layout.sites,order=planRound(layout,roster,arena,undefined,0,()=>.99);
  assert.equal(order.style,'pincer');
  const mid=red.filter(p=>order.assignments.get(p).lane==='mid');
  assert.equal(mid.length,2);
  const task=order.assignments.get(mid[0]);
  task.index=task.route.length-1;
  Object.assign(mid[0],task.route.at(-2));
  const carrier=red.find(p=>!mid.includes(p));
  const goal=t=>botMission(mid[0],order,{layout,carrier},blue[0],roster,arena,t,60);
  assert.equal(goal(10),task.route.at(-2));
  assert.notEqual(goal(13),task.route.at(-2));
  const weak=blue.filter(p=>order.assignments.get(p).lane===b.name);
  weak[0].hp=0;
  coordinate(order,0,blue,[{...a,lost:.2},{...a,lost:.4}],layout.sites,10,65,null);
  assert.ok(blue.some(p=>order.assignments.get(p).support===a));
  assert.equal(order.assignments.get(weak[1]).support,undefined);
});
