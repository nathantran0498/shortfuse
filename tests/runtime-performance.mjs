import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector4,Group,Mesh,BoxGeometry,MeshBasicMaterial,MeshStandardMaterial,Scene,Texture} from '../vendor/three.module.min.js';
import {actorVisibility} from '../src/modes/pvp/actor-visibility.js';
import {frameSteps} from '../src/core/frame-steps.js';
import {visibleForPose,weaponVisibility} from '../src/core/weapon-visibility.js';
import {thermalPass} from '../src/core/vision.js';
import {enemyMask} from '../src/effects/enemy-outline.js';
import {prepareContacts,prepareGraphics} from '../src/core/prepare-graphics.js';
import {createSmokePass} from '../src/effects/smoke.js';
import {createArena,distance} from '../src/maps/arena.js';
import {phaseAssets,trimEnemies,rigCounts} from '../src/modes/campaign/phase-assets.js';
import {stages,codes,types,wavePlan,difficulties} from '../src/modes/campaign/scenario-stages.js';
import {cardSounds} from '../src/modes/campaign/scenario-card-effects.js';

test('Display timestamp rounding does not cause extra simulation steps',()=>{
  assert.equal(frameSteps(0),0);
  for(const hz of [30,60]){
    const times=Array.from({length:hz+1},(_,i)=>Math.round(10000*i/hz)/10000);
    for(let i=1;i<=hz;i++)assert.equal(frameSteps(times[i]-times[i-1],hz),1);
    for(const dt of [.001,.012,.025,.034,.051,.099,.2,.5]){
      const count=frameSteps(dt,hz);
      assert(dt/count<=1/hz+.0005);
      assert(Math.abs(count*(dt/count)-dt)<1e-9);
    }
  }
});

test('Graphics preparation restores the viewport and smoke target, including failed draws',async()=>{
  const world={},view={},rect=new Vector4(2,4,800,450),saved=rect.clone();
  let target=null,enabled=false,fail=false;
  const compiled=[],draws=[];
  const renderer={
    capabilities:{isWebGL2:true},
    getRenderTarget:()=>target,setRenderTarget:t=>target=t,
    getDrawingBufferSize:v=>v.set(800,450),
    getScissor:v=>v.copy(rect),getScissorTest:()=>enabled,setScissorTest:b=>enabled=b,
    setScissor:(...v)=>v.length===1?rect.copy(v[0]):rect.set(...v),
    compileAsync:async scene=>compiled.push([scene,target]),
    render(scene){
      if(fail&&scene===view)throw Error('test draw');
      if(target)assert(target.scissorTest);
      else assert(enabled&&rect.z===1&&rect.w===1);
      draws.push([scene,target]);
    }
  };
  const pass=createSmokePass(renderer);
  await prepareGraphics(renderer,world,{},view,{},pass);
  assert.equal(compiled.filter(([s])=>s===world).length,2);
  assert(compiled.some(([s,t])=>s===world&&t?.depthTexture));
  assert.equal(draws.length,3);
  assert(!draws[0][1].scissorTest);
  fail=true;
  await assert.rejects(prepareGraphics(renderer,world,{},view,{},null),/test draw/);
  assert.equal(target,null);assert(!enabled);assert.deepEqual(rect,saved);
});

test('Reused corners give the same clear detours as fresh maps for each set of known walls',()=>{
  const layout={bounds:[15,15],walls:[[0,0,3,3,2],[-4,6,2,3,2]],spawns:[]};
  const panels=[[0,3,7,.3,2,'fortification',0,.45],[4,-4,6,.3,2,'fortification',0,-.8]];
  const map=createArena(layout);
  function route(arena,p,goal){
    let length=0;
    for(let i=0;i<20;i++){
      const q=arena.next(p,goal);
      assert(q&&arena.open(p,q,.33));
      length+=distance(p,q);
      if(q===goal)return length;
      p=q;
    }
    assert.fail('Did not reach the goal');
  }
  const pairs=[[-9,0,9,0],[0,10,0,-9],[-10,-6,9,7],[8,9,-8,-7]];
  const baseline=pairs.map(([x,z,a,b])=>route(map,{x,z},{x:a,z:b}));
  map.setWalls(panels);
  for(const known of [[0,1],[0],[1],[]]){
    const active=map.knownMap(known);
    const fresh=createArena({...layout,walls:layout.walls.concat(known.map(i=>panels[i]))});
    for(const [x,z,a,b] of pairs){
      const path=m=>route(m,{x,z},{x:a,z:b});
      assert(Math.abs(path(active)-path(fresh))<1e-8);
    }
  }
  map.setWalls([]);
  assert.deepEqual(pairs.map(([x,z,a,b])=>route(map,{x,z},{x:a,z:b})),baseline);
});


