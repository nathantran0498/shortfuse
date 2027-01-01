import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Mesh,PerspectiveCamera,Vector3} from '../vendor/three.module.min.js';
import {dockMission} from '../src/modes/campaign/dock-mission.js';
import {stations} from '../src/modes/campaign/dock-layout.js';
import {dockTask,locateGoal,dockGuidance} from '../src/modes/campaign/dock-hud.js';
import {pickupOutline} from '../src/effects/pickup-outline.js';

function run(wave){
  const s={wave,remaining:4,me:{hp:100},bots:[{hp:100,hero:'Scout'}],
    arena:{open:()=>true,clear:()=>true}};
  s.dock=dockMission(s,()=>{});
  return s;
}
function reach(p,target){
  p.x=target.x;p.z=target.z;
}
test('Dock guidance tracks pickups, drops, a bot carrying the second can and automatic power restoration',()=>{
  const s=run(1),d=s.dock,bot=s.bots[0];
  reach(s.me,stations.fuelA);
  assert.equal(dockTask(s).count,0);
  assert.match(dockTask(s).hint,/4 giây/);
  d.advance(.6,true);
  assert(dockTask(s).drop);
  assert.equal(d.markers()[0],stations.tankA);
  d.drop(s.me);assert(!dockTask(s).drop);assert.equal(d.markers().length,2);
  d.advance(.6,true);reach(bot,stations.fuelB);d.guard(bot);
  reach(s.me,stations.tankA);d.advance(2,true);
  const [a]=dockTask(s).fuel;
  assert.equal(a.filled/a.port.seconds,.5);
  assert.equal(dockTask(s).fuel[1].filled,0);
  d.advance(2,true);
  assert.match(dockTask(s).title,/Scout/);
  assert.equal(dockTask(s).count,1);
  assert(!d.near());assert.equal(d.markers()[0].label,'Máy phát');
  reach(bot,stations.tankB);d.refuelBot(bot,3.99,true);
  assert.equal(dockTask(s).count,1);
  d.refuelBot(bot,.01,true);
  assert(d.done);assert.match(dockTask(s).title,/Đã khôi phục/);
  assert(!d.near());assert.deepEqual(d.markers(),[]);
});
test('Defense HUD signals damage, stalled clock, repair and boarding',()=>{
  const s=run(3),d=s.dock;
  reach(s.me,stations.beacon);
  assert.equal(dockTask(s).icon,'beacon');
  d.advance(2,true);d.advance(17,false);d.damage(2000);
  const task=dockTask(s);
  assert(task.danger);assert.equal(task.icon,'repair');assert.equal(task.hp,0);
  d.advance(7,false);assert.equal(dockTask(s).seconds,task.seconds);
  d.advance(3,true);assert.equal(dockTask(s).hp,300);
  d.advance(60,false);assert.equal(dockTask(s).icon,'clear');
  s.remaining=0;assert.equal(dockTask(s).icon,'boat');
});
test('Objective indicators pick the correct screen edge behind the player and after turning',()=>{
  const c=new PerspectiveCamera(68,16/9,.025,145),v=new Vector3();
  c.position.set(0,1.64,0);
  const locate=(x,z)=>locateGoal(c,c.position,{x,z},v,1280,720);
  c.updateMatrixWorld();
  assert.equal(locate(-1,8).edge,-1);assert.equal(locate(1,8).edge,1);
  assert.equal(locate(0,-8).edge,0);assert(locate(0,-8).y<360);
  c.rotation.y=Math.PI;c.updateMatrixWorld();
  assert.equal(locate(1,-8).edge,-1);assert.equal(locate(0,8).edge,0);
});
test('The pickup rim uses world depth, follows its mesh and disappears along with it',()=>{
  const item=new Mesh(new BoxGeometry(.52,.8,.34));
  const animate=pickupOutline(item),rim=item.children[0];
  assert(rim.material.depthTest);assert(!rim.material.depthWrite);
  assert.equal(rim.geometry.attributes.position,item.geometry.attributes.position);
  assert(rim.geometry.instanceCount>1);
  animate(.5);assert(rim.material.uniforms.pulse.value>1);
  item.visible=false;let visible=0;
  item.traverseVisible(()=>visible++);assert.equal(visible,0);
});

test('Coincident fuel and crane objectives render a single labelled marker at a distance',()=>{
  const node=()=>({dataset:{},style:{},toggleAttribute(name,value){this[name]=!!value;}});
  let resize,reads=0;
  globalThis.ResizeObserver=class{
    constructor(callback){resize=callback;}
    observe(){}
  };
  const pins={...node(),children:[node(),node()]};
  const ui={dockTask:node(),dockPins:pins,dockUse:node()};
  const camera=new PerspectiveCamera(68,16/9,.025,145);
  globalThis.window={innerWidth:1280,innerHeight:720};
  globalThis.document={getElementById:id=>ui[id]};
  try{
    const show=dockGuidance(k=>k);
    for(const [wave,x,label] of [[1,-30,'Can ×2'],[2,25,'Chốt ×2']]){
      const s=run(wave);
      camera.position.set(x,1.64,62);camera.updateMatrixWorld();
      reach(s.me,camera.position);
      show(s,camera,s.me,false,false);
      assert.equal(pins.children[0].hidden,false);
      assert(pins.children[0].innerHTML.includes(label));
      assert.equal(pins.children[1].hidden,true);
    }
    // Repeated UV guidance updates should never force synchronous layout.
    const s=run(0);
    s.uv={index:0,progress:0};
    s.garden={tutorial:true,near:()=>null,markers:()=>[{x:-20,z:0,icon:'uv'}]};
    camera.position.set(0,1.64,0);camera.updateMatrixWorld();reach(s.me,camera.position);
    ui.dockTask.getBoundingClientRect=()=>{reads++;return {right:240,bottom:400};};
    resize();
    for(let i=0;i<60;i++)show(s,camera,s.me,false,false);
    assert.equal(reads,1);
    assert.equal(pins.children[0].style.top,'424px');
  }finally{
    delete globalThis.ResizeObserver;
    delete globalThis.document;delete globalThis.window;
  }
});
