import {lensY,viewKit,limitedSight} from '../src/effects/remote-effects.js';
import {remoteView} from '../src/agents/casting.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Group,Mesh,PlaneGeometry,Vector3,PerspectiveCamera} from '../vendor/three.module.min.js';
import {createArena} from '../src/maps/arena.js';
import {startKit,pointFor,purchaseSkill} from '../src/agents/agents.js';
import {createSkills,metre,kindOf,throwRanges} from '../src/agents/skills.js';
import {interference} from '../src/agents/speare/speare.js';
import {labLayout} from '../src/maps/lab-layout.js';
import {bankLayout,bankCeiling,bankGround} from '../src/maps/bank-layout.js';
import {templeLayout} from '../src/maps/temple-layout.js';
import {wallBox} from '../src/maps/wall-box.js';
import {createDevice} from '../src/effects/skill-view.js';
import {tumble} from '../src/agents/throw-motion.js';

const tick=1/120,near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b);
function setup(hero,walls=[],options={},architecture) {
  const layout={bounds:[40,40],spawns:[],walls,...options},arena=createArena(layout);
  const roster=[hero,'Miro','Scout'].map((hero,i)=>{
    const p={hero,x:i*12,z:0,height:0,ground:0,rise:0,hp:100,team:i===1?1:0,duck:0,cash:800};
    startKit(p,true,true);
    return p;
  });
  const [a,b,c]=roster,sounds=[],damage=[];
  const boxes=arena.boxes.map(w=>new Box3(new Vector3(w.left,w.base,w.near),new Vector3(w.right,w.height,w.far)));
  const s=createSkills({roster,layout,arena,architecture,walls:boxes,fx(){},sound:name=>sounds.push(name),alert(){},damage:p=>damage.push(p)});
  const step=n=>{for(let i=0;i<n;i++) s.tick(tick,false);};
  return {a,b,c,k:a.kit,s,boxes,arena,step,sounds,damage};
}
const throws=[['Warden','C'],['Warden','X'],['Bruma','C'],['Vitra','C'],['Speare','Q'],['Speare','C'],['Myth','C'],['Miro','C'],['Scout','Q'],['Scout','E'],['Dune','C'],['Dune','E']];
const bouncing=['shockorb','scrambler','flash'],sticky=['disarm','prism','satchel','sandorb'];
test('Scout trap clears the owner camera on release and rejoins the simulated flight',()=>{
  for(const short of [true,false]) for(const yaw of [0,Math.PI/2]) {
    const {a,k,s,step,arena}=setup('Scout');
    k.E=1;
    assert(s.cast(a,'E',yaw,0,false,null,short));
    const [o]=s.objects,model=createDevice(o,arena.ground);
    step(1);
    const start=new Vector3().copy(o),speed=o.velocity.clone();
    model.position.copy(o);
    tumble(model,o);
    const forward=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
    const depth=model.position.dot(forward);
    assert(depth>.4 && depth<.7);
    assert(model.position.y<1.5);
    assert(start.equals(o) && speed.equals(o.velocity));
    step(24);
    model.position.copy(o);
    tumble(model,o);
    assert(o.flying && model.position.equals(o));
  }
});
test('Every throwable respects angled thin panels, for short and long throws at 30, 60 and 144 Hz',()=>{
  assert.deepEqual(throws.map(([hero,key])=>kindOf({hero},key)).sort(),Object.keys(throwRanges).sort());
  for(const [hero,key] of throws) for(const short of [false,true]) {
    let baseline;
    for(const fps of [30,60,144]) {
      const {a,k,s,boxes}=setup(hero);
      const panel=wallBox({x:0,z:-2,y:0,w:12,h:4,d:.035,yaw:.4});
      boxes.push(panel);
      k[key]=key==='X'?8:1;
      assert(s.cast(a,key,0,0,false,null,short));
      const o=[...s.objects][0],kind=o.kind;
      let bounced=false;
      for(let i=0;i<fps*1.8 && o.flying;i++) {
        s.tick(1/fps);
        const point=new Vector3(o.x,o.y,o.z).applyMatrix4(panel.panel.inverse);
        assert(point.z>0,hero+key);
        if(o.bounces && !bounced) {
          assert(o.velocity.x>0 && o.velocity.z>0);
          bounced=true;
        }
      }
      assert.equal(bounced,bouncing.includes(kind));
      if(sticky.includes(kind)) assert(o.y>1 && !o.flying);
      else if(!bounced) assert(o.y<.15 && !o.flying);
      if(!baseline) baseline={...o};
      for(const key of ['x','y','z']) near(o[key],baseline[key]);
    }
  }
});
test('All throws meet the bank ceiling and both Temple roofs from below without passing through or hanging',()=>{
  const {canopies,ground,overhead}=templeLayout();
  for(const [hero,key] of throws) for(const roof of [null,...canopies]) {
    const options=roof?{ground,overhead}:{overhead:bankCeiling,ground:bankGround};
    const {a,s,boxes,k,step}=setup(hero,[],options);
    if(roof) {
      const [x,z,w,d,top,bottom]=roof;
      boxes.push(new Box3(new Vector3(x-w/2,bottom,z-d/2),new Vector3(x+w/2,top,z+d/2)));
      a.x=x;a.z=z;a.ground=ground(x,z);
    } else a.z=-25.55;
    const ceiling=options.overhead(a.x,a.z);
    k[key]=key==='X'?8:1;
    assert(s.cast(a,key,0,1.53));
    const o=[...s.objects][0],kind=o.kind;
    let apex=0;
    for(let i=0;i<360 && o.flying;i++) {
      step(1);apex=Math.max(apex,o.y);
      assert(o.y<ceiling && o.y>=a.ground,hero+key);
    }
    assert(apex>a.ground+2.9 && !o.flying,hero+key);
    if(sticky.includes(kind)) assert(o.y>a.ground+2.9);
    else if(!bouncing.includes(kind)) assert(o.y<a.ground+.15);
    else assert(o.bounces>=1);
  }
});
function dock(name) {
  const file=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
  return JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12))).nodes.find(n=>n.name===name).extras;
}
test('Warden mounts on the underside seen by the throw solver even when the render batch skips raycasts',()=>{
  const lab=labLayout(),temple=templeLayout(),bank=bankLayout();
  for(const [layout,x,z,y] of [
    [lab,19,-14,3.5],[lab,-17.5,-14,3.5],[lab,4,42,6.89],[lab,1,33,7.14],
    [temple,4.5,-10,6.88],[temple,-4.5,-12,3.14],[temple,20.5,-29,4.5],
    [bank,0,-20,8],[bank,4,-33,8.505],[bank,-26,25.5,-1.04],[bank,14,9,10.3],
    [dock('Port'),2,26.4,5.5],[dock('Quay'),18,19,8.04]
  ]) {
    const {a,s,k,arena}=setup('Warden',[],layout,new Group());
    Object.assign(a,{x,z,ground:arena.ground(x,z)});
    assert(arena.clear(x,z),[layout.name,x,z].join(' '));
    const up=Math.PI/2,probe=s.dockProbe(a,0,up),preview=s.preview(a,'interceptor',0,up);
    assert(probe.valid && preview.valid,[layout.name,x,z].join(' '));
    near(preview.at.y,y);near(probe.at.y,y);
    const impact=s.predictThrow(a,'disarm',0,up);
    near(impact.y,y+.01*preview.at.normal.y,.0001);
    k.Q=1;
    assert(s.cast(a,'Q',0,up));
    const q=s.owned(a,'interceptor');
    near(q.y,y);
    assert(q.normal.y<-.9 && q.box.getCenter(new Vector3()).y<y);
    if(x===14) assert(q.normal.x>.4);
  }
});
test('A one-sided ceiling supports Q during setup, without spanning its open edge or extending the 7 m range',()=>{
  const mesh=new Mesh(new PlaneGeometry(4,6));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(0,4,20);mesh.updateMatrixWorld();
  const {a,k,s,step}=setup('Warden',[],{canopies:[[0,20,4,6,4.04,4]]},mesh);
  a.z=20;k.Q=1;
  for(const x of [2.4,1.95]) {
    a.x=x;
    assert(!s.preview(a,'interceptor',0,1.35,true).valid);
    assert(!s.cast(a,'Q',0,1.35,true));assert.equal(k.Q,1);
  }
  a.x=0;
  const hint=s.preview(a,'interceptor',0,1.35,true);
  assert(hint.valid && hint.at.normal.y===-1);
  assert(s.cast(a,'Q',0,1.35,true));step(100);
  const q=s.owned(a,'interceptor');
  near(q.y,4);near(q.z,hint.at.z);
  assert(!s.cast(a,'Q',0,0,true));
  assert(s.cast(a,'Q',0,0,false));
  const high=setup('Warden',[],{canopies:[[0,0,4,6,10,9.5]]},new Group());
  assert(!high.s.preview(high.a,'interceptor',0,1.35).valid);
});
test('Finite roofs catch throws from above without blocking flight through the open space over them',()=>{
  const roof={canopies:[[0,-13,12,18,3.2,3]],overhead:(x,z)=>z<-4 && z>-22?3:Infinity};
  const {a,s,k,step}=setup('Warden',[],roof);
  const predicted=s.predictThrow(a,'disarm',0,1.35);
  k.X=8;assert(s.cast(a,'X',0,1.35));
  const o=s.owned(a,'disarm');
  let over=false;
  for(let i=0;i<420 && o.flying;i++) {
    step(1);
    if(o.z<-4 && o.y>5 && o.flying) over=true;
  }
  assert(over && !o.flying && o.normal.y===1);
  near(o.y,3.21);near(o.z,predicted.z);
  const c=setup('Coda',[],roof);c.k.C=1;
  assert(c.s.cast(c.a,'C',0,1.35));
  const hit=c.s.owned(c.a,'interrupter').path.hits[0];
  assert(hit.floor && hit.position.z<-4);near(hit.position.y,3.3,.001);
});
test('Thin ceilings block mist, sticky charges and bouncing gear but leave real skylights open',()=>{
  const layout={canopies:[[-2,0,3,14,3.02,3],[2,0,3,14,3.02,3]]};
  for(const x of [0,2]) {
    const covered=x!==0;
    const {a,k,s}=setup('Bruma',[],layout);
    a.x=x;k.Q=1;assert(s.cast(a,'Q',0,1.35));
    const mist=s.owned(a,'mistJet');
    if(covered) near(mist.end.y,3);else assert(mist.end.y>10);
    for(const [hero,key] of [['Warden','X'],['Speare','Q'],['Miro','C']]) {
      const t=setup(hero,[],layout);
      t.a.x=x;t.k[key]=key==='X'?8:1;
      assert(t.s.cast(t.a,key,0,1.35));
      const [o]=t.s.objects;
      let apex=0;
      for(let i=0;i<40 && o.flying;i++) {t.s.tick(1/30);apex=Math.max(apex,o.y);}
      if(covered) {
        assert(apex<3);
        if(key==='X') assert(o.normal.y===-1 && !o.flying);
        if(key==='Q') assert(o.bounces>=1);
        if(key==='C') assert(o.y<.15 && !o.flying);
      } else assert(apex>5);
    }
  }
});
test('Q / flash arm on the first side hit, C waits for the floor. Further bounces never reset a fuse',()=>{
  for(const [hero,key,fuse] of [['Speare','Q',48],['Speare','C',54],['Myth','C',102]]) {
    const {a,k,s,step,sounds}=setup(hero,[[0,-1,6,.1,5],[0,1,6,.1,5]]);
    k[key]=1;assert(s.cast(a,key,0,0));
    const o=[...s.objects][0];
    step(8);assert.equal(o.bounces,1);
    if(o.kind==='scrambler') assert.equal(o.fuse,undefined);
    else assert(o.fuse>0);
    for(let i=0;i<170 && o.fuse===undefined;i++) step(1);
    assert(o.fuse>0);
    const remaining=Math.round(o.fuse*120);
    assert(remaining<=fuse && remaining>=fuse-8);
    step(remaining-1);
    assert(s.objects.has(o) && o.bounces>1 && o.fuse>0);
    step(1);
    assert(sounds.includes('ricochet'));
    if(hero==='Speare' && key==='C') assert.equal(o.kind,'staticField');
    else assert(!s.objects.has(o));
  }
});
test('Speare costs, barrier and Q stun radius, both teams, no knockback',()=>{
  const {a,b,c,k,s,step}=setup('Speare');
  assert(purchaseSkill(a,'Q'));assert.equal(a.cash,500);
  assert(purchaseSkill(a,'C'));assert.equal(a.cash,250);
  assert(!purchaseSkill(a,'C'));
  assert(!s.cast(a,'X',0,0));k.X=8;
  for(const key of 'QCEX') assert(!s.cast(a,key,0,0,true));
  assert(s.cast(a,'Q',0,0));
  const o=s.owned(a,'shockorb');
  for(let i=0;i<200 && o.fuse===undefined;i++) step(1);
  near(o.fuse,.4);near(o.radius,4.25*metre);
  step(47);assert(!k.stun);
  for(const [p,d] of [[a,0],[b,o.radius-.01],[c,o.radius+.01]]) {p.x=o.x+d;p.z=o.z;}
  step(1);assert(!s.objects.size);
  for(const p of [a,b]) {near(p.kit.stun,2.25);assert(!p.kit.push && !p.rise);}
  assert(!c.kit.stun);
  step(270);assert(!k.stun);
});
test('Speare C occludes the finite cylinder from both sides, only opponents hear interference',()=>{
  const {a,b,c,k,s,step}=setup('Speare');
  k.C=1;assert(s.cast(a,'C',0,0));
  const o=s.owned(a,'scrambler');
  for(let i=0;i<180 && o.fuse===undefined;i++) step(1);
  near(o.fuse,.45);step(54);
  assert.equal(o.kind,'staticField');near(o.radius,3.25*metre);near(interference.height,2.75*metre);
  const mesh=createDevice(o);mesh.userData.animate();mesh.userData.dispose();
  for(const p of [a,b,c]) {p.x=o.x;p.z=o.z;}
  step(1);assert(b.kit.jammed && !k.jammed && !c.kit.jammed);
  const top=o.y+interference.height;
  const at=(x,y,z=0)=>({x:o.x+x,y,z:o.z+z});
  assert(s.blocked(a,b));assert(s.blocked(at(-8,1),at(8,1)));
  assert(!s.blocked(at(-8,top+.01),at(8,top+.01)));
  assert(!s.blocked(at(-8,1,5),at(8,1,5)));
  assert(s.blocked(at(0,top+1),at(0,1)));
  b.x+=o.radius+.01;step(1);assert(!b.kit.jammed);
  step(537);assert(s.objects.has(o));step(1);
  assert(!s.objects.size && !s.blocked(a,c));
});
test('E moves seven metres with WASD, restores the held slot, stops at walls and resets after two kills',()=>{
  for(const [keys,angle] of [['',0],['WS',0],['AD',0],['A',-1],['D',1],['WD',.5],['S',2]]) {
    const {a,s,k,step}=setup('Speare');
    const mount={visible:true};
    a.model={scene:{getObjectByName:()=>mount}};
    a.motion={slot:1,reset(){this.slot=2;},equip(n){this.slot=n;}};
    assert(s.cast(a,'E',0,0,false,new Set([...keys].map(k=>'Key'+k))));
    assert(!mount.visible && k.dash && !k.E);
    step(27);assert(mount.visible && !k.dash && a.motion.slot===1);
    near(a.x,7*metre*Math.sin(angle*Math.PI/2));near(a.z,-7*metre*Math.cos(angle*Math.PI/2));
    pointFor(a,'kill');assert(!k.E);pointFor(a,'kill');assert.equal(k.E,1);
  }
  const {a,s}=setup('Speare',[[0,-2,8,.02,3]]);
  assert(s.cast(a,'E',0,0));s.tick(.4);
  assert(a.z>-1.67 && a.z<-1.5);
});
test('X holds its original footprint, includes its edges and applies both effects after exactly 2s',()=>{
  const {a,b,c,s,k,step}=setup('Speare');k.X=8;
  assert(s.cast(a,'X',0,0));assert(!k.X);
  near(k.channel,2);
  Object.assign(b,{x:4.5*metre,z:-20*metre});
  Object.assign(c,{x:-4.5*metre,z:-8});
  a.lookYaw=Math.PI;a.x=4.51*metre;a.z=-6;
  step(239);assert(!b.kit.deaf && !c.kit.stun);near(k.channel,tick);
  step(1);assert(!k.stun);near(k.channel,0);
  for(const p of [b,c]) {near(p.kit.stun,4.25);near(p.kit.deaf,4.25);}
  step(510);assert(!b.kit.stun && !c.kit.deaf);
});
test('Speare releases the X lock on death and round end without a delayed blast',()=>{
  for(const end of [true,false]) {
    const {s,a,b,k,step}=setup('Speare');k.X=8;
    Object.assign(b,{x:0,z:-3});
    assert(s.cast(a,'X',0,0));
    step(30);
    if(end) s.endRound();else a.hp=0;
    step(1);near(k.channel,0);
    step(240);assert(!b.kit.deaf && !b.kit.stun);
  }
});
test('Floor previews, wall mounts and drone travel respect cover and headroom',()=>{
  for(const [hero,key,kind] of [['Miro','Q','alarm'],['Miro','X','lock'],['Scout','C','drone'],['Bastion','C','wall']]) {
    const {a,k,s}=setup(hero,[[0,-.6,8,.05,3]]);
    k[key]=key==='X'?8:1;
    assert(!s.preview(a,kind,0,0).valid && !s.cast(a,key,0,0) && k[key]);
  }
  const {a,k,s}=setup('Bastion',[[3,-5,.4,1,4]]);
  k.C=1;
  assert(!s.preview(a,'wall',0,0).valid && !s.cast(a,'C',0,0));
  assert(s.preview(a,'wall',0,0,false,false,Math.PI/2).valid);
  for(const [hero,kind] of [['Miro','camera'],['Suture','rift']]) {
    const {a,s,boxes}=setup(hero);
    boxes.push(new Box3(new Vector3(-3,2.5,-8),new Vector3(3,3,3)));
    assert(!s.preview(a,kind,0,1).valid);
  }
  const m=setup('Scout',[[0,-2,4,.04,4]]);
  m.k.C=1;assert(m.s.cast(m.a,'C',0,0));
  m.s.drive(m.a.remote,.5,0,-1);assert(m.a.remote.z>-1.66);
});

