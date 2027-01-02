import * as T from '../../vendor/three.module.min.js';
import {paint,generator} from './breach-geometry.js';
import {labMaterials} from './mirage-materials.js';
import {atelier,group,css,H,tau,sides,iron,black,chrome,ink} from './mirage-kit.js';
export {group,css,H,tau,sides,iron,black,chrome,ink};
export const red=0xff3328,amber=0xffab47,white=0xeaf8ff,blue=0x42dfff,teal=0x36ffcd,bronze=0xcd8b58,ivory=0xf4eee1,lead=0x4b5768;
export const path=k=>k.replace('mirage/alloy','nexus/titanium').replace('mirage/ceramic','nexus/floor');
export async function palette(load){
 const surface=await labMaterials(k=>load(path(k))),m=surface.mats;
 const [map,normalMap,roughnessMap]=await Promise.all(['','-n','-r'].map(s=>new T.TextureLoader().loadAsync(load('textures/nexus/silica'+s+'.webp'))));
 map.colorSpace=T.SRGBColorSpace;
 for(const tex of [map,normalMap,roughnessMap]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4}
 m.enamel=new T.MeshPhysicalMaterial({map,normalMap,roughnessMap,vertexColors:true,metalness:.24,roughness:.85,clearcoat:.45,clearcoatRoughness:.18,envMapIntensity:.52});
 m.deck.metalness=.52;m.deck.envMapIntensity=.64;m.deck.normalScale.setScalar(.74);
 m.steel.envMapIntensity=.9;m.sheet.envMapIntensity=.68;m.glass.opacity=.135;
 m.glass.color.set(0xdcffff);
 for(const [name,c] of Object.entries({rack:'#ff5044',archive:'#53ffec',bank:'#ffb345',print:'#57d7ff'})){
  const lcd=paint(512,1024,g=>{
   const rnd=generator(1024),rect=(x,y,w,h,k)=>{g.fillStyle=k;g.fillRect(x,y,w,h)};
   rect(0,0,512,1024,'#080c15');
   for(let j=0;j<16;j++){
    const y=7+63*j;
    rect(10,y,492,59,'#202936');rect(10,y,492,2,'#536274');
    rect(18,y+6,470,43,'#0e1621');
    for(let x=26;x<290;x+=11)rect(x,y+10,5,33,'#202a32');
    rect(320,y+13,40,6,'#627487');
    for(let i=0;i<8;i++)rect(315+i*20,y+29,10,8,rnd()<.31?c:rnd()<.12?'#e5faff':'#30404b');
    if(j%4===0)rect(18,y+48,460,3,c);
   }
   for(let i=0;i<2;i++)rect(i*506,0,6,1024,c)
  });
  m[name]=new T.MeshBasicMaterial({map:lcd,vertexColors:true});
 }
 for(const [key,name,colour] of [['NEXUS','NEXUS','#ff6d50'],['GRID','BRIDGE','#ffba5b'],['ACCESS','RELAY','#4cffdb'],['IRIS','FUSION','#72eaff']]){
  m[key].map.dispose();
  m[key].map=paint(768,384,c=>{
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
    const label=(s,x,y,f,col)=>{c.font='800 '+f+'px Be,sans-serif';c.fillStyle=col;c.fillText(s,x,y)};
    rect(0,0,768,384,'#041322');
    for(let i=0;i<768;i+=19){rect(i,0,1,384,'#153144');rect(0,i,768,1,'#153144')}
    rect(0,0,768,62,'#17314b');rect(0,60,768,2,colour);
    label('H E L I O S     /     04',25,42,24,'#e8f3ff');label('N E X U S',601,42,23,colour);
    label(name,27,174,64,'#e6f9ff');label('SECURE  CHANNEL',30,225,21,colour);
    for(let i=0;i<28;i++)rect(32+11*i,260,7,36,i<22?colour:'#3d5265');
    c.save();c.translate(555,206);
    for(let i=0;i<60;i++){c.rotate(Math.PI/30);rect(-2,-119,4,i%5===0?22:11,i<45?colour:'#698d9f')}
    c.beginPath();c.arc(0,0,86,0,Math.PI*1.59);c.strokeStyle=colour;c.lineWidth=6;c.stroke();
    label('04',-36,19,47,colour);c.restore();
    rect(0,342,768,42,'#112740');label('ECHO     /     NEURAL SYSTEMS                         SYS.   04',28,370,19,'#c2eaff');
    for(let y=0;y<384;y+=4)rect(0,y,768,1,'#00143033');
  });
 }
 for(const [key,v] of Object.entries(m))v.name='NEXUS / '+key;
 return surface;
}
export function tools(surface,optic){
 const k=atelier(surface,optic);
 function hoop(parent,x,y,z,r,width,col,material='lit',start=0,length=tau){
  const g=new T.RingGeometry(r-width*.5,r+width*.5,Math.max(24,Math.ceil(length*15)),1,start,length);
  const a=k.form(parent,'Inlay',g,x,y,z,col,material);a.rotation.x=-H;return a;
 }
 function deck(q,w,a,b,col=lead){
  q.b(0,-.24,(a+b)*.5,w,.48,Math.abs(a-b),col,'deck');
 }
 function conduit(parent,ps,r,col,key='steel'){
  const curve=new T.CatmullRomCurve3(ps.map(p=>new T.Vector3(...p)));
  return k.form(parent,'Coolant',new T.TubeGeometry(curve,ps.length*4,r,8,false),0,0,0,col,key);
 }
 function disk(parent,x,y,z,r,h,col,key='steel',top=r){
   return k.form(parent,'Rotor',new T.CylinderGeometry(top,r,h,56),x,y,z,col,key);
 }
 function cover(q,x,z,w,d,h,c=blue){
  const {b,p,r,label}=q;
  p(x,.017,z,w+2.2,d+2.2);p(x,.019,z,w*1.8,d*1.8);
  for(const s of sides){
   label(x+s*w*.187,h*.355,z+s*(d*.5+.007),w*.258,h*.095,'HX  /  04','#27323e','',s>0?0:Math.PI);
   for(const j of sides){
    const X=x+j*w*.324;
    r([X,.32*h,z+s*(d*.5-.012)],[X,.32*h,z+s*(d*.5+.013)],.028,black);
    r([X,.711*h,z+s*(d*.5-.012)],[X,.711*h,z+s*(d*.5+.013)],.028,black);
   }
  }
  b(x,h*.5,z,w-.1,h-.15,d-.1,ink,'sheet');
  for(const y of [.12,h-.095])b(x,y,z,w,.18,d,lead,'steel');
  for(const s of sides){
   const Z=z+s*(d*.5-.032);
   b(x,h*.51,Z,w*.78,h*.6,.056,0x99a6ad,'enamel');
   b(x,h*.62,Z+s*.034,w*.75,.12,.026,ink);
   b(x+w*.19*s,h*.62,Z+s*.052,w*.23,.036,.017,c,'lit');
   for(const t of sides)b(x+w*.422*t,h*.5,Z,.085*w,h-.15,.09,black,'steel');
   b(x+s*(w*.5-.025),h*.53,z,.072,h*.61,d*.63,iron,'grille');
   b(x+s*(w*.5-.02),h*.86,z,.086,.05,d*.79,c,'lit');
   for(const f of [-.22,-.11,0,.11,.22])b(x+w*.508*s,h*.48,z+f*d,.026,h*.35,.023,black);
   b(x+w*.29*s,h-.01,z,.073,.03,d,black);
  }
 }
 function consoleAt(q,x,z,c,key='NEXUS',yaw=0){
  const {b,d,p}=q,C=Math.cos(yaw),S=Math.sin(yaw);
  p(x,.019,z,2.9,2.5);
  b(x,.5,z,.63,1,.5,ink,'sheet',yaw);
  b(x,.15,z,.98,.3,.7,lead,'steel',yaw);
  b(x,1.22,z,1.06,.69,.34,black,'steel',yaw);
  d(x+S*.174,1.24,z+C*.174,.94,.47,0xffffff,key,yaw);
  b(x+S*.25,.93,z+C*.25,1,.14,.34,ivory,'enamel',yaw);
  b(x+S*.347,1.005,z+C*.347,.57,.028,.1,c,'lit',yaw);
  for(const j of sides)b(x+C*.44*j,1.47,z-S*.44*j,.13,.27,.29,lead,'sheet',yaw);
  p(x+S*.4,.023,z+C*.4,2.5,1.4,c,'pool');
 }
 function endcap(q,z,w,h,dir,c,title){
   const {b,label}=q;
   for(const s of sides){
    const x=s*(w+6)/4;
    b(x,h/2,z,(w-6)/2,h,.42,iron,'sheet');
    b(x,1.17,z+dir*.23,(w-6)/2,.08,.06,c,'lit');
    b(s*3.24,2.35,z,.47,4.7,.85,chrome,'steel');
    b(s*3.04,2.24,z,.06,4.48,.89,c,'lit');
    b(s*3.44,1,z,.33,2,1.04,black);
    b(s*3.55,4.15,z+.42*dir,.28,1.9,.25,ink,'steel',0,-s*.54);
   }
   b(0,(h+4.4)/2,z,6,h-4.4,.49,lead,'sheet');
   b(0,4.99,z,6.1,1.17,.68,black);
   b(0,4.4,z,6,.056,.74,c,'lit');
   label(0,4.95,z+dir*.35,Math.min(4.8,title.length*.316),.57,title,css(c),'',dir===1?0:2*H);
 }
 function shutter(parent,z,w=6,h=4.52){
  const o=group(parent,'Bulkhead',0,0,z),q=k.work(o),{b}=q;
  b(0,h/2,0,w,h,.42,lead,'sheet');
  for(const s of sides){
    b(w*.25*s,h/2,0,w*.47,h*.93,.46,iron,'grille');
    b(.11*s,h/2,0,.13,h,.54,red,'lit');
    b(w*.36*s,h*.52,0,.25,h*.83,.53,chrome);
  }
  b(0,.12,0,w,.24,.57,black);b(0,.27,0,w,.045,.59,red,'lit');
  q.finish();return o;
 }
 // A thin illuminated surface for local volumetric shafts, depth-tested against the scene.
 const halo=paint(128,256,g=>{
   for(let i=0;i<128;i++){
    const u=(i+.5)/128,gr=g.createLinearGradient(0,0,0,256);
    const a=Math.sin(Math.PI*u)**1.7;
    gr.addColorStop(0,'rgba(255,255,255,'+a+')');gr.addColorStop(.42,'rgba(255,255,255,'+a*.38+')');gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr;g.fillRect(i,0,1,256);
   }
 });
 function shaft(parent,x,top,z,w,h,c,alpha=.2){
   const o=new T.Sprite(new T.SpriteMaterial({map:halo,transparent:true,color:c,opacity:alpha,depthWrite:false,blending:T.AdditiveBlending}));
   o.position.set(x,top-h/2,z);o.scale.set(w,h,1);parent.add(o);return o;
 }
 return {...k,hoop,deck,conduit,disk,cover,consoleAt,endcap,shutter,shaft};
}
