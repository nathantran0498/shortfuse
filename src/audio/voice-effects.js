import {metre} from '../effects/sand.js';

// Radio filtering is shared. Each ultimate has a separate echo return so a
// death can cut its delayed repeats without silencing another character.
function filter(context,type,frequency,q) {
  const node=context.createBiquadFilter();
  node.type=type;
  node.frequency.value=frequency;
  node.Q.value=q;
  return node;
}

function gain(context,level) {
  const node=context.createGain();
  node.gain.value=level;
  return node;
}

function radioBus(context,output) {
  const input=filter(context,'highpass',380,.72);
  const presence=filter(context,'peaking',1850,1);
  presence.gain.value=4;
  // Limit the voice band and soften peaks without adding squelch or static.
  const drive=context.createWaveShaper();
  drive.curve=Float32Array.from({length:1025},(_,i)=>Math.tanh((i/512-1)*1.65));
  input.connect(presence).connect(drive)
    .connect(filter(context,'lowpass',3300,.72))
    .connect(filter(context,'lowpass',3600,.72))
    .connect(gain(context,.48)).connect(output);
  return input;
}

function echoBus(context,output) {
  const input=gain(context,1);
  input.connect(output);
  // Successively darker repeats with a finite tail and no feedback loop.
  let tap=filter(context,'highpass',220,.7);
  input.connect(tap);
  for(const level of [.29,.15,.07]) {
    const delay=context.createDelay(.25);
    delay.delayTime.value=.17;
    tap=tap.connect(delay).connect(filter(context,'lowpass',4200,.7));
    tap.connect(gain(context,level)).connect(output);
  }
  return input;
}

// The Web Audio listener stays at the origin facing -Z. Project each voice
// onto the camera's right, up and back axes, including spectator camera turns.
function spatialVoice(context,source,camera) {
  const panner=context.createPanner();
  panner.panningModel='HRTF';
  panner.distanceModel='linear';
  panner.refDistance=1;
  panner.maxDistance=30;
  panner.rolloffFactor=.32; // Keep far radio calls intelligible across the map.
  source.connect(panner);
  function position(p,immediate) {
    const dx=p.x-camera.position.x,dz=p.z-camera.position.z;
    const dy=(p.ground??0)+(p.height??0)+1.63-.44*(p.duck??0)-camera.position.y;
    const m=camera.matrixWorld.elements;
    const centered=dx*dx+dy*dy+dz*dz<.01;
    const now=context.currentTime;
    function axis(param,i) {
      const value=centered?(i===8?-1:0):(dx*m[i]+dy*m[i+1]+dz*m[i+2])/metre;
      if(immediate) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(value,now);
      } else param.setTargetAtTime(value,now,.015);
    }
    axis(panner.positionX,0);
    axis(panner.positionY,4);
    axis(panner.positionZ,8);
  }
  return {panner,position};
}

export function createVoiceEffects(context,output,camera,listener) {
  let radio;
  const echoes=new Map();
  const channels=new WeakMap();
  const active=new Map();
  function connect(source,name,speaker) {
    if(speaker && name.startsWith('ultimate-v2/')) {
      const echo=gain(context,1);
      echoes.set(speaker,echo);
      echo.connect(output);
      source.connect(echoBus(context,echo));
      return;
    }
    if(!name.startsWith('abilities/') && !name.startsWith('combat/') && !name.startsWith('round/') && !name.startsWith('radio/')) {
      source.connect(output);
      return;
    }
    const dry=gain(context,1),send=gain(context,0);
    source.connect(dry).connect(output);
    source.connect(send).connect(radio??=radioBus(context,output));
    let last;
    return (remote,immediate)=>{
      if(!immediate && last===remote) return;
      last=remote;
      const now=context.currentTime;
      for(const [channel,level] of [[dry,remote?0:1],[send,remote?1:0]]) {
        if(immediate) {
          channel.gain.cancelScheduledValues(now);
          channel.gain.setValueAtTime(level,now);
        } else channel.gain.setTargetAtTime(level,now,.018);
      }
    };
  }
  function start(entry,name,isDistant,speaker) {
    const {voice}=entry;
    // Reuse the spatial and radio path across an agent's recordings.
    // A separate path keeps ultimate echoes out of the radio filter.
    if(!entry.source) {
      entry.source=context.createMediaElementSource(voice.element??voice);
      if(speaker) {
        entry.analyser=context.createAnalyser();
        entry.analyser.fftSize=512;
        entry.analyser.maxDecibels=-28;
        entry.analyser.minDecibels=-85;
        entry.analyser.smoothingTimeConstant=.65;
        entry.source.connect(entry.analyser);
      }
      if(speaker) {
        const key=name.startsWith('ultimate-v2/')?'ultimate':'speech';
        if(!channels.has(speaker)) channels.set(speaker,{});
        const paths=channels.get(speaker);
        if(!paths[key]) {
          const input=gain(context,1);
          const spatial=speaker!==listener && camera && context.createPanner && spatialVoice(context,input,camera);
          paths[key]={input,position:spatial?.position,setRadio:connect(spatial?.panner??input,name,speaker)};
        }
        const path=paths[key];
        entry.source.connect(path.input);
        entry.position=path.position;
        entry.setRadio=path.setRadio;
      } else entry.source.connect(output);
    }
    if(name.startsWith('ultimate-v2/') && speaker) echoes.get(speaker).gain.value=1;
    entry.position?.(speaker,true);
    entry.setRadio?.(isDistant?.()??false,true);
    if(speaker) active.set(voice,{entry,speaker,isDistant});
  }
  function silence(speaker) {
    const echo=echoes.get(speaker);
    if(echo) echo.gain.value=0;
    for(const [voice,call] of active) if(call.speaker===speaker) {
      voice.pause();
      active.delete(voice);
    }
  }
  function update() {
    for(const [voice,{entry,speaker,isDistant}] of active) {
      if(speaker.hp<=0) {silence(speaker);continue;}
      if(voice.paused || voice.ended || voice.error) {active.delete(voice);continue;}
      entry.position?.(speaker,false);
      entry.setRadio?.(isDistant?.()??false,false);
    }
  }
  function reset(keepVoice) {
    for(const echo of echoes.values()) echo.gain.value=0;
    for(const voice of active.keys()) if(voice!==keepVoice) active.delete(voice);
  }
  function dispose() {
    reset();
    echoes.clear();
  }
  return {start,update,active,silence,reset,dispose};
}
