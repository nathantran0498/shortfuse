import * as T from '../../vendor/three.module.min.js';

// Scout faces local -Z. Name clips by the source, not the direction of travel.
export function incoming(target,source,yaw) {
  const dx=source.x-target.x, dz=source.z-target.z;
  const x=Math.cos(yaw)*dx-Math.sin(yaw)*dz;
  const z=Math.sin(yaw)*dx+Math.cos(yaw)*dz;
  return Math.abs(x)>Math.abs(z) ? (x>0?'Right':'Left') : (z>0?'Back':'Front');
}

export function createReaction(scene,animations) {
  const mixer=new T.AnimationMixer(scene);
  const weapon=scene.getObjectByName('Presentation');
  const hits=new Map();
  // Sample the short local offsets on top of the current walk and weapon pose.
  // Restore after drawing so the other mixers never read a displaced skeleton.
  for(const clip of animations.filter(c=>c.name.startsWith('Hit'))) {
    const tracks=clip.tracks.map(track=>{
      const [bone,key]=track.name.split('.');
      const value=scene.getObjectByName(bone)[key];
      return {value,saved:value.clone(),delta:value.clone(),sample:track.createInterpolant(),
        origin:value.clone().fromArray(track.values)};
    });
    hits.set(clip.name,{tracks,duration:clip.duration});
  }
  let hit,fall,age=0;
  function reset() {
    mixer.stopAllAction();
    scene.userData.deform?.reset?.();
    weapon.visible=true;
    hit=fall=null;
    age=0;
  }
  function play(name,source) {
    age=0;
    // The native skeleton already flinches in pose(). Applying the driver's
    // offsets again after the weapon socket is solved displaces only the prop.
    const native=scene.userData.deform;
    native?.hit?.(name,source);
    hit=native?.hit?null:hits.get(name);
    if(!source) return;
    weapon.visible=false;
    fall=mixer.clipAction(T.AnimationClip.findByName(animations,'Death'+source));
    fall.setLoop(T.LoopOnce,1);
    fall.clampWhenFinished=true;
    fall.reset().play();
  }
  function update(dt) {
    age+=dt;
    if(hit && age>=hit.duration) hit=null;
    if(fall) {
      fall.weight=Math.min(1,age/.14);
      mixer.update(dt);
    }
  }
  function apply() {
    if(!hit) return;
    for(const {value,saved,delta,sample,origin} of hit.tracks) {
      saved.copy(value);
      delta.fromArray(sample.evaluate(age));
      if(value.isQuaternion) value.multiply(delta);
      else value.add(delta.sub(origin));
    }
  }
  function restore() {
    if(hit) for(const {value,saved} of hit.tracks) value.copy(saved);
  }
  return {play,reset,update,apply,restore};
}

// A single dynamic draw call for every live streak. The tapered ends shrink
// to a point as the burst dissipates, with a wider and longer fan for helmets.
export function createSparks(scene,random=Math.random) {
  const max=192, pool=Array.from({length:max},()=>({
    position:new T.Vector3(),velocity:new T.Vector3(),life:0
  }));
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:0xffffff,fog:false,toneMapped:false}),max);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  scene.add(mesh);
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),stamp=new T.Object3D();
  let next=0;
  function burst(point,zone,angle,scale=1) {
    const head=zone==='head', count=head?17:zone==='body'?7:5;
    const start=random()*Math.PI*2;
    for(let i=0;i<count;i++) {
      const spark=pool[next++%max];
      const a=start+(i+random()*.65)*2*Math.PI/count;
      const speed=scale*(head?2.5:1.45)*(.55+random()*.7);
      spark.velocity.set(Math.cos(a),Math.sin(a),.18+random()*.72)
        .applyAxisAngle(up,angle).multiplyScalar(speed);
      spark.position.copy(point).addScaledVector(spark.velocity,.018);
      spark.length=speed*(head?.057:.034);
      spark.width=scale*(head?.015:.011)*(.72+random()*.53);
      spark.gravity=scale*6;
      spark.life=spark.duration=(head?.245:.155)+random()*.065;
    }
  }
  function update(dt) {
    mesh.count=0;
    for(const s of pool) {
      if(s.life<=0 || (s.life-=dt)<=0) continue;
      s.velocity.y-=s.gravity*dt;
      stamp.position.copy(s.position.addScaledVector(s.velocity,dt));
      stamp.quaternion.setFromUnitVectors(up,axis.copy(s.velocity).normalize());
      const fade=Math.sqrt(s.life/s.duration);
      stamp.scale.set(s.width,s.length,s.width).multiplyScalar(fade);
      stamp.updateMatrix();
      mesh.setMatrixAt(mesh.count++,stamp.matrix);
    }
    if(mesh.count) mesh.instanceMatrix.needsUpdate=true;
  }
  function clear() {
    next=0;
    for(const s of pool) s.life=0;
    mesh.count=0;
  }
  return {burst,update,clear};
}
