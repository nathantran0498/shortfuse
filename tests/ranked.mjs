import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DefuseMatch} from '../src/modes/pvp/rounds.js';
import {openingCalls} from '../src/audio/announcer.js';
import {newAccount} from '../src/weapons/loadout.js';
import {Objective} from '../src/modes/pvp/objective.js';
import {season,freshRank,ranks,division,seedLobby,settleRank} from '../src/modes/pvp/ranked.js';
import {crest} from '../src/ui/crests.js';
import {blindMap,maps} from '../src/core/player-save.js';
import {botShot,findTarget,createBrain} from '../src/bots/bot-ai.js';
import {attackStyle} from '../src/bots/tactics.js';

test('First to 9, two clear, reversal at 7 and on every overtime buy including 9–9 and 10–10',()=>{
  for(const series of [Array(9).fill(0),[...Array(14)].map((_,i)=>i%2).concat(1,1),
    [...Array(20)].map((_,i)=>i%2).concat(0,0)]) {
    const m=new DefuseMatch(true),roster=[0,1].map(team=>({team,...newAccount()}));
    const tally=[0,0];
    for(const [i,winner] of series.entries()) {
      assert.equal(m.round,i+1);
      assert.equal(m.phase,'buy');
      const side=i<6?0:i<16?1:i%2;
      assert.equal(m.sideFor(0),side);
      assert.equal(m.score[side],tally[0]);
      assert.equal(m.score[1-side],tally[1]);
      if(i===5) assert.deepEqual(openingCalls(m),['last-round']);
      if(i===6) assert.deepEqual(openingCalls(m),['switching-side']);
      if(i>=16) assert.deepEqual(openingCalls(m),['overtime']);
      else if(tally.includes(8)) assert.deepEqual(openingCalls(m),['match-point']);
      roster.forEach((p,t)=>p.team=m.sideFor(t));
      m.startEconomy(roster);
      for(const p of roster) {
        m.startAbilities(p);
        if(i===0 || i===6) {assert.equal(p.cash,800);assert.equal(p.kit.X,0);}
        else if(i<16) assert.equal(p.kit.X,(i-1)%2?9:0);
        if(i>=16) {assert.equal(p.cash,5000);assert.equal(p.kit.X,5);assert.equal(p.armor,0);}
        p.kit.X=i%2?9:0;
        p.cash=123;
        p.armor=50;
      }
      m.advance(30);
      tally[winner]++;
      m.award(m.sideFor(winner),roster,roster[0],{site:true});
      if(i<series.length-1) assert.equal(m.advance(5),'buy');
    }
    assert.equal(m.phase,'over');
    assert.equal(m.winner,roster[series.at(-1)].team);
  }
  assert.ok(readFileSync(new URL('../assets/sounds/overtime.mp3',import.meta.url)).length>5000);
});

test('Regular defuse still ends at 5 with a single sudden death buy and 5 ultimate points',()=>{
  const m=new DefuseMatch(),p={team:1,...newAccount()};
  m.round=9;m.score=[4,4];
  m.startEconomy([p]);m.startAbilities(p);
  assert.deepEqual([p.cash,p.kit.X],[5000,5]);
  assert.deepEqual(openingCalls(m),['sudden-death']);
  m.advance(30);m.award(1,[p],p);assert.equal(m.winner,1);
});

