import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createArena} from '../src/maps/arena.js';
import {newAccount} from '../src/weapons/loadout.js';
import {DefuseMatch,gates,barrierCue} from '../src/modes/pvp/rounds.js';
import {fusePulse} from '../src/modes/pvp/objective.js';

const data=readFileSync(new URL('../assets/models/Quay.glb',import.meta.url));
const layout=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12))).nodes.find(n=>n.name==='Quay').extras;
const arena=createArena(layout);
assert(layout.outline.length>12 && layout.walls.length>=66);
for(const [axis,meters] of [58,80].entries()) assert(Math.abs(layout.bounds[axis]*2*1.7/1.82-meters)<.001);
for(const [team,line] of gates.entries()) {
  const sign=team?1:-1;
  for(const x of (team?[-22,-15,-5,5,17,23,27]:[-23,-18,-11,-6,12,15,21,25])) {
    assert(arena.clear(x,line),[x,line].join());
    const p={x,z:line-sign};
    arena.setGates(gates);
    assert(!arena.clear(x,line));
    arena.move(p,0,2*sign);
    assert.equal(p.z,line-sign);
    arena.setGates(null);
    if(arena.clear(x,line)) {
      arena.move(p,0,sign);
      assert.equal(p.z,line);
    }
  }
}
for(const series of [[0,1,1,1,0,1,0,0,1],[0,0,0,0,0]]) {
  const m=new DefuseMatch();
  const roster=[0,1].map(team=>({team,...newAccount()}));
  for(const [i,winner] of series.entries()) {
    assert.equal(m.round,i+1);
    assert.equal(m.seconds,30);
    for(const [startTeam,p] of roster.entries()) {
      p.team=m.sideFor(startTeam);
      assert.equal(p.team,i<4?startTeam:1-startTeam);
      assert.equal(m.score[p.team],series.slice(0,i).filter(team=>team===startTeam).length);
    }
    m.advance(29.999);
    assert(m.buying);
    assert.equal(m.advance(.001),'live');
    m.award(m.sideFor(winner),roster,roster[0]);
    const cash=roster[0].cash;
    m.award(m.sideFor(winner),roster,roster[0]);
    assert.equal(roster[0].cash,cash);
    assert.equal(m.score[0]+m.score[1],i+1);
    if(m.winner===null) {
      m.advance(4.999);
      assert.equal(m.phase,'break');
      assert.equal(m.advance(.001),'buy');
    }
  }
  assert.equal(m.phase,'over');
  assert.equal(m.winner,1-series.at(-1));
  assert.equal(m.score[m.winner],5);
  m.advance(50);
  assert.equal(m.phase,'over');
}
const expected=[];
for(let t=40;t>0;) {
  t-=t>20?1:t>10?.5:t>5?.25:.125;
  if(t) expected.push(t);
}
for(const step of [.033,1/60,.02]) {
  const heard=[];
  for(let t=40;t>0;t-=step) if(fusePulse(t,t-step)) heard.push(Math.round((t-step)*8)/8);
  assert.deepEqual(heard,expected);
}
console.log('Checked port obstacles, gate collision, 5–4 and 5–0 matches, 99 fuse pulses');

for(const step of [1/144,1/60,.033,.24,.63]) {
  const calls=[],m=new DefuseMatch();
  while(m.buying) {
    const before=m.seconds;
    m.advance(step);
    const cue=barrierCue(before,m.seconds);
    if(cue) calls.push(cue);
  }
  assert.deepEqual(calls,['countdown','countdown','countdownLast']);
}
assert.equal(barrierCue(3.5,.8),'countdownLast');
assert.equal(barrierCue(2,0),undefined);
