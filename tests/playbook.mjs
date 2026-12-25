import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reactions,personality,recognition,styles,composure} from '../bot-profile.js';
import {botSees,createBrain,hear,bestClue} from '../bot-ai.js';
import {safeCast,teamCast,restockBot} from '../bot-utility.js';
import {peekCorner} from '../bot-movement.js';
import {createArena,distance} from '../arena.js';
import {labLayout} from '../lab-layout.js';
import {createStaff,callRound,directTeam,finishCalls,reportCast,tacticalGoal,workDecision} from '../playbook.js';
import {Objective,checkpoint} from '../objective.js';
import {DefuseMatch} from '../rounds.js';
import {newAccount,freshGun} from '../loadout.js';
import {startKit} from '../agents.js';

const layout=labLayout(),arena=createArena(layout),[a,b]=layout.sites;
function teamOf(team) {
  return ['Bruma','Scout','Miro','Myth','Speare'].map((hero,slot)=>{
    const actor={hero,team,startTeam:team,slot,mastery:.85,brain:createBrain(),hp:100,x:0,z:0,
      ground:0,height:0,duck:0,motion:{slot:1},group:{rotation:{y:0}},...newAccount()};
    startKit(actor,true,true);
    actor.guns[1]=freshGun('ak');
    return actor;
  });
}
function fixture() {
  const red=teamOf(1),blue=teamOf(0),roster=[...blue,...red],staff=createStaff(roster,()=>.8);
  const objective=new Objective(layout,arena);
  return {red,blue,roster,staff,objective,order:callRound(layout,roster,arena,staff,()=>.82)};
}
test('Each division has its own reaction interval. Information helps without bypassing sight',()=>{
  for(let rank=0;rank<10;rank++) {
    const p={rating:rank*300,mastery:rank/9},[min,max]=reactions[rank];
    assert.equal(recognition(p,false,()=>0),min/1000);
    assert.equal(recognition(p,false,()=>1),max/1000);
    assert.ok(recognition(p,true,()=>.5)<recognition(p,false,()=>.5));
  }
  const p=teamOf(0)[0],q=teamOf(1)[0];
  p.sees=()=>true;p.kit.flash=1;
  assert.equal(botSees(p,q,arena),false);
  p.kit.flash=0;p.kit.stun=1;
  assert.equal(botSees(p,q,arena),false);
  p.kit.stun=0;p.kit.deaf=1;
  const decoy={team:1,hp:1,slot:'footdisc:1',x:0,z:-7};
  hear(p,decoy,'step',1,arena);
  assert.equal(p.brain.tracks.size,0);
  p.kit.deaf=0;
  hear(p,decoy,'step',1,arena,()=>0);
  assert.equal(bestClue(p,1,arena).z,-7);
});
test('Seven role-biased personalities stay attached to the same player across side changes',()=>{
  assert.equal(personality('Defender',()=>0),'patient');
  assert.equal(personality('Initiator',()=>0),'support');
  const p=teamOf(1)[1];
  const choices=styles.map((_,i)=>{
    let pass=false;
    return personality('Vanguard',()=>pass?(i+.5)/7:(pass=true,.9));
  });
  assert.deepEqual(choices,styles);
  p.style='clutch';
  assert.equal(composure(p),p.mastery);
  p.brain.alone=true;
  assert.ok(composure(p)>p.mastery);
});
test('Callers learn from copied observations only, keep at most six rounds, and hand off after death',()=>{
  const {blue,red,roster,staff,objective,order}=fixture();
  const p=order.calls[0].leader,mark={x:a.x,z:a.z,lost:0};
  const reports=new Map([[3,mark]]);
  directTeam(order,0,blue,reports,objective,7,83);
  p.hp=0;
  Object.assign(mark,{x:b.x,z:b.z});
  directTeam(order,0,blue.slice(1),reports,objective,16,74);
  assert.notEqual(order.calls[0].leader,p);
  assert.equal(order.calls[0].rotated,true);
  reportCast(order,0,3,'Q');
  finishCalls(order,0,a);
  const record=staff[0][0][0];
  assert.equal(record.holds[0].x,a.x);
  assert.deepEqual(record.spent,['3:Q']);
  assert.deepEqual(staff[1][1][0].spent,[]);
  for(let i=0;i<8;i++) finishCalls(order,0,a);
  assert.equal(staff[0][0].length,6);
  p.hp=100;
  const retry=callRound(layout,roster,arena,staff,()=>.1);
  assert.equal(retry.calls[0].style,'ambush');
  for(const bot of roster) bot.team=1-bot.team;
  const swapped=callRound(layout,roster,arena,staff,()=>.1);
  assert.equal(swapped.calls[0].history.last,undefined);
  assert.equal(swapped.calls[1].history.last,undefined);
  for(const bot of red) bot.hp=0;
  for(let i=0;i<3;i++) directTeam(swapped,0,[],new Map(),objective,20+i,60-i);
  assert.equal(swapped.calls[0].leader,undefined);
  assert.deepEqual(createStaff(roster)[0][0],[]);
});
test('A bait tap and checkpoint release can never consume the last safe defuse window',()=>{
  const {objective,blue}=fixture(),p=blue[0];
  Object.assign(p,{x:a.x,z:a.z});
  objective.position={x:p.x,z:p.z};objective.site=a;
  assert(workDecision(p,objective,20,0,false,()=>0));
  objective.hold(p,.32);
  assert(!workDecision(p,objective,19,.32,false));
  assert.equal(objective.worker,null);
  assert(!workDecision(p,objective,18,.4,false));
  assert(workDecision(p,objective,7.1,.5,true));
  p.brain=createBrain();
  objective.hold(p,checkpoint);
  assert(!workDecision(p,objective,12,4,true));
  assert.equal(objective.progress,checkpoint);
  assert(workDecision(p,objective,3.6,4.1,true));
  assert.equal(objective.hold(p,checkpoint),'defused');
});
test('Save a rifle only when a future buy exists. A planted bomb alone does not reveal the defuser',()=>{
  const {red,blue,order,objective}=fixture();
  objective.site=a;objective.position={x:a.x,z:a.z};
  const p=blue[1],t=order.assignments.get(p);
  for(const q of blue) {q.x=-a.x;q.z=-16;}
  directTeam(order,0,blue,new Map(),objective,50,4);
  assert(t.saving);
  assert.deepEqual(tacticalGoal(p,order,objective,a,50,arena),arena.spawn(0,p.slot));
  p.finalBuy=true;
  directTeam(order,0,blue,new Map(),objective,51,3);
  assert(!t.saving);
  objective.worker=p;
  directTeam(order,1,red,new Map(),objective,50,4);
  assert(!order.assignments.get(red[1]).deny);
  red[0].brain.bombCue={...objective.position,time:50};
  directTeam(order,1,red,new Map(),objective,51,3);
  assert(order.assignments.get(red[1]).deny);
});
test('Flash safety considers allied facing and cover. Area utility is budgeted by location',()=>{
  const {red,order,objective}=fixture(),p=red[4],ally=red[0],goal={x:0,z:-10};
  const map={open:()=>true,ground:()=>0};
  assert(!safeCast('flash',p,goal,[p,ally],map));
  ally.group.rotation.y=Math.PI;
  assert(safeCast('flash',p,goal,[p,ally],map));
  assert(!safeCast('pressure',p,goal,[p,{...ally,z:-9}],map));
  let used=0;
  const skills={cast(){used++;return true;}};
  p.kit.wait=0;p.kit.Q=1;
  teamCast(p,order,objective,skills,map,goal,goal,4,.02,red);
  p.kit.wait=0;
  teamCast(p,order,objective,skills,map,goal,goal,5,.02,red);
  assert.equal(used,1);
  p.kit.wait=0;
  teamCast(p,order,objective,skills,map,goal,goal,7,.02,red);
  assert.equal(used,2);
});
test('Jiggle peek needs a legal shoulder path and returns to cover',t=>{
  t.mock.method(Math,'random',()=>0);
  const p=teamOf(0)[0],clue={x:0,z:-6};
  const map={clear:()=>true,open:(from,to)=>to!==clue || from.x!==0};
  const edge=peekCorner(p,clue,map,1);
  assert(distance(edge,p)<1 && map.open(edge,clue));
  assert.deepEqual(peekCorner(p,clue,map,1.3),{x:0,z:0});
  assert(!peekCorner(p,clue,map,1.6));
});
test('Reserve rifle funds through utility purchases, spend on the last buy',()=>{
  const p=teamOf(1)[3],team=[{startCash:2200},{startCash:900},{startCash:1050}];
  const match=new DefuseMatch(true);
  delete p.guns[1];p.cash=2200;match.round=2;
  restockBot(p,team,match);
  assert(p.cash>=1450);
  p.cash=2200;match.round=6;
  restockBot(p,team,match);
  assert(p.finalBuy && p.guns[1]);
});
