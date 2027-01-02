import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {scenario,stages,types} from '../src/modes/campaign/scenario-rules.js';
import {attacks} from '../src/modes/campaign/scenario-stages.js';
import {spit,advanceAcid,inAcid,travelTime} from '../src/modes/campaign/infected-acid.js';
import {acidFootprint} from '../src/modes/campaign/acid-footprint.js';
import {createArena} from '../src/maps/arena.js';
import {synthesize} from '../src/audio/weapon-audio.js';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
const {infectedMotion,sampleStrike}=await import('../src/modes/campaign/infected-motion.js');
const {infectedEffects}=await import('../src/modes/campaign/infected-effects.js');
const {GLTFLoader}=await import('../vendor/GLTFLoader.js');
hooks.deregister();

function trial(hero='Bastion'){
  const s=scenario(hero,()=>{},()=>.41,null,stages[3],'normal',true);
  s.start();return s;
}
const launch=(s,z=-5)=>spit({x:0,z,yaw:0,height:0},s.me);
const ignore=()=>{};
test('Moving into a spit catches it at the near side of the body, without earlier or extra damage',()=>{
  const s=trial(),a=launch(s);
  let hp=100,count=0;
  const step=dt=>advanceAcid(s,a,dt,(kind)=>{assert.equal(kind,'acidImpact');count++;},(p,n)=>{if(p===s.me)hp-=n;});
  step(.17);s.me.z=1;step(.59);
  assert(a.contact.body);assert(Math.abs(a.point.z-.63)<.01);
  assert.equal(count,1);assert.equal(hp,100);
  step(.025);assert.equal(hp,91);
  assert(!s.skills.intercept(a));
  assert(!step(2.5));assert.equal(count,1);assert.equal(hp,55);
});
test('A Bastion wall built after release blocks acid and clips its puddle, including on a long frame',()=>{
  for(const dt of [1/120,.1,.77]){
    const s=trial(),a=launch(s);
    advanceAcid(s,a,.16,ignore,ignore);
    assert(s.skills.cast(s.me,'C',0,-.77,false));
    let damage=0;
    while(a.age<.85)advanceAcid(s,a,dt,ignore,(p,n)=>{if(p===s.me)damage+=n;});
    assert(!a.contact.body&&a.contact.normal.z<-.99);
    assert(Math.abs(a.point.z-2.149)<.005);
    assert.equal(damage,0);
    assert(inAcid(s.arena,a,{x:0,z:1.35}));assert(!inAcid(s.arena,a,{x:0,z:3}));
    s.skills.clear();assert(inAcid(s.arena,a,{x:0,z:3}));
    assert(advanceAcid(s,a,.02,ignore,ignore));
    assert(a.contact.detached&&!a.contact.box);
  }
});
test('Intercepted spit leaves no damage, contacts or live particles after a wave reset',()=>{
  const s=trial('Warden'),a=launch(s,-7);
  assert(s.skills.cast(s.me,'Q',0,-.96));
  for(let i=0;i<50;i++)s.skills.advance(1/60);
  assert(s.skills.cast(s.me,'Q',0,0));
  const scene=new T.Scene(),fx=infectedEffects(scene,s);
  const events=[];
  const alive=advanceAcid(s,a,.85,(k,p)=>{events.push(k);fx.receive(k,p);},()=>assert.fail('blocked acid dealt damage'));
  assert(!alive);assert.deepEqual(events,['acidBlocked']);assert(!a.contact);
  fx.update(.016,new Map());
  assert(scene.getObjectByName('Venom droplets').count>0);
  fx.receive('end');
  scene.traverse(o=>{if(o.isInstancedMesh)assert.equal(o.count,0);});
  const impact=synthesize('acidImpact');
  assert(impact.every(Number.isFinite)&&impact.some(n=>Math.abs(n)>.1));
});
test('Acid on the UV pylon stays on the contact face and the footprint stops at cover',()=>{
  const s=trial(),a=spit({x:-3.21,z:-8.39,yaw:-Math.PI/2,height:0},{x:-11,z:-8.39});
  const scene=new T.Scene(),fx=infectedEffects(scene,s);
  advanceAcid(s,a,travelTime+.2,fx.receive,ignore);
  assert(Math.abs(a.point.x+6.8)<.001&&a.point.y>1);
  assert(a.x>a.point.x);assert.equal(a.y,0);
  const live=new Map();s.pools.push(a);fx.update(.02,live);
  const mesh=scene.getObjectByName('Infected footprint');
  assert(mesh.visible);
  const position=mesh.geometry.attributes.position;
  const index=mesh.geometry.index;
  for(let j=0;j<mesh.geometry.drawRange.count;j++){
    const i=index.getX(j);
    const x=position.getX(i)+a.x,z=position.getZ(i)+a.z;
    assert(Math.hypot(x-a.x,z-a.z)<=a.r+.001);
    // Contact vertices now lie exactly on the obstacle boundary.
    assert(x>=-6.80001||z>=-7.80001||z<=-11.39999);
  }
  assert(Math.abs(coverage(mesh,a.r)-.676)<.001);
  const around={x:-7.5,z:-7.35};
  assert(!s.arena.open(a,around));
  assert(inAcid(s.arena,a,around));
  assert(!inAcid(s.arena,a,{x:-7.5,z:-8.4}));
  assert(!inAcid(s.arena,a,{x:-7.5,z:-5.5}));
  Object.assign(s.me,around);
  let damage=0;
  advanceAcid(s,a,.5,ignore,(p,n)=>{if(p===s.me)damage+=n;});
  assert.equal(damage,9);
  s.pools.length=0;s.time+=3;fx.update(3,live);
  assert(!mesh.visible);
});
// Count the triangles actually submitted to the GPU, including any overlap.
function coverage(mesh,r){
  const {index,attributes:{position:v},drawRange}=mesh.geometry;
  let area=0;
  for(let i=0;i<drawRange.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    area+=Math.abs((v.getX(b)-v.getX(a))*(v.getZ(c)-v.getZ(a))-
      (v.getX(c)-v.getX(a))*(v.getZ(b)-v.getZ(a)))/2;
  }
  return area/(Math.PI*r*r);
}

