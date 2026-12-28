import assert from 'node:assert/strict';
import test from 'node:test';
import {PerspectiveCamera} from '../vendor/three.module.min.js';
import {metre} from '../src/effects/sand.js';
import {createVoiceEffects} from '../src/audio/voice-effects.js';

function graph() {
  const param=()=>({cancelScheduledValues(){},setValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;}});
  const node=()=>({outputs:[],connect(n){this.outputs.push(n);return n;}});
  const panners=[],output=node(),returns=[];
  const context={
    currentTime:0,createAnalyser:node,createMediaElementSource:node,createWaveShaper:node,
    createDelay:()=>({...node(),delayTime:param()}),
    createBiquadFilter:()=>({...node(),frequency:param(),Q:param(),gain:param()}),
    createGain(){
      const n={...node(),gain:param()};
      returns.push(n);
      return n;
    },
    createPanner() {
      const p={...node(),positionX:param(),positionY:param(),positionZ:param()};
      panners.push(p);
      return p;
    }
  };
  const camera=new PerspectiveCamera(),self={hp:100,x:0,z:0};
  camera.position.y=1.63;camera.updateMatrixWorld();
  const fx=createVoiceEffects(context,output,camera,self);
  function play(speaker,name,radio) {
    const entry={voice:{paused:false,pause(){this.paused=true;}}};
    fx.start(entry,name,radio,speaker);
    return entry;
  }
  return {fx,play,self,camera,panners,output,returns};
}

test('Self and system calls are centered, while direct and radio speech follow the camera',()=>{
  const {fx,play,self,camera,panners}=graph();
  play(self,'abilities/miro-c-a');
  play(null,'bomb-defused');
  assert.equal(panners.length,0);
  const ally={hp:100,x:2*metre,z:-3*metre};
  const {voice,analyser}=play(ally,'round/coda-ally-scout',()=>ally.x>8*metre);
  assert(analyser && fx.active.size===2);
  const [p]=panners,[dry,radio]=p.outputs;
  assert.equal(p.panningModel,'HRTF');
  assert.deepEqual([p.positionX.value,p.positionZ.value,dry.gain.value,radio.gain.value],[2,-3,1,0]);
  ally.x=12*metre;
  camera.rotation.y=Math.PI;camera.updateMatrixWorld();
  fx.update();
  assert(Math.abs(p.positionX.value+12)<1e-6);
  assert(Math.abs(p.positionZ.value-3)<1e-6);
  assert.deepEqual([dry.gain.value,radio.gain.value],[0,1]);
  voice.ended=true;
  fx.update();
  assert.equal(fx.active.size,1);
});

test('A death silences the right voice and echo return without interrupting simultaneous ultimates',()=>{
  const {fx,play,self,output,returns}=graph();
  const other={hp:100,x:3,z:0};
  const mine=play(self,'ultimate-v2/miro-ally');
  const theirs=play(other,'ultimate-v2/miro-enemy');
  const [first,second]=returns.filter(n=>n.outputs.includes(output));
  self.hp=0;
  fx.silence(self);
  assert(mine.voice.paused && !theirs.voice.paused);
  assert.deepEqual([first.gain.value,second.gain.value],[0,1]);
  self.hp=100;
  fx.start(mine,'ultimate-v2/miro-ally',undefined,self);
  assert.equal(first.gain.value,1);
  other.hp=0;
  fx.update();
  assert(theirs.voice.paused && !second.gain.value);
});

test('Tactical speech uses the standard spectrum, distance filter and death cutoff',()=>{
  const {fx,play,panners}=graph(),ally={hp:100,x:15,z:4};
  const {voice,analyser}=play(ally,'radio/bruma-go-mid',()=>true);
  assert.equal(fx.active.get(voice).entry.analyser,analyser);
  assert.equal(analyser.fftSize,512);
  assert.deepEqual(panners[0].outputs.map(node=>node.gain.value),[0,1]);
  ally.hp=0;
  fx.update();
  assert(voice.paused && fx.active.size===0);
});

test('Changing sides reuses one positional speech path per agent and silences old echo tails',()=>{
  const {fx,play,panners,returns,output}=graph();
  const p={hp:100,team:0,x:3,z:4};
  const old=play(p,'abilities/miro-c-a',()=>false);
  const ace=play(p,'combat/miro-ace-a',()=>false);
  const ult=play(p,'ultimate-v2/miro-ally');
  assert.equal(panners.length,2);
  const echo=returns.filter(n=>n.outputs.includes(output)).at(-1);
  fx.reset(ace.voice);
  assert.deepEqual([...fx.active.keys()],[ace.voice]);
  assert.equal(echo.gain.value,0);
  p.team=1;
  fx.reset();
  assert.equal(fx.active.size,0);
  play(p,'radio/miro-holding',()=>true);
  assert.equal(panners.length,2);
  assert.deepEqual(panners[0].outputs.map(n=>n.gain.value),[0,1]);
  fx.start(old,'abilities/miro-c-a',()=>false,p);
  assert.deepEqual(panners[0].outputs.map(n=>n.gain.value),[1,0]);
  fx.start(ult,'ultimate-v2/miro-ally',undefined,p);
  assert.equal(echo.gain.value,1);
  fx.dispose();
  assert.equal(fx.active.size,0);
});
