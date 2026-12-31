import * as T from '../../vendor/three.module.min.js';

// Bake repeated fittings into vertex-coloured batches. Only the solid
// batches take part in the gun raycast, never the paper or pool of light.
export function batch(scene,material,solid=true,shade=true) {
  const positions=[],colors=[],uv=[];
  const point=new T.Vector3(),transform=new T.Matrix4(),rotation=new T.Euler();
  function vertex(x,y,z,c,f,u,v) {
    positions.push(x,y,z);colors.push(c.r*f,c.g*f,c.b*f);uv.push(u,v);
  }
  function shape(g,color,x,y,z,w,h,d,yaw=0,roll=0,pitch=0) {
    const c=new T.Color(color),p=g.attributes.position;
    transform.makeRotationFromEuler(rotation.set(pitch,yaw,roll,'YXZ'));
    for(let i=0;i<g.index.count;i++) {
      const j=g.index.getX(i);
      point.set(p.getX(j)*w,p.getY(j)*h,p.getZ(j)*d).applyMatrix4(transform);
      const f=shade?.84+.32*p.getY(j):1;
      vertex(x+point.x,y+point.y,z+point.z,c,f,g.attributes.uv.getX(j),g.attributes.uv.getY(j));
    }
  }
  function quad(a,b,c,d,color,w=1,h=1) {
    const tint=new T.Color(color);
    for(const [p,u,v] of [[a,0,0],[b,w,0],[c,w,h],[a,0,0],[c,w,h],[d,0,h]])
      vertex(...p,tint,1,u,v);
  }
  function finish() {
    const g=new T.BufferGeometry();
    for(const [name,data,n] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,n));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);
    if(!solid) mesh.raycast=()=>{};
    mesh.userData.unlit=!shade;
    scene.add(mesh);
    return mesh;
  }
  return {shape,quad,finish};
}

export function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}
