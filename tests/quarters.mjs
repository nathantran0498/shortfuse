import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3,Group,PerspectiveCamera} from '../vendor/three.module.min.js';
import {doorways} from '../src/bots/defense.js';
import {runSpeed} from '../src/core/movement.js';
import {createArena} from '../src/maps/arena.js';
import {hangFabrics} from '../src/maps/quarters-fabric.js';
import {growTrees} from '../src/maps/quarters-trees.js';
import {quartersLayout,worldPoint,landing,stairs,streetTrees} from '../src/maps/quarters-layout.js';
import {startKit} from '../src/agents/agents.js';
import {createSkills} from '../src/agents/skills.js';
import {Objective} from '../src/modes/pvp/objective.js';
import {gates} from '../src/modes/pvp/rounds.js';

const layout=quartersLayout(),arena=createArena(layout);
const pt=([x,z])=>({x,z});
const uv=(u,v)=>pt(worldPoint([u,v]));
test('QUARTERS | both teams can reach both sites, choose each entry and set up at their gate',()=>{
  const r=layout.routes;
  for(const route of [r.A,r.B,r.short.A,r.short.B,...[r.links.A,r.links.B,r.rear.A,r.rear.B].map(path=>r.mid.concat(path))]){
    const points=route.map(pt);
    for(const [i,p] of points.entries()){
      assert(arena.clear(p.x,p.z));
      if(i) assert(arena.open(points[i-1],p,.33));
    }
  }
  for(let team=0;team<=1;team++)for(let slot=0;slot<5;slot++){
    const p=arena.spawn(team,slot);
    assert(arena.clear(p.x,p.z));
    for(const site of layout.sites)assert(arena.next(p,site));
  }
  arena.setGates(gates);
  try{
    for(const [x,z] of r.posts)assert(arena.next(arena.spawn(0,1),{x,z}));
    for(const x of [21,1,-20.7])assert(arena.next(arena.spawn(1,0),{x,z:-24}));
    assert(!arena.next(arena.spawn(1,0),layout.sites[0]));
  }finally{arena.setGates(null);}
});
test('QUARTERS | no view through Mid at barrier drop, even above low cover',()=>{
  const front=(team)=>{
    const positions=[];
    for(let x=-21;x<=21;x+=.1){
      const z=gates[team]+(team?-.34:.34);
      if(arena.clear(x,z))positions.push({x,z});
    }
    return positions;
  };
  const defenders=front(0),attackers=front(1);
  assert(defenders.length && attackers.length);
  for(const a of attackers)for(const d of defenders)
    assert(!arena.open(a,d,0,3.5,3.5),`Early sightline from ${a.x} to ${d.x}`);
});

