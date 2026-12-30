import * as T from 'three';
import {berth,waterLevel} from './dock-water.js';

const {smoothstep}=T.MathUtils;
const tau=2*Math.PI;
export function waterEffects(scene,launch,hits){
  const dummy=new T.Object3D();
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshBasicMaterial({color:0xc2f6ff,transparent:true,opacity:.63,depthWrite:false}),810);
  drops.frustumCulled=false;scene.add(drops);
  const rings=hits.map(()=>{
    const ring=new T.Mesh(new T.RingGeometry(.953,1,56),new T.MeshBasicMaterial({color:0xb7f7f8,transparent:true,depthWrite:false}));
    ring.rotation.x=-Math.PI/2;scene.add(ring);return ring;
  });
  let count;
  function dot(x,y,z,r,aspect=1,tilt=0){
    dummy.position.set(x,y,z);
    dummy.rotation.z=tilt;
    dummy.scale.set(r,r*aspect,r);
    dummy.updateMatrix();
    drops.setMatrixAt(count++,dummy.matrix);
  }
  return (time,elapsed)=>{
    count=0;
    for(const [i,h] of hits.entries()){
      const age=time-h.at,ring=rings[i];
      ring.visible=age>=0&&age<1.28;
      if(!ring.visible)continue;
      const r=.31+1.711*age;
      const surface=waterLevel(berth.x+h.x,berth.z+h.z,time);
      ring.position.set(h.x,surface+.054,h.z);ring.scale.set(r,r*.81,r);
      ring.material.opacity=.47*(1-age/1.28);
      for(let k=0;k<190;k++){
        const t=age-.171*(k%8)/7;
        if(t<0)continue;
        const a=k*2.4,rad=.086+t*(.52+(k%15)*.177);
        const y=t*(1.93+(k%12)*.325-4.905*t);
        if(y<0)continue;
        dot(h.x+Math.sin(a)*rad,y+.034+surface,h.z+Math.cos(a)*rad,.009+.041*(1-t)*(k%4)/3,2.5+1.55*Math.cos(a),-.45*Math.sin(a));
      }
    }
    const power=smoothstep(elapsed,0,.92);
    if(power>0){
      const {x,z}=launch.position,angle=launch.rotation.y;
      const c=Math.cos(angle),s=Math.sin(angle);
      for(let i=0;i<414;i++){
        const u=(time*1.18+i*.618)%1,side=i%2?1:-1;
        const stern=i<272,dx=stern?-5.069-u*8.54:2.45-u*7.81;
        const dz=side*(stern?.71+Math.sin(i*4.82)*u+u*1.559:1.95+.508*u)+.127*Math.sin(i*5.5+time*tau);
        const y=.048+Math.sin(Math.PI*u)*(.063+.16*Math.sin(i)**4);
        dot(x+c*dx+s*dz,y*power+launch.position.y,z-s*dx+c*dz,power*(.019+.057*(1-u))*(.85+Math.sin(i)*.312),.69);
      }
    }
    drops.count=count;drops.instanceMatrix.needsUpdate=true;
  };
}
