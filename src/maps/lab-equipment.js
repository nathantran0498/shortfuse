import * as T from '../../vendor/three.module.min.js';
import {GLTFLoader} from '../../vendor/GLTFLoader.js';
import {batch} from './map-geometry.js';

// Pixel rectangles on the instruments atlas, measured from its top left.
const tiles={
  server:[0,0,512,1536],cooler:[512,0,1024,1024],freight:[512,1024,1024,1024],
  drawer:[1536,0,512,512],screen:[0,1536,512,320],door:[1536,512,512,1024],
  lock:[1536,1536,512,512],tag:[0,1856,512,192]
};
const ink=0x10212d,steel=0x526978,silver=0xb9cacd,orange=0xeb8836,amber=0xffb536,ice=0x9cfbff;
const pi=Math.PI;

export async function labMaterials() {
  const loader=new T.TextureLoader();
  // Retry once with a fresh URL on a transient asset failure, just as for agent GLBs.
  async function load(loader,url) {
    try {return await loader.loadAsync(url);}
    catch {return loader.loadAsync(url+'&retry='+Date.now());}
  }
  async function map(name) {
    const t=await load(loader,'./assets/textures/lab/'+name+'.webp?v=1');
    t.anisotropy=4;
    if(name!=='instruments') t.wrapS=t.wrapT=T.RepeatWrapping;
    if(name!=='deck') t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  const [wall,deck,roof,atlas,kit]=await Promise.all([
    map('bulkhead'),map('deck'),map('soffit'),map('instruments'),
    load(new GLTFLoader(),'./assets/models/LabKit.glb?v=1')
  ]);
  const parts={};
  kit.scene.traverse(m=>{
    if(!m.isMesh) return;
    const g=m.geometry;
    if(m.name!=='holder' && m.name!=='cap') g.rotateX(pi/2);
    // Bob's solid prototypes have no UVs. They are baked once into the metal batch.
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    parts[m.name]=g;
  });
  return {wall,deck,roof,atlas,parts};
}

export function equipment(scene,{atlas,parts},{box,lit,tubeY}) {
  // Decorative faces and all fasteners are excluded from marks, visibility
  // and bullet tests. The original solid volumes remain the contact surfaces.
  const metal=batch(scene,new T.MeshPhongMaterial({vertexColors:true,specular:0x8298a6,shininess:26}),false,false);
  const skins=batch(scene,new T.MeshPhongMaterial({map:atlas,specular:0x48575d,shininess:30}),false,false);
  const displays=batch(scene,new T.MeshBasicMaterial({map:atlas}),false,false);
  const plates={};
  for(const [key,[x,y,w,h]] of Object.entries(tiles)) {
    const g=new T.PlaneGeometry(),uv=g.attributes.uv;
    for(let i=0;i<4;i++)
      uv.setXY(i,(x+3+uv.getX(i)*(w-6))/2048,1-(y+3+(1-uv.getY(i))*(h-6))/2048);
    plates[key]=g;
  }
  function face(id,x,y,z,w,h,angle) {
    const group=id==='screen'?displays:skins;
    group.shape(plates[id],0xffffff,x,y,z,w,h,1,angle);
  }

  function cover(x,z,w,d,h,kind) {
    const bench=kind==='bench',rack=kind==='rack';
    box(bench?0xe3ebe7:steel,x,h-.08,z,w+.04,.16,d+.04);
    box(ink,x,.115,z,w+.042,.23,d+.042);
    for(const sx of [-1,1]) for(const sz of [-1,1])
      box(steel,x+sx*(w/2-.09),h/2,z+sz*(d/2-.09),.22,h,.22);
    for(let j=0;j<4;j++) {
      const angle=j*pi/2,ux=Math.cos(angle),uz=-Math.sin(angle);
      const width=j%2?d:w,radius=(j%2?w:d)*.5;
      const at=(u,y,r)=>[x+ux*u-uz*(radius+r),y,z+uz*u+ux*(radius+r)];
      const slab=(fn,c,u,y,r,a,b,t)=>fn(c,...at(u,y,r),a,b,t,angle);
      if(bench) {
        const count=Math.max(1,Math.round((width-.4)/1.22)),size=(width-.38)/count;
        for(let i=0;i<count;i++) {
          const u=(i+.5-count/2)*size;
          face('drawer',...at(u,.58,.006),size-.02,.7,angle);
          metal.shape(parts.pull,steel,...at(u,.864,.025),1,.71,.93,angle);
        }
        slab(lit,ice,0,h-.166,.015,width-.43,.02,.026);
      } else if(rack) {
        const count=j%2?Math.max(1,Math.round(width/2.5)):Math.max(1,Math.floor(width/1.18));
        const size=(width-.38)/count;
        for(let i=0;i<count;i++) {
          const u=(i+.5-count/2)*size;
          slab(box,ink,u,1.83,.012,size-.018,3.11,.044);
          face(j%2?'cooler':'server',...at(u,1.83,.036),size-.05,3.04,angle);
          if(j%2) {
            slab(box,ink,u,1.87,.05,size-.18,.18,.05);
            slab(lit,ice,u,1.87,.08,size*.64,.037,.02);
          } else {
            for(let k=0;k<9;k++)
              slab(lit,k%4?ice:amber,u-size*.298,3.044-.295*k,.042,size*.091,.017,.011);
          }
        }
      } else {
        face('freight',...at(0,h*.51,.007),width-.36,h-.39,angle);
        for(const s of [-1,1]) {
          const u=s*(width/2-.262);
          slab(box,ink,u,h*.5,.02,.167,h-.28,.056);
          metal.shape(parts.catchPlate,silver,...at(u,h*.66,.06),1,1,1,angle);
          metal.shape(parts.corner,steel,...at(u,.17,.052),1,1,1,angle);
          slab(lit,amber,u,h*.66,.07,.056,.12,.022);
        }
      }
    }
    if(!bench)return;
    const rotate=d>w,yaw=rotate?pi/2:0;
    for(const s of [-1,1]) {
      const offset=(rotate?d:w)*s*.24;
      const at=(u,y,v)=>rotate?[x+v,h+y,z-offset-u]:[x+offset+u,h+y,z+v];
      const slab=(c,u,y,v,a,b,t)=>box(c,...at(u,y,v),a,b,t,yaw);
      slab(steel,0,.022,0,.48,.044,.31);
      slab(ink,0,.26,0,.118,.47,.12);
      slab(ink,0,.65,0,1.04,.69,.12);
      for(const side of [-1,1]) {
        face('screen',...at(0,.65,side*.062),.971,.605,yaw+(side<0?pi:0));
        lit(ice,...at(.406,.326,side*.065),.082,.013,.012,yaw);
      }
      slab(ink,0,.028,s*.53,.746,.056,.25);
      metal.shape(parts.holder,silver,...at(0,.19,s*.53),1,1,1,yaw);
      for(const k of [-1,1]) slab(steel,k*.35,.102,s*.53,.023,.187,.195);
      for(let j=0;j<4;j++) {
        const u=(j-1.5)*.16,v=s*.53;
        tubeY(0xe4f3eb,...at(u,.201,v),.111,.295,.111);
        tubeY(j%2?0xec6595:0x30c6d7,...at(u,.147,v),.117,.176,.117);
        tubeY(0x537589,...at(u,.28,v),.113,.027,.113);
        metal.shape(parts.cap,ink,...at(u,.338,v),1,1,1);
      }
    }
  }

  function airlock(z,side) {
    const y=2.48,a=side<0?pi:0;
    const point=depth=>[0,y,z+side*depth];
    for(const s of [-1,1]) {
      face('door',s*2.18,2.82,z+side*.201,4.23,5.5,a);
      face('tag',s*3.19,2.65,z+side*.21,1.25,.47,a);
    }
    tubeY(ink,...point(.231),3.27,.1,3.27,0,0,pi/2);
    tubeY(steel,...point(.281),2.24,.025,2.24,0,0,pi/2);
    tubeY(ink,...point(.3),1.95,.02,1.95,0,0,pi/2);
    const part=(id,c,depth,roll=0)=>metal.shape(parts[id],c,...point(depth),1,1,1,a,roll);
    part('seal',silver,.304);
    for(let i=0;i<12;i++) {
      const roll=i*pi/6;
      part('dog',i%3?steel:orange,.304,roll);
      part('pin',ink,.304,roll);
      if(i%2===0) part('keeper',0x99afb9,.324,roll);
      lit(i%3?ice:amber,Math.sin(roll)*1.142,y+Math.cos(roll)*1.142,z+side*.346,.238,.037,.041,0,-roll);
    }
    part('spindle',steel,.413);
    tubeY(amber,...point(.541),.27,.097,.27,0,0,pi/2);
  }
  return {cover,face,airlock,finish(){metal.finish();skins.finish();displays.finish();}};
}