test('QUARTERS | both bends at Phố Trà give 2.5–3 s to first contact at a run',()=>{
  const hz=120;
  function runner(path,speed){
    const p={...path[0],height:0,ground:0};
    let i=1;
    return ()=>{
      let step=speed/hz;
      while(step>0 && i<path.length){
        const dx=path[i].x-p.x,dz=path[i].z-p.z,length=Math.hypot(dx,dz);
        const k=Math.min(1,step/length);
        arena.move(p,dx*k,dz*k);
        step-=length;
        if(k===1)i++;
      }
      return p;
    };
  }
  for(const side of [-1,1])for(const id of ['knife','usp','ak']){
    const lane=(u,v)=>uv(34+side*u,v);
    const speed=runSpeed({guns:{1:{id}},motion:{slot:1}});
    const defend=runner([lane(-4.46,42-gates[0]-.34),lane(-4.46,34.5),lane(-3.67,40.98),
      lane(-1.24,44.27),lane(-1.24,50.8)],speed);
    const attack=runner([lane(1.2,42-gates[1]+.34),lane(1.2,59.41),lane(8.1,56.98),
      lane(8.69,51.65),lane(.35,51.25)],speed);
    let contact=Infinity;
    for(let tick=1;tick<=3*hz;tick++){
      const a=attack(),d=defend();
      if(tick<2.5*hz)for(const offset of [-.33,.33]){
        assert(!arena.open(a,{x:d.x+offset,z:d.z},0,1.63,1.48));
        assert(!arena.open(d,{x:a.x+offset,z:a.z},0,1.63,1.48));
      }
      if(arena.open(a,d,0,1.63,1.63)){contact=tick/hz;break;}
    }
    assert(contact>=2.5 && contact<=3,`Side ${side}, ${id} saw opponent at ${contact}s`);
  }
});
test('QUARTERS | bomb pickup, placement, defuse and detonation at A and B',()=>{
  for(const site of layout.sites)for(const defuse of [true,false]){
    const b=new Objective(layout,arena),p={hp:100,team:1,...pt(layout.bomb)};
    assert.equal(b.pickup([p]),p);
    Object.assign(p,site);assert.equal(b.hold(p,4),'planted');
    if(defuse){
      assert.equal(b.hold({...site,hp:100,team:0},7),'defused');
      assert.equal(b.winner,0);
    }else{b.advance(41,[p],20,true);assert.equal(b.winner,1);}
  }
});
test('QUARTERS | no cross-lane sight through roofs or masonry from Main, even when boosted',()=>{
  function samples(u,v,right,end){
    const points=[];
    for(;u<right;u++)for(let j=v;j<end;j++){
      const p=uv(u+.5,j+.5);
      if(arena.clear(p.x,p.z))points.push(p);
    }
    return points;
  }
  const mid=samples(24,31,44,47),A=samples(1,15,19,29),B=samples(47,14,66,30);
  for(const [from,to] of [[samples(3,34,14,60),[...mid,...B]],[samples(52,34,66,60),[...mid,...A]],[A,B]])
    for(const p of from)for(const q of to)assert(!arena.open(p,q,0,8.15,8.15));
});
test('QUARTERS | Warden can mount the underside, throws pass through A and the light well, never the B glass',()=>{
  const w={hero:'Warden',team:0,hp:100,x:6.8,z:15.1,duck:0,height:0,ground:0,group:{rotation:{y:0}}};
  startKit(w,true,true);Object.assign(w.kit,{Q:1,wait:0});
  const walls=arena.boxes.map(b=>new Box3(new Vector3(b.left,0,b.near),new Vector3(b.right,b.height,b.far)));
  const s=createSkills({layout,arena,roster:[w],walls,damage(){},fx(){},sound(){},alert(){}});
  const ray=(x,z,above=false)=>s.wallHit(new Vector3(x,above?11:1.62,z),new Vector3(0,above?-1:1,0),12);
  for(const [x,z] of [[22.5,21],[9.9,15.4]])assert(!ray(x,z));
  for(const [x,z] of [[w.x,w.z],[-11.2,15.5],[-22.65,19],[-21.35,21.5],[7.24,8.47],[-6.97,8.47]]){
    assert(ray(x,z).ceiling);assert(ray(x,z,true).horizontal);
  }
  assert(s.preview(w,'interceptor',0,Math.PI/2,true).valid);
  assert(s.cast(w,'Q',0,Math.PI/2,true));assert(s.owned(w,'interceptor'));
});
test('QUARTERS | both stairways rise continuously onto the platform',()=>{
  for(const [a,b] of stairs){
    const p={x:34-(a+b)/2,z:24.35,height:0,ground:0};
    for(let i=0;i<18;i++){
      const before=p.ground;
      arena.move(p,0,.1);assert(p.ground>=before && p.ground-before<.06);
    }
    assert.equal(p.ground,landing);
  }
});
test('QUARTERS | open spans are clear at eye level and close overhead at the stone soffit',()=>{
  for(const x of [-10.63,-6.4,7.2]){
    assert(arena.open({x,z:7.1},{x,z:9.2},.33));
    assert(arena.ceiling(x,8.42)>3&&arena.ceiling(x,8.42)<6);
    assert.equal(arena.ceiling(x,7.1),Infinity);
  }
  assert(!arena.open({x:0,z:6},{x:0,z:8.5},.33));
});
test('QUARTERS | the raised end glass stops high utility, leaving the gallery underneath clear',()=>{
  const w={hero:'Warden',team:0,hp:100,x:-19,z:25,duck:0,height:0,ground:0,group:{rotation:{y:0}}};
  startKit(w,true,true);
  const walls=arena.boxes.map(b=>new Box3(new Vector3(b.left,0,b.near),new Vector3(b.right,b.height,b.far)));
  const s=createSkills({layout,arena,roster:[w],walls,damage(){},fx(){},sound(){},alert(){}});
  const ray=y=>s.wallHit(new Vector3(w.x,y,w.z),new Vector3(0,0,1),3);
  assert(ray(5.27));
  assert(!ray(2.73));
});

