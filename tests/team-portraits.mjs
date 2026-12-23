import test from 'node:test';
import assert from 'node:assert/strict';
import {createTeamPortraits} from '../hud.js';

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
