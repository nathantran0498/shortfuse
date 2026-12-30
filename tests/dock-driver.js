import {uv} from '../src/modes/campaign/scenario-stages.js';
import {lift} from '../src/modes/campaign/greenhouse-mission.js';
// Simulate interactions for campaign economy / transfer tests. Travel and
// gate reachability are exercised separately in dock.mjs.
export function operateDock(s){
  if(s.nest){
    const d=s.nest;
    const target=!d.wave&&!d.done?d.targetsLeft[0]:d.wave===1?d.axe||(d.carrier===s.me?d.wires[0]:null):
      s.uv&&!s.uv.cooldown?uv.pads[s.uv.index]:null;
    s.interact=!!target;
    if(target)Object.assign(s.me,{x:target.x,z:target.z});
    if(d.lock)d.shoot(d.lock,150,s.me);
    return;
  }
  if(s.uv){
    const g=s.garden;
    const dest=!s.uv.cooldown?uv.pads[s.uv.index]:g?.core||(g?.carrier===s.me||g?.arrived?lift:
      g?.wave===2&&!g.done?g.beams[0]:null);
    if(dest)Object.assign(s.me,{x:dest.x,z:dest.z});
    if(g?.needsLight&&s.uv.active)for(const f of g.flowers)g.shoot(f,200,s.me);
    return;
  }
  if(!s.objective||s.garden)return;
  const target=s.station?.escorting?s.station.drone:s.objective.targets()[0];
  s.interact=!!target&&!s.station?.escorting;
  if(target)Object.assign(s.me,{x:target.x,z:target.z});
}
