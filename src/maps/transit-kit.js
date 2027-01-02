import * as T from '../../vendor/three.module.min.js';
import {workshop,signage,paint,generator,surfaces} from './breach-geometry.js';
export const iron=0x394553,ink=0x192330,ash=0x82919f,red=0xe74622,cream=0xfff1ce,
 amber=0xffb131,ice=0xb8edff,mint=0x51ffdf,black=0x0a121c,chrome=0xbac7cf;
export const H=Math.PI/2, sides=[-1,1];
export function group(p,name,x=0,y=0,z=0){
  const o=new T.Group();o.name=name;p.add(o);o.position.set(x,y,z);return o;
}
export async function finishes(load){
  const surf=await surfaces(load),m=surf.mats;
  for(const id of Object.keys(m))if(id.endsWith('Ground'))delete m[id];
  const loader=new T.TextureLoader();
  const maps=await Promise.all(['','-n','-r'].map(s=>loader.loadAsync(load('textures/transit/hull'+s+'.webp'))));
  maps[0].colorSpace=T.SRGBColorSpace;
  for(const t of maps){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6}
  m.enamel=new T.MeshStandardMaterial({name:'HLX / weathered paint',map:maps[0],normalMap:maps[1],normalScale:new T.Vector2(.62,.62),roughnessMap:maps[2],roughness:.82,metalness:.29,vertexColors:true,envMapIntensity:.66});
  m.visor.transparent=false;m.visor.roughness=.23;
  m.glass.side=T.DoubleSide;m.glass.opacity=.42;
  m.lit.toneMapped=false;
  // Functional LED displays share one texture per type.
  for(const key of ['rail','server','meter','mirage']){
    const tex=paint(768,384,c=>{
      const rnd=generator(172);
      const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
      const text=(s,x,y,n,col)=>{c.font='800 '+n+'px Be, sans-serif';c.fillStyle=col;c.fillText(s,x,y)};
      const a='#71efea',b='#ffb560',w='#d3f3ff',g='#295376';
      box(0,0,768,384,'#081729');
      for(let i=0;i<768;i+=22){box(i,0,1,384,'#112f48');box(0,i,768,1,'#112f48')}
      box(0,0,768,64,'#17304a');box(0,62,768,3,a);text('H E L I O S',25,42,26,w);
      text({rail:'NORTH     /    02',server:'CRYPTO    /    03',meter:'POWER    /    02',mirage:'MIRAGE    /    00'}[key],464,42,28,a);
      if(key==='server'){
        for(let k=0;k<24;k++)for(let j=0;j<11;j++)box(23+k*15,91+21*j,12,17,rnd()<.42?g:rnd()<.16?b:a);
        text('ECHO',440,190,78,w);text('UPLINK    /    TX',442,244,28,a);
        for(let i=0;i<22;i++)box(442+i*12,269,9,34,i<19?a:g);
      }else if(key==='meter'){
        for(let k=0;k<3;k++){
          const x=138+k*240,col=k===1?b:a;
          for(let j=0;j<44;j++){c.save();c.translate(x,210);c.rotate(-2.39+.11*j);box(-4,-96,8,22,j<36-k*5?col:g);c.restore()}
          text(['418','096','236'][k],x-49,226,53,w);text(['VOLTS','LOAD %','AMPS'][k],x-39,296,20,col);
        }
      }else{
        for(let j=0;j<3;j++)box(28,116+84*j,702,6,j===1?a:g);
        c.beginPath();c.moveTo(80,119);c.lineTo(190,203);c.lineTo(530,203);c.lineTo(650,287);c.strokeStyle=b;c.lineWidth=7;c.stroke();
        for(let i=0;i<6;i++){box(211+i*52,181,47,42,'#80f9ee');text('0'+(6-i),220+i*52,210,21,'#113252')}
        text('T 07',26,100,21,b);text('00   MIRAGE',570,270,21,w);
      }
      box(0,341,768,42,'#102e43');text('HLX   //   7749       •       TRANSIT      /      SECURE LINK',25,370,20,w);
      for(let y=1;y<384;y+=4)box(0,y,768,1,'#030c262e');
    });
    m[key]=new T.MeshBasicMaterial({name:'LCD / '+key,map:tex,vertexColors:true});
  }
  return surf;
}
export function kit(parent,mats,blocks=[],z0=0){
  const q=workshop(parent,mats),labels=signage(parent);
  const {box:b,bar:r,decal:d,patch:p}=q,mark=labels.mark;
  let count=0;
  const label=(...args)=>{count++;mark(...args)};
  const block=(x,z,w,l,y=0,h=2)=>blocks.push([x,z+z0,w,l,y,h]);
  function crate(x,z,w=1.25,h=1.45,l=1.55,color=0x677579,y=0){
    block(x,z,w,l,y,h);p(x,y+.012,z,w*1.87,l*1.74);
    b(x,y+h*.5,z,w,h,l,color,'enamel');
    for(const s of sides){
      for(const a of sides)b(x+s*(w*.5-.082),y+h*.5,z+a*(l*.5-.07),.15,h+.025,.16,iron);
      for(const k of [.12,h-.14])b(x,y+k,z,w+.038,.117,l+.038,ink);
      b(x+w*.26*s,y+h*.5,z,.049,h+.028,l+.064,chrome);
      for(const a of [-.32,0,.32])b(x+w*.51*s,y+h*.51,z+l*a,.06,h*.64,.063,ash);
      b(x,y+h*.68,z+s*(l*.5+.01),w*.33,.115,.052,amber,'enamel');
    }
  }
  function panel(x,z,kind='rail',y=0,yaw=0,w=.88){
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    block(x,z,Math.abs(dz)*w+.32,Math.abs(dx)*w+.32,y,1.52);
    p(x,y+.017,z,1.8,1.45);
    b(x,y+.52,z,w*.76,1.04,.365,iron,'enamel',yaw);
    b(x,y+1.28,z,w+.12,w*.54+.14,.25,ink,'steel',yaw);
    d(x+dx*.129,y+1.28,z+dz*.129,w,w*.5,0xffffff,kind,yaw);
    b(x+dx*.13,y+.96,z+dz*.13,w,.08,.3,chrome,'steel',yaw);
    b(x+dx*.29,y+.96,z+dz*.29,w*.67,.036,.04,mint,'lit',yaw);
    p(x+dx*.45,y+.023,z+dz*.45,1.6,1.4,0x13696c,'pool');
  }
  function rail(x,z,len,h=1.03,y=0){
    for(const yy of [.47,h])r([x,y+yy,z-len/2],[x,y+yy,z+len/2],.034,yy===h?amber:iron);
    const n=Math.ceil(len/1.85);
    for(let i=0;i<=n;i++)b(x,y+h/2,z+len*(i/n-.5),.074,h,.074,iron);
    b(x,y+.07,z,.12,.14,len,iron);
  }
  return {b,r,d,p,label,block,crate,panel,rail,finish(){q.finish();if(count)labels.finish()}};
}
