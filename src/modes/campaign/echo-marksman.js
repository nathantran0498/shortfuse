import * as T from '../../../vendor/three.module.min.js';

// Clip-local seconds. Pass glTF extras.marksman when loading a retimed rig.
export const marksmanTiming=Object.freeze({warningStart:.55,fire:1.70,aimEnd:1.94});
export function marksmanCue(clip,time,timing=marksmanTiming) {
  const {warningStart,fire,aimEnd}=timing;
  const end=clip==='Fire'?fire:aimEnd;
  const warning=(clip==='Aim'||clip==='Fire')&&time>=warningStart&&time<end;
  const age=time-fire;
  return {warning,progress:warning?(time-warningStart)/(end-warningStart):0,
    flash:clip==='Fire'&&age>=0&&age<.133,age};
}

// Sample after the mixer. Seek, reverse and pause use the same effects as playback.
// Supply the unobstructed length in scene units to stop at a wall or target.
export function createMarksmanEffects(scene,model,timing=marksmanTiming) {
  const objective=model.getObjectByName('Objective');
  const tip=model.getObjectByName('Muzzle');
  const stock=model.getObjectByName('SVD');
  if(!objective||!tip||!stock)throw new Error('Missing SVD attachments');
  const laser=new T.Group(),burst=new T.Group()
  scene.add(laser,burst)
  laser.visible=burst.visible=false
  const vec=(x,y,z)=>new T.Vector3(x,y,z)
  const vY=vec(0,1,0),vZ=vec(0,0,1)
  function beam(radius,color,alpha,group,solid=false){
   const part=new T.Mesh(new T.CylinderGeometry(radius,radius,1,10,1,true),new T.MeshBasicMaterial({color,opacity:alpha,transparent:true,blending:solid?T.NormalBlending:T.AdditiveBlending,depthWrite:false}))
   part.rotation.x=Math.PI/2;part.position.z=.5;group.add(part);return part
  }
  beam(.0029,0xff1830,1,laser,true)
  beam(.005,0xff0716,.46,laser)
  beam(.011,0xff070e,.225,laser)
  beam(.023,0xff0305,.09,laser)
  function star(group,c,width){
   const map=document.createElement('canvas');map.width=map.height=128
   const ctx=map.getContext('2d'),sun=ctx.createRadialGradient(64,64,0,64,64,64)
   for(const [k,a]of [[0,1],[.08,.99],[.21,.57],[.48,.2],[1,0]])sun.addColorStop(k,'rgba(255,255,255,'+a+')')
   ctx.fillStyle=sun;ctx.fillRect(0,0,128,128)
   const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(map),color:c,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
   s.scale.setScalar(width);s.position.z=.012;group.add(s);return s
  }
  const glow=star(laser,0xff1123,.18)
  star(laser,0xff8074,.048)
  star(burst,0xff6c1c,.423);star(burst,0xffefb4,.20).position.z=.064
  const light=new T.PointLight(0xffae4d,0,.86,1.5);light.position.z=.065;burst.add(light)
  const motes=Array.from({length:21},(_,j)=>{
   const m=new T.Mesh(new T.ConeGeometry(j<5?.013:.0025,1,6),new T.MeshBasicMaterial({color:j%3?0xffae3a:0xffebaa,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
   const r=j<5?.21:.32+(j%5)*.12
   m.userData.dir=vec(Math.cos(j*2.4)*r,Math.sin(j*2.4)*r,1).normalize()
   m.quaternion.setFromUnitVectors(vY,m.userData.dir);burst.add(m);return m
  })
  const muzzle=new T.Vector3(),dir=new T.Vector3(),temp=new T.Vector3()
  function sample(clip,q,length=5.2){
    const cue=marksmanCue(clip,q,timing)
    const on=laser.visible=cue.warning&&length>0
    burst.visible=cue.flash
    light.intensity=0
    if(!on&&!burst.visible)return cue
    scene.worldToLocal(tip.getWorldPosition(muzzle))
    dir.copy(muzzle).sub(scene.worldToLocal(stock.getWorldPosition(temp))).normalize()
    const age=cue.age
    if(on){
     laser.position.copy(scene.worldToLocal(objective.getWorldPosition(temp))).addScaledVector(dir,.004)
     for(const line of laser.children){
      if(!line.isMesh)continue
      line.scale.y=length;line.position.z=length*.5
     }
     laser.quaternion.setFromUnitVectors(vZ,dir)
     glow.material.opacity=.8+.18*Math.sin(17*q)
    }else{
     const u=age/.133
     burst.position.copy(muzzle);burst.quaternion.setFromUnitVectors(vZ,dir)
     light.intensity=.72*(1-u)**3
     burst.children.slice(0,2).forEach(v=>v.material.opacity=(1-u)**2)
     motes.forEach((m,j)=>{
       m.material.opacity=(1-u)**(j<5?4:1.3)
       m.scale.y=(j<5?.177:.015+.01*(j%4))*(1-u)
       m.position.copy(m.userData.dir).multiplyScalar(m.scale.y*.5+u*(j<5?.15:.18+.035*(j%7)))
       m.position.y-=.048*u*u
     })
    }
    return cue
  }
  function dispose(){
    for(const group of [laser,burst]){
      group.removeFromParent()
      group.traverse(o=>{
        if(o.isMesh)o.geometry.dispose()
        if(o.material){o.material.map?.dispose();o.material.dispose()}
        if(o.isLight)o.dispose()
      })
    }
  }
  return {sample,dispose,laser,burst}
}
