import {kerisPose} from '../weapons/keris-motion.js';
import {hatchetPose,meleeImpact} from '../weapons/hatchet-motion.js';
import * as T from '../../vendor/three.module.min.js';

// Track the actual cutting edge in view space. The middle sample is the hit,
// which need not be halfway between the endpoints of an accelerating swing.
function sweep(kind,halfWindow,edge) {
  return Array.from({length:25},(_,i)=>{
    const p=edge(meleeImpact[kind]+halfWindow*(i-12)/12);
    return new T.Vector2(p.x,p.y);
  });
}

export function bladePath(animations) {
  const tracks=animations.find(c=>c.name==='Slash').tracks;
  const sample=key=>tracks.find(t=>t.name==='Dagger.'+key).createInterpolant();
  const position=sample('position'),rotation=sample('quaternion');
  const p=new T.Vector3(),q=new T.Quaternion();
  return sweep('Slash',.06,t=>new T.Vector3(0,.25176,0)
    .applyQuaternion(q.fromArray(rotation.evaluate(t))).add(p.fromArray(position.evaluate(t))));
}

function meleePath(kind,side,pose=hatchetPose) {
  const p=new T.Vector3(),q=new T.Quaternion();
  return sweep(kind,kind==='Stab'?.032:.031,t=>{
    pose(kind,t,side,true,p,q);
    return (pose===kerisPose?new T.Vector3(0,.284,0):new T.Vector3(0,.198,-.155)).applyQuaternion(q).add(p);
  });
}

// Local +U always follows the stroke so the reveal works for either diagonal
// and the vertical chop. Keep the contact point at the centre of the decal.
function cut(points,length,width,seconds) {
  const axis=points.at(-1).clone().sub(points[0]);
  const scale=length/axis.length();
  axis.normalize();
  const hit=points[(points.length-1)/2];
  const path=points.map(p=>{
    const d=p.clone().sub(hit).multiplyScalar(scale);
    return new T.Vector2(axis.dot(d),axis.cross(d));
  });
  const size=2*Math.max(-path[0].x,path.at(-1).x)+width*4;
  return {axis,path,size,width,seconds};
}

export function meleeCuts(animations) {
  // The thrust leaves a short puncture across the blade's width.
  const rotation=animations.find(c=>c.name==='Stab').tracks
    .find(t=>t.name==='Dagger.quaternion').createInterpolant().evaluate(meleeImpact.Stab);
  const edge=new T.Vector3(1,0,0).applyQuaternion(new T.Quaternion().fromArray(rotation));
  const slit=new T.Vector2(edge.x,edge.y);
  return {
    Slash:cut(bladePath(animations).slice(4,-4),.46,.006,.046),
    Stab:cut([slit.clone().negate(),new T.Vector2(),slit],.056,.009,0),
    KerisLeft:cut(meleePath('Slash',1,kerisPose),.46,.006,.046),
    KerisRight:cut(meleePath('Slash',-1,kerisPose),.46,.006,.046),
    Left:cut(meleePath('Slash',1),.335,.014,.041),
    Right:cut(meleePath('Slash',-1),.335,.014,.041),
    Chop:cut(meleePath('Stab',1),.255,.023,.053)
  };
}

function makeTexture(paint,resolution=256) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=resolution;
  const ctx=canvas.getContext('2d');
  ctx.scale(resolution/256,resolution/256);
  ctx.translate(128,128);
  paint(ctx);
  const map=new T.CanvasTexture(canvas);
  if(resolution>256) map.anisotropy=4;
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
}