test('Temporary walls stop throws, drones and dashes, then release all three on expiry',()=>{
  for(const actor of ['Bastion','Suture']) {
    const {a,b,c,s,k,step,arena}=setup(actor,actor==='Suture'?[[0,-5,8,.5,4]]:[]);
    k.C=1;
    assert(s.cast(a,'C',0,0));
    const panel=[...s.objects][0];
    if(actor==='Suture') {
      Object.assign(b,{x:panel.x,z:panel.z});
      step(1);assert(panel.barrier);
    }
    const yaw=actor==='Suture'?-Math.PI/2:0;
    const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
    const start={x:panel.x-3*dx,z:panel.z-3*dz};
    const end={x:panel.x+3*dx,z:panel.z+3*dz};
    assert(!arena.open(start,end));
    Object.assign(b,start,{hero:'Speare'});Object.assign(c,start);
    b.kit.Q=c.kit.C=1;
    assert(s.cast(b,'Q',yaw,0));
    const orb=s.owned(b,'shockorb');
    assert(s.cast(c,'C',yaw,0));
    s.drive(c.remote,.75,0,-1);
    assert(s.cast(b,'E',yaw,0));
    step(32);
    for(const o of [b,c.remote,orb]) assert((o.x-panel.x)*dx+(o.z-panel.z)*dz<0);
    assert(orb.bounces && orb.velocity.x*dx+orb.velocity.z*dz<0);
    panel.age=actor==='Suture'?6:45;
    step(1);
    assert(arena.open(start,end));
    s.drive(c.remote,.4,0,-1);
    assert((c.remote.x-panel.x)*dx+(c.remote.z-panel.z)*dz>0);
  }
});
test('Elevated devices stay on their own surfaces and floor traps ignore feet below',()=>{
  for(const [hero,key] of [['Scout','E'],['Miro','C'],['Dune','C'],['Speare','C']]){
    const {a,b,k,s,step,damage}=setup(hero,[[0,-5,8,8,3,'perch']]);
    a.ground=3;a.z=-2;k[key]=1;
    assert(s.cast(a,key,0,-.7));
    const o=[...s.objects][0];
    step(125);
    assert(!o.flying && o.y>=3 && o.y<3.12,hero);
    b.x=o.x;b.z=o.z;step(160);
    assert(!o.trigger && !b.kit.quicksand && !b.kit.jammed && !damage.includes(b));
    b.ground=3;step(14);
    assert(o.trigger || b.kit.quicksand || b.kit.jammed || damage.includes(b),hero);
  }
});
test('Neither a smoke screen nor a sand curtain is physical cover. Penetrating beams retain their range',()=>{
  const {a,b,c,k,s,step}=setup('Dune',[[0,-5,4,.12,3]]);
  k.Q=1;assert(s.cast(a,'Q',0,0));step(33);
  Object.assign(c,{x:0,z:0,hero:'Bastion'});
  assert(s.cast(c,'E',0,0,false,{x:0,z:-2}));
  Object.assign(b,{x:0,z:-7});
  assert(s.blocked(a,b));
  a.hero='Speare';k.Q=1;assert(s.cast(a,'Q',0,0));
  const orb=s.owned(a,'shockorb');
  for(let i=0;i<90 && !orb.bounces;i++) step(1);
  near(orb.firstContact.z,-4.94+.066);
  a.hero='Suture';k.Q=1;assert(s.cast(a,'Q',0,0));step(35);
  assert(b.kit.suppressed && b.kit.reveal);
});

