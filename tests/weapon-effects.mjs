import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {bladePath,indexSurfaces,projectMark,meleeCuts,cutDirection} from '../src/effects/surface-marks.js';
import {cues,synthesize} from '../src/audio/weapon-audio.js';
import {audibility,noiseKind} from '../src/audio/acoustics.js';
import {connectHearing} from '../src/audio/hearing.js';
import test from 'node:test';
import {heroes} from '../src/agents/agents.js';

test('Smoke audio has two distinct samples and the same 23 m falloff at both cues',()=>{
  const listener={x:0,z:0};
  for(const cue of ['smokeDrop','smokeWarning']) {
    const kind=noiseKind(cue);
    assert.equal(kind,'smoke');
    assert(audibility(listener,{x:10,z:0},kind)>0);
    assert.equal(audibility(listener,{x:23*1.82/1.70,z:0},kind),0);
    const data=synthesize(cue);
    assert(data.every(sample=>Math.abs(sample)<=1));
    assert(data.some(sample=>Math.abs(sample)>.1));
    assert(Math.abs(data.at(-1))<.001);
  }
  assert.notEqual(synthesize('smokeDrop').length,synthesize('smokeWarning').length);
});

const bytes=readFileSync(new URL('../assets/models/Hands.glb',import.meta.url));
const end=20+bytes.readUInt32LE(12);
const model=JSON.parse(bytes.toString('utf8',20,end));
const clip=name=>model.animations.find(a=>a.name===name);
const effects=new Set(['wall','ground','cut']);
for(const [name,markers] of Object.entries(cues)) {
  // The runtime AKSwap uses the original AKReload duration.
  const duration=Math.max(...clip(name==='AKSwap'?'AKReload':name).samplers.map(s=>model.accessors[s.input].max[0]));
  let last=-1;
  for(const [time,effect] of markers) {
    assert(time>last && time<duration,name);
    last=time;
    effects.add(effect);
  }
}
for(const name of effects) {
  const signal=synthesize(name);
  assert(signal.every(v=>Math.abs(v)<=1),name);
  assert(signal.some(v=>Math.abs(v)>.04),name);
}
assert(synthesize('rifle').length>synthesize('pistol').length);
assert.notDeepEqual(synthesize('ground'),synthesize('wall'));

function floats(index) {
  const accessor=model.accessors[index],view=model.bufferViews[accessor.bufferView];
  return new Float32Array(bytes.buffer,bytes.byteOffset+end+8+(view.byteOffset||0)+(accessor.byteOffset||0),
    accessor.count*({SCALAR:1,VEC3:3,VEC4:4}[accessor.type]));
}
const swings=['Slash','Stab'].map(name=>{
  const anim=clip(name);
  const tracks=anim.channels.filter(c=>model.nodes[c.target.node].name==='Dagger')
    .filter(c=>c.target.path!=='scale').map(({target,sampler})=>{
      const {input,output}=anim.samplers[sampler];
      return target.path==='translation'
        ?new T.VectorKeyframeTrack('Dagger.position',floats(input),floats(output))
        :new T.QuaternionKeyframeTrack('Dagger.quaternion',floats(input),floats(output));
    });
  return {name,tracks};
});
const path=bladePath(swings);
assert(path[0].x>path.at(-1).x && path[0].y>path.at(-1).y);
assert(path[0].distanceTo(path.at(-1))>.65);

test('Melee marks cross the hit point and follow the strike on walls, ramps and floors',()=>{
  const cuts=meleeCuts(swings);
  const {Slash,Stab,Left,Right,Chop}=cuts;
  assert(Left.axis.x<0 && Right.axis.x>0 && Left.axis.y<0 && Right.axis.y<0);
  assert(Chop.axis.y<-.99 && Math.abs(Chop.axis.x)<.02);
  assert(Left.width>Slash.width && Right.width===Left.width && Chop.width>Right.width);
  assert(Stab.size<.12 && Stab.seconds===0);
  for(const {axis,path,size} of Object.values(cuts)) {
    assert(path[(path.length-1)/2].length()<1e-8);
    assert(path.every((p,i)=>Math.abs(p.x)<size/2 && Math.abs(p.y)<size/2 && (!i || p.x>path[i-1].x)));
    for(const [pitch,yaw,n] of [[-.28,.8,[0,0,1]],[-1.32,1.25,[0,1,0]],[-.9,-.44,[0,1,.32]]]) {
      const normal=new T.Vector3(...n).normalize();
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
      const direction=cutDirection(axis,rotation,normal);
      assert(Math.abs(direction.dot(normal))<1e-6);
      const v=direction.applyQuaternion(rotation.invert());
      assert(new T.Vector2(v.x,v.y).normalize().dot(axis)>.99999);
    }
  }
});

