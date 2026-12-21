import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAbilityVoices} from '../ability-voices.js';
import {heroes,startKit} from '../agents.js';
import {createSkills} from '../skills.js';

function demo(hero) {
  const player={hero,team:0,x:0,z:0,height:0,duck:0,hp:100};
  startKit(player,true,true);
  const heard=[],loaded=[];
  const audio={
    preloadAnnouncement:name=>loaded.push(name),
    announce(name){heard.push(name);return {pause(){}};}
  };
  const voices=createAbilityVoices(audio,player);
  const skills=createSkills({
    roster:[player],arena:{clear:()=>true,open:()=>true},walls:[],sound(){},fx(){},
    onCast:voices.speak,onInvalidPlacement:voices.invalid
  });
  return {player,kit:player.kit,voices,skills,heard,loaded};
}

test('Distinct recordings and separate A/B turns for each agent, key and placement error',t=>{
  let now=0;
  t.mock.method(performance,'now',()=>now);
  const recordings=new Set();
  for(const hero of heroes) {
    const {player,voices,heard,loaded}=demo(hero);
    voices.preload([player]);
    const expected=[];
    for(const take of ['a','b','a']) {
      for(const key of ['C','Q','E','invalid']) {
        if(key==='invalid') {
          voices.invalid(player);
          voices.invalid(player);
          now+=1600;
        } else voices.speak(player,key);
        const name='abilities/'+hero.toLowerCase()+'-'+key.toLowerCase()+'-'+take;
        expected.push(name);
        assert(loaded.includes(name));
        const data=readFileSync(new URL('../audio/'+name+'.mp3',import.meta.url));
        assert(data.length>5000);
        recordings.add(data.toString('base64'));
      }
    }
    assert.deepEqual(heard,expected);
  }
  assert.equal(recordings.size,heroes.length*8);
});

test('team calls survive a side switch, errors stay private and ultimates retain their two perspectives',()=>{
  const {player,voices,heard}=demo('Scout');
  const ally={hero:'Suture',team:0},enemy={hero:'Suture',team:1};
  for(const p of [ally,enemy]) {
    voices.speak(p,'C');
    voices.invalid(p);
    voices.speak(p,'X');
  }
  for(const p of [player,ally,enemy]) p.team=1-p.team;
  voices.speak(ally,'C');
  assert.deepEqual(heard,['abilities/suture-c-a','ultimate-v2/suture-ally','ultimate-v2/suture-enemy','abilities/suture-c-b']);
});

test('Dune speaks on cast, stays silent when stopping Q, and calls X by team',()=>{
  const {player,skills,kit,heard}=demo('Dune');
  const enemy=demo('Scout');
  enemy.player.team=1;
  Object.assign(kit,{Q:1,C:2,E:2,extra:true,X:8});
  assert(skills.cast(player,'Q',0,0));
  assert(skills.stopWall(player));
  assert(!skills.cast(player,'Q',0,0));
  for(const key of ['C','E','C','E','X']) assert(skills.cast(player,key,0,0));
  assert(!skills.cast(player,'X',0,0));
  assert.deepEqual(heard,[
    'abilities/dune-q-a','abilities/dune-c-a','abilities/dune-e-a',
    'abilities/dune-c-b','abilities/dune-e-b','ultimate-v2/dune-ally'
  ]);
  for(const key of ['Q','C','E','X']) enemy.voices.speak(player,key);
  assert.deepEqual(enemy.heard,['ultimate-v2/dune-enemy']);
});

test('invalid placement leaves the charge and the next success line intact',()=>{
  const {player,kit,skills,heard}=demo('Miro');
  player.z=13;
  kit.Q=1;
  assert(!skills.cast(player,'Q',0,0,true));
  assert.equal(kit.Q,1);
  assert.deepEqual(heard,['abilities/miro-invalid-a']);
  player.z=20;
  assert(skills.cast(player,'Q',0,0,true));
  const robot=skills.owned(player,'alarm');
  skills.remove(robot,true);
  assert(skills.cast(player,'Q',0,0,true));
  assert.deepEqual(heard,['abilities/miro-invalid-a','abilities/miro-q-a','abilities/miro-q-b']);
});

test('one confirmation for both smokes, no call while on cooldown or suppressed',()=>{
  const {player,skills,kit,heard}=demo('Bastion');
  kit.E=2;
  assert(skills.cast(player,'E',0,0,false,[{x:4,z:3},{x:8,z:7}]));
  assert.equal(skills.objects.size,2);
  assert.equal(kit.E,0);
  assert(!skills.cast(player,'E',0,0,false,{x:4,z:3}));
  kit.Q=1;kit.suppressed=1;
  assert(!skills.cast(player,'Q',0,0));
  kit.suppressed=0;
  assert(skills.cast(player,'Q',0,0));
  assert.deepEqual(heard,['abilities/bastion-e-a','abilities/bastion-q-a']);
});
