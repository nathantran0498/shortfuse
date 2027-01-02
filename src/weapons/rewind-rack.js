import {Vector3,Quaternion,MathUtils} from '../../vendor/three.module.min.js';

// Fitted for the width of the cassette door, in the slide's local frame.
// Offset (mm), rotation vector (rad), then thumb through little finger
// spread (rad). These are rotations at existing joints, with no scaling.
const poses={
  Amore:[29.65,49.24,1.0,-0.1348,-0.1756,0.3022,-0.4984,-0.124,-0.3146,-0.2762,-0.0142,-0.054],
  Bastion:[18.73,38.88,1.0,-0.2058,-0.29,-0.106,-0.2982,0.2826,0.095,0.0774,0.0888,-0.49],
  Bruma:[21.72,43.59,1.0,-0.1638,-0.1088,0.1522,-0.3492,0.1638,-0.023,0.1964,0.3006,0.124],
  Coda:[25.27,42.43,1.0,-0.2656,-0.1314,0.0884,-0.222,0.1416,-0.0322,0.0562,0.3044],
  Dune:[19.67,36.31,1.0,-0.4,-0.3126,0.0958,-0.25,0.2536,0.015,0.0398,0.118],
  Miro:[21.15,37.4,1.0,-0.1198,-0.2704,0.1572,-0.48,-0.0056,0.0794,0.26,0.3598,0.256],
  Myth:[7.1,40.84,1.0,-0.4,-0.1152,0.0882,-0.3458,0.2116,0.0258,0.1654,0.7798,-0.45],
  Scout:[15.61,27.54,1.0,-0.1802,-0.3456,0.2544,-0.0024,-0.0772,0.1722,0.26,-0.3416],
  Speare:[29.34,37.57,1.0,-0.3044,-0.222,0.1478,-0.2806,0.173,-0.0576,-0.0264,0.1982],
  Suture:[23.64,39.55,1.0,-0.2782,-0.1402,0.1154,-0.2298,0.1004,-0.077,-0.0124,0.2698],
  Vitra:[29.63,42.69,1.0,-0.1092,-0.2298,0.158,-0.2728,0.052,-0.1446,-0.085,0.1672],
  Warden:[36.72,38.03,1.0,-0.3558,-0.0772,0.2576,-0.6132,-0.2084,-0.354,0.26,-0.2816,-0.192]
};

// The slimmer USP.S slide needs less knuckle spread. X/Y offsets (mm)
// then thumb through little finger corrections (rad) for each glove.
const slimFit={
  Warden:[1.8,-1,0,-0.0855,-0.0200,0,-0.1082],
  Scout:[0,0,0.0994,-0.0584,0,0,-0.0991],
  Bastion:[1.15,-1,0,-0.0788,-0.0153,-0.0901,-0.1037],
  Myth:[0,0,0,-0.0833,-0.0697,-0.0878,0],
  Miro:[2,-2,0,-0.0652,0,0,0],
  Suture:[0,0,0.053,-0.0606,-0.0108,-0.0697,0],
  Speare:[0,0,0.049,-0.0516,0.0005,-0.0334,-0.0923],
  Bruma:[1.6,-0.3,0.1078,0,-0.075,0,0],
  Dune:[0,0,0.0712,-0.0788,-0.021,-0.0244,-0.0833],
  Amore:[1,-0.5,0.1022,-0.0697,-0.0017,-0.038,0],
  Vitra:[0,0,0.033,-0.0493,-0.0063,-0.0606,-0.1037],
  Coda:[0,0,0.056,-0.0448,0.0051,-0.047,-0.0923]
};

// Additional corrections in the slide frame, keyed by GLB finish (or the
// stock weapon id). Lateral shift in mm, then thumb to little finger in rad.
// Apply only while the support hand takes the slide, never to the magazine.
const rackTrim={
  'The Hive - P228':{
    Amore:  [0,-.071,.021,0,0,0],
    Bastion:[0,0,.024,0,.025,.085],
    Bruma:  [0,-.108,0,0,0,0],
    Coda:   [0,-.045,.016,0,0,.042],
    Dune:   [0,-.064,.030,0,0,.034],
    Miro:   [0,0,.012,0,0,0],
    Myth:   [-.5,0,.027,.041,.064,0],
    Scout:  [0,-.022,.024,0,0,.126],
    Speare: [0,-.048,.015,0,0,.046],
    Suture: [0,-.044,.022,0,.030,0],
    Vitra:  [0,-.052,.024,0,.021,0],
    Warden: [-1.4,0,0,0,0,.045]
  },
  'Jadestone - P228':{
    Bruma:[0,.095,0,-.045,0,0]
  },
  'Rewind - B.M93R':{
    Amore:  [-1.2,0,.016,.014,.014,0],
    Bastion:[-1.5,0,.021,.021,.021,0],
    Miro:   [0,0,.013,0,0,0],
    Speare: [0,-.022,0,0,0,0],
    Vitra:  [0,-.044,.006,0,0,0],
    Warden: [-1.1,0,0,0,0,.018]
  },
  bm93r:{
    Bruma: [0,.115,-.087,0,0,0],
    Coda:  [0,.049,-.042,0,0,0],
    Scout: [0,.060,-.028,0,0,0],
    Speare:[0,.025,-.043,0,0,0],
    Suture:[0,.026,-.055,0,0,0]
  }
};

