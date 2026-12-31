import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as T from '../vendor/three.module.min.js';
import {scenario,stages} from '../src/modes/campaign/scenario-rules.js';

const three=new URL('../vendor/three.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,ctx,next){return next(id==='three'?three:id,ctx);}});
const {actors}=await import('../src/modes/campaign/scenario-actors.js');
const {hunterSkin}=await import('../src/modes/campaign/scenario-hunter-view.js');
const {greenhouseView}=await import('../src/modes/campaign/greenhouse-view.js');
hooks.deregister();

function flowers(){
  const s=scenario('Warden',()=>{},()=>.43,null,stages[2]);
  s.wave=1;s.start();return s;
}
test('Fire intersects the illuminated cores, limited by cover, range and the UV clock',()=>{
  const s=flowers(),view=actors(new T.Scene(),{...s,bots:[]});
  const f=s.garden.flowers[2],center=new T.Vector3(f.x,f.y,f.z);
  const aim=origin=>new T.Ray(origin,center.clone().sub(origin).normalize());
  const shot=aim(new T.Vector3(9,1.63,2));
  assert(!view.trace(shot));s.uv.active=3;
  const hit=view.trace(shot);
  assert.equal(hit.bloom,f);
  assert(Math.abs(hit.d-shot.origin.distanceTo(center)+f.radius)<1e-6);
  assert(!view.trace(shot,hit.d-.01));assert(!view.trace(shot,10,true));
  assert(!view.trace(aim(new T.Vector3(0,1.63,4))));
  s.garden.shoot(hit.bloom,300,s.me);assert.equal(view.trace(shot).bloom,f);
  s.uv.active=0;assert(!view.trace(shot));
  s.uv.active=8;s.garden.shoot(f,800,s.me);assert(!view.trace(shot));
});

test('The mist, not the skinned body, renders outside the UV pulse even during Ambush',()=>{
  const root=new T.Group(),body=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
  root.add(body);
  const pose=hunterSkin(root,false),mist=root.getObjectByName('UV mist');
  const z={life:4,id:5,hp:1,kit:{reveal:6},action:{name:'Ambush'},type:'stalker',uvField:{active:0}};
  pose(z);assert(mist.visible&&!body.material.visible);
  z.uvField.active=6;pose(z);assert(!mist.visible&&body.material.visible);
  z.uvField.active=0;pose(z);assert(mist.visible&&!body.material.visible);
  z.hp=0;pose(z);assert(!mist.visible&&body.material.visible);
});

test('All three flower models open together, hide on expiry and pop individually',t=>{
  const c=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>c})};
  t.after(()=>{delete globalThis.document;});
  const s=flowers(),scene=new T.Scene();
  const draw=greenhouseView(scene,()=>new T.Sprite());
  const count=()=>{
    let n=0;
    scene.traverseVisible(o=>{if(o.geometry?.type==='IcosahedronGeometry'&&!o.material.wireframe)n++;});
    return n;
  };
  draw(30,s.garden,s.uv);assert.equal(count(),0);
  s.uv.active=8;draw(31,s.garden,s.uv);assert.equal(count(),3);
  s.time=31;s.garden.shoot(s.garden.flowers[0],800,s.me);
  draw(32,s.garden,s.uv);assert.equal(count(),2);
  s.uv.active=0;draw(39,s.garden,s.uv);assert.equal(count(),0);
  draw(40,null,null);assert.equal(count(),0);
});

test('UV objective collision follows the active wave and the live Bastion wall',()=>{
  for(const [stage,wave] of [[3,1],[3,2],[3,3],[3,4],[4,3]]){
    const s=scenario('Bastion',()=>{},()=>.43,null,stages[stage-1]);
    s.wave=s.cleared=wave-1;s.start();s.uv.active=6;
    const view=actors(new T.Scene(),{...s,bots:[]});
    const f=s.garden?.flowers[1]??s.nest.lock;
    const o=new T.Vector3(f.x,1.63,f.z+6);
    const ray=new T.Ray(o,new T.Vector3(f.x,f.y,f.z).sub(o).normalize());
    if(stage===3&&wave!==2){assert(!view.trace(ray));continue;}
    assert.equal(view.trace(ray).bloom,f);
    Object.assign(s.me,{x:o.x,z:o.z});
    assert(s.skills.cast(s.me,'C',0,-.8,false));
    assert(s.skills.wallHit(o,ray.direction,5.5));
    assert(!view.trace(ray));
    s.skills.clear();
    assert.equal(view.trace(ray).bloom,f);
  }
});
