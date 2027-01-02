// Phase-local reinforcement clock. Missing a slot (full arena, repairs, or a
// paused game) never banks multiple groups. The first repair restarts combat.
export function objectivePressure(first=0){
  let next=first,paused=false;
  return {
    reset(at){next=at;paused=false},
    due(now,interval,{done=false,repair=false,busy=false}={}){
      if(done)return false;
      if(repair){paused=true;return false}
      if(paused){paused=false;next=now}
      if(busy||now+1e-8<next)return false;
      next=now+interval;
      return true;
    }
  };
}
