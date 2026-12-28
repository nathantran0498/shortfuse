import * as T from '../../../vendor/three.module.min.js';
import {checkpoint,defuseTime} from './objective.js';

const V=T.Vector3;
const smooth=T.MathUtils.smoothstep;

// A flexible lead with a fixed vertex budget. Its endpoints are updated after
// the hand skeleton has been posed, including the native third-person socket.
function lead() {
  const steps=28,sides=8,geo=new T.BufferGeometry(),indices=[];
  const points=new T.BufferAttribute(new Float32Array((steps+1)*sides*3),3);
  points.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',points);
  for(let i=0;i<steps;i++) for(let j=0;j<sides;j++) {
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xff862f,roughness:.54,side:T.DoubleSide}));
  mesh.frustumCulled=false;
  const curve=new T.CubicBezierCurve3(),p=new V(),u=new V(),v=new V(),axis=new V();
  function update(a,b,c,d) {
    curve.v0.copy(a);curve.v1.copy(b);curve.v2.copy(c);curve.v3.copy(d);
    u.set(1,0,0);
    for(let i=0;i<=steps;i++) {
      curve.getPoint(i/steps,p);
      curve.getTangent(i/steps,axis);
      if(Math.abs(axis.dot(u))>.98) u.set(0,1,0);
      v.crossVectors(axis,u).normalize();
      u.crossVectors(v,axis).normalize();
      const r=i<2||i>=steps-1?.009:.006;
      for(let j=0;j<sides;j++) {
        const theta=2*Math.PI*j/sides,x=r*Math.cos(theta),y=r*Math.sin(theta);
        points.setXYZ(i*sides+j,p.x+x*u.x+y*v.x,p.y+x*u.y+y*v.y,p.z+x*u.z+y*v.z);
      }
    }
    points.needsUpdate=true;
    geo.computeVertexNormals();
  }
  return {mesh,update};
}

function display() {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  let last=-1;
  function draw(t) {
    const fraction=Math.min(1,t/defuseTime);
    const percent=Math.floor(fraction*100+1e-7);
    if(last===percent) return;
    last=percent;
    const teal='#67ffce',ink='#081820',amber='#ffbd55';
    c.fillStyle=ink;c.fillRect(0,0,512,256);
    c.fillStyle='#14343c';c.fillRect(0,0,512,52);
    c.fillStyle=teal;c.font='bold 29px monospace';c.fillText('SF  /  DEFUSE',20,36);
    c.fillStyle=t>=checkpoint?teal:amber;
    c.fillText(t>=checkpoint?'02 / 02':'01 / 02',366,36);
    c.font='bold 104px monospace';c.fillStyle='#e5ffff';c.fillText(percent+'%',15,159);
    c.fillStyle=t>=checkpoint?teal:amber;c.font='bold 26px monospace';
    c.fillText(t>=checkpoint?'HALF LOCK':'LINKED',340,114);
    c.fillStyle='#a0c4ce';c.fillText(Math.max(0,defuseTime-t).toFixed(1)+' s',340,152);
    for(let i=0;i<40;i++) {
      c.fillStyle=i<Math.floor(40*fraction+1e-7)?teal:'#28505a';
      c.fillRect(18+i*12,187,9,40);
    }
    c.fillStyle=t>=checkpoint?teal:amber;c.fillRect(254,179,4,56);
    map.needsUpdate=true;
  }
  return {map,draw};
}

export function makeDefuser() {
  const root=new T.Group(),wire=lead(),screen=display();
  root.name='DefuseTerminal';
  const cube=new T.BoxGeometry(),ink=0x152833,metal=0x608795,amber=0xff9a34;
  const mats=new Map();
  function block(color,x,y,z,w,h,d) {
    if(!mats.has(color)) mats.set(color,new T.MeshStandardMaterial({color,roughness:.52,metalness:.32}));
    const part=new T.Mesh(cube,mats.get(color));
    part.position.set(x,y,z);part.scale.set(w,h,d);
    root.add(part);return part;
  }
  block(ink,0,.024,0,.263,.068,.19);
  block(metal,0,.058,0,.245,.012,.173);
  block(ink,0,.065,-.013,.215,.008,.119);
  for(const s of [-1,1]) {
    block(0x263e4c,s*.128,.027,0,.03,.082,.181);
    for(const end of [-1,1]) block(amber,s*.124,.033,end*.082,.039,.08,.03);
    for(let i=-3;i<=3;i++) block(ink,s*.14,.026,i*.016,.011,.072,.007);
    for(let i=0;i<4;i++) block(metal,s*(.032+i*.019),.067,.066,.013,.008,.009);
  }
  const face=new T.Mesh(new T.PlaneGeometry(.205,.105),new T.MeshBasicMaterial({map:screen.map,toneMapped:false}));
  face.rotation.x=-Math.PI/2;face.position.set(0,.07,-.013);root.add(face);
  const key=block(amber,0,.068,.061,.042,.012,.021);
  for(const [z,r,color] of [[-.102,.017,metal],[-.117,.014,ink],[-.13,.011,amber]]) {
    const plug=new T.Mesh(new T.CylinderGeometry(r,r,.016,12),mats.get(color));
    plug.rotation.x=Math.PI/2;plug.position.set(.088,.024,z);root.add(plug);
  }
  const a=new V(),b=new V(),c=new V(),d=new V();
  // The two cameras share the eye but use different FOVs. Map the bomb
  // socket to the same screen pixel in the foreground pass.
  function connect(scene,endpoint,camera,viewCamera) {
    if(wire.mesh.parent!==scene) scene.add(wire.mesh);
    wire.mesh.visible=root.visible;
    if(!root.visible) return;
    root.updateWorldMatrix(true,false);
    a.set(.088,.024,-.132).applyMatrix4(root.matrixWorld);
    b.set(.088,.024,-.34).applyMatrix4(root.matrixWorld);
    d.copy(endpoint);
    if(camera) {
      d.applyMatrix4(camera.matrixWorldInverse);
      d.x*=camera.projectionMatrix.elements[0]/viewCamera.projectionMatrix.elements[0];
      d.y*=camera.projectionMatrix.elements[5]/viewCamera.projectionMatrix.elements[5];
      if(d.z>-.1) {d.z=-.1;d.y=Math.min(-.25,d.y);}
    }
    c.copy(d);c.y+=.18;c.x+=.08;
    b.y=Math.max(d.y+.02,b.y-.11);
    wire.update(a,b,c,d);
  }
  function pose(full,arms,age,t) {
    root.visible=true;
    const draw=1-smooth(age,0,.37),bob=Math.sin(age*3)*.002;
    const reach=smooth(age,.36,.63)*(1-smooth(age,.91,1.16));
    const press=smooth(age,.6,.73)*(1-smooth(age,.8,.93));
    const lock=Math.exp(-Math.pow((t-checkpoint)/.11,2));
    root.position.set(full?.105:-.012,(full?-.288:-.156)-draw*.27+bob-.004*press-.006*lock,
      -.49+.125*draw);
    root.rotation.set((full?.72:.96)-draw*.37-.06*press,.03*Math.sin(age*1.7),-.028+.015*Math.cos(age*2));
    key.position.y=.068-.004*press;
    screen.draw(t);
    for(const arm of arms) arm.pose(root,reach,press,3.5,0,key);
  }
  function hide() {root.visible=wire.mesh.visible=false;}
  hide();
  return {root,pose,connect,hide};
}
