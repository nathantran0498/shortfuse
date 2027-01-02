import * as T from '../../../../vendor/three.module.min.js';
import {alpine} from '../../../maps/breach-alpine.js';

// The final shot revisits the ridgeline of BREACH with the same spruce and snow materials.
export function pass(world){
  const root=new T.Group();root.visible=false;world.add(root);
  const load=new T.TextureLoader();
  const map=(id,r=1)=>{
    const v=load.load('./assets/textures/breach/'+id+'.webp');v.colorSpace=id.endsWith('-n')?T.NoColorSpace:T.SRGBColorSpace;
    v.wrapS=v.wrapT=T.RepeatWrapping;v.repeat.setScalar(r);return v;
  };
  alpine(root,{
    rock:new T.MeshStandardMaterial({map:map('rock'),vertexColors:true,side:T.DoubleSide}),
    pines:new T.MeshLambertMaterial({map:map('bough'),vertexColors:true,side:T.DoubleSide,alphaTest:.37})
  });
  const land=new T.Mesh(new T.PlaneGeometry(120,210),new T.MeshStandardMaterial({map:map('snow',24),normalMap:map('snow-n',24)}));
  land.rotation.x=-Math.PI/2;root.add(land);
  const sky=new T.Mesh(new T.SphereGeometry(301,42,22),new T.MeshBasicMaterial({map:map('sky'),side:T.BackSide,fog:false}));
  root.add(sky);
  const sun=new T.DirectionalLight(0xffcda3,2.5);sun.position.set(-25,11,-31);root.add(sun);
  root.add(new T.HemisphereLight(0xffeeee,0x7998bf,1.05));
  const step=new T.InstancedMesh(new T.CircleGeometry(1,12),new T.MeshStandardMaterial({color:0x647488,transparent:true,opacity:.46}),4*32);
  const o=new T.Object3D();
  for(let i=0;i<4;i++)for(let j=0;j<32;j++){
    o.position.set((i-1.5)*1.58+(j%2?.119:-.119),.009,32-j*.62-.16*i);
    o.rotation.set(-Math.PI/2,0,j%2?.07:-.07);o.scale.set(.073,.164,1);o.updateMatrix();
    step.setMatrixAt(j*4+i,o.matrix);
  }
  root.add(step);
  const flakes=[];
  for(let i=0;i<1450;i++)flakes.push(11*Math.sin(i*151),i*37%151/15,13+i*39%251/12);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(flakes,3));
  const snow=new T.Points(geo,new T.PointsMaterial({color:0xffffff,size:.032,transparent:true,opacity:.8}));
  root.add(snow);
  return (show,t)=>{
    root.visible=show;
    if(show){snow.position.set(Math.sin(t),-t*.41,0);world.fog.color.setHex(0xdabdb6);world.fog.density=.0085}
  };
}
