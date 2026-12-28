import test from 'node:test';
import assert from 'node:assert/strict';
import {createRadio} from '../src/ui/tactical-radio.js';
import {createAbilityVoices} from '../src/audio/ability-voices.js';
import {heroes} from '../src/agents/agents.js';

function fixture(team=1) {
  const actor=(hero,team)=>({hero,team,hp:100,brain:{vx:0,vz:0}});
  const me=actor('Coda',team),ally=actor('Bruma',team),other=actor('Miro',team),enemy=actor('Scout',1-team);
  const calls=[],shown=[];
  const roster=[me,ally,other,enemy];
  const voices={radio(p,key){calls.push([p.hero,key]);return true;}};
  const radio=createRadio(me,roster,voices,open=>shown.push(open));
  const order={main:{name:'A'},assignments:new Map([[ally,{lane:'A'}],[other,{lane:'mid'}]])};
  const choose=n=>{radio.input('KeyV','KeyV');radio.input('Digit'+n,'Digit'+n);};
  const objective={};
  const tick=dt=>radio.tick(dt,order,objective,1,false);
  return {me,ally,other,enemy,calls,shown,radio,order,choose,tick,objective,voices};
}

test('V consumes exactly one physical digit, including remapped slots, then releases the weapon keys',()=>{
  const {radio,shown,choose,calls}=fixture();
  assert.equal(radio.input('Digit4','Digit4'),false);
  for(let n=1;n<=8;n++) choose(n);
  assert.deepEqual(calls.map(c=>c[1]),['holding','rushing','go-a','go-b','go-mid','lurk','yes','no']);
  choose(9);
  assert.equal(shown.at(-1),false);
  assert.equal(calls.length,8);
  radio.input('KeyV','KeyV');
  assert(radio.input('KeyV','KeyV',true));
  assert(radio.input('KeyB','Numpad4',true));
  assert(shown.at(-1));
  assert(radio.input('KeyB','Numpad4'));
  assert.deepEqual(calls.at(-1),['Coda','go-b']);
  assert.equal(radio.input('Digit1','Digit1'),false);
});

test('An available teammate can agree or disagree with the site and replies never start a loop',()=>{
  const {calls,tick,choose,other}=fixture();
  choose(5);tick(2);tick(2);
  assert.deepEqual(calls,[['Coda','go-mid'],['Miro','yes']]);
  other.hp=0;
  choose(4);tick(2);
  assert.deepEqual(calls.at(-1),['Bruma','no']);
  choose(7);tick(3);
  assert.deepEqual(calls.at(-1),['Coda','yes']);
});

test('Bots communicate their plan and player replies take precedence over an automatic reply',()=>{
  const {radio,order,calls,tick,choose,ally}=fixture();
  tick(7);
  assert.deepEqual(calls,[['Bruma','go-a']]);
  choose(8);tick(3);
  assert.deepEqual(calls,[['Bruma','go-a'],['Coda','no']]);
  order.assignments.get(ally).flank=true;
  tick(14);
  assert.deepEqual(calls.at(-1),['Miro','go-mid']);
  tick(17);
  assert.deepEqual(calls.at(-1),['Bruma','lurk']);
  radio.reset();order.style='push';
  order.assignments.get(ally).flank=false;
  tick(8);
  assert.deepEqual(calls.at(-1),['Bruma','rushing']);
});

test('Defenders only call their own assignments, then update on a real rotation',()=>{
  const {order,calls,tick,ally}=fixture(0);
  tick(7);
  assert.deepEqual(calls,[['Bruma','holding']]);
  tick(2);
  assert.deepEqual(calls.at(-1),['Miro','yes']);
  order.assignments.get(ally).helping={name:'B'};
  tick(16);
  assert.deepEqual(calls.at(-1),['Bruma','go-b']);
});

test('No dead, enemy or occupied speaker is picked, and reset drops any outstanding question',()=>{
  const {me,radio,ally,other,calls,tick,choose,shown}=fixture();
  ally.hp=0;other.target=0;
  tick(8);assert.equal(calls.length,0);
  choose(1);radio.reset();other.target=null;tick(2);
  assert.equal(calls.length,1);
  radio.input('KeyV','KeyV');
  me.hp=0;radio.onDeath(me);
  assert.equal(shown.at(-1),false);
  tick(9);
  assert.equal(calls.length,1);
});

test('Agents use their own recordings and do not interrupt an ultimate or reply after death',()=>{
  const {me,enemy,ally}=fixture();
  const heard=[];
  const voices=createAbilityVoices({announce(name,level,far,p){
    const voice={paused:false,pause(){this.paused=true;}};
    heard.push({name,p,voice});
    return voice;
  }},me);
  for(const hero of heroes) {
    me.hero=hero;
    assert(voices.radio(me,'go-mid'));
    assert.equal(heard.at(-1).name,'radio/'+hero.toLowerCase()+'-go-mid');
  }
  assert(!voices.radio(enemy,'yes'));
  voices.speak(me,'X');
  assert(!voices.radio(me,'rushing'));
  assert(!voices.radio(ally,'no'));
  heard.at(-1).voice.ended=true;
  assert(voices.radio(ally,'holding'));
  ally.hp=0;voices.onDeath(ally);
  assert(heard.at(-1).voice.paused);
  assert(!voices.radio(ally,'holding'));
});

test('TDM needs no bomb or playbook to describe a move, and a solo drill has no responders',()=>{
  const {calls,radio,ally,other,choose}=fixture();
  ally.brain.vx=4;
  radio.tick(8,null,null,8,false);
  assert.deepEqual(calls,[['Bruma','rushing']]);
  other.hp=ally.hp=0;
  choose(1);
  radio.tick(3,null,null,11,false);
  assert.deepEqual(calls.at(-1),['Coda','holding']);
});

test('A blocked line is retried briefly and never crosses a death or round boundary',()=>{
  const {calls,radio,voices,tick,choose,me}=fixture();
  const play=voices.radio;
  voices.radio=()=>false;
  choose(4);
  voices.radio=play;
  tick(.3);
  assert.deepEqual(calls,[['Coda','go-b']]);
  for(const end of [()=>radio.reset(),()=>radio.onDeath(me)]) {
    voices.radio=()=>false;
    choose(1);
    end();
    voices.radio=play;
    tick(.3);
    assert.equal(calls.length,1);
  }
});

test('A fresh team signal uses the existing radio, expires and respects a player refusal',()=>{
  const {radio,order,calls,tick,choose,ally}=fixture();
  order.calls=[{}, {leader:ally,suggestion:{key:'holding',until:3}}];
  tick(.25);tick(.3);
  assert.deepEqual(calls,[['Bruma','holding']]);
  choose(8);tick(1);
  assert.deepEqual(calls,[['Bruma','holding'],['Coda','no']]);
  radio.reset();
  order.calls[1].suggestion.until=.9;
  tick(.3);
  assert.equal(calls.length,2);
});