test('A dash in quicksand loses distance, and a round reset cannot strand an unarmed actor',()=>{
  const {a,b,s,step}=setup('Speare');
  b.hero='Dune';b.kit.C=1;
  assert(s.cast(b,'C',0,-.65));
  const sand=s.owned(b,'quicksand');
  step(80);a.x=sand.x;a.z=sand.z;step(1);
  assert(a.kit.quicksand);
  assert(s.cast(a,'E',0,0));step(32);
  near(sand.z-a.z,7*metre*.35);
  a.kit.E=1;
  assert(s.cast(a,'E',0,0));step(1);
  assert(a.kit.dash);
  s.clear();assert(!a.kit.dash);
});

test('Scout and Speare burst from their impact position in all three dimensions',async()=>{
  const {sphericalBlast}=await import('../src/effects/blast-view.js');
  for(const [hero,r] of [['Scout',4.5],['Speare',4.25]]) {
    const {a,b,c,k,s}=setup(hero);
    k.Q=1;assert(s.cast(a,'Q',0,0));
    const o=[...s.objects][0];
    Object.assign(o,{x:0,y:1.86+r*metre-.001,z:0});
    Object.assign(b,{x:0,z:0});Object.assign(c,{x:0,z:0,duck:1});
    s.burst(o);
    assert(b.kit.stun && !c.kit.stun);
    const wave=[...s.blasts][0],view=sphericalBlast(wave);
    near(view.position.y,o.y);
    s.tick(wave.sweep);view.userData.sample();
    for(const axis of 'xyz') near(view.children[0].scale[axis],r*metre);
    view.userData.dispose();s.clear();assert(!s.blasts.size);
  }
});

