import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from '../vendor/three.module.min.js';
import {createArena} from '../arena.js';
import {startKit,pointFor,purchaseSkill} from '../agents.js';
import {createSkills,metre,kindOf,throwRanges} from '../skills.js';
import {interference} from '../speare.js';
import {bankCeiling,bankGround} from '../bank-layout.js';
import {templeLayout} from '../temple-layout.js';
import {wallBox} from '../wall-box.js';
import {createDevice} from '../skill-view.js';

const tick=1/120,near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,a+' ≠ '+b);
function setup(hero,walls=[],options={}) {
  const layout={bounds:[40,40],spawns:[],walls,...options},arena=createArena(layout);
  const roster=[hero,'Miro','Scout'].map((hero,i)=>{
    const p={hero,x:i*12,z:0,height:0,ground:0,rise:0,hp:100,team:i===1?1:0,duck:0,cash:800};
    startKit(p,true,true);
    return p;
  });
  const [a,b,c]=roster,sounds=[],damage=[];
  const boxes=arena.boxes.map(w=>new Box3(new Vector3(w.left,w.base,w.near),new Vector3(w.right,w.height,w.far)));
  const s=createSkills({roster,layout,arena,walls:boxes,fx(){},sound:name=>sounds.push(name),alert(){},damage:p=>damage.push(p)});
  const step=n=>{for(let i=0;i<n;i++) s.tick(tick,false);};
  return {a,b,c,k:a.kit,s,boxes,arena,step,sounds,damage};
}
const throws=[['Vitra','C'],['Speare','Q'],['Speare','C'],['Myth','C'],['Miro','C'],['Scout','Q'],['Scout','E'],['Dune','C'],['Dune','E']];
const bouncing=['shockorb','scrambler','flash'],sticky=['prism','satchel','sandorb'];
test('Every throwable respects angled thin panels, for short and long throws at 30, 60 and 144 Hz',()=>{
  assert.deepEqual(throws.map(([hero,key])=>kindOf({hero},key)).sort(),Object.keys(throwRanges).sort());
  for(const [hero,key] of throws) for(const short of [false,true]) {
    let baseline;
    for(const fps of [30,60,144]) {
      const {a,k,s,boxes}=setup(hero);
      const panel=wallBox({x:0,z:-2,y:0,w:12,h:4,d:.035,yaw:.4});
      boxes.push(panel);
      k[key]=1;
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
    k[key]=1;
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
  assert.equal(o.kind,'staticField');near(o.radius,3.75*metre);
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
  Object.assign(b,{x:4.5*metre,z:-20*metre});
  Object.assign(c,{x:-4.5*metre,z:-8});
  a.lookYaw=Math.PI;a.x=4.51*metre;a.z=-6;
  step(239);assert(!b.kit.deaf && !c.kit.stun);
  step(1);assert(!k.stun);
  for(const p of [b,c]) {near(p.kit.stun,4.25);near(p.kit.deaf,4.25);}
  step(510);assert(!b.kit.stun && !c.kit.deaf);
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
  const {sphericalBlast}=await import('../blast-view.js');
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