// Two raised panels separated by a gap and an unrelated wall behind them.
const panels=new T.Group();
for(const [x,z] of [[-.2,0],[.2,.02],[0,-.55]]) {
  const mesh=new T.Mesh(new T.PlaneGeometry(.34,.7));
  mesh.position.set(x,0,z);
  panels.add(mesh);
}
const nearby=indexSurfaces(panels);
const hit={object:panels.children[0],face:{normal:new T.Vector3(0,0,1)},point:new T.Vector3(-.04,0,0)};
const geo=projectMark(hit,new T.Vector3(1,0,0),.81,0,nearby);
const {position,uv}=geo.attributes;
assert(position.count>0);
assert(uv.array.every(n=>n>=-1e-6 && n<=1.000001));
const sides=new Set();
for(let i=0;i<position.count;i++) {
  assert(position.getZ(i)>=0 && Math.abs(position.getX(i))>.029);
  sides.add(Math.sign(position.getX(i)));
}
assert.equal(sides.size,2);
test('A cut stops at a corner and does not bleed onto hidden faces or the next wall',()=>{
  const root=new T.Group();
  const wall=new T.Mesh(new T.PlaneGeometry(1,1));
  const floor=wall.clone(),back=wall.clone(),far=wall.clone();
  wall.position.y=.5;
  floor.rotation.x=-Math.PI/2;
  back.rotation.y=Math.PI;back.position.set(0,.5,-.01);
  far.position.set(0,.5,-.055);
  root.add(wall,floor,back,far);
  const geometry=projectMark({...hit,object:wall,point:new T.Vector3(0,.025,0)},
    new T.Vector3(1,0,0),.5,0,indexSurfaces(root),true);
  const pos=geometry.attributes.position;
  assert(pos.count>0);
  for(let i=0;i<pos.count;i++) {
    assert(Math.abs(pos.getZ(i))<1e-6);
    assert(pos.getY(i)>=-1e-6);
  }
});

console.log('Weapon audio cues, blade direction and clipping across panels passed');

test('Spatial reveal pulse, cocoon and warp are distinct generated sounds',()=>{
  const samples=['revealed','warp','cocoonFire'].map(name=>synthesize(name));
  for(const s of samples) {
    assert(s.some(v=>Math.abs(v)>.1));
    assert(s.every(v=>Math.abs(v)<=1));
  }
  assert.equal(new Set(samples.map(s=>s.length)).size,3);
  assert.equal(noiseKind('revealed'),'scan');
  assert(audibility({x:0,z:0},{x:20,z:0},'scan')>0);
  assert.equal(audibility({x:0,z:0},{x:25,z:0},'scan'),0);
});

test('Selection, lock and countdown use distinct cues and all results have audio',()=>{
  const cues=['pick','pickLock','countdown','countdownLast'].map(name=>synthesize(name));
  for(const data of cues) assert(data.some(sample=>Math.abs(sample)>.1));
  assert.notDeepEqual(cues[2],cues[3]);
  const clips=heroes.map(hero=>'lock/'+hero.toLowerCase());
  for(const screen of ['victory','defeat','draw','mvp','standings']) clips.push('results-'+screen);
  for(const name of clips) {
    const bytes=readFileSync(new URL('../assets/'+(name.includes('/')?'voices/':'sounds/')+name+'.mp3',import.meta.url));
    assert(bytes.length>10000,name);
  }
});

