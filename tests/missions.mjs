import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceMission,newMissions,validateMissions,missions} from '../src/core/missions.js';
import {currentMissions,trackMissions} from '../src/core/mission-account.js';
import {walletKey,readWallet,selectGoldsmith,buyGoldsmith} from '../src/weapons/skin-choice.js';
import {recordMatch,exportSave,parseSave,restoreSave,recentMatches} from '../src/core/player-save.js';
import {newAccount,purchase,refundItem} from '../src/weapons/loadout.js';
import {startKit,purchaseSkill,refundSkill} from '../src/agents/agents.js';
import {beginRound} from '../src/ui/scoreboard.js';

function storage(t,list) {
  const values=new Map([['shortfuse.name','Hạ Vy'],[walletKey,JSON.stringify({
    coins:4900,owned:[],equipped:null,missions:list
  })]]);
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)
  }});
  t.after(()=>{
    if(previous) Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  });
  return values;
}
const almost=id=>({id,progress:missions[id].goal-1});

test('Draw three different missions and replace only the completed slot with an inactive mission',()=>{
  assert.deepEqual(Object.values(missions).map(m=>m.goal),[50,5,25,20000,20,10]);
  for(const roll of [0,.4,.9999]) {
    const board=newMissions(()=>roll);
    assert.equal(new Set(board.map(m=>m.id)).size,3);
    assert(board.every(m=>m.progress===0));
    assert.deepEqual(validateMissions(board),board);
  }
  for(const id of Object.keys(missions)) {
    const other=Object.keys(missions).filter(key=>key!==id).slice(0,2);
    const board=[almost(other[0]),{id,progress:0},almost(other[1])];
    assert.equal(advanceMission(board,id,missions[id].goal-1),0);
    assert.equal(advanceMission(board,id,0),0);
    assert.equal(advanceMission(board,id,-1),0);
    assert.equal(advanceMission(board,id,1),50);
    assert.deepEqual(board[0],almost(other[0]));
    assert.deepEqual(board[2],almost(other[1]));
    assert.equal(board[1].progress,0);
    assert.notEqual(board[1].id,id);
    assert.equal(advanceMission(board,id,60000),0);
  }
});

test('One match can pay multiple missions, with no payment when revisiting the saved results',t=>{
  const values=storage(t,['kills','ultimate','assists'].map(almost));
  const messages=[],tracker=trackMissions(text=>messages.push(text));
  for(const id of ['kills','ultimate','assists'])tracker.add(id);
  assert.deepEqual(tracker.completed,['kills','ultimate','assists']);
  assert.equal(messages.length,3);
  assert.equal(readWallet().coins,5050);
  const board=currentMissions();
  assert(buyGoldsmith() && selectGoldsmith(false));
  assert.deepEqual(readWallet().missions,board);
  const backup=exportSave();
  values.clear();restoreSave(parseSave(backup));
  assert.deepEqual(currentMissions(),board);
  assert.equal(readWallet().coins,150);
  recentMatches();currentMissions();
  assert.equal(readWallet().coins,150);
});

test('Older wallets get a stable first draw and invalid saves cannot pre-complete a mission',t=>{
  storage(t);
  const legacy=parseSave(exportSave());
  restoreSave(legacy);
  const board=currentMissions();
  assert.deepEqual(currentMissions(),board);
  const save=JSON.parse(exportSave());
  for(const list of [[],[board[0],board[0],board[1]],null, ...[
    {id:'missing',progress:0},{...board[0],progress:-1},{...board[0],progress:.5},
    {...board[0],progress:missions[board[0].id].goal}
  ].map(item=>[item,...board.slice(1)])]) {
    save.wallet.missions=list;
    assert.throws(()=>parseSave(JSON.stringify(save)));
    assert.deepEqual(currentMissions(),board);
  }
});

test('Only net in-match purchases advance spending, including abilities, armor and weapons',t=>{
  storage(t,[{id:'spend',progress:0},almost('wins'),almost('bomb')]);
  const p={...newAccount(),hero:'Scout',cash:7000};
  beginRound(p,true);startKit(p,true,true);
  assert(purchase(p,'ak') && refundItem(p,'ak'));
  assert(purchaseSkill(p,'Q') && refundSkill(p,'Q'));
  assert.equal(p.spent,0);
  assert(purchase(p,'ak') && purchase(p,'light') && purchaseSkill(p,'Q'));
  const tracker=trackMissions(()=>{});
  tracker.add('spend',p.spent);
  assert.equal(currentMissions()[0].progress,7000-p.cash);
  tracker.add('wins');tracker.add('bomb');
  assert.equal(readWallet().coins,5000);
});

test('A failed wallet write cannot replace a mission without crediting it',t=>{
  storage(t,['kills','ultimate','bomb'].map(almost));
  const tracker=trackMissions(()=>{});
  localStorage.setItem=()=>{throw Error('Quota');};
  tracker.add('bomb');
  assert.equal(currentMissions()[2].progress,9);
  assert.equal(readWallet().coins,4900);
  assert.equal(tracker.completed.length,0);
});

test('MVP and base rewards follow the final side, without paying completed missions twice',t=>{
  storage(t,['kills','wins','bomb'].map(almost));
  const tracker=trackMissions(()=>{});
  tracker.add('wins');
  let balance=4950;
  const roster=Array.from({length:10},(_,i)=>({
    hero:'Scout',name:'Scout '+i,team:i%2,rating:600,stats:{kills:0,assists:0,deaths:0},
    combat:{damage:0,bonus:0,plants:0,defuses:0,hits:0,heads:0}
  }));
  for(const [team,competitive,expected] of [[1,false,60],[0,false,30],[1,true,100],[0,true,55]]) {
    const scores=competitive?[9,11]:[4,5],count=scores[0]+scores[1];
    const rank=competitive?{season:'2026-Q1',games:1,elo:500,points:null,delta:null}:undefined;
    const viewer=roster[team];
    viewer.combat.damage=count*200;
    const earned=recordMatch(viewer,roster,scores,count,'lab',rank);
    assert.equal(earned,expected);
    balance+=earned;
    assert.equal(readWallet().coins,balance);
    assert.equal(recentMatches()[0].roster[team].team,team);
  }
});