function crater(ctx,rifle) {
  const halo=ctx.createRadialGradient(0,0,20,0,0,124);
  halo.addColorStop(0,'#191410ce');
  halo.addColorStop(.53,'#18151365');
  halo.addColorStop(1,'#22170a00');
  ctx.fillStyle=halo;
  ctx.fillRect(-128,-128,256,256);
  const edge=new Path2D();
  for(let i=0;i<52;i++) {
    const a=i*Math.PI/26,r=rifle?52+Math.random()*28:62+Math.random()*12;
    edge.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  edge.closePath();
  for(let i=0;i<(rifle?23:9);i++) {
    ctx.rotate(Math.random()*Math.PI*2);
    ctx.fillStyle=i%3?'#191714c0':'#efe7d4b0';
    ctx.beginPath();
    ctx.moveTo(48,-6);ctx.lineTo(84+Math.random()*(rifle?39:18),0);
    ctx.lineTo(50,5);ctx.fill();
  }
  const lip=ctx.createLinearGradient(0,-60,0,60);
  lip.addColorStop(0,'#413a36');lip.addColorStop(.6,'#adaba2');lip.addColorStop(1,'#eee8d9');
  for(const [s,fill] of [[1,lip],[.77,'#4b4138'],[.61,'#0b0e10']]) {
    ctx.save();ctx.scale(s,s);ctx.fillStyle=fill;ctx.fill(edge);ctx.restore();
  }
}

function groove(ctx,{path,size,width,axis}) {
  // Uneven bevel, shaded inner wall and a fractured edge. Build these once
  // per profile, with no effect on the match's random number sequence.
  let seed=Math.round(size*1e6);
  function noise() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const k=256/size,w=width*k,axe=width>.01;
  const pieces=[];
  for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i],n=Math.ceil(b.distanceTo(a)*k/2);
    for(let j=0;j<n;j++) {
      const t=j/n,u=(i-1+t)/(path.length-1);
      const taper=Math.sin(Math.PI*u)**(axe?.62:.82);
      const x=k*T.MathUtils.lerp(a.x,b.x,t);
      const y=-k*T.MathUtils.lerp(a.y,b.y,t);
      const r=w*taper*(.38+.11*noise()+.042*Math.sin(17*u));
      pieces.push({x,y:y+r*(noise()-.5)*.29,r});
    }
  }
  pieces.push({x:k*path.at(-1).x,y:-k*path.at(-1).y,r:0});
  const light=axis.x<0?-1:1;
  function layer(fill,offset,spread) {
    ctx.beginPath();
    for(const side of [1,-1]) for(let i=0;i<pieces.length;i++) {
      const {x,y,r}=pieces[side===1?i:pieces.length-1-i];
      ctx.lineTo(x,y+r*(offset*light+side*spread));
    }
    ctx.fillStyle=fill;
    ctx.fill();
  }
  layer('#140f1040',0,1.85);
  // Small pieces spall off near the bite, especially under the axe head.
  for(const {x,y,r} of pieces) {
    if(noise()>(axe?.39:.15)) continue;
    const side=noise()<.5?-1:1;
    const h=r*(1.15+noise()*(axe?1.65:.8));
    ctx.fillStyle=side===light?'#f4ebdba6':'#26211ebd';
    ctx.beginPath();
    ctx.moveTo(x-r,y);
    ctx.lineTo(x+r*.55,y+side*h);
    ctx.lineTo(x+r*1.5,y+side*h*.7);
    ctx.lineTo(x+r*2,y);
    ctx.fill();
  }
  layer('#fff4deaa',.34,1.055);
  layer('#403a35fa',-.16,1);
  layer('#100f10f5',-.19,.55);
}

// Clip in decal coordinates so no part of a mark hangs in midair at a corner.
function clip(poly,key,sign) {
  const out=[];
  let a=poly.at(-1);
  for(const b of poly) {
    const da=.5-sign*a[key],db=.5-sign*b[key];
    if((da<0)!==(db<0)) out.push(a.clone().lerp(b,da/(da-db)));
    if(db>=0) out.push(b);
    a=b;
  }
  return out;
}

// Index static scenery once. Include nearby panels and raised trim so a
// blade crossing a seam leaves a continuous cut on the actual surfaces.
export function indexSurfaces(root) {
  const cells=new Map();
  root.updateMatrixWorld(true);
  function visit(min,max,fn) {
    for(let x=Math.floor(min.x/2);x<=max.x/2;x++)
      for(let z=Math.floor(min.z/2);z<=max.z/2;z++) fn(x+','+z);
  }
  root.traverse(mesh=>{
    if(!mesh.isMesh) return;
    const {index,attributes}=mesh.geometry;
    const count=index?index.count:attributes.position.count;
    const box=new T.Box3();
    for(let i=0;i<count;i+=3) {
      const triangle=[0,1,2].map(j=>new T.Vector3()
        .fromBufferAttribute(attributes.position,index?index.getX(i+j):i+j)
        .applyMatrix4(mesh.matrixWorld));
      triangle.twoSided=mesh.material?.side===T.DoubleSide;
      box.setFromPoints(triangle);
      visit(box.min,box.max,key=>{
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(triangle);
      });
    }
  });
  return (point,radius)=>{
    const set=new Set();
    visit(point.clone().addScalar(-radius),point.clone().addScalar(radius),key=>{
      for(const triangle of cells.get(key)||[]) set.add(triangle);
    });
    return set;
  };
}

// Intersect the screen-space stroke plane with the receiving surface. This
// preserves the apparent direction even looking down or across a slanted wall.
export function cutDirection(axis,rotation,normal) {
  const tangent=new T.Vector3(-axis.y,axis.x,0).applyQuaternion(rotation).cross(normal);
  if(tangent.lengthSq()<1e-8)
    tangent.set(axis.x,axis.y,0).applyQuaternion(rotation).projectOnPlane(normal);
  return tangent.normalize();
}