test('Blind draw covers the entire bomb pool and never draws TDM',()=>{
  const pool=Object.keys(maps).filter(k=>k!=='port');
  assert.deepEqual(pool,['quay','temple','bank','lab','quarters']);
  assert.deepEqual(pool.map((_,i)=>blindMap(()=>i/pool.length)),pool);
});
test('Season 1 includes the last minute of January 14 in Vietnam, including after the UTC quarter changes',()=>{
  assert.equal(season(new Date('2026-12-31T23:59:59Z')),'1');
  assert.equal(season(new Date('2027-01-01T00:00:00Z')),'1');
  assert.equal(season(new Date('2027-01-14T16:59:59.999Z')),'1');
  assert.equal(season(new Date('2027-01-14T17:00:00Z')),'2');
});
test('28 divisions, with uncapped Challenger',()=>{
  const marks=new Set();
  for(let i=0;i<27;i++) {
    const {label,rr}=division(i*100+99);
    assert.equal(label,ranks[Math.floor(i/3)]+' '+['I','II','III'][i%3]);
    assert.equal(rr,99);
    marks.add(crest(i*100));
  }
  assert.equal(marks.size,27);
  assert.deepEqual(division(3101),{label:'Challenger',index:9,rr:401});
  const viewer={team:1},roster=[viewer,{team:0}];
  let profile=freshRank();
  for(const [i,r] of [.1,.9,.5].entries()) {
    seedLobby(profile,roster,viewer,()=>r);
    assert.ok(Math.abs(roster[1].mastery-r)<.14);
    profile=settleRank(profile,viewer,roster,[5,9],185);
    assert.equal(profile.games,i+1);
    assert.equal(profile.points,i===2?profile.elo:null);
    assert.equal(profile.delta,null);
  }
});
test('RR uses result, margin, opponent strength, hidden Elo and visible rank, capped on both sides',()=>{
  const viewer={team:0};
  const delta=(enemy,scores,elo=1450,points=1450,acs=150)=>settleRank({games:3,points,elo},viewer,
    [viewer,{team:1,rating:enemy}],scores,acs).delta;
  assert.equal(delta(2700,[9,0],1700,1300,300),30);
  assert.equal(delta(0,[0,9]),-20);
  assert.equal(delta(0,[0,9],0,2),-2);
  assert.ok(delta(1600,[9,7])>delta(1300,[9,7]));
  assert.ok(delta(1450,[9,0])>delta(1450,[9,7]));
  assert.ok(delta(1450,[9,7],1800)>delta(1450,[9,7]));
  assert.ok(delta(1450,[9,7],1450,1600)<delta(1450,[9,7]));
  assert.ok(delta(1600,[8,10])>delta(1300,[8,10]));
});
test('Higher mastery reacts and groups shots better, uses intel and has a coordinated split',()=>{
  const field={open:()=>true},enemy={team:1,slot:2,hp:100,x:0,z:-12};
  function trial(mastery,alert) {
    const p={team:0,mastery,x:0,z:0,group:{rotation:{y:0}},brain:createBrain(),cooldown:0};
    if(alert) p.brain.tracks.set(2,{x:0,z:-12,time:1.6,vx:0,vz:0,kind:'shot'});
    assert.equal(findTarget(p,[enemy],field,2,35,()=>.5),enemy);
    return [p.brain.reaction,botShot(p,enemy,{id:'ak',mode:'auto'},3,0,()=>.8).lateral];
  }
  const low=trial(0),high=trial(1);
  assert.ok(low[0]>high[0] && low[1]>high[1] && high[0]>trial(1,true)[0]);
  assert.equal(attackStyle(1,()=>.99),'pincer');
  assert.equal(attackStyle(0,()=>.4),'push');
});
test('A manual case toss cancels the plant, stops before a barrier and allows immediate teammate pickup',()=>{
  const p={x:0,z:0,hp:100,team:1},friend={...p};
  const objective=new Objective({bomb:[0,0],sites:[{x:0,z:0}]},{clear:(x,z)=>z>-.55,open:()=>true});
  assert.equal(objective.pickup([p]),p);
  objective.hold(p,2);
  objective.drop(p,0);
  assert.equal(objective.worker,null);
  assert.equal(objective.progress,0);
  assert.equal(objective.position.z,-.5);
  assert.equal(objective.pickup([p]),null);
  assert.equal(objective.pickup([p,friend]),friend);
});

test('Promotion and demotion preserve the excess or shortfall, even at Challenger',()=>{
  const viewer={team:0},rival={team:1};
  for(const threshold of [100,300,2700]) {
    rival.rating=threshold;
    const start={games:3,points:threshold-1,elo:threshold};
    const up=settleRank(start,viewer,[viewer,rival],[9,3],200);
    assert.equal(division(up.points).rr,up.delta-1);
    const down=settleRank({...up,points:threshold},viewer,[viewer,rival],[7,9],120);
    assert.equal(division(down.points).rr,100+down.delta);
  }
});
test('A high-tier bot leads a seen target with thrown utility and reassesses sooner',async()=>{
  const {botCast}=await import('../src/agents/casting.js');
  function cast(mastery,z) {
    const p={team:0,hero:'Speare',x:0,z:0,kit:{Q:1},brain:createBrain(),mastery};
    const target={team:1,slot:3,x:0,z};
    p.brain.tracks.set(3,{kind:'sight',vx:4,vz:0});
    let yaw;
    botCast(p,{cast:(p,key,angle)=>{yaw=angle;}},target,null,.01,true);
    return {yaw,wait:p.kit.wait};
  }
  const high=cast(1,-8),low=cast(0,-8);
  assert.ok(high.yaw<0);
  assert.equal(low.yaw,0);
  assert.ok(high.wait<low.wait);
});
