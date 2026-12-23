// One shared radio bus and one echo bus. Each active teammate controls only
// their own send, so simultaneous calls can be heard at different distances.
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

export function createVoiceEffects(context,output) {
  let radio,echo;
  const active=new Map();
  function connect(source,name) {
    if(name.startsWith('ultimate-v2/')) {
      source.connect(echo??=echoBus(context,output));
      return;
    }
    if(!name.startsWith('abilities/') && !name.startsWith('combat/') && !name.startsWith('round/')) {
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
  function start(voice,setRadio,isDistant) {
    if(!setRadio) return;
    setRadio(isDistant?.()??false,true);
    if(isDistant) active.set(voice,{setRadio,isDistant});
    else active.delete(voice);
  }
  function update() {
    for(const [voice,call] of active) {
      if(voice.paused || voice.ended) active.delete(voice);
      else call.setRadio(call.isDistant(),false);
    }
  }
  return {connect,start,update};
}
