import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanName,botNames,nextBots} from '../src/ui/profile.js';
import {jump,advanceJump} from '../src/core/movement.js';
import {createArena} from '../src/maps/arena.js';
import {gates,roundCall,roundSeconds} from '../src/modes/pvp/rounds.js';
import {refillInventory} from '../src/weapons/inventory.js';
import {guns,freshGun,pickup} from '../src/weapons/loadout.js';
import {plantSounds,taps} from '../src/modes/pvp/case-motion.js';
import {synthesize} from '../src/audio/weapon-audio.js';

test('Vietnamese names and the cross-match bot pool',()=>{
  assert.equal(cleanName('  Nhâ\u0323t   Nam '),'Nhật Nam');
  assert.equal(cleanName('\u200B   \u202E'),'');
  assert.equal(cleanName('abcd'.repeat(5)),'abcd'.repeat(4));
  assert.equal(new Set(botNames).size,25);
  const cycle=Array.from({length:5},()=>nextBots('Người chơi')).flat();
  assert.deepEqual(new Set(cycle),new Set(botNames));
  for(let i=0;i<20;i++) {
    const group=nextBots('eCHO');
    assert(!group.includes('Echo'));
    assert.equal(new Set(group).size,5);
  }
});

test('Jump does not double, leave either map or cross buy barriers',()=>{
  for(const name of ['Quay','Port']) {
    const glb=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
    const layout=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12))).nodes.find(n=>n.name===name).extras;
    const arena=createArena(layout);
    for(const axis of ['x','z']) for(const sign of [1,-1]) {
      const p={x:0,z:0,height:0,rise:0};
      const edge=layout.bounds[axis==='x'?0:1];
      p[axis]=sign*(edge-.41);
      jump(p);
      for(let i=0;i<45;i++) {
        advanceJump(p,.02);
        if(i===19) {
          assert(p.height>1.49 && p.height<1.5);
          const rise=p.rise;
          jump(p);
          assert.equal(p.rise,rise);
        }
        arena.move(p,axis==='x'?sign*.132:0,axis==='z'?sign*.132:0);
        assert(Math.abs(p[axis])<=edge-.33);
      }
      assert.equal(p.height,0);
    }
    if(name==='Quay') {
      arena.setGates(gates);
      for(const gate of gates) {
        const sign=Math.sign(gate);
        const p={x:0,z:gate+sign*.45,height:0,rise:0};
        jump(p);
        advanceJump(p,.25);
        arena.move(p,0,-sign*.18);
        assert((p.z-gate)*sign>=.33);
      }
    }
  }
});

test('All dropped magazines survive pickup and refill only at the new round',()=>{
  for(const {id,slot} of Object.values(guns)) {
    const p={guns:{}},drop={...freshGun(id),ammo:1,reserve:2};
    pickup(p,drop,true);
    assert.deepEqual(p.guns[slot],drop);
    refillInventory(p);
    assert.deepEqual(p.guns[slot],freshGun(id));
    assert.equal(drop.ammo,1);
  }
});

test('Round clock, deciding round priority and plant audio cues',()=>{
  assert.equal(roundSeconds,90);
  for(const score of [[4,0],[1,4],[4,3]]) assert.equal(roundCall(score),'match-point');
  assert.equal(roundCall([4,4]),'sudden-death');
  assert.equal(roundCall([3,3]),undefined);
  for(const dt of [1/60,.033,.02,.1]) {
    const sounds=[];
    for(let t=0;t<4;t+=dt) plantSounds(t,t+dt,name=>sounds.push(name));
    assert.deepEqual(sounds,[...taps.map(()=> 'tap'),'confirm']);
  }
  for(const name of ['tap','confirm','deploy']) assert(synthesize(name).some(x=>x>.06));
  for(const name of ['sudden-death','match-point']) assert(readFileSync(new URL('../assets/sounds/'+name+'.mp3',import.meta.url)).length>5000);
});