test('Phase assets cover all formations and reinforcements without loading later enemies or films',()=>{
  for(const stage of stages)for(const [i,wave] of stage.waves.entries()){
    const phase=phaseAssets(stage,i);
    assert.equal(phase.final,i===3);
    for(const difficulty of difficulties){
      const plan=wavePlan(wave,difficulty);
      const enemies=new Set([...(plan.groups.join('')+(plan.guards??[]).join(''))].map(c=>codes[c]));
      assert.deepEqual(phase.enemies,enemies);
      const models=new Set([...enemies].map(id=>types[id].model||id));
      if(stage.id===3&&i===3)models.add('hive');
      assert.deepEqual(phase.models,models);
    }
    assert.equal(phase.sounds.includes('uvScan'),!!wave.uv);
    assert.equal(phase.sounds.includes('hiveCall'),!!wave.final);
  }
  assert.deepEqual(cardSounds([{cards:[]}]),[]);
  assert.deepEqual(cardSounds([{cards:[{id:38}]},{cards:[{id:47}]}]),['cardCharge','cardEcho','cardShock']);
});

test('Rig pools cover consecutive spawns on every difficulty and never duplicate bosses',()=>{
  for(const stage of stages)for(const wave of stage.waves)for(const difficulty of difficulties){
    const plan=wavePlan(wave,difficulty),counts=rigCounts(plan);
    assert.deepEqual(new Set(counts.keys()),new Set(plan.threats));
    const units=[...(plan.guards??plan.groups).join('')].map(c=>codes[c]).filter(id=>!types[id].boss);
    for(const [id,count] of counts){
      if(types[id].boss){assert.equal(count,1);continue;}
      const repeated=Array(plan.liveLimit+1).fill(units).flat();
      const peak=Math.max(...units.map((_,i)=>repeated.slice(i,i+plan.liveLimit).filter(t=>t===id).length));
      assert.equal(count,peak+1);
      assert(count<=plan.liveLimit+1);
    }
  }
});

test('Smaller waves release only surplus rigs, preserving shared resources',()=>{
  const geo=new BoxGeometry(),base=new MeshBasicMaterial(),extra=base.clone(),disposed=[];
  for(const item of [geo,base,extra])item.addEventListener('dispose',()=>disposed.push(item));
  const pool=[{root:new Mesh(geo,base)},{root:new Mesh(geo,extra)}];
  const idle=new Map([['walker',pool]]);
  trimEnemies({},idle,phaseAssets(stages[0],0),new Map([['walker',1]]));
  assert.equal(pool.length,1);
  assert.deepEqual(disposed,[extra]);
  trimEnemies({},idle);
  assert.deepEqual(new Set(disposed),new Set([extra,geo,base]));
});

test('Dropping Alpha frees its private resources, keeping shared Stalker data until the next wave',()=>{
  const released=[];
  const image={close(){released.push('image');}};
  const map=new Texture(image),other=new Texture(image),geo=new BoxGeometry();
  const base=new MeshBasicMaterial({map}),cloak=new MeshBasicMaterial({map:other});
  for(const [label,item] of Object.entries({map,other,geo,base,cloak}))
    item.addEventListener('dispose',()=>released.push(label));
  const assets={stalker:{scene:new Group().add(new Mesh(geo,base))},Hands:{}};
  const idle=new Map([['alpha',[{root:new Mesh(geo,cloak)}]],['stalker',[{root:new Mesh(geo,base)}]]]);
  trimEnemies(assets,idle,phaseAssets(stages[2],1));
  assert.deepEqual([...idle.keys()],['stalker']);
  assert.deepEqual(released.sort(),['cloak','other']);
  trimEnemies(assets,idle,phaseAssets(stages[3],3));
  assert.deepEqual(Object.keys(assets),['Hands']);
  assert.equal(idle.size,0);
  assert.deepEqual(released.sort(),['base','cloak','geo','image','map','other']);
});