test('Nearsight cuts off overlapping radio static without muting other cues',async t=>{
  const {createWeaponAudio}=await import('../src/audio/weapon-audio.js');
  const played=[],stopped=[];
  let contexts=0;
  const input={valueAsNumber:65},label={querySelector:()=>input};
  const oldDoc=globalThis.document,oldAudio=globalThis.AudioContext;
  t.after(()=>{globalThis.document=oldDoc;globalThis.AudioContext=oldAudio;});
  globalThis.document={createElement:()=>label};
  globalThis.AudioContext=class {
    constructor(){contexts++;}
    currentTime=0;
    state='running';
    createGain(){return {connect:x=>x,gain:{setTargetAtTime(){}}};}
    createWaveShaper(){return {connect:x=>x};}
    createDynamicsCompressor(){return {threshold:{},ratio:{},attack:{},connect(){}};}
    createBuffer(){return {copyToChannel(){}};}
    createBufferSource(){
      return {playbackRate:{},connect(){},start(){played.push(this);},stop(){stopped.push(this);}};
    }
  };
  const audio=createWeaponAudio({querySelector:()=>({before(){}})});
  await audio.prepare(['stormWarning']);
  assert.equal(contexts,0);
  assert.equal(played.length,0);
  audio.start();
  assert.equal(contexts,1);
  audio.hearing(false,true);
  assert.equal(played.length,1);
  audio.hearing(false,true,true);
  audio.hearing(false,true,true);
  assert.deepEqual(stopped,[played[0]]);
  assert.equal(played.length,1);
  audio.play('smokeWarning');
  audio.hearing(false,false,true);
  assert.equal(played.length,2);
  assert.equal(stopped.length,1);
  audio.hearing(false,true,false);
  assert.equal(played.length,3);
  audio.endMatch();
  assert(stopped.includes(played[2]));
  audio.play('smokeWarning');
  assert.equal(played.length,3);
});

