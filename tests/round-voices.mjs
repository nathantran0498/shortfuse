import test from 'node:test';
import assert from 'node:assert/strict';
import {createAbilityVoices} from '../src/audio/ability-voices.js';
import {openingOptions,roundLines} from '../src/audio/round-voices.js';
import {heroes} from '../src/agents/agents.js';
import {metre} from '../src/effects/sand.js';

const agent=(hero,team=0)=>({hero,team,hp:100,kills:0,x:0,z:0});
const speakers=['Bastion','Miro','Myth','Scout','Suture'];
function director(player) {
  const heard=[],loaded=[];
  const voices=createAbilityVoices({
    preloadAnnouncement:name=>loaded.push(name),
    announce(name,level,radio) {
      const voice={name,level,radio,paused:false,pause(){this.paused=true;}};
      heard.push(voice);
      return voice;
    }
  },player);
  return {voices,heard,loaded};
}

test('Only a friendly agent with an opening for the actual map can speak in round one',()=>{
  const roster=heroes.flatMap(hero=>[agent(hero),agent(hero,1)]);
  for(const [map,eligible] of Object.entries({
    lab:['Amore','Bruma','Miro','Scout','Vitra','Warden'],
    temple:['Bruma','Coda','Dune','Miro','Myth','Speare','Suture','Vitra'],
    quay:['Amore','Bastion','Bruma','Coda','Dune','Speare','Suture','Warden'],
    bank:['Amore','Bastion','Coda','Dune','Myth','Speare','Suture','Warden']
  })) {
    const choices=openingOptions(roster,1,1,map);
    assert(choices.every(({p,name})=>p.team===1 && name.endsWith('-map-'+map)));
    assert.deepEqual(choices.map(o=>o.p.hero).sort(),eligible);
  }
  assert.deepEqual(openingOptions([agent('Coda'),agent('Miro',1)],0,1,'lab'),[]);
});

test('Only the correct team activates each interaction and a shared take counts once',()=>{
  const lines=heroes.flatMap(roundLines);
  assert.equal(lines.filter(x=>x.kind==='ally').length,56);
  assert.equal(lines.filter(x=>x.kind==='enemy').flatMap(x=>x.clips).length,68);
  const bastion=agent('Bastion');
  const options=(...actors)=>openingOptions([bastion,...actors],0,2,'lab')
    .filter(o=>o.p===bastion).map(o=>o.name);
  assert.deepEqual(options(agent('Coda')),['round/bastion-ally-coda']);
  assert.deepEqual(options(agent('Coda',1),agent('Myth',1)),['round/bastion-enemy-coda-myth']);
  assert.deepEqual(options(agent('Myth',1)),['round/bastion-enemy-coda-myth']);
  assert.deepEqual(options(agent('Bastion',1)),['round/bastion-enemy-bastion']);
  assert.deepEqual(options(agent('Myth'),agent('Dune',1)),[]);
});

test('One fresh line per round through a side switch and sudden death, even on duplicate start events',()=>{
  const roster=speakers.flatMap(hero=>[agent(hero),agent(hero,1)]);
  const {voices,heard,loaded}=director(roster[0]);
  for(let round=1;round<=9;round++) {
    voices.reset();
    if(round===5) for(const p of roster) p.team=1-p.team;
    voices.openRound(roster,round,'temple',round===5?6:3);
    voices.openRound(roster,round,'temple');
    voices.advance(round===5?6:3);
    assert.equal(heard.length,round-1);
    voices.advance(.3);voices.advance(15);
    assert.equal(heard.length,round);
    assert.equal(heard.at(-1).name.includes('-map-'),round===1);
  }
  assert.equal(new Set(loaded).size,9);
  assert.deepEqual(loaded,heard.map(h=>h.name));
});