test('PvP culls outside the view for drawing only, keeping edge poses and remote operators',()=>{
  const camera=new PerspectiveCamera(90,1,.02,100);
  const actor=(x,z)=>{
    const group=new Group();
    group.position.set(x,0,z);
    return {group};
  };
  const front=actor(0,-10),edge=actor(11,-10),behind=actor(0,10),hidden=actor(1,-7);
  const roster=[{},front,edge,behind,hidden],visibility=actorVisibility();
  hidden.group.visible=false;
  visibility.prepare(camera,roster,front);
  assert(!front.group.visible&&edge.group.visible&&!behind.group.visible);
  visibility.restore();
  assert(front.group.visible&&behind.group.visible&&!hidden.group.visible);
  front.remote={kind:'drone'};
  visibility.prepare(camera,roster,front);
  assert(front.group.visible);
  visibility.restore();
  camera.rotation.y=Math.PI;
  visibility.prepare(camera,roster);
  assert(behind.group.visible&&!front.group.visible);
  visibility.restore();
  assert(!hidden.group.visible);
});

test('Only fully collapsed weapon pivots are skipped and clip visibility survives the draw',()=>{
  const draw=weaponVisibility(),rig=new Group();
  const pivot=(name,size,parent=rig)=>{
    const part=new Group();
    part.name=name;
    part.scale.setScalar(size);
    parent.add(part);
    return part;
  };
  const rifle=pivot('AK47',0),flash=pivot('AKFlash',0,rifle);
  const pistol=pivot('USP',1),dagger=pivot('Dagger',0),spare=pivot('FreshMagazine',0,pistol);
  dagger.visible=false;
  const other=pivot('Map',0);
  draw.hide(rig);
  assert.ok(!rifle.visible && !flash.visible && pistol.visible && !spare.visible && other.visible);
  draw.restore();
  assert.ok(rifle.visible && flash.visible && spare.visible && !dagger.visible);
  rifle.scale.setScalar(.001);
  flash.scale.setScalar(1);
  pistol.scale.setScalar(0);
  draw.hide(rig);
  assert.ok(rifle.visible && flash.visible && !pistol.visible);
  assert.ok(visibleForPose(pistol) && !visibleForPose(dagger));
  draw.restore();
  assert.ok(pistol.visible && !dagger.visible);
  // A subsequent skill can intentionally hide the very same pivot.
  pistol.visible=false;
  draw.hide(rig);
  assert.equal(visibleForPose(pistol),false);
  draw.restore();
  assert.equal(pistol.visible,false);
});

test('Contact warmup prepares outlines, allies and reveals off camera and restores state after a failed pass',()=>{
  const world=new Scene(),camera=new PerspectiveCamera(),rect=new Vector4(2,3,400,200);
  const original=new MeshStandardMaterial(),mesh=new Mesh(new BoxGeometry(),original);
  mesh.position.z=10;
  const group=new Group();
  group.visible=false;
  group.add(mesh);
  world.add(group);
  const actor={group,model:{scene:mesh},team:1,hp:100,kit:{}};
  let enabled=false,target=null,fail='',seen=new Set();
  const renderer={
    capabilities:{isWebGL2:true},clear(){},clearDepth(){},
    getScissor:v=>v.copy(rect),getScissorTest:()=>enabled,setScissorTest:b=>enabled=b,
    setScissor:(...v)=>v.length===1?rect.copy(v[0]):rect.set(...v),
    getDrawingBufferSize:v=>v.set(640,360),setRenderTarget:t=>target=t,
    render(scene){
      if(target)assert.ok(target.scissorTest && target.scissor.z===1);
      else assert.ok(enabled && rect.z===1);
      if(scene!==world){seen.add('composite');return;}
      assert.ok(group.visible);
      assert.equal(mesh.frustumCulled,false);
      const key=mesh.material.customProgramCacheKey();
      const kind=key.includes('-enemy-')?'outline':key.startsWith('thermal-')?key.split('-')[1]:'base';
      seen.add(kind+(target?' depth':' direct'));
      if(kind===fail)throw Error('interrupted');
    }
  };
  const smoke=createSmokePass(renderer),thermal=thermalPass(renderer,world,camera,[actor]),outline=enemyMask(true);
  const run=()=>prepareContacts(renderer,world,camera,[actor],smoke,thermal,outline);
  for(fail of ['','outline','heat']){
    if(fail)assert.throws(run,/interrupted/);
    else run();
    assert.equal(target,null);
    assert.equal(enabled,false);
    assert.deepEqual(rect.toArray(),[2,3,400,200]);
    assert.equal(mesh.material,original);
    assert.ok(mesh.frustumCulled && !outline.enabled);
    assert.equal(group.visible,false);
    assert.equal(camera.layers.mask,1);
    assert.equal(mesh.layers.mask,1);
    assert.equal(world.matrixWorldAutoUpdate,true);
    assert.deepEqual(actor.kit,{});
  }
  for(const step of ['outline depth','visible direct','heat direct','heat depth','ally direct','ally depth','composite'])
    assert.ok(seen.has(step),step);
});
