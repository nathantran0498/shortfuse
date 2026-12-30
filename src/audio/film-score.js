// Keep the soundtrack on the same AudioContext as the action cues. Suspending
// the context pauses both, while the effects slider leaves the score alone.
export function filmScore(context,output,url,level){
  const request=new AbortController();
  const bus=context.createGain();
  bus.connect(output);
  let buffer,source,origin,loading=false;
  function mix(value){
    bus.gain.setTargetAtTime(value*.64,context.currentTime,.025);
    if(!value||loading||request.signal.aborted)return;
    loading=true;
    fetch(url,{signal:request.signal}).then(r=>{
      if(!r.ok)throw Error('HTTP '+r.status);
      return r.arrayBuffer();
    }).then(bytes=>context.decodeAudioData(bytes)).then(data=>{
      if(!request.signal.aborted)buffer=data;
    }).catch(err=>{
      if(!request.signal.aborted)console.warn('Không tải được nhạc chuyển màn',url,err.message);
    });
  }
  bus.gain.value=level*.64;
  mix(level);
  function silence(){
    if(!source)return;
    const now=context.currentTime;
    source.fade.gain.setTargetAtTime(0,now,.006);
    source.node.stop(now+.035);
    source=null;
  }
  function sync(time){
    if(!buffer||time<0||time>=buffer.duration)return;
    const now=context.currentTime;
    // Late decoding or a long render stall must not restart the intro.
    if(source&&Math.abs(now-origin-time)<.32)return;
    silence();
    const node=context.createBufferSource(),fade=context.createGain();
    node.buffer=buffer;
    fade.gain.value=0;
    fade.gain.setTargetAtTime(1,now,.009);
    node.connect(fade).connect(bus);
    node.onended=()=>{node.disconnect();fade.disconnect();};
    node.start(now,time);
    origin=now-time;
    source={node,fade};
  }
  function dispose(){
    request.abort();buffer=null;silence();
  }
  return {mix,sync,dispose};
}