test('No eligible take means silence. A new match can use the recordings again',()=>{
  const self=agent('Bastion'),scout=agent('Scout'),roster=[self,scout];
  for(let match=0;match<2;match++) {
    const {voices,heard}=director(self);
    for(let round=1;round<6;round++) {
      voices.reset();voices.openRound(roster,round,'temple');voices.advance(4);
    }
    assert.deepEqual(heard.map(h=>h.name).sort(),['round/bastion-ally-scout','round/scout-ally-bastion']);
    const radio=heard.find(h=>h.radio).radio;
    scout.x=9*metre;assert(radio());
    scout.x=0;assert(!radio());
  }
});

test('Opening waits for system speech and clears on reset',()=>{
  const self=agent('Scout'),{voices,heard}=director(self);
  const call={paused:false};
  voices.onAnnouncement(call);
  voices.openRound([self],1,'lab');
  voices.advance(4);assert.equal(heard.length,0);
  call.ended=true;voices.advance(.03);
  assert.equal(heard[0].name,'round/scout-map-lab');
  voices.reset();
  voices.openRound([self,agent('Coda')],2,'lab');
  voices.reset();voices.advance(10);
  assert.equal(heard.length,1);
});

test('Mirror clips precede headshot and ability lines, never repeat, and leave ACE to the announcer',()=>{
  for(const hero of heroes) {
    const self=agent(hero),enemy=agent(hero,1),{voices,heard}=director(self);
    const prefix='combat/'+hero.toLowerCase()+'-';
    voices.elimination(enemy,'head',5,null,self);voices.advance(.2);
    self.kills=5;
    voices.elimination(self,'head',5,null,enemy);voices.advance(.2);
    assert.equal(heard.length,0);
    self.kills=1;
    const takes=hero==='Dune'?['mirror-a','mirror-b','mirror-c']:['mirror-a','mirror-b'];
    for(const type of [...takes.map(()=>'body'),'head']) {
      voices.reset();
      voices.elimination(self,type,5,type==='body'?'C':null,enemy);voices.advance(.2);
    }
    assert.deepEqual(heard.map(h=>h.name),[...takes,'headshot-a'].map(x=>prefix+x));
  }
  const self=agent('Dune'),{voices,heard}=director(self);
  voices.elimination(self,'body',0,null,agent('Dune',1));voices.advance(.2);
  assert.equal(heard[0].name,'combat/dune-mirror-a');
});

test('Coda addresses Scout, has two enemy Coda takes, and Amore shares a Bastion/Scout take',()=>{
  const coda=agent('Coda'),amore=agent('Amore');
  const options=(p,...actors)=>openingOptions([p,...actors],0,2,'lab')
    .filter(o=>o.p===p).map(o=>o.name);
  assert.deepEqual(options(coda),[]);
  assert.deepEqual(options(coda,agent('Scout')),['round/coda-ally-scout']);
  assert.deepEqual(options(coda,agent('Coda',1)),['round/coda-enemy-coda-a','round/coda-enemy-coda-b']);
  for(const foes of [['Bastion'],['Scout'],['Bastion','Scout']]) {
    assert.deepEqual(options(amore,...foes.map(hero=>agent(hero,1))),['round/amore-enemy-bastion-scout']);
  }
});

test('A mirror response waits for carrier and last-enemy calls before speaking',()=>{
  const self=agent('Dune'),{voices,heard}=director(self);
  const call={paused:false};
  voices.onAnnouncement(call);
  voices.elimination(self,'head',5,null,agent('Dune',1));
  voices.advance(1.4);
  voices.onAnnouncement(call);
  voices.advance(1.65);
  assert.equal(heard.length,0);
  call.ended=true;
  voices.advance(.1);
  assert.equal(heard[0].name,'combat/dune-mirror-a');
});

test('Missing map dialogue falls back to one eligible interaction and spends it for the match',()=>{
  const self=agent('Coda'),roster=[self,agent('Scout',1)];
  const {voices,heard}=director(self);
  for(const round of [1,2]) {
    voices.reset();
    voices.openRound(roster,round,'lab');
    voices.advance(4);
  }
  assert.deepEqual(heard.map(h=>h.name),['round/coda-enemy-scout']);
  assert.deepEqual(openingOptions(roster,0,1,'quarters').map(o=>o.name),['round/coda-enemy-scout']);
  assert.deepEqual(openingOptions(roster,0,1,'bank').map(o=>o.name),['round/coda-map-bank']);
});

