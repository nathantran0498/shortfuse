import {AnimationClip,InterpolateDiscrete,MathUtils,NumberKeyframeTrack,Quaternion,Vector3,VectorKeyframeTrack} from '../../vendor/three.module.min.js';

// Measured in mm from each magazine socket. Anchor the index knuckle
// on the exposed part of the box. Front is the leading edge at each pad.
// The pistols share a magazine mesh but have different grips and approach arcs.
export const magazines={
  ak:  {index:[-36,-102,-29],width:21,bottom:-222,front:[-56,-64,-74,-87],wrist:[9,-9,13],arc:[0,0,0]},
  mp5: {index:[-30,-103,-13],width:15,bottom:-218,front:[-27,-31,-35,-40],wrist:[10,-10,42],arc:[-21,12,14]},
  acr: {index:[-35,-87,-16],width:21,bottom:-180,front:[-36,-38,-40,-43],wrist:[10,6,33],arc:[-13,20,-6]},
  m1a: {index:[-34,-54,-16],width:19,bottom:-115,front:[-40,-40,-40,-42],wrist:[10,39,29],arc:[-27,22,8]},
  m700:{index:[-34,-46,-16],width:19,bottom:-68,front:[-40,-42,-42,-42],wrist:[10,47,29],arc:[-38,34,18]},
  usp:   {index:[100,-219,-467],wrist:[-3,-4,-13],arc:[-10,8,2]},
  p228:  {index:[99,-222,-464],wrist:[-5,-6,-11],arc:[-27,14,-9]},
  bm93r: {index:[99,-222,-464],wrist:[-5,-6,-11],arc:[-27,14,-9]},
  deagle:{index:[97,-225,-469],wrist:[-7,-9,-15],arc:[12,-7,11]}
};

const smooth=MathUtils.smoothstep;
const exchange=.975;
export function floorPlateSlide(profile,t) {
  // Slide down to the pistol's floor plate before it meets the grip.
  return profile.front?0:22*smooth(t,1.14,1.34);
}

export function grasp(id,t) {
  if(!magazines[id].front) return smooth(t,.68,.79)*(1-smooth(t,1.34,1.43));
  const take=id==='ak'?smooth(t,.32,.53):smooth(t,.2,.43);
  return take*(1-smooth(t,1.714,1.81));
}

export function carriedMagazine(gun,id,t) {
  const rifle=!!magazines[id].front;
  const fresh=!rifle || id==='ak' || t>=exchange;
  return gun.getObjectByName((rifle?'AK':'')+(fresh?'Fresh':'')+'Magazine');
}

// Offset from the shared source pose in weapon coordinates. Pull straight
// out of the well, then sweep toward the belt. Reverse on the way in.
function arc(profile,t,out) {
  const travel=profile.front
    ?smooth(t,.54,.73)*(1-smooth(t,.73,.94))+smooth(t,1.06,1.35)*(1-smooth(t,1.35,1.54))
    :smooth(t,.72,.88)*(1-smooth(t,.88,1.08));
  return out.fromArray(profile.arc).multiplyScalar(.001*travel);
}

function magazineOffset(id,t,rotation,out,extra) {
  const profile=magazines[id];
  out.fromArray(profile.wrist);
  out.y-=floorPlateSlide(profile,t);
  return out.multiplyScalar(.001*grasp(id,t)).applyQuaternion(rotation).add(arc(profile,t,extra));
}

const variants=new WeakMap();
export function magazineClip(source,id) {
  const profile=magazines[id];
  if(!profile) return source;
  if(!variants.has(source)) variants.set(source,new Map());
  const cache=variants.get(source);
  if(cache.has(id)) return cache.get(id);
  const rifle=!!profile.front,prefix=rifle?'AK':'',gun=rifle?'AK47':'USP';
  const old=prefix+'Magazine',fresh=prefix+'FreshMagazine';
  const tracks=source.tracks.slice();
  const sample=name=>tracks.find(t=>t.name===name)?.createInterpolant();
  const arm=tracks.some(t=>t.name==='forearmL.position');
  const turn=new Quaternion(),offset=new Vector3(),extra=new Vector3(),point=new Vector3();
  const times=[];
  for(let i=0;i/120<source.duration-.00001;i++) times.push(i/120);
  times.push(source.duration);
  function move(name,adjust) {
    const curve=sample(name),values=[];
    for(const t of times) {
      adjust(t,point.fromArray(curve.evaluate(t)));
      point.toArray(values,values.length);
    }
    tracks[tracks.findIndex(t=>t.name===name)]=new VectorKeyframeTrack(name,times,values);
  }
  if(id!=='ak') {
    // The two meshes exchange places at full scale. Scaling them over
    // several frames makes a short magazine appear to vanish in the palm.
    for(const part of [old,fresh]) {
      const name=part+'.scale',index=tracks.findIndex(t=>t.name===name);
      const change=rifle?[0,exchange,1.82]:[0,part===old?.755:.625,1.355];
      const on=part===old?[1,0,1]:[0,1,0];
      tracks[index]=new VectorKeyframeTrack(name,change,on.flatMap(x=>[x,x,x]),InterpolateDiscrete);
      // Spent pistol magazines fall freely. Only the spare is carried.
      if(rifle || part===fresh) move(part+'.position',(t,p)=>p.add(arc(profile,t,offset)));
      // Eject to the right, away from the forearm reaching for the spare.
      else if(arm) move(part+'.position',(t,p)=>{p.x+=.19*smooth(t,.39,.62);});
    }
  }
  if(arm) {
    const weapon=sample(gun+'.quaternion');
    const oldRot=sample(old+'.quaternion'),newRot=sample(fresh+'.quaternion');
    move('forearmL.position',(t,p)=>{
      const grip=rifle && id!=='ak' && t<exchange?oldRot:newRot;
      magazineOffset(id,t,turn.fromArray(grip.evaluate(t)),offset,extra);
      if(weapon) offset.applyQuaternion(turn.fromArray(weapon.evaluate(t)));
      p.add(offset);
    });
    // A seekable clock for the glove solve, including paused spectator
    // playback and the model viewer. The mixer restores it on interruption.
    if(id==='ak') {
      // Once the spare locks in, start releasing the right grip earlier.
      // Map the glove clock too, so the left hand still follows the box.
      const timing=t=>t-.039*(smooth(t,1.714,1.835)-smooth(t,1.835,1.99));
      for(let i=0;i<tracks.length;i++) {
        const track=tracks[i]=tracks[i].clone();
        track.times=track.times.map(timing);
      }
      tracks.push(new NumberKeyframeTrack(gun+'.userData[magTime]',times.map(timing),times));
    } else tracks.push(new NumberKeyframeTrack(gun+'.userData[magTime]',[0,source.duration],[0,source.duration]));
  }
  const result=new AnimationClip(source.name,source.duration,tracks);
  cache.set(id,result);
  return result;
}
