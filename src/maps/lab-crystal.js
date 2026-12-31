import * as T from '../../vendor/three.module.min.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';
import {texture} from './map-geometry.js';

const turn=Math.PI*2;

export function fieldTexture() {
  return texture(512,512,(c,w,h)=>{
    const glow=c.createRadialGradient(256,244,10,256,256,318);
    for(const [t,k] of [[0,'#fff1fb'],[.24,'#f6a3ff'],[.49,'#965cd8'],[.83,'#432e7b'],[1,'#161834']])glow.addColorStop(t,k);
    c.fillStyle=glow;c.fillRect(0,0,w,h);
    c.strokeStyle='#ffd6ff56';c.lineWidth=1.1;
    for(let i=0;i<9;i++){
      const size=34+i*56;
      c.beginPath();c.ellipse(256,256,size,size*.52,0,0,turn);c.stroke();
    }
    c.fillStyle='#efe1ff68';
    for(let i=0;i<220;i++) c.fillRect(w*(.5+.5*Math.sin(i*35.23)),h*(.5+.5*Math.cos(i*2.31)),2,2);
    for(let y=0;y<512;y+=5) {c.fillStyle='#37287336';c.fillRect(0,y,512,2);}
  });
}

// A fractured hexagonal prism, with different refraction colours baked into
// neighbouring facets. Even the independent fragments share just one draw.
export function resonanceCore() {
  const vertices=[],colors=[],edges=[];
  const violet=new T.Color(0x392273),rose=new T.Color(0xfa91ff),ice=new T.Color(0xdbfaff);
  function shard(centre,r,h,tilt,yaw) {
    const angle=new T.Euler(tilt*.46,yaw,tilt);
    function point(i,level,scale,skew=0) {
      const a=turn*i/6+skew;
      return new T.Vector3(Math.cos(a)*r*scale,level*h,Math.sin(a)*r*scale).applyEuler(angle).add(centre);
    }
    const tip=point(0,1,.16),base=point(3,-1,.23);
    for(let i=0;i<6;i++) {
      const a=point(i,.52+.09*Math.cos(i*2),.86),b=point(i+1,.52+.09*Math.cos((i+1)*2),.86);
      const c=point(i,-.44,.99,.22),d=point(i+1,-.44,.99,.22);
      const k=.5+.5*Math.sin(i*4.7+yaw);
      const up=rose.clone().lerp(ice,k),down=violet.clone().lerp(rose,k*.76);
      const mid=new T.Color(i%2?0x9a52ff:0x5837bd);
      vertices.push(tip,a,b,a,c,b,b,c,d,c,base,d);
      colors.push(ice,mid,up,down,violet,up,mid,down,violet,mid,up,down);
      edges.push(tip,a,a,c,c,base,a,b);
    }
  }
  shard(new T.Vector3(),.77,1.63,.24,.8);
  for(let i=0;i<14;i++){
    const a=i*turn/14;
    shard(new T.Vector3(1.37*Math.sin(a),.86*Math.sin(a*3),1.37*Math.cos(a)),.145+.068*Math.cos(a*4),
      .24+.23*Math.abs(Math.cos(a*3)),.54*Math.sin(3*a),a);
  }
  const core=new T.Group(),facets=new T.BufferGeometry().setFromPoints(vertices);
  core.name='Resonance';
  facets.setAttribute('color',new T.Float32BufferAttribute(colors.flatMap(c=>c.toArray()),3));
  const gem=new T.Mesh(facets,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  core.add(gem);
  core.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(edges),new T.LineBasicMaterial({color:0xffceff})));
  const rings=[];
  for(const roll of [-.62,.62]) {
    const path=new T.TorusGeometry(1.713,.014,6,72);
    path.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(1.4,roll,roll,'ZXY')));
    rings.push(path);
  }
  core.add(new T.Mesh(mergeGeometries(rings),new T.MeshBasicMaterial({color:0xffdbf5})));
  for(const part of core.children) part.raycast=()=>{};
  return core;
}