test('Bruma group lines count once, mirror takes rotate and Bank falls back to interactions',()=>{
  const bruma=agent('Bruma');
  const options=(...others)=>openingOptions([bruma,...others],0,2,'bank')
    .filter(o=>o.p===bruma).map(o=>o.name);
  assert.deepEqual(options(agent('Miro'),agent('Coda'),agent('Scout')),['round/bruma-ally-miro-coda-scout']);
  assert.deepEqual(options(agent('Scout',1),agent('Miro',1)),['round/bruma-enemy-miro-scout']);
  const {voices,heard}=director(bruma);
  for(let round=1;round<=3;round++) {
    voices.reset();voices.openRound([bruma,agent('Bruma',1)],round,'bank');voices.advance(1);
  }
  assert.deepEqual(heard.map(o=>o.name).sort(),['round/bruma-enemy-bruma-a','round/bruma-enemy-bruma-b']);
});

test('Coda, Scout, Dune and Amoré refer to Bruma on the correct side only',()=>{
  for(const [hero,sides] of [['Coda',['ally','enemy']],['Scout',['ally']],['Dune',['enemy']],['Amore',['enemy']]]) {
    const p=agent(hero);
    for(const team of [0,1]) {
      const side=team?'enemy':'ally';
      const names=openingOptions([p,agent('Bruma',team)],0,2,'quay').filter(o=>o.p===p).map(o=>o.name);
      assert.deepEqual(names,sides.includes(side)?['round/'+hero.toLowerCase()+'-'+side+'-bruma']:[]);
    }
  }
});

test('Warden picks the three matching maps, falls back in Temple and counts each group line once',()=>{
  const w=agent('Warden');
  const options=(map,...others)=>openingOptions([w,...others],0,1,map).filter(o=>o.p===w).map(o=>o.name);
  for(const id of ['quay','lab','bank'])
    assert.deepEqual(options(id,agent('Scout',1)),['round/warden-map-'+id]);
  assert.deepEqual(options('temple',agent('Scout')),['round/warden-ally-miro-coda-scout']);
  const later=(...others)=>openingOptions([w,...others],0,2,'temple').filter(o=>o.p===w).map(o=>o.name);
  assert.deepEqual(later(agent('Miro'),agent('Scout'),agent('Coda')),
    ['round/warden-ally-miro-coda-scout']);
  assert.deepEqual(later(agent('Myth'),agent('Vitra')),['round/warden-ally-myth-vitra-amore']);
  assert.deepEqual(options('temple',agent('Warden',1)),['round/warden-enemy-warden']);
  for(const [id,ally,enemy] of [['Dune',true,true],['Bastion',true,true],['Coda',true,false],['Suture',false,true]]){
    const p=agent(id);
    for(const side of [0,1]){
      const lines=openingOptions([p,agent('Warden',side)],0,2,'lab').filter(o=>o.p===p);
      assert.equal(lines.length,Number(side?enemy:ally),id);
    }
  }
});

test('Warden rotates both ACE replies and reports interceptions and gate detections separately',()=>{
  const w=agent('Warden'),{voices,heard}=director(w);
  voices.speak(w,'q-first-intercept');
  voices.speak(w,'e-detect');
  heard.at(-1).ended=true;
  for(let i=0;i<2;i++){
    voices.reset();
    assert.ok(voices.onAnnouncement({ended:true},w));
    voices.advance(.1);voices.advance(.2);heard.at(-1).ended=true;
  }
  assert.deepEqual(heard.map(o=>o.name),['abilities/warden-q-first-intercept-a','abilities/warden-e-detect-a',
    'combat/warden-ace-a','combat/warden-ace-b']);
});