test('Acid warning and live spill both cover three quarters at a pylon corner, splatter stays on the face',()=>{
  const s=trial(),scene=new T.Scene(),fx=infectedEffects(scene,s);
  const a=spit({x:-3.21,z:-7.806,yaw:-Math.PI/2,height:0},{x:-10,z:-7.806});
  s.pools.push(a);
  for(const step of [.6,.4]){
    advanceAcid(s,a,step,fx.receive,ignore);
    fx.update(.016,new Map());
    const [pool,stain]=scene.getObjectsByProperty('name','Infected footprint').filter(o=>o.visible);
    assert(Math.abs(coverage(pool,a.r)-.75)<.001);
    assert(Math.abs(coverage(stain,.56)-.5)<.003);
    const {index,attributes,drawRange}=stain.geometry;
    for(let i=0;i<drawRange.count;i++){
      const v=new T.Vector3().fromBufferAttribute(attributes.position,index.getX(i));
      stain.localToWorld(v);
      assert(v.z<=-7.79999&&v.z>=-11.40001&&v.y>=0);
    }
  }
});

test('A continuous wall separates spills, finite ends admit flow, and rotated panels refresh the mesh',()=>{
  const s=trial(),scene=new T.Scene(),fx=infectedEffects(scene,s);
  const a={x:0,z:0,y:0,r:2.5,point:new T.Vector3(),contact:{at:0,body:true},age:1};
  const arena=s.arena=createArena({bounds:[10,10],walls:[]});
  s.pools.push(a);
  const testShape=(walls,ratio)=>{
    arena.setWalls(walls);
    fx.update(.01,new Map());
    assert(Math.abs(coverage(scene.getObjectByName('Infected footprint'),a.r)-ratio)<.001);
  };
  const flat=[0,-.1,8,.2,3];
  testShape([flat],.5);
  assert(!inAcid(arena,a,{x:0,z:-1},.55));
  testShape([flat,[-.1,0,.2,8,3]],.25);
  const t=Math.PI/4;
  testShape([[-.1*Math.sin(t),-.1*Math.cos(t),8,.2,3,'fortification',0,t]],.5);
  assert(!inAcid(arena,a,{x:-1,z:0}));
  assert(inAcid(arena,a,{x:1,z:0}));
  arena.setWalls([[0,-.1,1,.2,3]]);
  assert(inAcid(arena,a,{x:0,z:-1}));
  assert(!inAcid(arena,a,{x:0,z:-.1}));
  testShape([],1);
  assert(inAcid(arena,a,{x:-1,z:0}));
  a.y=1.5;a.support=new T.Box3(new T.Vector3(-1,0,-1),new T.Vector3(1,1.5,1));
  assert(inAcid(arena,a,{x:.9,z:.9,ground:1.5}));
  assert(!inAcid(arena,a,{x:1.1,z:.9,ground:1.5}));
  assert(!inAcid(arena,a,{x:.9,z:.9,ground:0}));
  assert.equal(acidFootprint(arena,a).length,1);
});

