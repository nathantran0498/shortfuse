import test from 'node:test';
import assert from 'node:assert/strict';
import {createNoiseTrail,createRadar} from '../src/ui/radar.js';
import {audibility,noiseKind} from '../src/audio/acoustics.js';

import {drawCastRanges} from '../src/ui/skill-radar.js';
import {metre} from '../src/effects/sand.js';
import {inSurge} from '../src/agents/speare/speare.js';

test('map ring ends at the same distance as game audio and AI hearing',()=>{
  const trail=createNoiseTrail();
  for(const [cue,id,meters] of [['pistol','usp',20],['rifle','acr',20],['rifle','ak',23],
      ['step',null,23],['jump',null,23],['land',null,23],['tap',null,23]]) {
    const kind=noiseKind(cue,id);
    trail.emit(kind,0);
    const pulse=trail.read(15);
    assert.equal(pulse.meters,meters);
    const gain=x=>audibility({x,z:0},{x:0,z:0},kind);
    assert(gain(pulse.radius-.01)>0);
    assert.equal(gain(pulse.radius),0);
    assert.equal(trail.read(1000),undefined);
  }
});

test('running overrides silenced fire until footsteps fade, then the ring clears',()=>{
  const trail=createNoiseTrail();
  trail.emit('step',0);
  trail.emit('suppressed',100);
  assert.equal(trail.read(150).meters,23);
  trail.emit('step',250);
  assert.equal(trail.read(405).meters,23);
  assert.equal(trail.read(650).meters,20);
  assert(trail.read(900).opacity<1);
  assert.equal(trail.read(930),undefined);
  trail.emit('jump',1000);
  trail.emit('land',1545);
  assert.equal(trail.read(1700).meters,23);
  trail.clear();
  assert.equal(trail.read(1700),undefined);
});

function capture(objects,blasts=[],buying=false,seen,player={team:0}) {
  const calls=[];
  const ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args])});
  drawCastRanges(ctx,player,objects,blasts,1,buying,seen);
  return calls;
}
test('Speare locks a 20 by 9 m rectangle in the selected direction on radar and in combat',()=>{
  const yaw=.71,dir={x:-Math.sin(yaw),z:-Math.cos(yaw)};
  const surge={kind:'surge',owner:{team:0},x:4,z:1,yaw,dir,age:1};
  const calls=capture([surge]);
  assert.deepEqual(calls.find(c=>c[0]==='rotate'),['rotate',-yaw]);
  assert.deepEqual(calls.find(c=>c[0]==='rect'),['rect',-4.5*metre,-20*metre,9*metre,20*metre]);
  for(const [along,side,inside] of [[20,4.5,true],[20,-4.51,false],[20.01,0,false],[-1,0,false]]) {
    const x=4+metre*(along*dir.x-side*dir.z),z=1+metre*(along*dir.z+side*dir.x);
    assert.equal(inSurge({x,z},surge),inside);
  }
});
test('Radar respects visibility and setup, reveals disabled devices without showing them as active',()=>{
  const trap={owner:{team:1},kind:'trap',x:2,z:-3,radius:3.25*metre};
  assert(!capture([trap]).length);
  assert(!capture([trap],[],true,()=>true).length);
  const visible=capture([trap],[],false,()=>true);
  assert(visible.some(c=>c[0]==='arc' && c[3]===trap.radius));
  assert(visible.some(c=>c[0]==='arc' && c[3]===.7*metre));
  const robot=capture([{...trap,kind:'alarm'}],[],false,()=>true);
  for(const r of [2.75,3.25]) assert(robot.some(c=>c[0]==='arc' && c[3]===r*metre));
  const offline=capture([{...trap,disabled:2}]);
  assert(offline.some(c=>c[0]==='lineTo'));
  assert(!offline.some(c=>c[0]==='arc' && c[3]===trap.radius));
  assert(!capture([{...trap,disabled:1}],[],true).length);
});
test('Spherical EMP uses the live wavefront on radar',()=>{
  const wave={owner:{team:0},kind:'interrupter',x:4,z:2,radius:7.5*metre,sweep:.6,duration:.8,age:.3};
  const calls=capture([],[wave]);
  assert.equal(calls.find(c=>c[0]==='arc')[3],3.75*metre);
});