test('Cyclone isolates positioned sound, cuts lingering shots and releases its wind loop',async t=>{
  const {createWeaponAudio}=await import('../src/audio/weapon-audio.js');
  const {storm,stormDistance}=await import('../src/agents/bruma/bruma.js');
  const {weatherClips,weatherURL}=await import('../src/audio/bruma-audio.js');
  const input={valueAsNumber:65},menu={querySelector:()=>({before(){}})};
  const original={document:globalThis.document,AudioContext:globalThis.AudioContext,fetch:globalThis.fetch};
  t.after(()=>Object.assign(globalThis,original));
  const started=[],stopped=[],files=[];
  globalThis.document={createElement:()=>({querySelector:()=>input})};
  globalThis.fetch=async path=>{
    files.push(path);
    return {arrayBuffer:async()=>readFileSync(new URL('../'+path,import.meta.url))};
  };
  globalThis.AudioContext=class {
    currentTime=0;
    state='running';
    createGain(){return {gain:{setTargetAtTime(){}},connect:x=>x};}
    createWaveShaper(){return {connect:x=>x};}
    createDynamicsCompressor(){return {threshold:{},ratio:{},attack:{},connect(){}};}
    createBuffer(){return {copyToChannel(){}};}
    decodeAudioData(bytes){assert(bytes.length>5000);return bytes;}
    createBufferSource(){return {playbackRate:{},connect(){},start(){started.push(this);},stop(){stopped.push(this);}};}
  };
  const eye={x:0,z:0},wall={kind:'cyclone',age:1.4,x:0,z:0},far={x:storm.outer+1,z:0};
  const isolated=p=>stormDistance([wall],eye,{x:p.x-eye.x,z:p.z-eye.z})<=1;
  const audio=createWeaponAudio(menu,{position:eye,matrixWorld:new T.Matrix4()},undefined,eye,isolated);
  audio.start();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(files,[]);
  audio.weather(true);audio.weather(true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(files,weatherClips.map(weatherURL));
  audio.play('rifle',1,far);
  wall.age=storm.form;
  audio.hearing(false,false);
  audio.play('rifle',1,far);
  audio.play('brFog',0,far);
  assert.equal(started.length,1);assert.deepEqual(stopped,started);
  audio.play('brFog',0,{x:1,z:0});
  assert.equal(started.length,2);
  eye.x=storm.eye+.1;
  audio.hearing(false,false,true,1);audio.hearing(false,false,true,1);
  assert.equal(started.length,3);assert(started[2].loop);
  eye.x=storm.outer+2;
  audio.hearing(false,false);
  assert.deepEqual(stopped,started);
});

test('Both defuse cues cut through existing gunfire without disclosing inaudible taps',async t=>{
  const {createWeaponAudio}=await import('../src/audio/weapon-audio.js');
  const old=globalThis.AudioContext,played=[];
  t.after(()=>{globalThis.AudioContext=old;});
  const connect=function(node){this.next=node;return node;};
  globalThis.AudioContext=class {
    currentTime=2;
    state='running';
    createGain(){
      const events=[];
      return {connect,gain:{events,cancelScheduledValues(){events.length=0;},
        setTargetAtTime(...event){events.push(event);}}};
    }
    createWaveShaper(){return {connect:x=>x};}
    createDynamicsCompressor(){return {threshold:{},ratio:{},attack:{},connect(){}};}
    createBuffer(){return {copyToChannel(){}};}
    createBufferSource(){return {playbackRate:{},connect,start(){played.push(this);},stop(){}};}
  };
  const eye={x:0,z:0},camera={position:eye,matrixWorld:{elements:[1,0,0]}};
  let gain=1,event;
  const audio=createWeaponAudio(null,camera,(kind,source,id)=>{
    event={kind,source,id};
    return gain;
  },eye,p=>p.blocked);
  audio.start();
  audio.play('rifle',1,null,'ak');
  const guns=played[0].next.next;
  for(const cue of ['defuseStart','defuseHalf']) {
    audio.play(cue,0,eye);
    assert.deepEqual(event,{kind:'bomb',source:eye,id:cue});
    const tap=played.at(-1);
    assert.equal(tap.playbackRate.value,1);
    assert.equal(tap.next.gain.value,1.2);
    assert.equal(tap.next.next,guns.next);
    assert.deepEqual(guns.gain.events,[[1-.34,2,.008],[1,2+.26,.045]]);
    guns.gain.events.length=0;
  }
  audio.play('defuseHalf',0,{...eye,blocked:true});
  gain=0;
  audio.play('defuseStart',0,eye);
  assert.equal(played.length,3);
  gain=.05;
  audio.play('defuseHalf',0,eye);
  assert.equal(played.at(-1).next.gain.value,.06);
  assert.deepEqual(guns.gain.events,[]);
  audio.endMatch();
});

function hearingNodes() {
  const node=()=>({outputs:[],connect(dest){this.outputs.push(dest);return dest;}});
  const filters=[],rooms=[];
  return {node,filters,rooms,sampleRate:48000,
    createBiquadFilter(){
      const filter={...node(),frequency:{},gain:{},Q:{}};
      filters.push(filter);
      return filter;
    },
    createConvolver(){
      const room=node();
      rooms.push(room);
      return room;
    },
    createBuffer(channels,length,rate) {
      const data=new Float32Array(length);
      return {numberOfChannels:channels,duration:length/rate,getChannelData:()=>data,copyToChannel(){}};
    }
  };
}

test('Reduced hearing filters the stereo mix, has a short diffuse tail and returns to the clean path',()=>{
  const ctx=hearingNodes(),input=ctx.node(),out=ctx.node();
  ctx.currentTime=1;
  ctx.createGain=()=>({...ctx.node(),gain:{events:[],setTargetAtTime(...e){this.events.push(e);}}});
  const change=connectHearing(ctx,input,out);
  change(false);
  assert.equal(ctx.filters.length,0);
  change(true);
  const [dry,wet]=input.outputs,[low,body]=ctx.filters,[room]=ctx.rooms,tail=room.outputs[0];
  assert(dry.outputs.includes(out) && wet.outputs.includes(low));
  assert.equal(low.type,'lowpass');
  assert(low.frequency.value>=400 && low.frequency.value<950 && low.outputs.includes(body));
  assert(body.type==='peaking' && body.gain.value>0 && body.frequency.value<low.frequency.value);
  assert(body.outputs.includes(out) && body.outputs.includes(room) && tail.outputs.includes(out));
  assert.equal(room.buffer.numberOfChannels,1);
  assert(room.buffer.duration<.16 && !room.normalize);
  const ir=room.buffer.getChannelData(0);
  assert(ir.slice(0,240).every(x=>x===0));
  assert(Math.abs(ir.reduce((sum,x)=>sum+x*x,0)-1)<.001);
  const levels=()=>[dry,wet,tail].map(node=>node.gain.events.at(-1)[0]);
  const affected=levels();
  assert(affected[0]===0 && affected[1]===1 && affected[2]>0 && affected[2]<.5);
  for(let i=0;i<300;i++)change(true);
  assert.equal(wet.gain.events.length,1);
  ctx.currentTime=3;
  change(false);
  assert.deepEqual(levels(),[1,0,0]);
  assert(wet.gain.events[1][2]>wet.gain.events[0][2] && wet.gain.events[0][2]>0);
  change(true);
  assert.deepEqual(levels(),affected);
  assert.equal(ctx.rooms.length,1);
  assert.equal(ctx.filters.length,2);
});

test('Side switch clears static, shot ducking and old announcements while preserving mix levels',async t=>{
  const {createWeaponAudio}=await import('../src/audio/weapon-audio.js');
  const original={AudioContext:globalThis.AudioContext,Audio:globalThis.Audio};
  t.after(()=>Object.assign(globalThis,original));
  const gains=[],sounds=[],nodes=hearingNodes();
  let limiter;
  globalThis.Audio=class {
    paused=true;
    async play(){this.paused=false;}
    pause(){this.paused=true;}
    removeAttribute(){}
    load(){}
  };
  globalThis.AudioContext=class {
    currentTime=20;
    state='running';
    constructor(){Object.assign(this,nodes);}
    createGain(){
      const events=[];
      const node={...this.node(),events,gain:{cancelScheduledValues(){events.length=0;},
        setTargetAtTime(...event){events.push(event);}}};
      gains.push(node);
      return node;
    }
    createWaveShaper(){return limiter={connect:x=>x};}
    createDynamicsCompressor(){return {threshold:{},ratio:{},attack:{},connect:x=>x};}
    createMediaElementSource(){return {connect(){},disconnect(){}};}
    createBufferSource(){
      return {playbackRate:{},connect(){},start(){sounds.push(this);},stop(at){this.stopAt=at;}};
    }
  };
  const audio=createWeaponAudio(null);
  audio.start();
  audio.mix(75,82,61);
  const past=audio.announce('last-round');
  audio.hearing(true,true);
  const level=node=>node.events.at(-1)[0];
  const hearing=[...gains[0].outputs,nodes.rooms[0].outputs[0]];
  assert.equal(level(gains[0]),.75);
  assert.deepEqual(hearing.slice(0,2).map(level),[0,1]);
  audio.play('defuseStart');
  assert.equal(sounds.length,2);
  audio.resetRound();
  assert.ok(past.paused);
  assert.ok(sounds.every(s=>s.stopAt>20 && s.stopAt<20.05));
  assert.deepEqual(gains.slice(0,4).map(level),[.75,.82,1,.61]);
  assert.deepEqual(hearing.map(level),[1,0,0]);
  assert.equal(gains[2].events.length,1);
  const current=audio.announce('switching-side');
  assert.ok(!current.paused);
  audio.hearing(false,false);
  assert.equal(sounds.length,2);
  // The output trim maps a sample of 0.5 to curve index 2304.
  assert.equal(limiter.curve[2304],.5);
  assert.ok(limiter.curve.every(v=>Math.abs(v)<.97));
  audio.endMatch();
});

test('Cocoon decodes the studio effects and ignores late completion after a scene change',async t=>{
  const {prepareCocoon,cocoonClips}=await import('../src/audio/cocoon-audio.js');
  const previous=globalThis.fetch;
  t.after(()=>globalThis.fetch=previous);
  const buffers=new Map(),request=new AbortController();
  globalThis.fetch=async path=>({arrayBuffer:async()=>readFileSync(new URL('../'+path,import.meta.url))});
  const context={decodeAudioData:async data=>data.byteLength};
  await prepareCocoon(context,buffers,request.signal);
  assert.equal(buffers.size,5);
  for(const name of cocoonClips) assert(buffers.get(name)>8000);
  buffers.clear();
  const pending=prepareCocoon(context,buffers,request.signal);
  request.abort();
  await pending;
  assert.equal(buffers.size,0);
});