test('QUARTERS | roots meet the pavement, solid trunks occupy open plots and leaves clear buildings',()=>{
  const walls=layout.walls.filter(w=>w[5]==='wall').concat(layout.canopies);
  const bases=[],tips=[],ignore=()=>{};
  growTrees(layout,{
    wood:{quad(...pts){bases.push(pts[0]);}},limbs:{quad:ignore},
    leaves:{quad(...pts){tips.push(...pts.slice(0,4));}},
    stone:ignore,pole:ignore,shadow:ignore
  });
  assert(tips.length);
  for(const [x,z] of streetTrees){
    assert(!arena.clear(x,z));
    assert(bases.some(([a,h,b])=>h<=layout.ground(x,z)&&Math.hypot(a-x,b-z)<.35));
    for(const [a,b,w,d] of walls)assert(Math.abs(x-a)>w*.5+.50||Math.abs(z-b)>d*.5+.50);
  }
  for(const [x,,z] of tips)for(const [a,b,w,d] of walls)
    assert(Math.abs(x-a)>w*.5+.7||Math.abs(z-b)>d*.5+.7);
});

test('QUARTERS | silks and awnings stay anchored while free hems catch the wind',()=>{
  const scene=new Group(),ignore=()=>{};
  const animate=hangFabrics(scene,{loom:null,'loom-n':null,canvas:null},{cord:ignore,detail:ignore,pole:ignore});
  const [silk,awning]=scene.children.map(m=>m.geometry.attributes.position);
  const initial=silk.array.slice(),fixed=awning.array.slice();
  let swing=0,flutter=0;
  for(let frame=1;frame<=48;frame++){
    animate(frame*.41);
    for(let i=0;i<silk.count;i++){
      const x=silk.getX(i),y=silk.getY(i),z=silk.getZ(i);
      assert(y>3.3&&x>28.46&&x<31.48&&z>15.6&&z<25.93);
      if(scene.children[0].geometry.attributes.uv.getY(i)===0){
        assert.equal(x,initial[i*3]);assert.equal(y,initial[i*3+1]);assert.equal(z,initial[i*3+2]);
      }
      if(y<5)swing=Math.max(swing,Math.abs(x-initial[i*3]));
    }
    for(let i=0;i<awning.count;i++){
      const x=awning.getX(i),y=awning.getY(i),z=awning.getZ(i);
      assert(y>2.11&&(z>8||x> -7.85));
      if(z>-.73&&z<0)assert.equal(y,fixed[i*3+1]);
      flutter=Math.max(flutter,Math.abs(z-fixed[i*3+2]));
    }
  }
  assert(swing>.5&&flutter>.06);
  // Returning to the courtyard after culling should match uninterrupted motion.
  const camera=new PerspectiveCamera(70,16/9,.03,175);
  camera.position.set(23.25,1.63,18.26);camera.lookAt(31,5,21);
  assert(animate(2,camera));
  const snapshot=silk.array.slice();
  camera.position.set(-13,1.63,18.26);camera.lookAt(31,5,21);
  assert(animate(2.01,camera));
  assert.deepEqual(silk.array,snapshot);
  assert(animate(2.08,camera));
  assert.notDeepEqual(silk.array,snapshot);
  animate(3);animate(2);
  assert.deepEqual(silk.array,snapshot);
  for(const pos of [[-3.65,-.65],[23.25,18.26]])assert(arena.clear(...pos));
});


test('QUARTERS | Short reinforcements cover the gate and the plant zone from separate angles',()=>{
  for(const door of doorways(layout).slice(2,4)){
    for(const post of door.support){
      assert(arena.clear(post.x,post.z));
      assert(arena.open(post,door.edge));
      assert(arena.open(post,door.site));
      assert(arena.next(arena.spawn(0,0),post));
    }
  }
});
