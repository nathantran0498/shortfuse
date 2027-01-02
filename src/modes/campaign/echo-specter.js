// Shortfuse · ECHO. Seconds and metres. Values are also stored in GLB extras.
export const specterDefaults=Object.freeze({period:8,start:2,duration:3,fade:.28,speed:3.4,haste:1.35,interval:.6,frenzy:1.25,contact:.46,range:1.05});
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function specterPhase(time,config=specterDefaults) {
  const {start,period,duration,fade,haste,frenzy,interval,speed}=config;
  const elapsed=time-start;
  const phase=elapsed<0?elapsed:elapsed%period;
  const cloaked=phase>=0&&phase<duration;
  const conceal=cloaked?smooth(Math.min(phase,duration-phase)/fade):0;
  return {
    cloaked,conceal,
    remaining:cloaked?duration-phase:phase<0?-phase:period-phase,
    runSpeed:speed*(cloaked?haste:1),
    attackInterval:interval/(cloaked?frenzy:1)
  };
}

// One state per enemy. Keep attack phase across speed changes and never bank
// contacts when the target dies, breaks line of sight or leaves melee range.
export function createSpecter(config=specterDefaults) {
  let time=0, progress=0, next='R', swinging=false, contact=false, dead=false;
  function step(dt,{distance=Infinity,clear=true,alive=true}={}) {
    if(!Number.isFinite(dt)||dt<0)throw new RangeError('Invalid Specter frame');
    if(!alive)dead=true;
    if(dead)return {clip:'Fall',conceal:0,cloaked:false,runSpeed:0,hits:[]};
    const hits=[],end=time+dt;
    if(!clear||distance>config.range){
      if(swinging&&contact)next=next==='R'?'L':'R';
      time=end;progress=0;swinging=contact=false;
      const phase=specterPhase(time,config);
      return {...phase,clip:phase.cloaked?'Sprint':'Run',hits};
    }
    swinging=true;
    while(time<end){
      const phase=specterPhase(time,config);
      const stop=Math.min(end,time+Math.max(1e-9,phase.remaining));
      const delta=(stop-time)/phase.attackInterval;
      if(!contact&&progress+delta>=config.contact-1e-10){
        hits.push({hand:next,time:time+(config.contact-progress)*phase.attackInterval});
        contact=true;
      }
      if(progress+delta>=1-1e-10){
        time=Math.min(stop,time+(1-progress)*phase.attackInterval);
        progress=0;contact=false;next=next==='R'?'L':'R';
      } else {
        progress+=delta;time=stop;
      }
    }
    const phase=specterPhase(time,config);
    return {...phase,clip:phase.cloaked?'Frenzy':'Combo',hand:next,
      clipTime:((next==='R'?0:1)+progress)*phase.attackInterval,hits};
  }
  return {step};
}