function surfaceNormal({object,face}) {
  return face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(object.matrixWorld));
}

export function projectMark(hit,right,size,spin,nearby,cut=false,normal=surfaceNormal(hit)) {
  const {point}=hit;
  const x=right.clone().projectOnPlane(normal);
  if(x.lengthSq()<1e-6) x.set(0,1,0).projectOnPlane(normal);
  x.normalize().applyAxisAngle(normal,spin);
  const y=new T.Vector3().crossVectors(normal,x);
  const positions=[],uv=[],local=new T.Vector3();
  const corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  // Allow shallow trim and seams. A cut should not stretch onto a return
  // wall or appear on the far side of a thin panel.
  const depth=cut?.06:Math.min(.32,size*.96);
  const facing=new T.Vector3();
  for(const tri of nearby(point,size)) {
    const alignment=cut?T.Triangle.getNormal(...tri,facing).dot(normal):1;
    const flip=tri.twoSided && alignment<0;
    if((flip?-alignment:alignment)<.72) continue;
    for(let j=0;j<3;j++) {
      local.subVectors(tri[flip?2-j:j],point);
      corners[j].set(local.dot(x)/size,local.dot(y)/size,local.dot(normal)/depth);
    }
    let poly=corners;
    for(const axis of ['z','x','y']) {
      poly=clip(clip(poly,axis,1),axis,-1);
      if(poly.length<3) break;
    }
    for(let k=2;k<poly.length;k++) {
      for(const p of [poly[0],poly[k-1],poly[k]]) {
        local.copy(point).addScaledVector(x,p.x*size).addScaledVector(y,p.y*size)
          .addScaledVector(normal,p.z*depth);
        positions.push(local.x,local.y,local.z);
        uv.push(p.x+.5,p.y+.5);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return geometry;
}

export function createMarks(world,animations,architecture) {
  const nearby=indexSurfaces(architecture);
  const bullets={
    1:{size:.128,material:makeTexture(ctx=>crater(ctx,true))},
    2:{size:.079,material:makeTexture(ctx=>crater(ctx,false))}
  };
  const cuts=meleeCuts(animations);
  // One sliding mask for the fresh cut only. Completed marks always share
  // the unmasked materials, even when the same surface is hit repeatedly.
  const ramp=new T.DataTexture(new Uint8Array([255,255,255,255,0,0,0,255]),2,1);
  ramp.magFilter=ramp.minFilter=T.LinearFilter;
  ramp.repeat.x=10;
  ramp.needsUpdate=true;
  for(const profile of Object.values(cuts)) {
    profile.material=makeTexture(ctx=>groove(ctx,profile),512);
    if(profile.seconds) {
      profile.reveal=profile.material.clone();
      profile.reveal.alphaMap=ramp;
    }
  }
  const marks=[];
  let fresh;
  function update(dt) {
    if(!fresh) return;
    const {mesh,profile}=fresh;
    fresh.age+=dt;
    const t=fresh.age/profile.seconds;
    if(t>=1) {
      mesh.material=profile.material;
      fresh=null;
    } else {
      ramp.offset.x=.5-ramp.repeat.x*(.52+.48*t);
    }
  }
  function remove() {
    const mesh=marks.shift();
    world.remove(mesh);
    mesh.geometry.dispose();
  }
  function place(hit,kind,camera,motion) {
    const cut=kind==='Slash'||kind==='Stab';
    const key=kind==='Slash' && motion?.keris ? (motion.slashSide<0?'KerisRight':'KerisLeft')
      : cut && motion?.hatchet
      ? kind==='Stab'?'Chop':motion.slashSide<0?'Right':'Left'
      : kind;
    const profile=cut?cuts[key]:bullets[key];
    const normal=surfaceNormal(hit);
    if(cut && normal.dot(camera.getWorldDirection(new T.Vector3()))>0) normal.negate();
    const right=cut?cutDirection(profile.axis,camera.quaternion,normal):
      new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
    const spin=cut?0:Math.random()*2*Math.PI;
    const geo=projectMark(hit,right,profile.size,spin,nearby,cut,normal);
    const mesh=new T.Mesh(geo,profile.reveal||profile.material);
    mesh.name='Impact-'+kind;
    if(profile.reveal) {
      if(fresh) fresh.mesh.material=fresh.profile.material;
      fresh={mesh,profile,age:0};
      update(0);
    }
    world.add(mesh);
    marks.push(mesh);
    if(marks.length>96) remove();
  }
  return {place,update,clear(){fresh=null;while(marks.length) remove();}};
}
