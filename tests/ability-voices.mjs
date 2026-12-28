import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createAbilityVoices} from '../src/audio/ability-voices.js';
import {heroes,startKit} from '../src/agents/agents.js';
import {createSkills} from '../src/agents/skills.js';

function demo(hero,clear=()=>true) {
  const player={hero,team:0,x:0,z:0,height:0,duck:0,hp:100};
  startKit(player,true,true);
  const heard=[],loaded=[];
  const audio={
    preloadAnnouncement:name=>loaded.push(name),
    announce(name){heard.push(name);return {pause(){}};}
  };
  const voices=createAbilityVoices(audio,player);
  const skills=createSkills({
    roster:[player],arena:{clear,open:()=>true},walls:[],sound(){},fx(){},
    onCast:(p,key,voiceKey)=>voices.speak(p,voiceKey),onInvalidPlacement:voices.invalid
  });
  return {player,kit:player.kit,voices,skills,heard,loaded};
}

test('Cast and invalid lines rotate only through the available takes for each agent',t=>{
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
          if(hero==='Dune' || hero==='Bruma') continue;
        } else voices.speak(player,key);
        const single=key==='invalid' && ['Bastion','Myth','Speare','Amore','Vitra','Suture','Warden'].includes(hero);
        const name='abilities/'+hero.toLowerCase()+'-'+key.toLowerCase()+'-'+(single?'a':take);
        expected.push(name);
        assert(loaded.includes(name));
        const data=readFileSync(new URL('../assets/voices/'+name+'.mp3',import.meta.url));
        assert(data.length>5000);
        recordings.add(data.toString('base64'));
      }
    }
    assert.deepEqual(heard,expected);
  }
  assert.equal(recordings.size,heroes.length*8-11);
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

test('Team calls follow the current POV across the 8 m boundary, even mid-line',()=>{
  const metre=1.82/1.7;
  const self={hero:'Scout',x:0,z:0,team:0};
  let pov=self;
  const friend={hero:'Miro',x:8*metre,z:0,team:0};
  const calls=[];
  const audio={announce(name,level,isDistant){calls.push({name,level,isDistant});}};
  const voices=createAbilityVoices(audio,self,()=>pov);
  voices.speak(friend,'Q');
  const {isDistant}=calls[0];
  assert.equal(isDistant(),false);
  friend.x+=.01;
  assert.equal(isDistant(),true);
  friend.x=7*metre;
  assert.equal(isDistant(),false);
  friend.ground=4*metre;
  assert.equal(isDistant(),true);
  pov=friend;
  assert.equal(isDistant(),false);
  assert.equal(calls.length,1);
  voices.speak(self,'E');
  assert.equal(calls[1].isDistant,undefined);
});

test('Global ultimates bypass radio, preserve team takes and finish through a regular cast',()=>{
  const self={hero:'Scout',x:0,z:0,team:0};
  const ally={hero:'Coda',team:0,x:70,z:70};
  const enemy={...ally,team:1};
  const calls=[];
  const audio={announce(name,level,isDistant){
    const line={name,level,isDistant,paused:false,pause(){this.paused=true;}};
    calls.push(line);
    return line;
  }};
  const voices=createAbilityVoices(audio,self);
  voices.speak(enemy,'Q');
  voices.speak(ally,'X');
  voices.speak(enemy,'X');
  voices.speak(self,'X');
  voices.speak(ally,'C');
  assert.deepEqual(calls.map(c=>c.name),['ultimate-v2/coda-ally','ultimate-v2/coda-enemy',
    'ultimate-v2/scout-ally','abilities/coda-c-a']);
  for(const line of calls.slice(0,3)) {
    assert.equal(line.level,1);
    assert.equal(line.isDistant,undefined);
    assert(!line.paused);
  }
  assert(calls[3].isDistant());
});

test('Combat recordings rotate independently per agent and survive round resets',()=>{
  const recordings=new Set();
  for(const hero of heroes) {
    const {player,voices,heard,loaded}=demo(hero);
    voices.preload([player]);
    const kills=['Scout','Warden'].includes(hero)?'abcda':'abca';
    const headshots=hero==='Vitra'?'abcda':'abca';
    const aces=['Miro','Bastion','Amore','Coda','Suture'].includes(hero)?'aaa':'aba';
    for(const [kind,sequence] of [['kill',kills],['headshot',headshots],['ace',aces]]) {
      for(const letter of sequence) {
        if(kind==='ace') voices.onAnnouncement(null,player);
        else voices.elimination(player,kind==='kill'?null:'head',0);
        voices.advance(.12);
        const name='combat/'+hero.toLowerCase()+'-'+kind+'-'+letter;
        assert.equal(heard.at(-1),name);
        assert(loaded.includes(name));
        const data=readFileSync(new URL('../assets/voices/'+name+'.mp3',import.meta.url));
        assert(data.length>5000);
        recordings.add(data.toString('base64'));
        voices.reset();
      }
    }
    assert.equal(heard.length,kills.length+headshots.length+aces.length);
  }
  assert.equal(recordings.size,heroes.length*8+3-5);
});

