import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from '../vendor/three.module.min.js';
import {projection,mapRadius,tacticalMap} from '../src/ui/tactical-map.js';
import {metre} from '../src/effects/sand.js';
import {bodyEffects} from '../src/effects/status-vfx.js';
import {faceMask} from '../src/effects/face-effects.js';
import {applyFlash,glare} from '../src/effects/flash.js';
import {viewKit} from '../src/effects/remote-effects.js';
import {knifeDamage,strikes} from '../src/agents/hand-motion.js';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7);
test('Knife uses victim orientation at impact, including side hits',()=>{
  for(const yaw of [0,.84,-1.2,Math.PI,Math.PI/2]) {
    const p={x:3,z:-4,lookYaw:yaw};
    const strike=(x,z)=>Object.values(strikes).map(s=>knifeDamage(s,{x:x+p.x,z:z+p.z},p));
    const x=Math.sin(yaw),z=Math.cos(yaw);
    assert.deepEqual(strike(-x,-z),[50,75]);
    assert.deepEqual(strike(z,-x),[50,75]);
    assert.deepEqual(strike(x,z),[75,150]);
  }
});

test('Tactical map rotates onto the same 21 m disk and inverts both absolute and locked cursors',t=>{
  globalThis.document={};
  t.after(()=>delete globalThis.document);
  for(const team of [0,1]) for(const lookYaw of [0,.66,-1.04,Math.PI,Math.PI/2]) {
    const p={x:6,z:10,lookYaw,team},map=projection(p);
    const ahead=map.screen({x:p.x-21*metre*Math.sin(lookYaw),z:p.z-21*metre*Math.cos(lookYaw)});
    near(ahead.x,0);near(ahead.y,-mapRadius);
    const pin={x:-2,z:6};
    const {x,y}=map.screen(pin);
    const {cursor}=tacticalMap({getContext:()=>({})},{bounds:[50,50]},p,[],null,null,null,{clientWidth:1600,clientHeight:860});
    for(const kind of ['coldSmoke','smoke','barrage']) for(const locked of [false,true]) {
      document.pointerLockElement=locked;
      const world=cursor({kind,x:0,y:0},x*.765,y*.765,{clientX:800+x*.765,clientY:387+y*.765});
      near(world.x,pin.x);near(world.z,pin.z);
    }
  }
});

function canvasMock(t) {
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},
    {get:(obj,key)=>obj[key]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
}
test('Body effects follow live and visible actors, reuse layers and respect cover and smoke',t=>{
  canvasMock(t);
  const world=new Group(),update=bodyEffects(world);
  const p={x:2,z:2,model:{scene:new Group()},hp:100,kit:{weak:4,slow:4,suppressed:4}};
  const pov={},camera={position:new Vector3(0,1.6,0)};
  let smoke=false,wall=false;
  const skills={blocked:()=>smoke,covered:()=>wall};
  const sample=(viewer=pov,buy=false)=>{
    update([p],viewer,camera,.1,skills,buy);
    return world.children.filter(x=>x.visible).map(x=>x.name);
  };
  const shown=sample();
  for(const key of ['weak','slow','suppressed']) {
    assert(shown.includes('Status-'+key));assert(shown.includes('Status-'+key+'-symbol'));
  }
  assert.deepEqual(sample(),shown);assert.equal(world.children.length,shown.length);
  wall=true;assert.deepEqual(sample(),[]);wall=false;
  smoke=true;assert.deepEqual(sample(),[]);smoke=false;
  assert.deepEqual(sample(p),[]);assert.deepEqual(sample(pov,true),[]);
  p.hp=0;assert.deepEqual(sample(),[]);p.hp=100;
  p.kit={};assert.deepEqual(sample(),[]);
  p.kit={chill:1,quicksand:2};assert.deepEqual(sample(),['Status-chill']);
  p.kit.chill=0;assert.deepEqual(sample(),['Status-quicksand']);
  assert.equal(faceMask({hp:100,kit:{jammed:true,intoxicated:1,paranoia:1}}),448);
});

test('The dominant flash controls the feed and oil stays opaque until its timer ends',t=>{
  canvasMock(t);
  const p={kit:{},remote:{kit:{}}},style={setProperty(k,v){this[k]=v;}};
  const el={style,dataset:{},append(layer){this.firstElementChild=layer;}};
  applyFlash(p.kit,'flash',2.25);
  applyFlash(p.kit,'prism',.65);
  glare(el,viewKit(p),true);
  assert.equal(style['--rim'],'#ffac28');
  p.kit.flash=.4;
  applyFlash(p.remote.kit,'prism',2.25);
  glare(el,viewKit(p),true);
  assert.equal(style['--rim'],'#54f18c');
  assert.equal(p.kit.flashSource,'flash');
  applyFlash(p.remote.kit,'atomizer',2.25);
  glare(el,viewKit(p),true);
  assert(el.firstElementChild);
  assert.equal(el.dataset.source,'atomizer');
  p.remote.kit.flash=.01;p.kit.flash=0;
  glare(el,viewKit(p),true);assert.equal(style.opacity,1);
  p.remote=null;glare(el,viewKit(p),true);assert.equal(style.opacity,0);
});
