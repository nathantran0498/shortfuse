import {prepareCocoon} from '../../audio/cocoon-audio.js';
import {synthesize} from '../../audio/weapon-audio.js';
import {wardenPlayer,studioDialogue} from '../../audio/warden-audio.js';
import {weatherPlayer} from '../../audio/bruma-audio.js';

// The scored Warden take owns the room clock. Other casts use the same
// audio context but emit individual cues on the simulator's contact events.
export function studioAudio() {
  const warden=wardenPlayer(),weather=weatherPlayer();
  const speakers=new Map(),buffers=new Map(),sources=new Set();
  let ctx,speech,request;
  function unlock(){ctx=warden.unlock();}
  function clear(){
    warden.clear();weather.clear();speech?.clear();
    for(const node of sources){node.stop();node.disconnect();}
    sources.clear();
  }
  function play(name,speed){
    if(!buffers.has(name)){
      if(name==='cocoonContain') return;
      const samples=synthesize(name,ctx.sampleRate);
      const buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);
      buffer.copyToChannel(samples,0);buffers.set(name,buffer);
    }
    const node=ctx.createBufferSource();
    node.buffer=buffers.get(name);node.playbackRate.value=speed;
    const gain=ctx.createGain();gain.gain.value=name==='cocoonContain'?.06:.32;
    node.connect(gain);gain.connect(ctx.destination);
    node.onended=()=>{sources.delete(node);node.disconnect();gain.disconnect();};
    sources.add(node);node.start();
  }
  function update(action,speed,paused,enemy) {
    if(!action)return;
    if(ctx && action.kind==='cocoon' && !request) {
      request=new AbortController();
      prepareCocoon(ctx,buffers,request.signal);
    }
    if(action.kind==='warden')return warden.update(action,speed,paused,enemy);
    if(!speakers.has(action.hero))speakers.set(action.hero,studioDialogue(action.hero));
    speech=speakers.get(action.hero);
    speech.update(action,speed,paused,enemy);
    weather.update(action,speed,paused);
    if(paused) {
      for(const node of sources)node.stop();
      return;
    }
    if(ctx?.state==='running') {
      for(const node of sources)node.playbackRate.value=speed;
      for(const name of new Set(action.sounds))play(name,speed);
    }
    action.sounds.length=0;
  }
  return {unlock,clear,update,elapsed:warden.elapsed};
}
