import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sequence,noteRelease,shapeFight} from '../src/bots/teamplay.js';
import {reactions,personality,recognition,styles,composure,adjustConfidence,clearMatchAI} from '../src/bots/bot-profile.js';
import {botSees,createBrain,hear,bestClue} from '../src/bots/bot-ai.js';
import {safeCast,teamCast,restockBot} from '../src/bots/bot-utility.js';
import {peekCorner} from '../src/bots/bot-movement.js';
import {createArena,distance} from '../src/maps/arena.js';
import {labLayout} from '../src/maps/lab-layout.js';
import {createStaff,callRound,directTeam,finishCalls,reportCast,tacticalGoal,workDecision} from '../src/bots/playbook.js';
import {Objective,checkpoint} from '../src/modes/pvp/objective.js';
import {DefuseMatch} from '../src/modes/pvp/rounds.js';
import {newAccount,freshGun} from '../src/weapons/loadout.js';
import {startKit} from '../src/agents/agents.js';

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
test('Role-biased personalities stay attached to the same player across side changes',()=>{
  assert.equal(personality('Defender',()=>0),'patient');
  assert.equal(personality('Initiator',()=>0),'support');
  const p=teamOf(1)[1];
  const choices=styles.map((_,i)=>{
    let pass=false;
    return personality('Vanguard',()=>pass?(i+.5)/styles.length:(pass=true,.9));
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

test('Coordinated utility reserves distinct live roles, scales with rank and counts actual releases only',()=>{
  const {order,red}=fixture(),call=order.calls[1];
  const carrier=red.at(-1);
  for(const [i,p] of red.entries()) {
    Object.assign(p,{x:a.x+i,z:a.z-8});
    Object.assign(p.kit,{C:1,Q:1});
    order.assignments.get(p).flank=false;
  }
  for(const [skill,max] of [[.1,0],[.35,2],[.6,3],[.9,4]]) {
    call.skill=skill;call.combo=null;
    sequence(call,order,a,carrier,5);
    assert.equal(call.combo?.slots.length??0,max);
  }
  const slots=call.combo.slots;
  assert.deepEqual(slots.map(s=>s.type),['recon','screen','clear','entry']);
  assert.equal(new Set(slots.map(s=>s.actor)).size,4);
  assert.ok(slots.every((s,i)=>s.actor!==carrier && (!i || s.at>slots[i-1].at)));
  const [first,second]=slots;
  noteRelease(order,first.actor,first.key,4);
  assert.equal(call.combo.casts,0);
  noteRelease(order,first.actor,first.key,5);
  noteRelease(order,first.actor,first.key,5);
  assert.equal(call.combo.casts,1);
  noteRelease(order,second.actor,second.key,second.at);
  assert.equal(call.chains,1);
  noteRelease(order,slots[2].actor,slots[2].key,call.combo.until+1);
  assert.equal(call.combo.casts,2);
});

test('Shared enemy utility estimates require two sightings of the same agent and wait for the cloud to fade',()=>{
  const {order,red,objective}=fixture(),c=order.calls[1];
  red.forEach(p=>Object.assign(p,{x:a.x,z:a.z-10}));
  reportCast(order,1,1,'E','Bruma',2);
  reportCast(order,1,2,'E','Bastion',3);
  assert.equal(c.screenGap,undefined);
  reportCast(order,1,1,'E','Bruma',5);
  const tick=now=>shapeFight(order,c,1,red,red,[],a,objective,now,45);
  tick(17);
  assert.equal(c.pressUntil,undefined);
  tick(18.1);
  assert.ok(c.pressUntil>18.1);
  assert.equal(c.suggestion.key,'rushing');
  tick(26);
  assert.ok(!red[0].brain.press);
});

test('Two teammates take opposite angles on one contact, then protect a lead or isolate a clutch',()=>{
  const {order,blue,objective}=fixture(),c=order.calls[0];
  const mark={x:a.x,z:a.z-6};
  blue.forEach((p,i)=>Object.assign(p,{x:a.x+i,z:a.z}));
  const tick=(now,bots,marks)=>shapeFight(order,c,0,bots,bots,marks,a,objective,now,44);
  c.skill=.2;tick(1,blue,[mark]);
  assert.ok(!c.pairs);
  c.skill=.9;c.enemyCount=3;
  tick(2,blue,[mark]);
  const pairs=blue.map(p=>p.brain.pair).filter(Boolean);
  assert.equal(pairs.length,2);
  assert.equal(pairs[0].at,pairs[1].at);
  assert.equal(pairs[0].side,-pairs[1].side);
  tick(4,blue,[]);
  assert.ok(blue.every(p=>!p.brain.pair && p.brain.protect));
  tick(5,[blue[0]],[mark,b]);
  assert.ok(blue[0].brain.isolate);
  assert.equal(blue[0].brain.crossThreat.x,b.x);
});

test('A fake plant interrupts once, draws a weapon and never delays an urgent plant',()=>{
  const {objective,red}=fixture(),p=red[0];
  Object.assign(objective,{carrier:p,worker:p,progress:.5});
  p.motion={slot:4,equip(slot){this.slot=slot;}};
  assert.equal(workDecision(p,objective,20,2,true),false);
  assert.equal(p.motion.slot,1);
  assert.equal(objective.worker,null);
  assert.equal(objective.progress,0);
  assert.equal(workDecision(p,objective,19,2.1,false),false);
  assert.equal(workDecision(p,objective,7,2.1,true),true);
  Object.assign(objective,{worker:p,progress:.5});
  assert.equal(workDecision(p,objective,15,5,true),true);
});

test('Regular steps lose weight by cadence and an audible M700 opens a brief counter-peek window',()=>{
  const p=teamOf(0)[0],source={team:1,hp:100,slot:3,z:0,x:1};
  const map={open:()=>true,clear:()=>true};
  for(let i=1;i<=5;i++) {
    source.x=i*1.25;
    hear(p,source,'step',i*.25,map,()=>0);
  }
  const m=p.brain.tracks.get(3);
  assert.ok(m.repeats>=2 && m.quality<.34);
  source.x=35;
  hear(p,source,'shot',2,map,()=>0,'m700');
  assert.ok(!p.brain.boltWindow);
  source.x=7;
  hear(p,source,'shot',3,map,()=>0,'m700');
  assert.equal(p.brain.boltWindow.slot,3);
  assert.ok(p.brain.boltWindow.until>4 && p.brain.boltWindow.until<4.2);
});

test('End of match discards personality, form, assignments, contacts and staff history only',()=>{
  const {order,roster,red,staff}=fixture(),p=red[0],match={staff};
  p.rating=2550;
  const hero=p.hero;
  for(let i=0;i<20;i++) adjustConfidence(p,.42);
  assert.equal(p.confidence,1);
  const tracks=p.brain.tracks;
  tracks.set(1,{x:4,z:9});
  reportCast(order,1,2,'E','Bruma',1);
  finishCalls(order,1,a);
  assert.ok(staff[1][1].length);
  clearMatchAI(roster,match,order);
  assert.equal(p.hero,hero);
  assert.ok(roster.every(q=>q.brain===null && !('rating' in q) && !('mastery' in q) && !('style' in q) && !('confidence' in q)));
  assert.equal(tracks.size,0);
  assert.equal(order.assignments.size,0);
  assert.ok(order.calls.every(c=>!c.bots.length && !c.combo && !c.history && !c.screens?.size));
  assert.equal(match.staff,null);
  assert.ok(staff.flat().every(log=>!log.length));
});

test('Only repeated isolated late sightings add a flank watch, and the read is local to that side',()=>{
  const {staff,roster,blue}=fixture();
  const log=staff[0][0];
  for(let n=1;n<=2;n++) {
    log.push({trails:[[3,{lane:'B',late:true}]],holds:[],pushes:[],spent:[]});
    const next=callRound(layout,roster,arena,staff,()=>.8);
    const guards=blue.filter(p=>next.assignments.get(p).watchFlank);
    assert.equal(guards.length,n===1?0:2);
    assert.ok(guards.every(p=>next.assignments.get(p).lane==='B'));
    assert.equal(next.calls[1].history.flank,undefined);
  }
});

test('A confirmed cocoon informs the caller without sending a pair to duel the captive',()=>{
  const {red,order,objective}=fixture();
  const mark={x:1,z:0,lost:0,cocoonFrom:{x:0,z:9}};
  const reports=new Map([[2,mark]]);
  directTeam(order,1,red,reports,objective,20,55);
  const call=order.calls[1];
  assert.equal(call.firstContact,20);
  assert.equal(call.reports.size,1);
  assert.deepEqual(call.reports.get(2).cocoonFrom,mark.cocoonFrom);
  assert(!red.some(p=>p.brain.pair));
  // A real sighting on release replaces the same entry and restores combat.
  reports.set(2,{x:2,z:0,lost:0});
  directTeam(order,1,red,reports,objective,21,54);
  assert.equal(call.reports.size,1);
  assert(!call.reports.get(2).cocoonFrom);
  assert.equal(red.filter(p=>p.brain.pair).length,2);
});