test('Simultaneous blasts use finite bounded instances and keep the last wave out of the next one',()=>{
  const s=trial(),scene=new T.Scene(),view=infectedEffects(scene,s);
  for(let j=0;j<24;j++)view.receive('rupture',{x:0,z:0,yaw:j,action:{name:'Rupture'}});
  view.update(.08,new Map());
  scene.traverse(o=>{
    if(!o.isInstancedMesh)return;
    assert(o.count<=o.instanceMatrix.count);
    assert(o.instanceMatrix.array.every(Number.isFinite));
  });
  view.receive('travel');
  scene.traverse(o=>{if(o.isInstancedMesh)assert.equal(o.count,0);});
});
test('Per-limb hit reactions preserve the attack, planted foot and skinned death pose on all infected',async t=>{
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  t.after(()=>{delete globalThis.self;delete globalThis.createImageBitmap;});
  const loader=new GLTFLoader(),game=trial(),point=new T.Vector3();
  for(const [type,info] of Object.entries(types)){
    const file=readFileSync(new URL('../assets/models/outbreak/'+(info.model||type)+'.glb',import.meta.url));
    const asset=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
    const root=asset.scene,nodes={},meshes=[];
    if(type==='alpha')root.scale.multiplyScalar(1.39);
    root.traverse(o=>{if(o.isBone)nodes[o.name]=o;if(o.isSkinnedMesh)meshes.push(o);});
    const rig=infectedMotion(root,nodes,asset,type,game);
    const z={type,hp:1,id:4,kit:{},life:0,height:0,yaw:0,x:0,z:0};
    const pose=dt=>{game.time+=dt;z.life+=dt;rig.pose(z,dt);};
    function feet(){
      let y=Infinity;
      for(const m of meshes)for(let i=0;i<m.geometry.attributes.position.count;i+=12){
        m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld);
        y=Math.min(y,point.y);
      }
      return y;
    }
    rig.reset(z);
    for(let i=0;i<50;i++){
      z.z+=(i<18?.37:1)*info.speed/60;
      pose(1/60);
    }
    for(let i=0;i<32;i++)pose(1/60);
    for(const side of [-1,1]){
      z.wound={zone:'legs',side,at:game.time,force:1};
      pose(.056);
      const left=nodes.L_Foot.getWorldPosition(point).y;
      const right=nodes.R_Foot.getWorldPosition(point).y;
      assert((left-right)*side>.012,type+' recoils with correct leg');
      assert(Math.abs(feet())<.04,type+' supporting foot');
      pose(.43);
    }
    for(const clip of asset.animations.filter(c=>attacks[c.name]||c.name.startsWith('Attack'))){
      const contact=asset.parser.json.animations.find(o=>o.name===clip.name).extras.actionTime;
      const action=z.action={name:clip.name,age:0,duration:clip.duration,impact:contact};
      for(const zone of ['head','body']){
        z.wound={zone,side:1,at:game.time,force:.9};
        action.age=contact;
        pose(.072);
        assert.equal(z.action,action);assert.equal(action.age,contact);
        assert(Math.abs(sampleStrike(action,clip,contact)-contact)<.001);
        for(const bone of Object.values(nodes)){
          assert(bone.matrixWorld.elements.every(Number.isFinite),type+' '+clip.name);
          assert(Math.abs(bone.quaternion.length()-1)<.001);
        }
      }
      z.action=null;pose(.23);
    }
    z.hp=0;z.dead=1.8;z.wound={zone:'legs',side:-1,at:game.time,force:1};
    for(let i=0;i<45;i++){z.dead-=1/30;pose(1/30);}
    assert(Math.abs(feet())<.06,type+' rests on deck');
    assert(nodes.Head.getWorldPosition(point).y<.92);
    z.hp=1;delete z.wound;rig.reset(z);
    assert(nodes.Head.getWorldPosition(point).y>1);
  }
});

test('Landing pulse shows its three-metre footprint and raised streaks, plays a finite cue and fades',()=>{
  const s=trial(),scene=new T.Scene(),fx=infectedEffects(scene,s);
  fx.receive('landingPulse',{x:0,z:0,r:3});
  s.time+=.15;fx.update(.15,new Map());
  const ring=scene.getObjectByName('Infected footprint'),streaks=scene.getObjectByName('Strike trails');
  assert(ring.visible&&streaks.count>0);
  assert.equal(ring.material.uniforms.radius.value,3);
  assert.equal(ring.material.uniforms.tint.value.getHex(),0x6debd9);
  s.time+=.6;fx.update(.6,new Map());
  assert(!ring.visible);assert.equal(streaks.count,0);
  const samples=synthesize('landingPulse');
  assert(samples.every(Number.isFinite)&&samples.some(n=>Math.abs(n)>.1));
});
