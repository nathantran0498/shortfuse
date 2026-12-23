import {speareMotion,dashLag} from './speare-motion.js';
import {bindArm} from './case-motion.js?v=vitraArms1';
import {sleeves} from './uniforms.js?v=vitraArms1';

// The view rig is shared by the local camera and the spectator. Leave the
// current weapon's mixer untouched so a collision can end the dash early.
export function createDashView(rig,asset) {
  const mount=rig.getObjectByName('Presentation');
  for(const part of [...mount.children]) {
    if(part.name!=='GripHand' && part.name!=='SupportHand') mount.remove(part);
  }
  const setArms=arms=>sleeves(rig,'Speare',arms);
  setArms(asset);
  rig.visible=false;
  const arms=['L','R'].map(side=>bindArm(rig,side));
  const move=speareMotion(rig,arms);
  function pose(dash,yaw=0) {
    rig.visible=true;
    const lag=dashLag(dash,yaw);
    move('E',{age:dash.elapsed,raise:1,drop:0},null,lag);
  }
  return {rig,pose,setArms};
}
