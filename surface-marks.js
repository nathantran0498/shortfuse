import * as T from './vendor/three.module.min.js';

// Sample the tip of the actual first-person blade through the cutting part of
// Slash. Centre the resulting curve on the crosshair in metres.
export function bladePath(animations) {
  const tracks=animations.find(c=>c.name==='Slash').tracks;
  const sample=key=>tracks.find(t=>t.name==='Dagger.'+key).createInterpolant();
  const position=sample('position'),rotation=sample('quaternion');
  const points=[];
  for(let i=0;i<=24;i++) {
    const t=.08+i*.005;
    const tip=new T.Vector3(0,.25176,0)
      .applyQuaternion(new T.Quaternion().fromArray(rotation.evaluate(t)))
      .add(new T.Vector3().fromArray(position.evaluate(t)));
    points.push(new T.Vector2(tip.x,tip.y));
  }
  const center=points[0].clone().lerp(points.at(-1),.5);
  return points.map(p=>p.sub(center));
}

function makeTexture(paint) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.translate(128,128);
  paint(ctx);
  const map=new T.CanvasTexture(canvas);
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

function groove(ctx,path,size,cut=0) {
  // A tapered, chipped edge and a narrow dark groove with a bright lower lip.
  const points=path.map((p,i)=>[p.x*256/size,-p.y*256/size+Math.sin(14*i)*.65]);
  ctx.beginPath();
  ctx.rect(cut-128,-128,256,256);
  ctx.clip();
  for(const [width,dy,fill] of [[6,0,'#17161366'],[3.5,1.6,'#e9e7df'],[2.6,-.8,'#232426']]) {
    ctx.beginPath();
    for(const side of [1,-1]) for(let i=0;i<points.length;i++) {
      const k=side===1?i:points.length-1-i;
      const taper=Math.sin(Math.PI*k/(points.length-1))**.6;
      ctx.lineTo(points[k][0],points[k][1]+(dy+side*width)*taper);
    }
    ctx.fillStyle=fill;ctx.fill();
  }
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

export function projectMark(hit,right,size,spin,nearby) {
  const {object,face,point}=hit;
  const normal=face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(object.matrixWorld));
  const x=right.clone().projectOnPlane(normal);
  if(x.lengthSq()<1e-6) x.set(0,1,0).projectOnPlane(normal);
  x.normalize().applyAxisAngle(normal,spin);
  const y=new T.Vector3().crossVectors(normal,x);
  const positions=[],uv=[],local=new T.Vector3();
  const corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const depth=Math.min(.32,size*.96);
  for(const tri of nearby(point,size)) {
    for(let j=0;j<3;j++) {
      local.subVectors(tri[j],point);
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
  const path=bladePath(animations);
  const stab=path.map((_,i)=>new T.Vector2((12-i)*.003,(12-i)*.0017));
  const materials={
    1:makeTexture(ctx=>crater(ctx,true)),
    2:makeTexture(ctx=>crater(ctx,false)),
    Stab:makeTexture(ctx=>groove(ctx,stab,.095)),
    Slash:makeTexture(ctx=>groove(ctx,path,.81))
  };
  const sizes={1:.128,2:.079,Slash:.81,Stab:.095};
  const cutting=[104,66,34].map(cut=>makeTexture(ctx=>groove(ctx,path,.81,cut)));
  const marks=[];
  let slash,age=0;
  function update(dt) {
    if(!slash) return;
    age+=dt;
    slash.material=cutting[Math.floor(age/.02)]||materials.Slash;
    if(age>=.06) slash=null;
  }
  function remove() {
    const mesh=marks.shift();
    world.remove(mesh);
    mesh.geometry.dispose();
  }
  function place(hit,kind,camera) {
    const right=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
    const spin=kind===1||kind===2?Math.random()*2*Math.PI:0;
    const geo=projectMark(hit,right,sizes[kind],spin,nearby);
    const mesh=new T.Mesh(geo,materials[kind]);
    mesh.name='Impact-'+kind;
    if(kind==='Slash') {
      slash=mesh;
      age=0;
      update(0);
    }
    world.add(mesh);
    marks.push(mesh);
    if(marks.length>96) remove();
  }
  return {place,update,clear(){slash=null;while(marks.length) remove();}};
}