test('Combat lines stay on team radio, prefer local headshots, and do not award an ACE in TDM',()=>{
  const self={hero:'Scout',team:0,x:0,z:0,kills:5};
  const ally={hero:'Dune',team:0,x:20,z:0};
  const enemy={...ally,team:1};
  const calls=[];
  const voices=createAbilityVoices({announce:(name,level,radio)=>{calls.push({name,radio});}},self);
  voices.elimination(enemy,'head',0);
  voices.onAnnouncement(null,enemy);
  voices.advance(.2);
  assert.equal(calls.length,0);
  voices.elimination(self,'head',0);
  voices.elimination(self,'body',0);
  voices.elimination(ally,'head',0);
  voices.advance(.12);
  voices.elimination(ally,null,0);
  voices.advance(.12);
  assert.deepEqual(calls.map(c=>c.name),['combat/scout-headshot-a','combat/dune-kill-a']);
  assert.equal(calls[0].radio,undefined);
  assert(calls[1].radio());
  ally.x=1;
  assert(!calls[1].radio());
});

test('A pending combat line never cuts off an ultimate or leaks into the next round',()=>{
  const player={hero:'Coda',team:1};
  const lines=[];
  const voices=createAbilityVoices({announce(name){
    const line={name,paused:false,pause(){this.paused=true;}};
    lines.push(line);
    return line;
  }},player);
  voices.speak(player,'X');
  voices.elimination(player,'legs',0);
  voices.advance(.4);
  assert.equal(lines.length,1);
  assert(!lines[0].paused);
  lines[0].ended=true;
  voices.advance(.05);
  assert.equal(lines[1].name,'combat/coda-kill-a');
  voices.elimination(player,'head',0);
  voices.reset();
  voices.advance(.3);
  assert(lines[1].paused);
  assert.equal(lines.length,2);
});

test('Grenade and barrage kills have their own rotation, independent of gun and other skill kills',()=>{
  for(const [hero,key] of [['Miro','C'],['Bastion','X']]) {
    const {player,voices,heard}=demo(hero);
    for(const ability of [key,null,key,'Q',key]) {
      voices.elimination(player,null,5,ability);
      voices.advance(.12);
    }
    const prefix='combat/'+hero.toLowerCase()+'-';
    const special=prefix+key.toLowerCase()+'-kill-';
    assert.deepEqual(heard,[special+'a',prefix+'kill-a',special+'b',prefix+'kill-b',special+'a']);
    player.kills=5;
    voices.elimination(player,null,5,key);
    voices.advance(.12);
    assert.equal(heard.length,5);
    voices.onAnnouncement(null,player);
    voices.advance(.12);
    assert.equal(heard[5],prefix+'ace-a');
  }
});

test('The active voice bank matches the shipped assets without retired takes',()=>{
  for(const hero of heroes) {
    const {player,voices,loaded}=demo(hero);
    voices.preload([player]);
    const available=[];
    for(const folder of ['abilities','combat','radio']) {
      const files=readdirSync(new URL('../assets/voices/'+folder+'/',import.meta.url));
      for(const name of files) if(name.startsWith(hero.toLowerCase()+'-') && name.endsWith('.mp3'))
        available.push(folder+'/'+name.slice(0,-4));
    }
    assert.deepEqual(loaded.filter(s=>!s.startsWith('ultimate-v2/')).sort(),available.sort());
  }
});

test('Scout trap detections rotate independently of placement and follow team radio',()=>{
  const player={hero:'Miro',team:0,x:0,z:0};
  const scout={hero:'Scout',team:0,x:15,z:0};
  const enemy={...scout,team:1};
  const heard=[],loaded=[];
  const voices=createAbilityVoices({
    preloadAnnouncement:name=>loaded.push(name),
    announce(name,level,radio){heard.push([name,radio()]);}
  },player);
  voices.preload([scout,enemy]);
  for(const take of 'ab') assert(loaded.includes('abilities/scout-e-detect-'+take));
  voices.speak(scout,'E');
  voices.speak(scout,'e-detect');
  voices.speak(enemy,'e-detect');
  scout.x=2;
  voices.speak(scout,'e-detect');
  voices.speak(scout,'E');
  voices.speak(scout,'e-detect');
  assert.deepEqual(heard,[
    ['abilities/scout-e-a',true],['abilities/scout-e-detect-a',true],
    ['abilities/scout-e-detect-b',false],['abilities/scout-e-b',false],
    ['abilities/scout-e-detect-a',false]
  ]);
});

