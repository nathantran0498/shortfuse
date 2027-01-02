// NEXUS. The same sample drives the offline viewer and the video renderer.
import * as T from '../../../vendor/three.module.min.js';
const V=(...a)=>new T.Vector3(...a);
const names=['Dáng gốc','Canh gác','Di chuyển','Đánh dấu mục tiêu','Quét laser','Triệu hồi Wasp','Tường di động','Sao chép X · Scout','Mở giáp lõi','Phá vật chắn','Trúng đạn','Phá tay máy','Đếm ngược tự hủy','Ngắt hai đầu cuối','Phá lõi','Tay máy quỹ đạo'];
const durations={A_Pose:1,Ready:4,Walk:2,Mark:3,Laser:4,Deploy:3.4,Wall:3.5,Replicate:4.6,Override:4,Crush:3.1,Hit:1.35,Break:4,Charge:30,Shutdown:4.3,Collapse:4.6,Manipulator:3};
export const sequences=Object.entries(durations).map(([key,duration],i)=>({key,duration,title:names[i]}));
const pi=Math.PI,red=0xff2618,gold=0xff993b,pale=0xffe9c6,ice=0x59d8ff,white=0xfff9ed;
const sat=t=>Math.max(0,Math.min(1,t));
const fade=(t,a,b)=>{const q=sat((t-a)/(b-a));return q*q*(3-2*q)};
export function state(k,t){
 const h=sequences.findIndex(s=>s.key===k);
 const breach=h===8?fade(t,.6,1.67):+(h>8&&h<15);
 let live=k==='Shutdown'?1-fade(t,1.84,2.52):k==='Collapse'?1-fade(t,.3,1.33):1;
 const charge=k==='Charge',surge=charge?.5+.5*Math.cos(2*pi*t*(t<25?1:2)):0;
 const burn=k==='Break'&&t>=.89;
 const scan=k==='Replicate'?fade(t,.2,.68)*(1-fade(t,2.42,2.6)):0;
 const flash=(k==='Replicate'?fade(t,2.45,2.55)*(1-fade(t,3.4,3.7)):0);
 const power=live*(.86+.11*Math.sin(t*2*pi/3)+.3*breach+1.05*surge+flash);
 return {breach,live,power,scan,flash,burn,alarm:breach*live*(.74+.24*surge),remaining:charge?Math.max(0,30-t):null,terminals:k==='Shutdown'?+(t>=.91)+ +(t>=1.8):0};
}
export function actor(file){
 const mixer=new T.AnimationMixer(file.scene),model=file.scene;
 const clips=Object.fromEntries(file.animations.map(c=>[c.name,c])),bones={};
 let current,action;
 model.traverse(o=>{if(o.isBone)bones[o.name]=o});
 function at(key,t){
  const clip=clips[key];
  if(current!==key){
   mixer.stopAllAction();action=mixer.clipAction(clip);action.reset().setLoop(T.LoopOnce,1);
   action.clampWhenFinished=true;action.play();current=key;
  }
  action.paused=false;action.time=key==='Charge'?t%3:Math.min(t,clip.duration);
  mixer.update(0);model.updateMatrixWorld(true);
  return n=>bones[n].getWorldPosition(V());
 }
 return {at,model,bones};
}
export function frameEffects(k,t,P,figures={}){
 const lines=[],lights=[],faces=[],smoke=[];
 const ray=(a,b,w,c,v=1)=>{if(v>0&&w>0)lines.push(...a,...b,w,c,v)};
 const glow=(a,r,c,v=1)=>{if(v>0&&r>0)lights.push(...a,r,c,v)};
 const tri=(a,b,c,color,v)=>{if(v>0)faces.push(...a,...b,...c,color,v)};
 const add=(a,x,y,z)=>a.clone().add(V(x,y,z));
 const win=(a,b,c,d)=>fade(t,a,b)*(1-fade(t,c,d));
 function ring(p,r,c,v,xy=false,w=.009,n=64,span=1){
  if(v<=0)return;
  let last;
  for(let j=0;j<=n;j++){
   const a=j*2*pi*span/n,x=r*Math.sin(a),y=r*Math.cos(a);
   const b=xy?add(p,x,y,0):add(p,x,0,y);
   if(j)ray(last,b,w,c,v);
   last=b;
  }
 }
 function surge(p,age,size=1){
  if(age<0||age>1.75)return;
  const pulse=sat(1-age*2.4);
  glow(p,size*1.53,gold,pulse*1.8);glow(p,size*.8,pale,pulse*2.05);
  for(let j=0;j<56;j++){
   const d=V(Math.sin(j*7.42),Math.cos(j*4.13)+.51,Math.cos(j*5.896)).normalize();
   const v=sat(1-age*(.71+.56*(1+Math.cos(j*2.42))));
   const a=p.clone().addScaledVector(d,age*(1+Math.cos(j*6.857)*.5)*size*2.94);
   a.y=Math.max(.027,a.y-age*age*3.78);
   ray(a,a.clone().addScaledVector(d,size*v*.247),size*.009,gold,v*1.23);
   glow(a,.064*size,j%2?pale:red,v);
   if(j%3===1)tri(a,add(a,.12*v*size,.085*size*v,0),add(a,-.046*size*v,.13*v*size*Math.sin(age*24+j),.142*size*v),white,.76*v);
  }
 }
 function beam(a,b,r,c,l){
  ray(a,b,r*1.9,c,l*.21);ray(a,b,r,c,l*.9);ray(a,b,r*.37,pale,l*1.6);
  glow(a,8*r,c,l);glow(b,11*r,c,l*1.3);glow(b,5*r,white,l);
  for(let j=0;j<16;j++)glow(a.clone().lerp(b,(j/16+t*2)%1),r*3.7,c,l*.46);
 }
 function field(a,x,y,z,c,v){
  if(v<=0||y<.001)return;
  const pts=Array.from({length:8},(_,j)=>add(a,(j&1?.5:-.5)*x,(j&2?.5:-.5)*y,(j&4?.5:-.5)*z));
  for(let i=0;i<8;i++)for(const d of [1,2,4])if(!(i&d))ray(pts[i],pts[i+d],.013,c,v*.84);
  for(const [i,j,m,n] of [[0,1,3,2],[4,5,7,6],[0,2,6,4],[1,3,7,5],[2,3,7,6]]){
   tri(pts[i],pts[j],pts[m],c,.128*v);tri(pts[i],pts[n],pts[m],c,.128*v);
  }
 }
 function trace(p,h,w,c,v){
  if(!figures[h])return;
  for(const [x,y,z] of figures[h]){
   if(y/1000>w)continue;
   glow(add(p,x*.001,y*.001,z*.001),h==='Wasp'?.043:.053,c,v*(.54+.23*Math.sin(13*t+y)));
  }
 }
 const st=state(k,t),core=P('Lens'),hand=P('Palm_R'),left=P('Palm_L');
 const ports=[1,2,3].map(i=>P('O'+i+'_Ray'));
 const isArm=k==='Manipulator',sample=k!=='A_Pose'&&!isArm;
 if(sample){
  glow(core,.52,red,.32*st.power);
  glow(core,.119,red,.37*st.power);
  if(st.breach)ring(core,.239,red,.45*st.live,true,.004);
 }
 if(k!=='A_Pose')ports.forEach((p,i)=>{if((!isArm||i===0)&&(!st.burn||i))glow(p,.124,red,st.live*.9)});
 if(k==='Mark'){
  const a=win(.45,.8,2.06,2.7),r=1-.62*fade(t,.59,1.62),q=V(-1.4,1.34,2);
  ray(hand,q,.008,red,a);ring(q,r,red,a,true,.015);ring(q,r*.65,gold,a*.63,true,.005);
  for(let j=0;j<4;j++){
   const c=t+j*pi/2;
   ray(add(q,r*.78*Math.cos(c),r*.78*Math.sin(c),0),add(q,r*1.22*Math.cos(c),r*1.22*Math.sin(c),0),.023,pale,a);
  }
  ring(q.clone().setY(.018),r,red,a);
  glow(q,.31,red,a);
 }
 if(k==='Laser'){
  for(let i=0;i<3;i++){
   const a=win(.47,.71,1.08+i*.04,1.19+i*.04),b=win(1.1+i*.04,1.19+i*.04,2.89,3.16);
   const q=V(-2.75+4.65*fade(t,1.14,2.97)+i*.56,.036,3.11+i*.4);
   ray(ports[i],q,.009,red,a);ring(q,.32,red,a+b);beam(ports[i],q,.037,red,b);
   for(let j=0;j<12;j++){
    const f=(t*3.5+j/12)%1;
    ray(q,add(q,.39*f*Math.cos(j),.45*f*Math.abs(Math.sin(j*5)),.23*f*Math.sin(j)),.007,gold,b*(1-f));
   }
  }
 }
 if(k==='Deploy'||k==='Override'){
  const drone=k==='Deploy';
  for(const s of [-1,1]){
   const d=t-(s>0?.36:0)-(drone?.6:1.47),a=fade(d,0,.42),r=fade(d,.1,1.13);
   const p=V(s*(drone?1.82+.7*r:1.52),drone?1.2+.74*r+.1*Math.sin(t*6):.934,1.18);
   ring(p.clone().setY(.028),.55,red,a*.87);
   trace(p,drone?'Wasp':'Replica',2*r-.98,drone?ice:red,a);
   ring(p.clone().setY(.034+(drone?2.24:1.82)*r),.49,pale,a*(1-r));
   if(d>0)ray(ports[s>0?0:1],p,.012,red,1-r);
  }
  if(!drone){surge(core,t-1.41,.53);ring(core,.27+Math.max(0,t-1.4)*1.7,red,win(1.38,1.5,1.61,2.43),true,.017)}
 }
 if(k==='Wall'){
  for(const s of [-1,1])for(let j=0;j<4;j++){
   const a=win(.48+j*.11,1.07+j*.1,2.62-j*.057,3.43-j*.039);
   const p=V(s*(3.72-1.18*a+.1*j),1.03*a,1.91-.72*j);
   field(p,.42,2.06*a,.7,ice,a);
   for(let i=0;i<11;i++)ray(add(p,-.23*s,a*(i/5-1),-.32),add(p,-.23*s,a*(i/5-1),.32),.006,ice,a*.45);
  }
 }
 if(k==='Replicate'){
  const a=st.scan,b=st.flash,q=V(-1.33,.08,4.15);
  ring(hand,.35,ice,a,true,.014,8);ring(hand,.54,ice,a,true,.006,8);
  ray(hand,q,.012,ice,a);ring(q,.91,ice,a+b);ring(q,1.23,ice,.42*(a+b));
  beam(hand,q,.154,ice,b);
  for(let j=0;j<8;j++)ring(hand.clone().lerp(q,(j/8+t*1.45)%1),.21,ice,b,true,.012);
  surge(q,t-2.56,.64);
 }
 if(k==='Crush'){
  const q=V(1.08,1.22,1.47);
  field(q,1.35,2.44,.76,red,1-fade(t,1.54,1.6));
  const a=win(.78,1.26,1.56,1.85);
  glow(left,.56,red,a);ring(add(q,0,1.26,0),.42,gold,a);
  if(t>=1.54){
   const u=t-1.54;surge(left,u,1.08);
   for(let j=0;j<23;j++){
    const p=add(q,.54*Math.sin(j*3.8)+u*Math.sin(1.4*j)*1.55,0,u*Math.cos(1.7*j)*1.55);
    p.y=Math.max(.1,q.y*(1+Math.cos(j*2.7))+u*1.36-4*u*u);
    field(p,.21,.23,.24,j%2?gold:pale,sat(1-u*.81));
   }
  }
 }
 if(k==='Hit')surge(core,t-.2,.34);
 if(st.burn||k==='Collapse'){
  for(const i of st.burn?[0]:[0,1,2]){
   const p=P('O'+(i+1)+'_Reach'),age=t-(st.burn?.89:.68+i*.2);
   if(age<0)continue;
   surge(p,age,.72);
   for(let j=0;j<19;j++){
    const f=(j/19+t*.82)%1;
    if(f>age)continue;
    const q=add(p,.17*Math.cos(14*f+j)*f,1.48*f,.19*Math.sin(9*f+j));
    smoke.push(...q,.11+.33*f,0x241e2c,.85*(1-f));
    glow(q,.31*(1-f),j%3?red:gold,1.64*(1-f)**4);
   }
  }
 }
 if(k==='Charge'||k==='Shutdown'){
  const v=k==='Shutdown'?1-fade(t,2.26,3.01):1;
  for(let j=0;j<2;j++){
   const q=V((j?1:-1)*2.33,.57,1.33),c=st.terminals>j?ice:red;
   field(q,.58,1.14,.45,c,v);
   ring(q.clone().setY(.018),.54,c,v);
   if(st.terminals<=j)ray(core,add(q,0,.6,0),.007,red,.84);
   glow(add(q,0,.57,0),.35,c,v);
  }
  ring(core,.54,red,v,true,.014,72,k==='Charge'?st.remaining/30:st.live);
  if(k==='Charge')surge(core,t-29.68,2.72);
 }
 if(k==='Collapse'){surge(core,t-.29,1.55);surge(P('Hips'),t-2.86,.53)}
 return {lines,lights,faces,smoke,...st,core:[...core]};
}