test('Any nearsight replaces all minimap intel for the current POV and clears immediately',t=>{
  const images=[],toggle=()=>{};
  const context=new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop(){}}),
    drawImage:image=>images.push(image)
  },{get:(o,k)=>o[k]??(()=>{})});
  const canvas=()=>({getContext:()=>context,parentElement:{classList:{toggle}}});
  const nodes={radar:canvas(),noise:{classList:{toggle}},side:{}};
  const previous=globalThis.document;
  globalThis.document={getElementById:id=>nodes[id],createElement:canvas};
  t.after(()=>{if(previous) globalThis.document=previous;else delete globalThis.document;});
  const radar=createRadar({bounds:[30,42],walls:[]});
  const pov={hp:100,x:0,z:0,team:0,kit:{nearsight:0}};
  const draw=player=>radar.draw(player,[player],0,null,false);
  draw(pov);
  const base=images.pop();
  assert.equal(base.width,480);
  const frame=(yaw=0)=>radar.draw(pov,[pov],yaw,null,false,[],[],[],[],undefined,null,1/60);
  frame();
  assert.equal(images.length,0);
  frame();assert.equal(images.pop(),base);
  frame(.1);assert.equal(images.pop(),base);
  pov.x=1;frame(.1);assert.equal(images.pop(),base);
  radar.emit('shot');frame(.1);assert.equal(images.pop(),base);
  pov.kit.nearsight=2;
  radar.emit('shot');
  const hidden={ [Symbol.iterator](){throw Error('Read contacts through static');} };
  radar.draw(pov,[pov],0,null,false,hidden);
  const staticTile=images.pop();
  assert.notEqual(staticTile,base);
  assert.equal(nodes.noise.textContent,'—');
  draw({...pov,kit:{nearsight:0}});
  assert.equal(images.pop(),base);
  pov.kit.nearsight=.001;
  draw(pov);assert.equal(images.pop(),staticTile);
  pov.kit.nearsight=0;
  draw(pov);assert.equal(images.pop(),base);
});

test('Vitra marks a diamond on radar without exposing a hidden enemy anchor',()=>{
  const mark={kind:'anchor',owner:{team:0},age:.22,x:1,z:3};
  assert(capture([mark]).some(c=>c[0]==='closePath'));
  mark.owner.team=1;
  assert(!capture([mark]).some(c=>c[0]==='closePath'));
});

test('Round radar tracks the viewed heading, keeps text upright and uses blue allies on both sides',t=>{
  const previous=globalThis.document;
  t.after(()=>{if(previous) globalThis.document=previous;else delete globalThis.document;});
  let angle=0,clipped=false;
  const stack=[],labels=[],headings=[],fills=[];
  const ctx=new Proxy({
    setTransform(){angle=0;},
    rotate(a){angle+=a;},
    save(){stack.push(angle);},
    restore(){angle=stack.pop();},
    arc(x,y,r){if(x===240 && y===240 && r===240) this.circle=true;},
    clip(){if(this.circle) clipped=true;},
    drawImage(){assert(clipped);headings.push(angle);},
    fillText(label){labels.push([label,angle]);},
    fill(){fills.push([this.fillStyle,angle]);},
    createLinearGradient:()=>({addColorStop(){}})
  },{get:(o,k)=>o[k]??(()=>{})});
  const canvas={getContext:()=>ctx,parentElement:{classList:{toggle(){}}}};
  const nodes={radar:canvas,noise:{classList:{toggle(){}}},side:{}};
  globalThis.document={getElementById:id=>nodes[id],createElement:()=>({getContext:()=>ctx})};
  const radar=createRadar({bounds:[28,46],walls:[],sites:[{name:'A',x:10,z:-15}]});
  assert.equal(canvas.height,canvas.width);
  for(const team of [0,1]) {
    const pov={x:0,z:0,hp:100,team,kit:{}};
    const mate={x:5,z:-3,hp:100,team,group:{rotation:{y:Math.PI/4}}};
    for(const yaw of [0,Math.PI/2,-Math.PI]) {
      radar.draw(pov,[pov,mate],yaw,null,false,[{x:-9,z:1,lost:true}]);
      assert.equal(headings.pop(),yaw);
      assert.deepEqual(labels.splice(0),[['A',0],['?',0]]);
      const allyFills=fills.filter(([color])=>color==='#3695ff');
      assert(allyFills.length && allyFills.every(([,angle])=>angle===yaw-Math.PI/4));
      assert.deepEqual(fills.at(-1),['#fff',0]);
      fills.length=0;
      assert.equal(stack.length,0);
    }
    pov.remote={x:8,z:5,yaw:1.1,kit:{}};
    radar.draw(pov,[pov],.2);
    assert.equal(headings.pop(),1.1);
    labels.length=fills.length=0;
  }
});