test('Suture Q rim tracks the hit width, with a receding core and a short-lived trail',()=>{
  const {a,s,k,step}=setup('Suture');
  k.Q=1;
  assert(s.cast(a,'Q',.73,.26));
  const o=[...s.objects][0],g=createDevice(o);
  const orb=g.getObjectByName('WarpRim');
  const core=g.getObjectByName('WarpCore'),trail=g.getObjectByName('WarpTrail');
  let last=-core.position.z;
  for(let i=1;i<=33;i++) {
    step(1);
    g.userData.animate();
    assert(core.visible && -core.position.z>last);
    last=-core.position.z;
    assert(core.scale.x/last<.11);
    if(i>10) assert(trail.visible && trail.material.uniforms.span.value>0);
    const outline=g.children.at(-1);
    near(outline.scale.x*2,2.25*metre);
    near(-outline.position.z,o.traveled);
    if(o.traveled<2.8*o.radius) {
      assert(orb.scale.x>0 && orb.scale.x<=o.radius);
      continue;
    }
    near(orb.scale.x*2,2.25*metre);
    near(orb.scale.y,orb.scale.x);
    const front=orb.localToWorld(new Vector3(0,0,-1));
    near(front.distanceTo(o.start.clone().addScaledVector(o.dir,o.traveled)),0);
  }
  step(1);
  g.userData.sample(.05);
  assert(!core.visible && trail.visible);
  g.userData.sample(.18);
  assert(!trail.visible);
  g.userData.dispose();
  assert(!s.objects.has(o));
});

