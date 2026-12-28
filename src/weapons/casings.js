import * as T from '../../vendor/three.module.min.js';

// Ejection ports in the common rig's local coordinates. The last two
// values scale the width and length of the shared brass mesh.
const ports={
  ak:  [.037,.114,-.093,1,1],
  m1a: [.035,.121,-.096,1.04,1.18],
  mp5: [.033,.116,-.093,.86,.52],
  acr: [.038,.116,-.104,.88,1.01],
  m700:[.033,.122,-.048,1.1,1.25],
  usp: [.146,-.072,-.542,.95,.54],
  bm93r:[.146,-.073,-.542,.86,.51],
  p228:[.146,-.073,-.542,.86,.51],
  deagle:[.148,-.071,-.54,1.15,.74]
};

function brass() {
  // Lip, recessed rim, shoulder and dark open mouth.
  const profile=[[0,-21],[6,-21],[6,-19],[5,-19],[5,-17],[6,-16],
    [5.7,13],[4.7,16],[4.7,21],[3.8,21],[3.8,14],[0,14]];
  const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r*.001,y*.001)),12);
  const color=[],tint=new T.Color();
  for(let i=0;i<geometry.attributes.position.count;i++) {
    const row=i%profile.length;
    tint.set(row>=10?0x412917:row===8||row===1?0xffe891:row===4?0x915420:0xe3a342);
    color.push(tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
  return geometry;
}

const geometry=brass();
const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.51,roughness:.29,emissive:0x281703});

// A single bounded batch for each render pass. Cases leave the gun at
// emission time, so subsequent recoil, reloads and switches cannot move them.
export function createCasings(scene,capacity=96) {
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.name='Ejected brass';
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  const temp=new T.Object3D(),orientation=new T.Quaternion();
  const pool=Array.from({length:capacity},()=>({
    position:new T.Vector3(),velocity:new T.Vector3(),rotation:new T.Euler(),
    size:new T.Vector3(),spin:new T.Vector3(),age:0
  }));
  let count=0;
  function clear() { mesh.visible=false;mesh.count=count=0; }
  clear();
  function write(index,c) {
    temp.position.copy(c.position);
    temp.rotation.copy(c.rotation);
    temp.scale.copy(c.size);
    temp.updateMatrix();
    mesh.setMatrixAt(index,temp.matrix);
  }
  function emit(rig,id) {
    const pistol=id==='usp'||id==='p228'||id==='bm93r'||id==='deagle';
    const gun=rig.getObjectByName(pistol?'USP':'AK47');
    if(!gun || !ports[id]) return;
    const [x,y,z,width,length]=ports[id];
    // Recycle the oldest entry without disturbing the other instance matrices.
    let index=count;
    if(count<capacity) count++;
    else {
      index=0;
      for(let i=1;i<count;i++) if(pool[i].age>pool[index].age) index=i;
    }
    const c=pool[index];
    c.age=0;
    c.position.set(x,y,z);
    gun.localToWorld(c.position);
    gun.getWorldQuaternion(orientation);
    c.size.set(width,length,width);
    c.rotation.setFromQuaternion(orientation);
    c.rotation.x-=Math.PI/2;
    c.velocity.set(1.22+Math.random()*.49,1.26+Math.random()*.6,.21+Math.random()*.55)
      .applyQuaternion(orientation);
    c.spin.set(14+Math.random()*21,6+Math.random()*7,Math.random()*24-12);
    write(index,c);
    mesh.visible=true;
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=true;
  }
  function update(dt) {
    if(!count) return;
    for(let i=0;i<count;) {
      const c=pool[i];
      c.age+=dt;
      if(c.age>=.74) {
        pool[i]=pool[--count];pool[count]=c;
        continue;
      }
      c.position.addScaledVector(c.velocity,dt);
      c.position.y-=4.905*dt*dt;
      c.velocity.y-=9.81*dt;
      c.rotation.x+=c.spin.x*dt;
      c.rotation.y+=c.spin.y*dt;
      c.rotation.z+=c.spin.z*dt;
      write(i++,c);
    }
    mesh.visible=count>0;
    mesh.count=count;
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {emit,update,clear};
}
