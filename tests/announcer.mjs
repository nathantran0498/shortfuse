import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openingCalls,roundHonors} from '../announcer.js';
import {beginRound} from '../scoreboard.js';
import {newAccount,pickup,purchase,freshGun,takeGun} from '../loadout.js';

function players() {
  return Array.from({length:6},(_,i)=>{
    const p={team:i<3?1:0,name:'Player '+i,hp:100,...newAccount()};
    beginRound(p,true);
    return p;
  });
}

test('One intro voice per milestone except the 4–0 switch',()=>{
  const calls=(round,...score)=>openingCalls({round,score});
  assert.deepEqual(calls(4,3,0),['last-round']);
  assert.deepEqual(calls(5,4,0),['switching-side','match-point']);
  assert.deepEqual(calls(5,0,4),['switching-side','match-point']);
  assert.deepEqual(calls(5,3,1),['switching-side']);
  assert.deepEqual(calls(6,1,4),['match-point']);
  assert.deepEqual(calls(9,4,4),['sudden-death']);
  for(const name of ['last-round','switching-side','ace','flawless','team-ace','thrifty']) {
    const bytes=readFileSync(new URL('../audio/'+name+'.mp3',import.meta.url));
    assert(bytes.length>5000,name);
  }
});

test('Three individual kills give team ace, superseded by a flawless win',()=>{
  const roster=players();
  for(const p of roster) {
    if(p.team===1) p.kills=1;
    else p.hp=0;
  }
  assert.deepEqual(roundHonors(roster,1),[{id:'flawless',team:1}]);
  roster[1].hp=0;
  assert.deepEqual(roundHonors(roster,1),[{id:'team-ace',team:1}]);
  roster[0].kills=3;
  roster[1].kills=roster[2].kills=0;
  assert.deepEqual(roundHonors(roster,1),[{id:'ace',name:'Player 0',team:1}]);
  assert.deepEqual(roundHonors(roster,0),[{id:'ace',name:'Player 0',team:1}]);
});

test('Thrifty compares purchases, ignores pickups and remembers discarded primaries',()=>{
  const roster=players(),[a,b,,enemy]=roster;
  const awards=()=>roundHonors(roster,1).map(a=>a.id);
  purchase(a,'light');
  purchase(enemy,'light');
  assert.deepEqual(awards(),['flawless']);
  assert(!purchase(a,'m700'));
  enemy.cash=8000;
  purchase(enemy,'ak');
  pickup(a,freshGun('mp5'));
  assert.deepEqual(awards(),['flawless','thrifty']);
  b.cash=900;
  assert(purchase(b,'m700'));
  takeGun(b,1);
  assert.deepEqual(awards(),['flawless']);
  beginRound(b,false);
  assert.equal(b.spent,0);
  assert(!b.boughtPrimary);
});