test('Dune Q stops at 12.5 m from launch at any frame rate and disintegrates at ten seconds',()=>{
  for(const fps of [30,60,144]) {
    const {a,k,s}=setup('Dune');
    k.Q=1;assert(s.cast(a,'Q',.81,.25));
    const o=s.owned(a,'sandwall'),{x,z}=o,g=createDevice(o);
    for(let i=0;i<3*fps;i++) s.tick(1/fps,false);
    near(Math.hypot(o.x-x,o.z-z),12.5*metre);
    assert(!o.moving && !s.stopWall(a));
    for(let i=3*fps;i<10*fps-1;i++) s.tick(1/fps,false);
    near(Math.hypot(o.x-x,o.z-z),12.5*metre);
    assert(s.objects.has(o));
    g.userData.animate(0,a);
    s.tick(1/fps,false);assert(o.expired && !s.objects.has(o));
    g.userData.sample(.22);
    assert(!g.children[0].visible && g.getObjectByName('FallingSand').visible);
    g.userData.sample(g.userData.duration);
    assert(!g.getObjectByName('FallingSand').visible);
    g.userData.dispose();
  }
});

test('Dune X rises, gives one audible warning, descends and leaves only residual sand',async()=>{
  const {a,k,s,step,sounds}=setup('Dune');
  k.X=8;assert(s.cast(a,'X',0,0));
  const o=s.owned(a,'sandstorm'),g=createDevice(o);
  const crest=()=>{g.userData.animate(0,a);return g.children[0].material.uniforms.crest.value;};
  const start=crest();step(80);const half=crest();step(160);
  assert(start<half && half<crest());near(crest(),1);
  step(16*120-1);assert(!sounds.includes('stormWarning'));
  step(1);assert.equal(sounds.at(-1),'stormWarning');
  step(120);assert(crest()<1 && crest()>start);
  assert(g.getObjectByName('FallingSand').visible);
  step(120);assert(o.expired && !s.objects.has(o));
  assert.equal(sounds.filter(n=>n==='stormWarning').length,1);
  g.userData.sample(.1);assert(!g.children[0].visible);
  g.userData.dispose();
  const {synthesize}=await import('../src/audio/weapon-audio.js');
  const clip=synthesize('stormWarning');
  assert(clip.every(Number.isFinite) && clip.some(x=>Math.abs(x)>.01));
});

test('Dune Q follows ramps along its width, including sight checks and settling grains',()=>{
  const temple=templeLayout();
  for(const [ground,x,z,yaw] of [
    [bankGround,14,7.6,Math.PI], [bankGround,-14,7.6,Math.PI],
    [temple.ground,4.5,-10,Math.PI], [temple.ground,4,-16,.88]
  ]){
    const {a,k,s,arena}=setup('Dune',[],{ground});
    Object.assign(a,{x,z,ground:ground(x,z)});
    k.Q=1;assert(s.cast(a,'Q',yaw,0));
    const o=s.owned(a,'sandwall'),g=createDevice(o,arena.ground);
    const mesh=g.children[0],positions=mesh.geometry.attributes.position;
    const stride=positions.count/2;
    for(const dt of [0,.32,.36]){
      s.tick(dt,false);g.userData.animate(dt,a);
      mesh.updateWorldMatrix(true,false);
      for(let i=0;i<stride;i++){
        const point=j=>new Vector3().fromBufferAttribute(positions,j).applyMatrix4(mesh.matrixWorld);
        const top=point(i),bottom=point(i+stride);
        const y=ground(top.x,top.z);
        near(top.y,y+o.h,1e-5);
        assert(bottom.y<=y+1e-5,'gap at column '+i);
        if(i===0||i===stride-1) continue;
        const blocked=h=>s.blocked({x:top.x-o.dir.x,y:y+h,z:top.z-o.dir.z},
          {x:top.x+o.dir.x,y:y+h,z:top.z+o.dir.z});
        assert(blocked(.02) && blocked(o.h-.01) && !blocked(o.h+.01));
      }
    }
    assert(s.stopWall(a));
    s.tick(9.32,false);assert(o.expired);
    g.userData.sample(.7);
    const dust=g.getObjectByName('FallingSand'),foot=dust.geometry.attributes.foot;
    for(let i=0;i<foot.count;i+=73){
      const p=dust.localToWorld(new Vector3().fromBufferAttribute(foot,i));
      near(p.y,ground(p.x,p.z),1e-5);
    }
    g.userData.dispose();
  }
});

