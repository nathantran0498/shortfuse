import test from 'node:test';
import assert from 'node:assert/strict';
import {createTeamPortraits,ultimateState} from '../src/ui/hud.js';
import {full,startKit} from '../src/agents/agents.js';

test('The score strip keeps each portrait in place through deaths, simultaneous respawns and side swaps',t=>{
  globalThis.Image=class {
    classList={toggle:(name,value)=>{this[name]=value;}};
  };
  t.after(()=>{delete globalThis.Image;});
  const strip={
    hidden:true,
    replaceChildren(...faces){this.faces=faces;},
    setAttribute(name,value){this[name]=value;}
  };
  const squad=['Scout','Dune','Miro'].map(hero=>({team:0,hero,hp:100}));
  const update=createTeamPortraits(strip,squad);
  const faces=strip.faces;
  update();
  assert.equal(strip.hidden,false);
  assert.deepEqual(faces.map(img=>img.alt),squad.map(p=>p.hero));
  assert.deepEqual(faces.map(img=>img.out),[false,false,false]);
  squad[1].hp=0;
  update();
  assert.deepEqual(faces.map(img=>img.out),[false,true,false]);
  squad[0].hp=0;
  squad[1].hp=1;
  update();
  assert.deepEqual(faces.map(img=>img.out),[true,false,false]);
  for(const p of squad) p.team=1;
  update();
  assert.match(strip['aria-label'],/Đội đỏ còn 2 trên 3 người. Dune, Miro/);
  squad[0].hp=100;
  update();
  assert.deepEqual(faces.map(img=>img.out),[false,false,false]);
  assert.equal(strip.faces,faces);
});

test('Round-long Myth, short channels and breakable ultimates return to the right portrait state',()=>{
  const p={hero:'Myth',hp:100};
  startKit(p,true,true);
  p.kit.X=full(p);assert.equal(ultimateState(p),'ready');
  p.kit.boost=true;p.kit.X=0;
  assert.equal(ultimateState(p),'active');
  p.hp=0;assert.equal(ultimateState(p),'active');
  startKit(p,false,true);p.hp=100;
  assert.equal(ultimateState(p),'');
  p.hero='Scout';p.kit.channel=.2;
  assert.equal(ultimateState(p),'active');
  p.kit.channel=0;assert.equal(ultimateState(p),'');
  p.hero='Warden';
  const x={key:'X',owner:p},objects=new Set([x]);
  assert.equal(ultimateState(p,objects),'active');
  x.disabled=true;assert.equal(ultimateState(p,objects),'');
  objects.delete(x);assert.equal(ultimateState(p,objects),'');
});
test('The C4 follows its one living carrier across pickup, passing, dropping and a side switch',t=>{
  globalThis.Image=class {classList={toggle:(name,value)=>{this[name]=value;}};};
  t.after(()=>{delete globalThis.Image;});
  const strip=id=>({id,style:{setProperty(k,v){this[k]=+v;}},classList:{toggle(k,v){this[k]=v;}},replaceChildren(){},setAttribute(){}});
  const squad=['Scout','Dune','Miro'].map(hero=>({team:0,hero,hp:100}));
  const other={team:1,hero:'Myth',hp:100};
  const a=strip('blueMembers'),b=strip('redMembers');
  const update=createTeamPortraits(a,squad),enemy=createTeamPortraits(b,[other]);
  update(squad[0]);enemy(squad[0]);
  assert(a.classList.hasCase&&!b.classList.hasCase);assert.equal(a.style['--carrier'],5/6);
  update(squad[2]);assert.equal(a.style['--carrier'],1/6);
  squad[2].hp=0;update(squad[2]);assert(!a.classList.hasCase);
  for(const p of squad)p.team=1;
  other.team=0;update(other);enemy(other);
  assert(b.classList.hasCase&&!a.classList.hasCase);
  enemy(null);assert(!b.classList.hasCase);
});
