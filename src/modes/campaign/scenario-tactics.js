import {distance} from '../../maps/arena.js';
import {inAcid} from './infected-acid.js';
import {threatened} from './scenario-hunters.js';

// The safest way out can be sideways. The nearest enemy determines which
// way to retreat, independently of the priority target we're shooting.
export function combatLane(s,p,target,visible,retreat,onRail){
  const last=p.strafe;
  if(last&&last.retreat===retreat&&last.target===target&&last.until>s.time&&
     (last.wait||distance(p,last)>.15))return last;
  const {arena,party}=s;
  const heading=Math.atan2(target.x-p.x,target.z-p.z);
  const turn=retreat?Math.PI:distance(p,target)>13?1.18:Math.PI/2;
  const side=last?-last.side:p.slot===2?-1:1;
  const turns=retreat?[Math.PI,2.55,1.96,1.4,.85]:[turn,1.95,2.55,Math.PI];
  let best,score=-Infinity;
  const risky=q=>onRail(q,.4)||s.nest?.danger(q,.3)||s.pools.some(a=>inAcid(arena,a,q,.45))||
    s.mobs.some(z=>z.action&&!z.action.fired&&threatened(z.action,q,.35));
  // Try a shorter stride in tight aisles. Check the route as well as its
  // endpoint so a gap behind a pack doesn't look like a way through it.
  for(const length of [2.7,1.25]){
    for(const offset of turns)for(const sign of [side,-side]){
      if(offset===Math.PI&&sign!==side)continue;
      const angle=heading+offset*sign;
      const dx=Math.sin(angle)*length,dz=Math.cos(angle)*length;
      const to={x:p.x+dx,z:p.z+dz},mid={x:p.x+dx*.5,z:p.z+dz*.5};
      if(!arena.clear(to.x,to.z)||!arena.open(p,to,.33)||risky(to)||risky(mid))continue;
      let value=-Math.abs(offset-turn)+(sign===side?.25:0);
      if(!arena.open(to,target))value-=retreat?.5:3;
      for(const z of visible){
        const gap=distance(to,z),crossing=distance(mid,z);
        value-=Math.max(0,6-gap)+2*Math.max(0,3-crossing);
      }
      for(const ally of party)if(ally.hp&&ally!==p){
        value-=3*Math.max(0,1.6-distance(to,ally))+2*Math.max(0,1-distance(mid,ally));
      }
      value-=.7*Math.max(0,distance(to,s.me)-5);
      if(value>score){score=value;best={...to,side:sign};}
    }
    if(best)break;
  }
  const duration=!best ? .12 : retreat ? .28 : .52;
  p.strafe={...(best||{side,wait:true}),target,retreat,until:s.time+duration};
  return p.strafe;
}