test('Scout laser multikill waits for the ultimate line and leaves normal kills and ACE intact',()=>{
  const scout={hero:'Scout',team:0,kills:1};
  const calls=[];
  const voices=createAbilityVoices({announce(name){
    const line={name,paused:false,pause(){this.paused=true;}};
    calls.push(line);
    return line;
  }},scout);
  voices.speak(scout,'X');
  voices.elimination(scout,null,5,'X');
  scout.kills++;
  voices.elimination(scout,null,5,'X');
  voices.advance(.12);
  assert.equal(calls.length,1);
  calls[0].ended=true;
  voices.advance(.1);
  calls[1].ended=true;
  voices.elimination(scout,'body',5);
  voices.advance(.12);
  calls[2].ended=true;
  scout.kills=5;
  voices.elimination(scout,null,5,'X');
  voices.advance(.12);
  voices.onAnnouncement(null,scout);
  voices.advance(.12);
  assert.deepEqual(calls.map(c=>c.name),['ultimate-v2/scout-ally','combat/scout-x-kill-a',
    'combat/scout-kill-a','combat/scout-ace-a']);
});

test('Device alerts and tether returns rotate independently of their cast, stay on team radio and survive reset',()=>{
  for(const [hero,cast,detect] of [['Amore','C','c-detect'],['Coda','E','e-first-detect'],['Suture','C','c-detect'],['Suture','E','e-recast']]) {
    const ally={hero,team:0,x:14,z:0},listener={hero:'Dune',team:0,x:0,z:0};
    const calls=[],loaded=[];
    const voices=createAbilityVoices({preloadAnnouncement:id=>loaded.push(id),announce(id,level,far){
      assert(far());calls.push(id);
    }},listener);
    voices.preload([ally]);
    voices.speak(ally,cast);
    voices.speak(ally,detect);
    voices.speak({...ally,team:1},detect);
    voices.reset();
    voices.speak(ally,detect);
    voices.speak(ally,cast);
    voices.speak(ally,detect);
    const prefix='abilities/'+hero.toLowerCase()+'-';
    assert.deepEqual(calls,[cast.toLowerCase()+'-a',detect+'-a',detect+'-b',cast.toLowerCase()+'-b',detect+'-a'].map(s=>prefix+s));
    assert(calls.every(s=>loaded.includes(s)));
  }
});

test('Only kills on targets nearsighted by the killer’s own sandstorm use the Dune X takes',()=>{
  const {player,heard,voices}=demo('Dune');
  const marked={stormSource:player,stormSight:1,nearsight:1};
  for(const kit of [marked,{...marked,stormSource:{...player}},{...marked,stormSight:0},{nearsight:2,paranoia:2},marked]) {
    voices.elimination(player,'body',5,null,{kit});
    voices.advance(.12);
  }
  assert.deepEqual(heard,['x-nearsighted-kill-a','kill-a','kill-b','kill-c','x-nearsighted-kill-b'].map(k=>'combat/dune-'+k));
  player.kills=5;
  voices.elimination(player,'head',5,null,{kit:marked});
  voices.advance(.12);
  assert.equal(heard.length,5);
});

test('A long ACE recording finishes even when the next buy phase starts',()=>{
  const player={hero:'Amore',team:1};
  const line={paused:false,pause(){this.paused=true;}};
  const voices=createAbilityVoices({announce:()=>line},player);
  voices.onAnnouncement(null,player);
  voices.advance(.2);
  voices.reset();
  assert(!line.paused);
});

