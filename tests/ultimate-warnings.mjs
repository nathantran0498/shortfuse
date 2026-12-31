import test from 'node:test';
import assert from 'node:assert/strict';
import {createSkills,metre} from '../src/agents/skills.js';
import {createArena} from '../src/maps/arena.js';
import {startKit,full} from '../src/agents/agents.js';
import {duration} from '../src/effects/status-effects.js';
import {surge} from '../src/agents/speare/speare.js';
import {aftershock} from '../src/agents/coda/coda-motion.js';
import {warningFraction,ultimateWarnings} from '../src/ui/ultimate-warnings.js';
import {synthesize} from '../src/audio/weapon-audio.js';
import {noiseKind} from '../src/audio/acoustics.js';

function lane(hero,z=-7) {
  const layout={walls:[],bounds:[40,40],spawns:[]};
  const owner={hero,hp:100,team:1,x:0,z:0,ground:0,height:0,duck:0};
  const p={...owner,hero:'Myth',team:0,z};
  const roster=[owner,p],arena=createArena(layout,roster);
  for(const a of roster) startKit(a,true,true);
  owner.kit.X=full(owner);
  const sounds=[];
  const skills=createSkills({layout,roster,arena,walls:[],fx(){},sound:name=>sounds.push(name),damage(){},alert(){}});
  assert(skills.cast(owner,'X',0,hero==='Warden'?-.31:0,false,{x:0,z}));
  return {skills,p,owner,o:[...skills.objects][0],sounds};
}

test('Each channel has one distinct impact on release and none if the caster dies',()=>{
  for(const [hero,delay,start,impact] of [
    ['Vitra',duration.channel,'opticCharge','opticBurst'],
    ['Speare',surge.delay,'surge','surgeBurst'],
    ['Coda',aftershock.delay,'echoScan','echoBurst']
  ]) {
    for(const interrupted of [false,true]) {
      const {owner,skills,sounds,o}=lane(hero);
      assert.deepEqual(sounds,[start]);
      if(hero==='Coda')o.marks.push(o.marks[0].clone());
      skills.tick(delay/2,false);
      const charge=hero==='Coda'?[start,'echoBeat']:[start];
      assert.deepEqual(sounds,charge);
      if(interrupted)owner.hp=0;
      skills.tick(delay/2-.01,false);
      assert.deepEqual(sounds,charge);
      skills.tick(.01,false);
      skills.tick(.1,false);
      assert.deepEqual(sounds,interrupted?charge:[...charge,impact]);
    }
    assert.equal(noiseKind(impact),noiseKind('boom'));
    for(const rate of [44100,48000]) {
      const wave=synthesize(impact,rate);
      assert(wave.every(x=>Math.abs(x)<1));
      assert(wave.subarray(0,rate*.015).some(x=>Math.abs(x)>.4));
      assert(Math.abs(wave.at(-1))<.001);
    }
  }
});

test('Immediate, hostile-only warnings follow the body and the actual impact volume',()=>{
  for(const hero of ['Speare','Coda','Vitra','Miro','Bastion','Scout','Amore','Bruma','Dune']) {
    const {p,o}=lane(hero,hero==='Bruma'?-9:-7);
    assert.equal(warningFraction(o,p),1,hero);
    assert.equal(warningFraction(o,{...p,team:1}),0,hero);
    assert.equal(warningFraction(o,{...p,hp:0}),0,hero);
    assert.equal(warningFraction(o,{...p,x:35}),0,hero);
    p.remote={kind:'camera',x:35,z:-30};
    assert.equal(warningFraction(o,p),1,hero);
    p.x=35;p.remote.x=0;
    assert.equal(warningFraction(o,p),0,hero);
  }
});

test('Speare uses a directed rectangle, Coda uses the locked-in circles including elevation',()=>{
  const {p,o,skills}=lane('Speare');
  p.z=1;
  assert.equal(warningFraction(o,p),0);
  p.z=-surge.range;p.x=surge.width/2;
  assert.equal(warningFraction(o,p),1);
  p.x+=.01;
  assert.equal(warningFraction(o,p),0);
  skills.tick(surge.delay,false);
  assert.equal(warningFraction(o,p),0);
  const c=lane('Coda',-10);
  c.p.z+=aftershock.radius+.01;
  assert.equal(warningFraction(c.o,c.p),0);
  c.p.z=-10;c.p.ground=aftershock.height+.01;
  assert.equal(warningFraction(c.o,c.p),0);
  c.p.ground=0;
  c.skills.tick(.75,false);
  assert.equal(warningFraction(c.o,c.p),.5);
  c.skills.tick(.75,false);
  assert(c.p.kit.stun>0);
  assert.equal(warningFraction(c.o,c.p),0);
});

test('Vitra warns during channel and until the actual optical front reaches the player',()=>{
  const {p,o,skills}=lane('Vitra');
  p.height=o.radius+2;
  assert.equal(warningFraction(o,p),0);
  p.height=0;
  skills.tick(duration.channel,false);
  assert.equal(warningFraction(o,p),0);
  const [wave]=skills.blasts;
  assert(warningFraction(wave,p)>0);
  skills.tick(.44,false);
  assert(p.kit.weak>0);
  assert.equal(warningFraction(wave,p),0);
});

test('Barrage persists through strikes, Miro respects height and destruction, Warden waits for contact',()=>{
  const {o,p,skills}=lane('Bastion');
  skills.tick(2.5,false);
  assert(warningFraction(o,p)>0);
  skills.tick(3.5,false);
  assert.equal(warningFraction(o,p),0);
  const m=lane('Miro');
  m.p.ground=14;
  assert.equal(warningFraction(m.o,m.p),0);
  m.p.ground=0;
  m.skills.hitObject(m.o,250,0);
  assert.equal(warningFraction(m.o,m.p),0);
  assert(!m.skills.objects.has(m.o));
  const w=lane('Warden');
  assert.equal(warningFraction(w.o,w.p),0);
  for(let i=0;i<60;i++)w.skills.tick(.02,false);
  assert(warningFraction(w.o,w.p)>0);
  w.o.scanned.add(w.p);
  assert.equal(warningFraction(w.o,w.p),0);
  const br=lane('Bruma');
  br.p.z=-6*metre;
  assert.equal(warningFraction(br.o,br.p),0);
  const a=lane('Amore');
  a.o.edges.fill(2);
  assert.equal(warningFraction(a.o,a.p),0);
});

test('The HUD groups duplicates, removes expired threats, switches POV and resets between rounds',t=>{
  const items=[];
  globalThis.document={createElement:()=>({dataset:{},style:{setProperty(k,v){this[k]=v;}},setAttribute(){}})};
  t.after(()=>delete globalThis.document);
  const row={append(x){items.push(x);}};
  const draw=ultimateWarnings(row);
  const {skills,o,p}=lane('Coda');
  skills.objects.add({...o,age:.75});
  skills.objects.add(lane('Speare').o);
  draw(skills,p);
  assert(!row.hidden);
  assert.deepEqual(items.map(i=>i.dataset.hero),['Coda','Speare']);
  assert.equal(items[0].style['--remaining'],'180deg');
  draw(skills,{...p,team:1});
  assert(row.hidden);
  draw(skills,p);
  assert(!row.hidden && items.length===2);
  p.z=-12;
  draw(skills,p);
  assert(items[0].hidden && !items[1].hidden);
  draw(null,null);
  assert(row.hidden && items.every(i=>i.hidden));
});