export function rewindRack(hero,pistol,forearm,palm,limit) {
  const fit=poses[hero];
  if(!fit || !pistol) return;
  const slide=pistol.getObjectByName('SlideAssembly'),spare=pistol.getObjectByName('FreshMagazine');
  const knuckles=['thumb','index','middle','ring','little'].map(name=>palm.getObjectByName('Glove_'+name+'01L'));
  const thumb=palm.getObjectByName('Glove_thumb02L');
  const frame=new Quaternion(),undo=new Quaternion(),turn=new Quaternion(),joint=new Quaternion();
  const pitch=new Vector3().fromArray(fit,3),angle=pitch.length();
  pitch.normalize();
  const offset=new Vector3(),pivot=new Vector3(),axis=new Vector3();
  const local=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.1);
  const ease=MathUtils.smoothstep;
  return ()=>{
    const {drawTime,magTime,weaponId}=pistol.userData;
    const slim=weaponId!=='bm93r' && weaponId!=='deagle';
    const adjust=slim && slimFit[hero];
    const drawing=drawTime;
    if(!weaponId || !pistol.visible || pistol.scale.x<.5) return;
    // The draw and reload share the slide pose but have different approaches.
    const t=magTime;
    if(drawing?drawTime<.158:!t) return;
    if(!drawing && t<.26) {
      // Unlace the support hand before dropping it to the belt.
      const leave=ease(t,.028,.115)-ease(t,.115,.26);
      forearm.position.add(offset.set(-.026,-.005,-.027).multiplyScalar(leave).applyQuaternion(pistol.quaternion));
    }
    if(!drawing && (hero==='Myth'||hero==='Bastion') && t>.41 && t<1.43) {
      // These two original glove rigs use the short-magazine hand path.
      const weight=ease(t,.41,.57)-ease(t,1.34,1.43);
      const base=weaponId==='bm93r'?-.052:(hero==='Myth'?-.0332:-.0348)+
        (weaponId==='deagle'?.006:weaponId==='p228'?(hero==='Myth'?.001:.003):0);
      offset.set(hero==='Myth'?-.01125:-.0076,base+.022*ease(t,1.14,1.34),-.0018).multiplyScalar(weight);
      offset.applyQuaternion(spare.quaternion).applyQuaternion(pistol.quaternion);
      forearm.position.add(offset);
    }
    if(!drawing && !(t>1.33 && t<1.951)) return;
    const take=drawing?ease(drawTime,.32,.397)-ease(drawTime,.587,.631):ease(t,1.45,1.54)-ease(t,1.705,1.795);
    // Clear the trigger guard on the way up, lift off before the slide
    // returns, then pass around the grip to meet the firing hand again.
    const out=drawing?ease(drawTime,.158,.297)-ease(drawTime,.321,.4)+ease(drawTime,.605,.668)-ease(drawTime,.711,.78):ease(t,hero==='Speare'?1.33:1.34,1.425)-ease(t,1.454,1.536)+ease(t,1.737,1.82)-ease(t,1.856,1.94);
    const up=drawing?ease(drawTime,.267,.343)-ease(drawTime,.373,.428)+ease(drawTime,.571,.617)-ease(drawTime,.655,.712):ease(t,1.41,1.505)-ease(t,1.525,1.579)+ease(t,1.705,1.757)-ease(t,1.776,1.875);
    frame.copy(pistol.quaternion).multiply(local);
    const trim=rackTrim[pistol.userData.rackProfile]?.[hero];
    offset.fromArray(fit).multiplyScalar(.001*take);
    if(trim) offset.x+=trim[0]*.001*take;
    if(adjust) {
      offset.x+=adjust[0]*.001*take;
      offset.y+=adjust[1]*.001*take;
    }

    if(weaponId==='deagle') {
      if(hero==='Miro') offset.x+=.0011*take;
      if(hero==='Vitra') offset.x+=.0006*take;
    }
    offset.x-=.091*out;
    offset.z-=(drawing && drawTime>.55?.052:.008)*out;
    offset.y+=.102*up;
    offset.applyQuaternion(frame);
    if(take>0) {
      undo.copy(frame).invert();
      for(const [i,bone] of knuckles.entries()) {
        joint.copy(forearm.quaternion).multiply(palm.quaternion);
        if(bone.parent!==palm) joint.multiply(bone.parent.quaternion);
        axis.set(0,0,1).applyQuaternion(frame).applyQuaternion(joint.invert());
        const spread=fit[6+i]+(adjust?adjust[i+2]:0)+(trim?trim[i+1]:0);
        bone.quaternion.premultiply(turn.setFromAxisAngle(axis,spread*take));
        limit(bone);
        if(i===0 && fit[11]) {
          axis.applyQuaternion(joint.copy(bone.quaternion).invert());
          thumb.quaternion.premultiply(turn.setFromAxisAngle(axis,fit[11]*take));
          limit(thumb);
        }
      }
      turn.setFromAxisAngle(pitch,angle*take).premultiply(frame).multiply(undo);
      pivot.set(.132,-.060,-.46).add(slide.position).applyQuaternion(pistol.quaternion).add(pistol.position);
      pivot.addScaledVector(axis.set(0,0,-1).applyQuaternion(frame),.057);
      forearm.position.sub(pivot).applyQuaternion(turn).add(pivot);
      forearm.quaternion.premultiply(turn);
    }
    forearm.position.add(offset);
  };
}
