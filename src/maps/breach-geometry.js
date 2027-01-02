import * as T from '../../vendor/three.module.min.js';
const V=T.Vector3;
export function generator(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export function paint(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export async function surfaces(load){
  const mats={},tex={},loader=new T.TextureLoader();
  const tiles=['cement','snow','slush','sheet','rock','steel','grip','deck','canvas','enamel','grille'];
  await Promise.all([...tiles.flatMap(k=>[k,k+'-n',k+'-r']),'sky','bough','contact'].map(async k=>{
    const t=await loader.loadAsync(load('textures/breach/'+k+'.webp'));
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=k.endsWith('-r')?2:4;
    if(k!=='contact'&&!k.endsWith('-n')&&!k.endsWith('-r'))t.colorSpace=T.SRGBColorSpace;
    tex[k]=t;
  }));
  tex.sky.wrapT=T.ClampToEdgeWrapping;
  function std(id,map,metalness=.1,roughness=.76,normal=.4,env=.28){
    const opt={vertexColors:true,roughness,metalness,envMapIntensity:env};
    if(map)Object.assign(opt,{map:tex[map],normalMap:tex[map+'-n'],normalScale:new T.Vector2(normal,normal),roughnessMap:tex[map+'-r']});
    mats[id]=new T.MeshStandardMaterial(opt);
  }
  std('cement','cement',.025,.96,.72);std('snow','snow',.01,.91,.62,.23);
  std('sheet','sheet',.36,.96,.65,.42);std('road','slush',.1,1,.53,.51);
  std('steel','steel',.48,.88,.56,.45);std('flat');std('black',null,.65,.18,.93);
  std('deck','deck',.46,.9,.74,.46);std('grip','grip',.51,.95,.7,.54);
  std('enamel','enamel',.32,.82,.51,.62);std('grille','grille',.58,.93,.83,.38);
  std('visor','enamel',.71,.214,.037,.92);
  std('canvas','canvas',.04,.96,.55);std('rock','rock',.015,.94,.8);
  tex.contact.channel=1;
  for(const type of ['snow','deck','road','cement']){
    const mat=mats[type+'Ground']=mats[type].clone();
    mat.aoMap=tex.contact;
  }
  mats.rock.side=T.DoubleSide;
  mats.lit=new T.MeshBasicMaterial({vertexColors:true});
  mats.pines=new T.MeshLambertMaterial({vertexColors:true,alphaTest:.36,map:tex.bough,side:T.DoubleSide});
  mats.glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.115,metalness:.48,envMapIntensity:.8,transparent:true,opacity:.37,depthWrite:false});
  for(const [name,m] of Object.entries(mats))m.name='BREACH / '+name;
  const blur=paint(128,128,c=>{
    const grad=c.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'white');grad.addColorStop(.28,'#ffffff88');grad.addColorStop(.55,'#ffffff32');grad.addColorStop(1,'#fff0');c.fillStyle=grad;c.fillRect(0,0,128,128);
  });
  for(const k of ['shade','pool']){
    mats[k]=new T.MeshBasicMaterial({map:blur,transparent:true,depthWrite:false,opacity:k==='pool'?.66:.74,vertexColors:true,blending:k==='pool'?T.AdditiveBlending:T.NormalBlending});
  }
  return {mats,blur,sky:tex.sky};
}
const rim=new T.BoxGeometry(1,1,1,3,3,3),cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,10),tyre=new T.CylinderGeometry(1,1,1,28),quad=new T.PlaneGeometry();
const pos=new V(),dir=new V(),P=new V(),N=new V(),Q=new T.Quaternion(),S=new V(),M=new T.Matrix4(),C=new T.Color(),e=new T.Euler(),Y=new V(0,1,0);
export function workshop(root,materials){
  const groups=new Map();
  function data(id){
    if(!groups.has(id))groups.set(id,{p:[],n:[],c:[],u:[],f:[]});
    return groups.get(id);
  }
  function add(geometry,id,color,w,h,d,yaw,roll,tilt,quat){
    const a=data(id),start=a.p.length/3;
    const {position,normal,uv}=geometry.attributes;
    C.set(color);
    if(!quat)Q.setFromEuler(e.set(tilt||0,yaw||0,roll||0,'YXZ'));
    M.compose(pos,Q,S.set(w,h,d));
    const scale={cementGround:4.7,snowGround:7,deckGround:3.25,roadGround:6.4,cement:4.7,sheet:3.8,road:6.4,snow:7,steel:2.3,deck:3.25,grip:1.57,canvas:2.83,enamel:1.93,grille:.81,visor:2.74}[id];
    const bevel=geometry===rim?Math.min(.075,.15*Math.min(w,h,d)):0;
    for(let i=0;i<position.count;i++){
      P.fromBufferAttribute(position,i);N.fromBufferAttribute(normal,i);
      const nx=N.x,ny=N.y;
      if(bevel){
        N.set(Math.abs(P.x)>.4?Math.sign(P.x):0,Math.abs(P.y)>.4?Math.sign(P.y):0,Math.abs(P.z)>.4?Math.sign(P.z):0).normalize();
        P.set(Math.sign(P.x)*(.5-bevel/w)+N.x*bevel/w,
          Math.sign(P.y)*(.5-bevel/h)+N.y*bevel/h,Math.sign(P.z)*(.5-bevel/d)+N.z*bevel/d);
      }
      const localHeight=P.y,u=uv.getX(i),v=uv.getY(i);
      const sideSize=nx?d:w,upSize=ny?d:h;
      const u1=bevel?(u===0||u===1?u:u<.5?bevel/sideSize:1-bevel/sideSize):u;
      const v1=bevel?(v===0||v===1?v:v<.5?bevel/upSize:1-bevel/upSize):v;
      P.applyMatrix4(M);N.applyQuaternion(Q);
      a.p.push(P.x,P.y,P.z);a.n.push(N.x,N.y,N.z);
      const dark=(geometry===cube||bevel)&&id!=='lit'?(.81+.39*localHeight)*(bevel&&Math.abs(N.y)>.3&&Math.abs(N.y)<.98?1.16:1):1;
      a.c.push(C.r*dark,C.g*dark,C.b*dark);
      if(scale&&(geometry===cube||bevel)){
        a.u.push(u1*sideSize/scale,v1*upSize/scale);
      }else a.u.push(u,v);
    }
    for(const q of geometry.index.array)a.f.push(start+q);
  }
  function box(x,y,z,w,h,d,color,id='steel',yaw=0,roll=0,tilt=0){pos.set(x,y,z);
    if(materials[id+'Ground']&&pos.y+h/2<.05&&w>=6&&d>=4&&Math.min(Math.abs(pos.y+h/2),Math.abs(pos.y+h/2+4.5))<.07)id+='Ground';
    const beveled=Math.min(w,h,d)>.22&&Math.max(w,h,d)<12&&['steel','black','canvas','sheet','enamel'].includes(id);
    add(beveled?rim:cube,id,color,w,h,d,yaw,roll,tilt)}
  function bar(a,b,r,color,id='steel'){
    pos.set(...a);dir.set(...b).sub(pos);pos.addScaledVector(dir,.5);
    const length=dir.length();Q.setFromUnitVectors(Y,dir.normalize());add(r>.21?tyre:round,id,color,r,length,r,0,0,0,true);
  }
  function decal(x,y,z,w,h,color,id,yaw=0,tilt=0){
    pos.set(x,y,z);add(quad,id,color,w,h,1,yaw,0,tilt);
  }
  function patch(x,y,z,w,h,c=0x070f1e,id='shade'){decal(x,y,z,w,h,c,id,0,-Math.PI/2)}
  function finish(){
    for(const [k,v] of groups){
      const g=new T.BufferGeometry();
      for(const [id,arr,n] of [['position',v.p,3],['normal',v.n,3],['uv',v.u,2],['color',v.c,3]])g.setAttribute(id,new T.Float32BufferAttribute(arr,n));
      if(k.endsWith('Ground')){
        const ambient=[];
        for(let i=0;i<v.p.length;i+=3)ambient.push((v.p[i]+32)/64,1-(v.p[i+2]+88)/176);
        g.setAttribute('uv1',new T.Float32BufferAttribute(ambient,2));
      }
      g.setIndex(v.f);
      const m=new T.Mesh(g,materials[k]);m.name=root.name+' · '+k;
      m.castShadow=!k.startsWith('LCD ')&&!['pool','shade','lit','glass','rock','pines'].includes(k);
      m.receiveShadow=true;root.add(m);
    }
    groups.clear();
  }
  return {box,bar,patch,decal,finish};
}
export function signage(root){
  const items=[];
  function mark(x,y,z,width,height,text,color='#f2f5ed',bg='',yaw=0,tilt=0){
    items.push({x,y,z,width,height,text,color,bg,yaw,tilt});
  }
  function finish(){
    const cols=Math.min(8,Math.max(1,Math.ceil(items.length/30))),rows=Math.ceil(items.length/cols),h=128*rows;
    const map=paint(512*cols,h,c=>{
      items.forEach(({text,color,bg},i)=>{
        c.save();c.translate(i%cols*512,Math.floor(i/cols)*128);
        if(bg){c.fillStyle=bg;c.fillRect(2,2,508,124)}
        c.fillStyle=color;
        if(text==='hazard'){
          c.beginPath();c.rect(2,2,508,124);c.clip();
          for(let u=-1;u<11;u++){c.beginPath();c.moveTo(u*54,128);c.lineTo(u*54+35,0);c.lineTo(u*54+62,0);c.lineTo(u*54+27,128);c.fill()}
        }else if(text==='HELIOS'){
          c.translate(65,64);
          for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillRect(-4,-53,8,23)}
          c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.fill();
          c.font='800 85px Be, sans-serif';c.fillText('HELIOS',76,31,341);
        }else{
          c.font='800 96px Be, sans-serif';c.textAlign='center';
          c.scale(476/c.measureText(text).width,1);c.fillText(text,256*c.measureText(text).width/476,97);
        }
        c.restore();
      });
    });
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    const g=new T.BufferGeometry(),p=[],uv=[],index=[];
    items.forEach(({x,y,z,width,height,yaw,tilt},i)=>{
      Q.setFromEuler(e.set(tilt,yaw,0,'YXZ'));
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        P.set((u-.5)*width,(v-.5)*height,0).applyQuaternion(Q);
        p.push(P.x+x,P.y+y,P.z+z);uv.push((i%cols*512+4+u*504)/(cols*512),1-(Math.floor(i/cols)*128+4+(1-v)*120)/h);
      }
      for(const j of [0,1,2,0,2,3])index.push(i*4+j);
    });
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
    const m=new T.Mesh(g,mat);m.name='HELIOS / graphics';root.add(m);
  }
  return {mark,finish};
}
