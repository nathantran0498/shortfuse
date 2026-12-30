import test from 'node:test';
import assert from 'node:assert/strict';
import {createScoreStrip,createTeamPortraits,ultimateState} from '../src/ui/hud.js';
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
test('Only attackers see their C4 carrier, including while spectating and after switching sides',t=>{
  globalThis.Image=class {classList={toggle:(name,value)=>{this[name]=value;}};};
  t.after(()=>{delete globalThis.Image;delete globalThis.document;});
  const strip=id=>({id,style:{setProperty(k,v){this[k]=+v;},removeProperty(k){delete this[k];}},
    classList:{toggle(k,v){this[k]=v;}},replaceChildren(){},setAttribute(){}});
  const squad=['Scout','Dune','Miro'].map(hero=>({team:1,hero,hp:100}));
  const other={team:0,hero:'Myth',hp:100};
  function view(player){
    const blue=strip('blueMembers'),red=strip('redMembers');
    globalThis.document={getElementById:id=>id===blue.id?blue:red};
    const update=createScoreStrip(player,[...squad,other]);
    return (objective,position)=>{
      update(objective);
      assert.equal(!!blue.classList.hasCase,position!==undefined);
      assert.equal(blue.style['--carrier'],position);
      assert(!red.classList.hasCase);
      assert.equal(red.style['--carrier'],undefined);
    };
  }
  const left=view(squad[0]),right=view(other);
  left({carrier:squad[0]},5/6);right({carrier:squad[0]});
  left({carrier:null});
  squad[0].hp=0;
  left({carrier:squad[2]},1/6);right({carrier:squad[2]});
  squad[2].hp=0;left({carrier:squad[2]});
  left({carrier:squad[1]},.5);
  for(const p of squad)p.team=0;
  other.team=1;
  left({carrier:other});right({carrier:other},.5);
  right({carrier:other,site:'A'});
  left(null);right(null);
});