test('Radar follows the active viewpoint across the full arena with a fixed 35 m radius',t=>{
  const previous=globalThis.document;
  t.after(()=>{if(previous) globalThis.document=previous;else delete globalThis.document;});
  const transforms=[],frames=[],labels=[],stack=[];
  const ctx=new Proxy({
    setTransform(){transforms.length=0;},
    translate(x,y){transforms.push(['translate',x,y]);},
    rotate(a){transforms.push(['rotate',a]);},
    scale(x,y){transforms.push(['scale',x,y]);},
    save(){stack.push(transforms.length);},
    restore(){transforms.length=stack.pop();},
    drawImage(base){frames.push({base,view:transforms.slice()});},
    fillText(label){labels.push(label);},
    createLinearGradient:()=>({addColorStop(){}})
  },{get:(o,k)=>o[k]??(()=>{})});
  const canvas={getContext:()=>ctx,parentElement:{classList:{toggle(){}}}};
  const nodes={radar:canvas,noise:{classList:{toggle(){}}},side:{}};
  globalThis.document={getElementById:id=>nodes[id],createElement:()=>({getContext:()=>ctx})};
  const radar=createRadar({bounds:[54,72],walls:[]});
  const p={x:-41,z:58,hp:100,team:1,kit:{}};
  const scale=canvas.width/(2*35*metre);
  function check(eye,yaw) {
    const contacts=[34.99,35.01].map(m=>({lost:true,x:eye.x+.6*m*metre,z:eye.z-.8*m*metre}));
    radar.draw(p,[p],yaw,null,false,contacts);
    const {base,view}=frames.pop();
    assert(base.width>=108*scale && base.height>=144*scale);
    assert.deepEqual(view,[['translate',240,240],['rotate',eye.yaw??yaw],
      ['scale',scale,scale],['translate',-eye.x,-eye.z]]);
    assert.deepEqual(labels.splice(0),['?']);
  }
  check(p,0);
  p.x=42;p.z=-60;check(p,Math.PI/2);
  p.remote={x:-12,z:9,yaw:-.7,kit:{}};
  check(p.remote,Math.PI);
});

test('Warden X shows only the relevant warning ring through cover, at the observer elevation',()=>{
  const charge={owner:{team:1},kind:'disarm',x:2,y:5,z:-3,radius:12.5*metre,age:3};
  const player={team:0,x:0,z:0,ground:2,height:0,kit:{disarmWarning:3}};
  const read=(patch={})=>capture([{...charge,...patch}],[],false,undefined,player);
  const arcs=read().filter(c=>c[0]==='arc');
  assert.equal(arcs.length,2);
  assert.equal(arcs[0][3],Math.sqrt(charge.radius**2-9));
  assert.equal(arcs[1][5]-arcs[1][4],Math.PI);
  for(const patch of [{x:22},{y:25},{age:6},{flying:true}]) assert.equal(read(patch).length,0);
  player.kit.disarmWarning=0;
  assert.equal(read().length,0);
});
