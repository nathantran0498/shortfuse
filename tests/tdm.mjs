import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TeamDeathmatch} from '../src/modes/pvp/tdm.js';
import {agents,heroes,useSkill,tickKit,pointFor,full} from '../src/agents/agents.js';
import {guns,newAccount} from '../src/weapons/loadout.js';
import {advanceWeapon,reload} from '../src/weapons/inventory.js';
import {createArena} from '../src/maps/arena.js';
import {createBarriers} from '../src/maps/barriers.js';
import {startDash,advanceDash} from '../src/agents/speare/speare.js';
import {Group,Ray,Vector3} from '../vendor/three.module.min.js';
import {intersectCover} from '../src/maps/wall-box.js';

const bytes=readFileSync(new URL('../assets/models/Port.glb',import.meta.url));
const layout=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12))).nodes.find(n=>n.name==='Port').extras;

function finish(game,winner,other) {
  for(let i=0;i<other;i++) game.kill(1-winner);
  for(let i=0;i<20;i++) game.kill(winner);
}

test('Each race to 20 freezes scoring for five seconds. Totals decide the match even after two phase losses',()=>{
  const game=new TeamDeathmatch();
  assert.equal(game.advance(180),false);
  finish(game,0,4);
  assert.equal(game.seconds,5);
  game.kill(1);
  assert.deepEqual(game.total,[20,4]);
  assert(!game.advance(4.999));
  assert(game.advance(.001));
  assert.deepEqual(game.kills,[0,0]);
  assert.equal(game.phase,2);
  finish(game,1,19);
  assert(game.advance(5));
  assert.equal(game.phase,3);
  finish(game,1,18);
  assert(game.finished && !game.live);
  game.kill(1);
  assert.deepEqual(game.total,[57,44]);
  assert(!game.advance(5));
  assert.equal(game.seconds,0);
});

test('Tied aggregate stays tied after phase three',()=>{
  const game=new TeamDeathmatch();
  for(const [team,other] of [[0,15],[0,17],[1,12]]) {
    finish(game,team,other);
    game.advance(5);
  }
  assert(game.finished);
  assert.deepEqual(game.total,[52,52]);
});

test('Free phase weapons, ammunition and armor apply on every life. The ultimate survives until spent',()=>{
  const game=new TeamDeathmatch();
  const p={...newAccount(),slot:0,hero:'Dune',hp:100};
  for(const [allowed,armor] of [[['usp','p228','deagle','bm93r'],0],[['mp5','m1a','m700'],25],[['ak','acr'],50]]) {
    game.spawn(p);
    assert.equal(p.kit.X,game.phase-1);
    pointFor(p,'death');
    assert.deepEqual(game.stage.weapons,allowed);
    for(const id of Object.keys(guns)) {
      assert.equal(game.equip(p,id),allowed.includes(id));
      if(!allowed.includes(id)) continue;
      assert.deepEqual(Object.keys(p.guns),[String(guns[id].slot)]);
      const item=p.guns[guns[id].slot];
      assert.equal(item.reserve,Infinity);
      p.motion={slot:item.slot,play(){this.reloading=true;},advance(){this.reloading=false;}};
      for(let i=0;i<6;i++){
        item.ammo=0;reload(p);assert(p.motion.reloading);
        advanceWeapon(p,1/60);
        assert.equal(item.ammo,guns[id].capacity);
        assert.equal(item.reserve,Infinity);
      }
      item.ammo=0;
      p.armor=0;
      useSkill(p,'C');
      game.spawn(p);
      assert.equal(p.guns[guns[id].slot].id,id);
      assert.equal(p.guns[guns[id].slot].ammo,guns[id].capacity);
      assert.equal(p.guns[guns[id].slot].reserve,Infinity);
      assert.equal(p.kit.X,game.phase);
      assert.equal(p.kit.C,2);
      assert.equal(p.armor,armor);
      assert.equal(p.cash,0);
    }
    if(game.phase===3) break;
    finish(game,1,5);
    assert(!game.equip(p,allowed[0]));
    game.advance(5);
  }
  for(let i=0;i<10;i++) pointFor(p,'kill');
  assert.equal(p.kit.X,full(p));
  useSkill(p,'X');
  tickKit(p,20);
  game.spawn(p);
  assert.equal(p.kit.X,0);
});

test('Every hero gets full basic abilities with independent 20-second charge timers and no kill-based refill',()=>{
  const game=new TeamDeathmatch();
  for(const hero of heroes) {
    const p={...newAccount(),slot:0,hero,hp:100};
    game.spawn(p);
    for(const key of ['Q','C','E']) {
      const max=agents[hero][key].max;
      assert.equal(p.kit[key],max);
      useSkill(p,key);
      tickKit(p,5);
      if(max===2) useSkill(p,key);
      pointFor(p,'kill');pointFor(p,'kill');
      tickKit(p,14.99);
      assert.equal(p.kit[key],0,hero+' '+key);
      tickKit(p,.01);
      const gate=hero==='Warden' && key==='E';
      assert.equal(p.kit[key],gate?0:1);
      tickKit(p,5);
      assert.equal(p.kit[key],gate?0:max);
      assert.equal(p.kit.cooldown,0);
    }
  }
});

test('Both Port bases allow exits only, block jumps and dashes back in, and stop shots in either direction',()=>{
  const {bounds,baseLine}=layout;
  const covers=createBarriers(new Group(),bounds[0],null,[baseLine,-baseLine]).cover();
  const p={hp:100,kit:{},height:0};
  const arena=createArena(layout,[p]);
  for(const [x,z] of arena.patrol) assert(arena.clear(x,z),[x,z].join(','));
  for(const team of [0,1]) for(let slot=0;slot<3;slot++) {
    const sign=team?-1:1;
    Object.assign(p,arena.spawn(team,slot),{team,height:0});
    assert(arena.inBase(p));
    arena.move(p,0,-sign*7);
    assert(!arena.inBase(p));
    arena.move(p,0,sign*7);
    assert(!arena.inBase(p));
    assert.equal(arena.next(p,arena.spawn(team,slot)),undefined);
    p.height=2;
    startDash(p,team?0:Math.PI);
    advanceDash(p,arena,.25);
    assert(!arena.inBase(p));
    Object.assign(p,arena.spawn(team,slot),{height:0});
    assert(arena.inBase(p));
    for(const dir of [1,-1]) {
      const ray=new Ray(new Vector3(p.x,1.6,sign*baseLine-dir*4),new Vector3(0,0,dir));
      assert(intersectCover(ray,covers[team],new Vector3()));
    }
    p.team=1-team;
    p.z=sign*(baseLine-1);
    p.height=2;
    arena.move(p,0,sign*4);
    assert(p.z*sign<baseLine);
    startDash(p,team?0:Math.PI);
    advanceDash(p,arena,.25);
    assert(p.z*sign<baseLine);
  }
});