test('Dune C conforms to slopes and slows feet on both sides without spilling off a bridge',()=>{
  for(const [ground,x,z,dx,dz] of [
    [bankGround,14,7.6,4,0], [bankGround,-14,7.6,4,0],
    [templeLayout().ground,4.5,-16,0,4]
  ]){
    const {a,b,c,k,s,step}=setup('Dune',[],{ground});
    Object.assign(a,{x,z,ground:ground(x,z)});
    k.C=1;assert(s.cast(a,'C',Math.PI,-.58));
    const o=s.owned(a,'quicksand');
    step(100);assert(!o.flying);
    const g=createDevice(o,ground);
    g.userData.animate(0,a);g.updateMatrixWorld();
    const mesh=g.children[0],geo=mesh.geometry;
    const point=new Vector3();
    let count=0;
    for(let i=0;i<geo.drawRange.count;i+=13){
      point.fromBufferAttribute(geo.attributes.position,geo.index.getX(i)).applyMatrix4(mesh.matrixWorld);
      const lift=point.y-ground(point.x,point.z);
      assert(lift>0 && lift<.06);
      if(dz) assert(point.x>=1 && point.x<=8);
      count++;
    }
    assert(count>100);
    const move=(p,x,z)=>Object.assign(p,{x,z,ground:ground(x,z)});
    move(b,o.x-dx,o.z-dz);move(c,o.x+dx,o.z+dz);step(1);
    assert(b.kit.quicksand && c.kit.quicksand);
    b.height=1.3;move(c,o.x+(dz?4:o.radius+.01),o.z);step(1);
    assert(!b.kit.quicksand && !c.kit.quicksand);
    g.userData.dispose();
  }
});

test('Local setup holograms show mount, floor, path and centred casts without spending charges',async()=>{
  const {placementProjector}=await import('../src/effects/skill-view.js');
  const {hasPlacement}=await import('../src/effects/placement-view.js');
  const world=new Group(),show=placementProjector(world,()=>0);
  for(const [hero,keys] of Object.entries({Amore:'CEX',Coda:'QEX',Scout:'CE',Miro:'QEX',Suture:'CE',Dune:'QX',Bastion:'C'})) {
    for(const key of keys) {
      const {a,k,s,sounds}=setup(hero,[[0,hero==='Amore' && key==='E'?-9:-7.5,20,.2,4]]);
      const kind=kindOf(a,key);
      assert(hasPlacement(kind),kind);
      k[key]=key==='X'?(hero==='Amore'?9:8):1;
      const before=k[key];
      const preview=s.preview(a,kind,0,0);
      assert(preview.valid,kind);
      show(kind,preview,.016);
      const marker=world.getObjectByName('Preview-'+kind);
      assert(marker.visible);
      assert(marker.position.distanceTo(preview.at)<1e-6);
      if(preview.normal) near(new Vector3(0,1,0).applyQuaternion(marker.quaternion).distanceTo(preview.normal),0);
      if(preview.edges || preview.range || preview.radius || preview.width) {
        const guide=world.getObjectByName('PlacementFootprint');
        assert(guide.visible && guide.geometry.drawRange.count<=guide.geometry.attributes.position.count);
      }
      assert.equal(s.objects.size,0);assert.equal(k[key],before);assert.deepEqual(sounds,[]);
      if(['sensor','footdisc','aftershock','wild','perfume','atomizer','lock','drone','sandwall','sandstorm'].includes(kind)) {
        assert(s.cast(a,key,0,0),kind);
        const o=s.owned(a,kind);
        const at=o.path?.mount||o.route?.at(-1)||o;
        near(marker.position.distanceTo(at),0);
        if(kind==='wild') {
          assert.deepEqual(preview.edges,o.edges);
          assert(preview.edges[384]<8);
        }
      }
      show();
      assert(!world.getObjectByName('Placement').visible);
    }
  }
});

