import {objectivePressure} from './objective-pressure.js';
import {codes,types} from './scenario-stages.js';

// A phase owns a repeating set of formations. Only the current pack and
// mandatory bosses count towards cleanup. Future packs never block extraction.
export function reinforcements(s,add){
  const w=s.wavePlan,mission=s.objective,queue=[];
  const bosses=new Set(w.groups.join('').split('').filter(c=>types[codes[c]].boss));
  const waitForSignal=s.wave===3&&(!!s.dock||!!s.station);
  const clock=objectivePressure(1.6);
  let index=0,signal=false,powerReady=false;
  s.remaining=0;
  function closed(){
    if(mission.done)return true;
    // Boarding and the lift require an empty arena before they can finish.
    if(s.station?.arrived||s.dock?.arrived||s.garden?.powered)return true;
    return s.nest?.wave===2&&s.nest.alphaKilled&&!s.nest.needsLight;
  }
  function schedule(group,at,brood=false){
    const spacing=brood ? .48 : Math.min(w.spawnSpacing,w.interval/group.length);
    let count=0;
    for(const code of group){
      const type=codes[code],boss=types[type].boss;
      if(boss){
        if(!bosses.delete(code))continue;
      }else if(!brood&&s.remaining>=w.liveLimit)continue;
      const front=boss||(!index&&!s.wave&&s.stage.id===1);
      const gate=brood?s.nest.broodGate():front?0:(index*2+count+s.wave)%w.doors;
      queue.push({type,gate,brood,at:at+count*spacing,lesson:s.garden?.tutorial&&!index&&!count});
      s.remaining++;count++;
    }
    if(brood)queue.sort((a,b)=>a.at-b.at);
  }
  function pack(at){
    const group=w.groups[index%w.groups.length];
    // The Brute and Butcher belong to the defense after the rescue call.
    schedule(waitForSignal&&!mission.active?[...group].filter(c=>!types[codes[c]].boss).join(''):group,at);
    index++;
  }
  if(w.final)pack(1.6);
  function advance(){
    const broken=s.dock?.defending&&!s.dock.device.hp;
    // No queued grunts can materialise behind a player after the objective
    // or during a blackout. Keep required bosses, released once on repair.
    const done=closed();
    if((done||broken)&&!w.final){
      for(let i=queue.length-1;i>=0;i--){
        if(types[queue[i].type].boss)continue;
        queue.splice(i,1);s.remaining--;
      }
    }
    if(!w.final&&!s.intermission){
      if(done){
        // Fast teams still face the required boss exactly once.
        if(bosses.size&&!s.garden?.powered)schedule([...bosses].join(''),s.clock);
      }else{
        if(s.dock?.generatorPending&&!powerReady){
          // Refuelling is an intermediate milestone. Press the switch under
          // attack, even if the last pack fell just before the second fill.
          powerReady=true;clock.reset(s.clock);
        }
        if(index&&waitForSignal&&mission.active&&!signal){
          signal=true;index=1;
          // Dispatch starts the train clock even if the entry pack is
          // still arriving. Do not delay the last pack past the train.
          clock.reset(s.clock+(s.station?Math.max(0,w.interval-mission.elapsed):0));
        }
        if(clock.due(s.clock,w.interval,{repair:broken,busy:!!queue.length}))pack(s.clock);
      }
    }
    if(!broken&&queue.length&&s.clock+1e-8>=queue[0].at&&s.mobs.filter(z=>z.hp).length<w.liveLimit)add(queue.shift());
  }
  function brood(boss){
    const group=w.guards[boss.phase-1];
    const solo=s.party.filter(p=>p.hp).length===1;
    schedule(solo?group.slice(0,Math.ceil(group.length/2)):group,s.clock+.3,true);
  }
  return {advance,brood};
}
