import {Box3,Ray,Triangle,Vector3} from '../vendor/three.module.min.js';

// Narrow phase uses both sets of triangle edges. Testing only the joint
// centres misses glove thickness and the thin lip of the trigger guard.
const ray=new Ray(),hit=new Vector3();
function crosses(a,b,t) {
  ray.origin.copy(a);
  ray.direction.subVectors(b,a);
  const length=ray.direction.length();
  if(!length) return false;
  ray.direction.multiplyScalar(1/length);
  return !!ray.intersectTriangle(t.a,t.b,t.c,false,hit) && hit.distanceTo(a)<length;
}
function intersects(a,b) {
  return crosses(a.a,a.b,b)||crosses(a.b,a.c,b)||crosses(a.c,a.a,b);
}

const cells=(box,visit)=>{
  const {min,max}=box;
  for(let x=Math.floor(min.x*100);x<=Math.floor(max.x*100);x++)
    for(let y=Math.floor(min.y*100);y<=Math.floor(max.y*100);y++)
      for(let z=Math.floor(min.z*100);z<=Math.floor(max.z*100);z++) visit((x*256+y)*256+z);
};
export function gripSurface(gun,region='default') {
  const rear=region==='rear',device=region==='device';
  const rifle=gun.name==='AK47';
  const back=rear || device?Infinity:rifle?-.1:-.38;
  // Device mounts can have nonuniform scale. Keep distances in metres.
  const grid=new Map(),inv=gun.matrixWorld.clone();
  if(device) inv.extractRotation(gun.matrixWorld).copyPosition(gun.matrixWorld);
  inv.invert();
  function register(mesh,support=false) {
    if(device && (mesh.name==='Fragrance' || mesh.material?.transparent && mesh.material.opacity<.85)) return;
    if(!mesh.isMesh||!mesh.matrixWorld.determinant()) return;
    const g=mesh.geometry,m=inv.clone().multiply(mesh.matrixWorld);
    const pos=g.attributes.position;
    const points=Array.from({length:pos.count},(_,i)=>mesh.getVertexPosition(i,new Vector3()).applyMatrix4(m));
    const p=i=>points[g.index?g.index.getX(i):i];
    for(let i=0;i<(g.index||pos).count;i+=3) {
      const tri=new Triangle(p(i),p(i+1),p(i+2));
      const box=new Box3().setFromPoints([tri.a,tri.b,tri.c]);
      if((rear && box.max.z<-.133) || box.max.z<-.62 || box.min.z>back || (support && box.min.x>.17)) continue;
      const entry={tri,box,name:mesh.name,support};
      cells(box,k=>{
        if(!grid.has(k)) grid.set(k,[]);
        grid.get(k).push(entry);
      });
    }
  }
  gun.traverseVisible(mesh=>register(mesh));
  return (glove,side='R',onIntersection)=>{
    const {geometry:g,skeleton}=glove,mat=inv.clone().multiply(glove.matrixWorld);
    const {skinIndex,skinWeight,position}=g.attributes;
    const native=skeleton.bones.some(b=>b.name==='R_Hand');
    const names=skeleton.bones.map(b=>native
      ? b.name[0]===side && /^[RL]_(Hand|Thumb|Index|Mid|Ring|Pinky)/.exec(b.name)?.[1]
      : b.name.slice(6,-1).replace(/(meta|0[123])$/,''));
    const points=[],digits=[],gap={},collisions={};
    for(let i=0;i<position.count;i++) {
      let best=0;
      for(let j=1;j<4;j++) if(skinWeight['get'+'XYZW'[j]](i)>skinWeight['get'+'XYZW'[best]](i)) best=j;
      const label=names[skinIndex['get'+'XYZW'[best]](i)];
      digits.push(label);
      points.push(label && glove.getVertexPosition(i,new Vector3()).applyMatrix4(mat));
    }
    const tri=new Triangle(),box=new Box3(),near=new Box3();
    const test=k=>{
      const entries=grid.get(k);
      if(!entries) return;
      for(const e of entries) {
        if(!near.intersectsBox(e.box)) continue;
        if(box.intersectsBox(e.box) && (intersects(tri,e.tri)||intersects(e.tri,tri))) {
          const key=digits[index]+' on '+e.name;
          collisions[key]=(collisions[key]||0)+1;
          // 'hit' is reused by the next triangle. Copy before returning.
          onIntersection?.(key,hit.clone());
        }
        const digit=digits[index];
        if(e.support && digit==='thumb') continue;
        if(!rear && !device && digit==='index' && glove.name.endsWith('R') && e.name!=='Trigger') continue;
        const d=e.tri.closestPointToPoint(tri.a,hit).distanceTo(tri.a);
        gap[digit]=Math.min(gap[digit]??Infinity,d);
      }
    };
    const at=i=>g.index?g.index.getX(i):i;
    let index;
    for(let i=0;i<(g.index||position).count;i+=3) {
      index=at(i);
      if(!points[index] || !points[at(i+1)] || !points[at(i+2)]) continue;
      tri.set(points[index],points[at(i+1)],points[at(i+2)]);
      box.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
      if(box.min.z>back) continue;
      near.copy(box).expandByScalar(.002);
      cells(near,test);
    }
    // The support fingers wrap over the firing hand. Its thumb must
    // still touch the pistol itself.
    if(!rear && !device && !rifle && glove.name.endsWith('R')) register(glove,true);
    return {collisions,gap};
  };
}