test('Vitra rotates anchor and return calls independently and keeps a blocked anchor',()=>{
  let open=true;
  const {player,kit,voices,skills,heard,loaded}=demo('Vitra',()=>open);
  const cast=()=>skills.cast(player,'E',0,0);
  voices.preload([player]);
  assert(cast());
  player.x=4;
  open=false;
  assert(!cast());
  assert(skills.owned(player,'anchor'));
  open=true;
  assert(cast());
  assert.equal(player.x,0);
  kit.E=1;
  assert(cast());
  kit.E=1; // Recharged during the mark.
  assert(cast());
  assert(cast());
  assert(cast());
  assert(!cast());
  assert.deepEqual(heard,['e-a','invalid-a','e-recast-a','e-b','e-recast-b','e-a','e-recast-a'].map(k=>'abilities/vitra-'+k));
  assert(heard.every(name=>loaded.includes(name)));
  const ally=demo('Scout');
  ally.voices.preload([player]);
  assert(ally.loaded.includes('abilities/vitra-e-recast-a'));
  ally.voices.speak(player,'e-recast');
  ally.voices.speak({...player,team:1},'e-recast');
  assert.deepEqual(ally.heard,['abilities/vitra-e-recast-a']);
});

test('Suture echo replies wait for each other and the ultimate, stay team-only and expire on reset',()=>{
  const self={hero:'Scout',team:0,x:0,z:0};
  const ally={hero:'Suture',team:0,x:20,z:0},enemy={...ally,team:1};
  const loaded=[],calls=[];
  const voices=createAbilityVoices({
    preloadAnnouncement:name=>loaded.push(name),
    announce(name,level,far){
      const voice={name,far,paused:false,pause(){this.paused=true;}};
      calls.push(voice);
      return voice;
    }
  },self);
  voices.preload([ally,enemy]);
  voices.speak(ally,'X');
  for(const p of [enemy,ally]) {
    voices.speak(p,'x-first-detect');
    voices.speak(p,'x-destroyed');
  }
  voices.advance(.26);
  assert.equal(calls.length,1);
  calls[0].ended=true;
  voices.advance(.1);
  voices.advance(.26);
  assert.equal(calls.length,2);
  assert(!calls[1].paused);
  calls[1].ended=true;
  voices.advance(.1);
  assert.deepEqual(calls.map(v=>v.name),['ultimate-v2/suture-ally','abilities/suture-x-first-detect-a','abilities/suture-x-destroyed-a']);
  assert(calls.every(v=>loaded.includes(v.name)));
  assert(calls[1].far() && calls[2].far());
  calls[2].ended=true;
  voices.advance(.1);
  voices.speak(ally,'x-first-detect');
  voices.reset();
  voices.advance(.1);
  assert.equal(calls.length,3);
});

test('Death stops only this agent, silences queued and late events and allows fresh calls after respawning',()=>{
  const self={hero:'Suture',hp:100,team:0},ally={hero:'Coda',hp:100,team:0};
  const heard=[];
  const voices=createAbilityVoices({
    preloadAnnouncement(){},
    announce(name,level,radio,p) {
      const voice={name,p,paused:false,pause(){this.paused=true;}};
      heard.push(voice);
      return voice;
    }
  },self);
  voices.speak(self,'X');
  voices.speak(self,'Q');
  voices.speak(ally,'X');
  voices.speak(self,'x-destroyed');
  voices.elimination(self,'head',0);
  self.hp=0;
  voices.onDeath(self);
  assert.deepEqual(heard.map(v=>v.paused),[true,true,false]);
  assert.equal(heard[0].p,self);
  assert.equal(heard[2].p,ally);
  heard[2].ended=true;
  voices.speak(self,'C');
  voices.elimination(self,'head',0);
  assert(!voices.onAnnouncement(null,self));
  voices.advance(.3);
  assert.equal(heard.length,3);
  self.hp=100;
  voices.advance(.3);
  assert.equal(heard.length,3);
  voices.speak(self,'Q');
  assert.equal(heard.at(-1).name,'abilities/suture-q-b');
});

test('Bruma speaks once per successful cast, including a two-smoke order, with no invalid take',()=>{
  const {voices,player,kit,skills,loaded,heard}=demo('Bruma');
  Object.assign(kit,{Q:1,C:1,E:2,X:9});
  voices.preload([player]);
  assert(!skills.cast(player,'Q',0,0,true));
  voices.invalid(player);
  assert(!loaded.some(name=>name.includes('invalid')));
  for(const key of ['Q','C']) assert(skills.cast(player,key,0,0));
  assert(skills.cast(player,'E',0,0,false,[{x:1,z:0},{x:2,z:0}]));
  assert.equal(kit.E,0);
  assert(skills.cast(player,'X',0,0));
  const enemy={...player,team:1};
  voices.speak(enemy,'Q');
  voices.speak(enemy,'X');
  assert.deepEqual(heard,['abilities/bruma-q-a','abilities/bruma-c-a','abilities/bruma-e-a',
    'ultimate-v2/bruma-ally','ultimate-v2/bruma-enemy']);
});