test('Ultimate previews follow the cast volume and disappear without changing charges or targets',async()=>{
  const {placementProjector}=await import('../src/effects/skill-view.js');
  const {hasPlacement}=await import('../src/effects/placement-view.js');
  const {drawCastRanges}=await import('../src/ui/skill-radar.js');
  const world=new Group(),show=placementProjector(world,()=>0);
  for(const hero of ['Scout','Speare','Vitra','Dune','Amore']) {
    const {a,k,s,sounds}=setup(hero,[[0,-6,20,.2,4]]);
    const kind=kindOf(a,'X'),yaw=.41,pitch=.52;
    a.duck=.5;
    k.X=9;
    assert(hasPlacement(kind));
    const preview=s.preview(a,kind,yaw,pitch);
    assert(preview.valid);
    show(kind,preview,.016);
    const calls=[];
    const ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args])});
    drawCastRanges(ctx,a,s.objects,s.blasts,1,false,undefined,preview);
    assert(calls.some(c=>c[0]==='setLineDash' && c[1].length));
    assert.equal(k.X,9);
    assert.equal(s.objects.size,0);
    assert.deepEqual(sounds,[]);
    assert(s.cast(a,'X',yaw,pitch));
    const cast=s.owned(a,kind);
    if(kind==='laser'||kind==='surge') {
      const [,left,top,width,length]=calls.find(c=>c[0]==='rect');
      near(left,-width/2);near(top,-length);
      near(calls.find(c=>c[0]==='rotate')[1],-yaw);
      if(kind==='laser') {
        const model=world.getObjectByName('Preview-laser');
        near(model.localToWorld(new Vector3(0,0,-1)).distanceTo(cast.end),0);
        near(width,cast.radius*2);
        near(length,Math.hypot(cast.end.x-cast.start.x,cast.end.z-cast.start.z));
      } else {
        near(width,9*metre);near(length,20*metre);
        near(cast.dir.x,-Math.sin(yaw));
      }
    } else if(kind==='wild') {
      assert.deepEqual(preview.edges,cast.edges);
      const points=calls.filter(c=>c[0]==='lineTo');
      assert.equal(points.length,cast.edges.length);
      for(const [i,[,x,z]] of points.entries()) near(Math.hypot(x,z),cast.edges[i]);
      assert(cast.edges[384]<6);
    } else near(calls.find(c=>c[0]==='arc')[3],cast.radius);
    show();
    assert(!world.getObjectByName('Placement').visible);
  }
});

test('Bruma C follows both sides of a slope for the visible field, slow and pull',()=>{
  for(const [ground,x,z,dx,dz] of [
    [bankGround,14,7.6,3,0], [bankGround,-14,7.6,3,0],
    [templeLayout().ground,2,-16,0,2.8]
  ]) {
    const {a,b,c,k,s,step}=setup('Bruma',[],{ground});
    const stand=(p,x,z)=>Object.assign(p,{x,z,ground:ground(x,z)});
    stand(a,x,z);
    k.C=1;assert(s.cast(a,'C',Math.PI,-.58));
    const o=s.owned(a,'pressure');
    for(let i=0;i<240 && o.flying;i++) step(1);
    assert(!o.flying);
    const g=createDevice(o,ground);
    g.userData.animate(0,a);g.updateMatrixWorld();
    const mesh=g.children[0],geo=mesh.geometry,point=new Vector3();
    assert(geo.drawRange.count>1000);
    for(let i=0;i<geo.drawRange.count;i+=13){
      point.fromBufferAttribute(geo.attributes.position,geo.index.getX(i)).applyMatrix4(mesh.matrixWorld);
      const lift=point.y-ground(point.x,point.z);
      assert(lift>.04 && lift<.05);
      if(dz) assert(point.x>=1 && point.x<=8);
    }
    stand(b,o.x-dx,o.z-dz);stand(c,o.x+dx,o.z+dz);
    step(95);
    assert(b.kit.pressure && c.kit.pressure && !o.pulled);
    step(1);
    for(const p of [b,c]) {
      near(Math.hypot(p.x-o.x,p.z-o.z),Math.hypot(dx,dz)-.65*metre);
      near(p.kit.chill,2);
    }
    g.userData.dispose();
  }
});

test('Bruma C lands on cover and stops at its edge even on a low step',()=>{
  const {a,b,c,k,s,step,arena,boxes}=setup('Bruma',[[0,-5,4,8,.4,'perch']]);
  Object.assign(a,{ground:.4,z:-2});
  k.C=1;assert(s.cast(a,'C',0,-.7));
  const o=s.owned(a,'pressure');
  for(let i=0;i<240 && o.flying;i++) step(1);
  assert.equal(o.support,boxes[0]);
  const g=createDevice(o,arena.ground);
  g.userData.animate(0,a);g.updateMatrixWorld();
  const mesh=g.children[0],geo=mesh.geometry,point=new Vector3();
  assert(geo.drawRange.count>1000);
  for(let i=0;i<geo.drawRange.count;i+=7) {
    point.fromBufferAttribute(geo.attributes.position,geo.index.getX(i)).applyMatrix4(mesh.matrixWorld);
    assert(point.y>.4 && point.y<.45);
    assert(Math.abs(point.x)<=2.00001 && Math.abs(point.z+5)<=4.00001);
  }
  Object.assign(b,{x:1,z:o.z,ground:.4});
  Object.assign(c,{x:2.5,z:o.z,ground:0});
  step(1);
  assert(b.kit.pressure && !c.kit.pressure);
  step(95);
  assert(b.kit.chill && !c.kit.chill);
  near(c.x,2.5);
  g.userData.dispose();
});

function remoteCase(hero) {
  const scout=hero==='Scout';
  const game=setup(hero,scout?[]:[[0,-6,5,.2,4,'wall']]);
  const {a,k,s}=game;
  k.C=1;
  assert(s.cast(a,scout?'C':'E',0,0));
  const d=s.owned(a,scout?'drone':'camera');
  if(scout) s.drive(d,.5,0,-1);
  a.remote=d;
  a.x=10;
  return {...game,d};
}

