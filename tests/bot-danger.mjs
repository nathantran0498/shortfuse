import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../vendor/three.module.min.js';
import {distance} from '../src/maps/arena.js';
import {initBeam,hitsAgent} from '../src/effects/beams.js';
import {createBrain} from '../src/bots/bot-ai.js';
import {avoidDanger} from '../src/bots/bot-danger.js';
import {chooseAction} from '../src/bots/bot-turn.js';
import {newAccount,freshGun} from '../src/weapons/loadout.js';
import {startKit} from '../src/agents/agents.js';

const open={clear:()=>true,open:()=>true,inBase:()=>false,ground:()=>0};
const owner={team:1,hp:100};
function actor(mastery=1) {
  const p={...newAccount(),hero:'Speare',x:0,z:0,height:0,ground:0,duck:0,team:0,slot:0,
    hp:100,mastery,brain:createBrain(),group:{rotation:{y:0}},motion:{slot:1},cooldown:0};
  startKit(p,true,true);p.guns[1]=freshGun('ak');
  return p;
}
const field=(kind='grenade',x=0,z=0)=>({kind,age:.25,owner,x,z,y:.1,radius:4.8});
function evade(p,objects,map=open,objective=null,left=50,mission=null) {
  for(const t of [0,.6]) avoidDanger(p,{objects},map,[p],objective,mission,t,left);
  return p.brain.escape;
}
test('Move sideways out of the real laser volume even when one side is blocked',()=>{
  const p=actor(),laser={kind:'laser',age:.1,owner,yaw:0};
  initBeam(laser,new Vector3(0,1.6,6),new Vector3(0,0,-1));
  const exit=evade(p,[laser],{...open,open:(a,b)=>b.x<=0});
  assert.ok(exit.x<0);
  assert.equal(hitsAgent(laser,{...p,...exit}),false);
  assert.equal(evade(actor(),[{...laser,owner:{hp:0}}]),null);
});
test('Leave overlapping floor damage and artillery by a walkable path, avoid an active grenade en route',()=>{
  const areas=[field('grenade',1),field('barrage',-1)];
  const exit=evade(actor(),areas,{...open,clear:(x,z)=>z<0});
  assert.ok(exit.z<0 && areas.every(o=>distance(exit,o)>o.radius));
  const destination=evade(actor(),[field('grenade',0,-6)],open,null,30,{x:0,z:-9});
  assert.ok(destination && distance(destination,{x:0,z:-6})>=4.8);
  assert.equal(evade(actor(),areas,{...open,clear:()=>false}),null);
});
test('Respect other floors, pending throws, silent alarms and triggered warnings',()=>{
  for(const o of [{...field(),flying:true},{...field(),y:5},field('alarm'),field('smoke'),field('trap'),
      {...field('alarm'),disabled:2,trigger:3}]) assert.equal(evade(actor(),[o]),null);
  const alarm={...field('alarm',0,3),trigger:2.5};
  const p=actor();p.kit.deaf=1;
  assert.equal(evade(p,[alarm]),null);
  assert.ok(evade(actor(),[alarm]));
});
test('Recognition depends on rank and a hazard cannot force an impossible defuse restart',()=>{
  for(const skill of [0,1]) {
    const p=actor(skill),skills={objects:[field('barrage')]};
    for(const t of [0,.2]) avoidDanger(p,skills,open,[p],null,null,t,45);
    assert.equal(!!p.brain.escape,!!skill);
    avoidDanger(p,{objects:[]},open,[p],null,null,.3,44);
    assert.equal(p.brain.escape,null);
  }
  const p=actor(),objective={worker:p,progress:3.7,half:true,interrupt(){this.worker=null;}};
  assert.equal(evade(p,[field()],open,objective,4),null);
  assert.equal(objective.worker,p);
  assert.ok(evade(p,[field()],open,objective,20));
  assert.equal(objective.worker,null);
});
test('A visible enemy takes priority over drawing utility on both teams, including during a dodge',()=>{
  for(const team of [0,1]) {
    const p=actor(),q={...actor(),team:1-team,z:-10,slot:2};
    p.team=team;p.kit.Q=1;p.kit.wait=0;p.sees=()=>true;
    const used=[];
    p.castSkills={cast:(p,k)=>{used.push(k);return true;},owned:()=>null};
    const map={...open,open:()=>p.sees(q)};
    const choose=t=>chooseAction(p,null,null,null,map,[p,q],{nearest:()=>null},t,45,.03);
    const seen=choose(1);
    assert.equal(seen.target,q);
    assert.deepEqual(used,[]);
    p.target=q.slot;p.kit.wait=0;
    p.brain.escape={x:3,z:1};
    const evading=choose(1.6);
    assert.equal(evading.target,q);
    assert.equal(evading.plan.goal,p.brain.escape);
    assert.deepEqual(used,[]);
    p.brain.escape=null;p.sees=()=>false;p.kit.wait=0;
    choose(2.4);
    assert.deepEqual(used,['Q']);
  }
});
test('Ranked callers cannot order a fresh equip on contact, including instants that occupy the hands',()=>{
  for(const [team,hero] of [[1,'Myth'],[0,'Bastion'],[1,'Scout'],[0,'Vitra']]) {
    const p=actor(),q={...actor(),team:1-team,z:-10,slot:2};
    p.hero=hero;p.team=team;p.kit.Q=1;p.kit.wait=0;p.sees=()=>true;
    p.target=q.slot;p.brain.readyAt=.8;
    const used=[];
    p.castSkills={objects:[],cast:(actor,k)=>{used.push(k);return true;},owned:()=>null};
    const site={name:'A',x:0,z:-11};
    const call={reports:new Map()};
    const order={calls:[call,call],main:site,assignments:new Map([[p,{site}]])};
    const objective={layout:{sites:[site]}};
    const action=chooseAction(p,order,objective,site,open,[p,q],{nearest:()=>null},1,52,.03);
    assert.equal(action.target,q);
    assert.deepEqual(used,[]);
  }
});
