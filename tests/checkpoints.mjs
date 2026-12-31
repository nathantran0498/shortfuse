import test from 'node:test';
import assert from 'node:assert/strict';
import {operateDock} from './dock-driver.js';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';
import {campaignSnapshot} from '../src/modes/campaign/scenario-checkpoint.js';
import {stamp,validCheckpoint} from '../src/core/checkpoint.js';

const copy=c=>JSON.parse(JSON.stringify(c));
function restore(c){
  assert(validCheckpoint(c),'Invalid '+c.stage+' / '+c.wave);
  return scenario(c.party[0].hero,()=>{},()=>.46,c.party.map(p=>p.hero),stages[c.stage-1],c.level,false,copy(c));
}
for(const level of ['normal','hard','nightmare'])test('OUTBREAK reload before and after each wave · '+level,()=>{
  let s=scenario('Scout',()=>{},()=>.46,null,stages[0],level);
  s.runId=crypto.randomUUID();
  s.party.forEach((p,i)=>p.name='Agent '+i);
  s.offerCards();s.pickOpeningCard(0);
  s.buy('grenade');
  for(let i=0;i<16;i++){
    const atStart=stamp(campaignSnapshot(s));
    assert.equal(i,atStart.wave);
    const next=restore(atStart);
    assert.deepEqual(copy(campaignSnapshot(next).party).map(p=>({...p,casts:null})),copy(atStart.party).map(p=>({...p,casts:null})));
    s=next;
    assert(s.start());
    const combat=restore(stamp(campaignSnapshot(s)));
    assert.equal(combat.campaignStart,1);
    assert.equal(combat.wave,i%4);
    assert.equal(combat.cash,s.cash);
    while(!s.intermission&&s.phase==='wave'&&s.clock<140){
      operateDock(s);
      for(const z of s.mobs)if(z.hp)s.hit(z,s.me,100000);
      s.tick(1/30);
    }
    assert(s.intermission,'wave '+i);
    if(i===15)break;
    const after=stamp(campaignSnapshot(s,true));
    assert(JSON.stringify(after).length<4000);
    const back=restore(after);
    while(s.phase==='wave')s.tick(1/30);
    assert.equal(back.phase,s.phase);
    if(s.phase==='won'){
      assert.deepEqual(back.offerCards(),s.offerCards());
      assert(back.nextStage(0));assert(s.nextStage(0));
    }
    assert.deepEqual(back.party.map(p=>[p.cash,p.kit.X,p.hp,p.upgrades,p.cards,p.damage]),s.party.map(p=>[p.cash,p.kit.X,p.hp,p.upgrades,p.cards,p.damage]));
    s=back;
  }
});

import {matchSnapshot,restoreMatch} from '../src/modes/pvp/match-checkpoint.js';
import {DefuseMatch} from '../src/modes/pvp/rounds.js';
import {TeamDeathmatch} from '../src/modes/pvp/tdm.js';
import {newAccount,freshGun} from '../src/weapons/loadout.js';
import {beginRound} from '../src/ui/scoreboard.js';
import {currentCheckpoint} from '../src/cloud/checkpoints.js';
import {lifetime} from '../src/core/checkpoint.js';

function fighters(size){
  return Array.from({length:size*2},(_,i)=>{
    const p={...newAccount(),name:'Player '+i,hero:['Scout','Suture','Miro','Myth','Bastion'][i%size],
      startTeam:Number(i>=size),slot:i%size,team:Number(i>=size)};
    beginRound(p,true);
    return p;
  });
}
for(const [map,ranked] of [['bank',false],['lab',true],['quarters',false],['quarters',true]])
test(map+' | Buy checkpoint preserves both sides across '+(ranked?'ranked overtime':'switch and sudden death'),()=>{
  const id=crypto.randomUUID();
  let game=new DefuseMatch(ranked),players=fighters(5);
  for(let i=1;i<=(ranked?22:9);i++){
    for(const p of players)p.team=game.sideFor(p.startTeam);
    game.startEconomy(players);
    for(const p of players)game.startAbilities(p);
    if(i===game.switchRound)assert.equal(players[0].kit.X,ranked?0:3);
    if(i>=17){assert.equal(players[0].kit.X,5);assert.equal(players[0].cash,5000);}
    if(i===(ranked?22:9))break;
    players[0].rating=1200;
    players[0].guns[1]={...freshGun('ak'),skin:'goldsmith-ak'};
    players[0].stats.kills++;
    players[0].kit.X=4;
    game.phase='live';
    game.award(game.sideFor(i%2),players,players[0],{site:'A'});
    const c=copy(stamp(matchSnapshot(id,map,game,players,['kills'])));
    assert(validCheckpoint(c));
    assert.equal(c.map,map);
    assert.equal(currentCheckpoint({queue:[],checkpoint:c},c.expiresAt-1),c);
    assert.equal(currentCheckpoint({queue:[],checkpoint:c},c.savedAt+lifetime),null);
    game.advance(5);
    const next=new DefuseMatch(ranked),restored=fighters(5);
    restoreMatch(c,next,restored);
    assert.equal(next.round,game.round);
    assert.deepEqual(next.score,game.score);
    assert.deepEqual(next.nextBonus,game.nextBonus);
    assert.equal(restored[0].stats.kills,i);
    assert.equal(restored[0].rating,1200);
    assert.equal(restored[0].guns[1].skin,'goldsmith-ak');
    assert.equal(restored[0].cash,players[0].cash);
    assert.equal(restored[0].kit.X,4);
    game=next;players=restored;
  }
});
test('TDM retains total and phase kills, ultimate and weapon across a reconnect',()=>{
  const id=crypto.randomUUID(),a=new TeamDeathmatch(),players=fighters(3);
  players.forEach(p=>a.spawn(p));
  a.equip(players[0],'deagle');
  players[0].kit.X=4;
  for(let i=0;i<19;i++)a.kill(1);
  for(let i=0;i<11;i++)a.kill(0);
  const b=new TeamDeathmatch(),restored=fighters(3),score=b.total;
  const data=copy(stamp(matchSnapshot(id,'port',a,players,[])));
  restoreMatch(data,b,restored);
  restored.forEach(p=>b.spawn(p));
  assert.deepEqual(score,[11,19]);assert.deepEqual(b.kills,[11,19]);
  assert.equal(restored[0].kit.X,4);
  assert.equal(restored[0].guns[2].id,'deagle');
  assert.equal(restored[0].guns[2].reserve,Infinity);
  b.kill(1);
  restoreMatch(copy(stamp(matchSnapshot(id,'port',b,restored,[]))),a,players);
  assert.equal(a.phase,2);
  assert.deepEqual(a.kills,[0,0]);assert.deepEqual(a.total,[11,20]);
  assert.equal(currentCheckpoint({checkpoint:data,queue:[{type:'abandon',runId:id}]}),null);
});