for(const hero of ['Scout','Miro']) {
  test(hero+' feed checks flash direction at the lens, keeps separate timers and clears on exit',()=>{
    const {a,b,d,k,s,step}=remoteCase(hero);
    const lens=new PerspectiveCamera();
    remoteView(d,lens);
    near(lens.position.y,lensY(d));
    const dir=lens.getWorldDirection(new Vector3());
    const flash=sign=>s.burst({kind:'prism',owner:b,...lens.position.clone().addScaledVector(dir,sign)});
    flash(-1);assert(!d.kit.flash);
    flash(1);assert.equal(d.kit.flash,2.25);assert(!k.flash);
    near(viewKit(a).flash,2.25);
    a.remote=null;step(60);
    assert(!viewKit(a).flash);near(d.kit.flash,1.75);
    k.flash=.25;a.remote=d;near(viewKit(a).flash,1.75);near(k.flash,.25);
    step(210);assert(!viewKit(a).flash);
    s.hitObject(d,100,1-d.owner.team);assert(!a.remote);
  });
  test(hero+' feed takes mist independently of the pilot, then restores sight and hearing',()=>{
    const {a,b,d,s,step}=remoteCase(hero);
    b.x=-3;b.z=d.z;b.hero='Bruma';b.kit.Q=1;
    assert(s.cast(b,'Q',-Math.PI/2,hero==='Scout'?-.38:0));
    step(24);
    assert(d.kit.mistSight && d.kit.deaf && limitedSight(a));
    assert(viewKit(a).deaf && !a.kit.nearsight && !a.kit.deaf);
    const origin=new Vector3(d.x,lensY(d),d.z),far=origin.clone().add(new Vector3(0,0,15));
    assert(s.blocked(origin,far,a));a.remote=null;
    assert(!limitedSight(a) && !viewKit(a).deaf);
    a.remote=d;step(300);
    assert(!limitedSight(a) && !viewKit(a).deaf);
  });
  test(hero+' feed takes stun and hearing loss from Speare while its pilot is outside the wave',()=>{
    const {a,b,d,s,step}=remoteCase(hero);
    b.hero='Speare';b.kit.X=8;b.x=0;b.z=1;
    assert(s.cast(b,'X',0,0));step(240);
    near(d.kit.stun,4.25);near(viewKit(a).deaf,4.25);
    assert(!a.kit.deaf && !a.kit.stun);
    if(hero==='Scout') {
      const z=d.z;s.drive(d,.2,0,-1);near(z-d.z,.8);
    }
    step(510);assert(!d.kit.stun && !d.kit.deaf);
  });
}

test('Pressure pulls and slows the drone, updates its hitbox and leaves the wall camera mounted',()=>{
  for(const hero of ['Scout','Miro']) {
    const {b,d,s,step}=remoteCase(hero);
    const x=d.x;
    s.objects.add({kind:'pressure',x:x+1,y:.08,z:d.z,radius:3.6*metre,age:0,owner:b});
    step(96);
    if(hero==='Miro') {near(d.x,x);assert(!d.kit.chill);continue;}
    near(d.x,x+.65*metre);near(d.box.getCenter(new Vector3()).x,d.x);
    const z=d.z;s.drive(d,.2,0,-1);near(z-d.z,.8);
    step(240);assert(!d.kit.chill);
  }
});

test('Speare Q stuns a teammate inside the blast with no knockback',()=>{
  const {s,a,c}=setup('Speare');
  c.x=0;c.z=-6;
  s.burst({kind:'shockorb',x:0,y:.1,z:-6,radius:4.25*metre,owner:a});
  assert.equal(c.kit.stun,2.25);
  assert(!a.kit.stun && !c.kit.push);
});

test('Every thrown skill leaves at eye height and follows the raised crosshair, including short throws',()=>{
  for(const [hero,key] of [...throws,['Coda','C']]) for(const pitch of [.45,.9,1.25]) for(const short of [false,true]) {
    const {a,k,s,step}=setup(hero);
    k[key]=key==='X'?8:1;
    a.duck=short?1:0;
    const eye=1.63-.44*a.duck,yaw=.78;
    assert(s.cast(a,key,yaw,pitch,false,null,short),hero+key);
    const [o]=s.objects;
    near(o.y,eye);
    step(1);
    near(Math.atan2(-o.x,-o.z),yaw,.001);
    const angle=Math.atan2(o.y-eye,Math.hypot(o.x,o.z));
    assert(angle>=pitch-.012 && angle<=pitch+.065,hero+key+' '+angle+' vs '+pitch);
  }
});

test('Cocoon beam stays on the release socket and the aim line after a turn, even inside a rotated set',()=>{
  const {a,b,k,s,step}=setup('Suture');
  Object.assign(b,{x:0,z:-7});k.X=8;
  assert(s.cast(a,'X',0,0));
  const o=s.owned(a,'cocoon'),g=createDevice(o);
  const stage=new Group();
  stage.rotation.x=.11;stage.position.y=-1.63;stage.add(g);
  const socket=new Vector3(.24,1.42,-.65),origin=socket.clone();
  const [bolt,cell,trail,wave,flare]=g.children;
  for(let i=0;i<36;i++) {
    g.userData.animate(tick,a,null,()=>socket);
    stage.updateMatrixWorld(true);
    near(trail.position.distanceTo(origin),0);
    near(trail.localToWorld(new Vector3(0,0,1)).distanceTo(bolt.getWorldPosition(new Vector3())),0);
    near(bolt.position.clone().sub(origin).cross(o.aim.clone().sub(origin)).length(),0);
    assert(!wave.visible && !flare.visible && !cell.visible);
    socket.x+=.11;step(1);
  }
  step(5);
  g.userData.animate(tick,a);
  assert(cell.visible && wave.visible);
  g.userData.animate(tick,b);assert(!cell.visible && !wave.visible);
  g.userData.dispose();
});

test('A target can step out of the line after release and another enemy can intercept it',()=>{
  const {a,b,c,s,k,step}=setup('Suture');
  Object.assign(b,{x:0,z:-6});Object.assign(c,{x:2,z:-9,team:b.team});
  k.X=8;assert(s.cast(a,'X',0,0));
  step(17);b.x=2;c.x=0;step(42);
  const shell=s.owned(a,'cocoon');
  assert.equal(shell.target,c);
  assert(!b.kit.cocoon && c.kit.cocoon);
  s.onDeath(c);assert(!c.kit.cocoon && !s.objects.has(shell));
});
