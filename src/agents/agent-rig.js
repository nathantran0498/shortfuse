import {Bone,Group,Quaternion,Skeleton,Vector3} from '../../vendor/three.module.min.js';

// Rest landmarks in millimetres. Left and right sleeves are asymmetric in
// the source pose. Wrists are the attachment points of the actual hand meshes.
// Per side: shoulder socket, elbow. The arm lengths are derived, never scaled
// from the agent's overall height.
const arms={
  Warden:[[-209,1456,-63,-156,1246,-303],[212,1455,-61,222,1251,-310]],
  Scout:  [[-201,1443,-66,-156,1246,-302],[202,1443,-66,221,1251,-310]],
  Miro:   [[-184,1440,-69,-154,1241,-301],[185,1441,-69,220,1249,-307]],
  Bruma:  [[-179,1414,-61,-158,1226,-295],[182,1413,-62,214,1233,-302]],
  Dune:   [[-208,1447,-65,-161,1246,-304],[209,1446,-65,224,1250,-310]],
  Bastion:[[-219,1450,-64,-165,1242,-305],[218,1450,-65,228,1254,-312]],
  Myth:   [[-187,1443,-71,-156,1246,-304],[184,1442,-69,218,1253,-309]],
  Suture: [[-180,1444,-68,-149,1245,-301],[182,1444,-68,211,1254,-305]],
  Speare: [[-203,1450,-61,-147,1244,-313],[204,1452,-61,212,1256,-318]],
  Amore:  [[-189,1448,-62,-157,1247,-300],[191,1449,-61,218,1256,-307]],
  Vitra:  [[-180,1410,-59,-165,1224,-286],[181,1410,-59,212,1227,-289]],
  Coda:   [[-196,1442,-68,-159,1251,-298],[198,1445,-68,218,1258,-303]]
};
const v=()=>new Vector3();
const q=()=>new Quaternion();

// Two-bone retargeting in clavicle space. Keep the original elbow pole
// and wrist frame even for clips that animate wrist translation directly.
function arm(side,landmarks,source,bones,inverses) {
  const index=name=>source.findIndex(b=>b.name===name+side);
  const a=index('UpperArm'),b=index('forearm'),c=index('wrist');
  const upper=bones[a],fore=bones[b],hand=bones[c];
  const bind=i=>v().setFromMatrixPosition(inverses[i].clone().invert());
  const shoulder=v().fromArray(landmarks).multiplyScalar(.001);
  const elbow=v().fromArray(landmarks,3).multiplyScalar(.001);
  upper.position.copy(shoulder).sub(bind(index('Clavicle')));
  const correction=elbow.clone().sub(bind(b));
  const u=elbow.clone().sub(shoulder),f=bind(c).sub(elbow);
  const l=u.length(),r=f.length();
  const uq=q(),fq=q(),inv=q(),axis=v(),pole=v(),target=v(),offset=v(),temp=v();
  inverses[a].setPosition(-shoulder.x,-shoulder.y,-shoulder.z);
  inverses[b].setPosition(-elbow.x,-elbow.y,-elbow.z);
  function aim(rot,rest,delta) {
    temp.copy(rest).applyQuaternion(rot).normalize();
    rot.premultiply(inv.setFromUnitVectors(temp,delta.normalize()));
  }
  return ()=>{
    uq.copy(source[a].quaternion);
    fq.multiplyQuaternions(uq,source[b].quaternion);
    pole.copy(source[b].position).applyQuaternion(uq).add(source[a].position).sub(upper.position);
    target.copy(source[c].position).applyQuaternion(fq).add(pole);
    pole.add(temp.copy(correction).applyQuaternion(uq));
    const d=Math.max(.00001,target.length());
    axis.copy(target).divideScalar(d);
    pole.addScaledVector(axis,-pole.dot(axis));
    if(pole.lengthSq()<1e-9) pole.set(side==='L'?-1:1,-1,0).projectOnPlane(axis);
    const along=d>=l+r?d*l/(l+r):(l*l-r*r+d*d)/(2*d);
    offset.copy(axis).multiplyScalar(along).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,l*l-along*along)));
    hand.quaternion.premultiply(fq);
    target.sub(offset);
    aim(uq,u,offset);
    aim(fq,f,target);
    upper.quaternion.copy(uq);
    fore.quaternion.copy(uq).invert().multiply(fq);
    hand.quaternion.premultiply(inv.copy(fq).invert());
    // Fully extended clips may need a few millimetres of extra reach.
    const stretch=Math.max(1,d/(l+r));
    fore.position.copy(u).multiplyScalar(stretch);
    hand.position.copy(f).multiplyScalar(stretch);
  };
}

export function buildAgentRig(scene,driver,hero) {
  const root=new Group(),src=driver.bones;
  root.name=hero+'Armature';
  const bones=src.map(b=>{
    const bone=new Bone();
    bone.name=hero+'_'+b.name;
    return bone;
  });
  const inverse=driver.boneInverses.map(m=>m.clone());
  src.forEach((b,i)=>(bones[src.indexOf(b.parent)]||root).add(bones[i]));
  const solve=arms[hero].map((points,i)=>arm(i?'R':'L',points,src,bones,inverse));
  const skeleton=new Skeleton(bones,inverse);
  const copyPosition=src.map(b=>!b.name.startsWith('UpperArm'));
  // Sample after all weapon, ability, recoil and hit-reaction mixers. Only
  // the control rig receives animation tracks. Meshes own their bind data.
  root.updateMatrixWorld=function(force) {
    for(let i=0;i<src.length;i++) {
      if(copyPosition[i]) bones[i].position.copy(src[i].position);
      bones[i].quaternion.copy(src[i].quaternion);
      bones[i].scale.copy(src[i].scale);
    }
    for(const solveArm of solve) solveArm();
    Group.prototype.updateMatrixWorld.call(this,force);
  };
  scene.add(root);
  root.updateMatrixWorld(true);
  return {root,skeleton,dispose(){root.removeFromParent();skeleton.dispose();}};
}
