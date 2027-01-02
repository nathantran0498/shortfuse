import * as T from '../../vendor/three.module.min.js';
import {group,css,H,tau,sides,iron,black,chrome,ink,red,amber,white,blue,teal,bronze,ivory,lead} from './nexus-kit.js';
import {walls,slab,arcZ} from './nexus-layout.js';
const {cos,sin}=Math;
export function sanctum(parent,k){
 const stage=group(parent,'04 / The Architect',0,0,arcZ),q=k.work(stage),{b,p,d,r,label}=q;
 // Inside the service lock. Two independent vertical shutters guard the circular room.
 k.passage(stage,34,30,red);k.deck(q,14,30,18);
 k.endcap(q,30,14,8,-1,amber,'PURGE');k.consoleAt(q,-2,24.9,red,'NEXUS');
 const doors=[];
 for(const j of sides){
   k.cover(q,5*j,22.4,2.5,1.75,1.48,red);
   b(7.13*j,4,24,.26,8,12,iron,'sheet');
   for(let i=0;i<4;i++){
    b(6.88*j,3.6,19.6+i*3,.24,7.2,1.18,black);
    b(6.74*j,3.25,19.6+i*3,.09,5.48,.095,i%2?red:white,'lit');
    p(6.43*j,.018,19.6+i*3,3.1,2.9,i%2?red:white,'pool');
   }
   b(j*2.54,.012,24,.038,.02,11.9,red,'lit');
 }
 b(0,8.15,24,14,.3,12,ink,'grille');
 for(const z of [21.4,26.8])b(0,7.81,z,10,.12,.32,white,'lit');
 k.passage(stage,-17.67,-24,amber);
 b(0,2.48,-24,6.3,4.96,.33,ink,'sheet');
 b(0,2.33,-23.81,.09,4.66,.08,amber,'lit');
 label(0,3.4,-23.72,3.68,.46,'SURFACE   /   01','#ffe3b6');
 for(const s of sides){
   b(s*1.92,2.15,-23.78,.35,4.21,.18,chrome);
   b(s*1.81,2.14,-23.65,.074,3.96,.09,amber,'lit');
   label(s*.94,1.68,-23.698,.96,.24,'hazard','#ffaf58');
   for(let j=0;j<5;j++){
    b(2.87*s,2.9,-19.1-.91*j,.14,1.95,.74,black,'grille');
    b(2.77*s,1.88,-19.1-.91*j,.127,.056,.76,amber,'lit');
   }
 }
 for(const s of sides){
  // Flat chord across the mouth of the radial vault.
  const Z=17.96*s;
  doors.push(k.shutter(stage,Z));
  k.endcap(q,Z,14,17,-s,s>0?red:amber,s>0?'ARCHITECT':'EVAC');
  label(0,5,Z+.36*s,3.92,.61,s>0?'04   /   NEXUS':'EVAC',css(white),'',s>0?0:Math.PI);
  b(0,7.6,Z,6.13,3.4,.72,black,'grille');
  label(0,7.6,Z-.366*s,3.38,.8,'HELIOS','#c4e9f2','',s>0?Math.PI:0);
 }
 // The round deck has UVs in metres. No planar reflection across the void.
 const floor=new T.CircleGeometry(18.14,128),uv=floor.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*11,uv.getY(i)*11);
 const disc=k.form(stage,'Vault deck',floor,0,0,0,0x596173,'deck');disc.rotation.x=-H;
 k.disk(stage,0,-.24,0,18.13,.46,black);
 b(0,-.22,17.85,6,.42,.85,lead,'deck');b(0,-.22,-17.85,6,.42,.85,lead,'deck');
 for(const [rad,w,c,mat] of [[2.45,.09,bronze],[2.85,.31,ink],[3.21,.036,red,'lit'],[3.29,.04,red,'lit'],[4.5,.19,chrome],[5.93,.05,ivory],[7.5,.33,ink],[8.1,.034,red,'lit'],[12.8,.05,chrome],[13,.09,ink],[16.5,.16,black],[17.28,.07,red,'lit']])
  k.hoop(stage,0,.013,0,rad,w,c,mat||'steel');
 p(0,.019,0,8,8,red,'pool');p(0,.023,0,4,2.6);
 for(let i=0;i<96;i++){
  const a=i*tau/96,u=sin(a),v=cos(a),wide=i%4===0;
  b(u*4.11,.018,v*4.11,.067,.008,wide?.56:.19,wide?red:chrome,wide?'lit':'steel',a);
  b(7.52*u,.017,7.52*v,.24,.012,.21,i%6?lead:amber,i%6?'steel':'lit',a);
  if(i%3===0){
   b(u*10.25,.006,v*10.25,.077,.012,3.98,black,'steel',a);
   b(u*14.85,.01,v*14.85,.186,.019,2.98,iron,'grille',a);
   b(u*15.75,.026,v*15.75,.056,.016,1.06,red,'lit',a);
  }
 }
 // Each rib separates two banks of storage, with a second layer of blades high in the shaft.
 for(let i=0;i<32;i++){
  const a=i*tau/32,u=sin(a),v=cos(a),front=a+Math.PI,col=i%4?red:white;
  const at=(off,y,rad,w,h,z,c,key='steel',roll=0)=>b(u*rad+v*off,y,v*rad-u*off,w,h,z,c,key,a,roll);
  if(i%16>1&&i%16<15){
   at(0,8,18.84,3.78,16,.5,ink,'sheet');
   at(0,3.42,18.37,3.26,6.77,.48,black);
   at(0,.46,18.17,3.47,.92,.39,lead);
   at(0,1.1,18.04,3.34,.121,.075,red,'lit');
   at(0,4.02,18.13,3.1,5.36,.12,0x5b7181,'glass');
   for(const s of sides){
    const dx=s*1.31;
    at(dx,3.82,18.04,.17,5.69,.32,chrome);
    at(dx,3.69,17.87,.045,4.26,.03,col,'lit');
    d(u*18.08+v*s*.64,3.96,v*18.08-u*s*.64,1.14,4.69,0x8d97ac,'rack',front);
   }
   at(0,6.67,18.22,3.23,.62,.73,lead);
   at(0,7.38,18.43,3.26,1.11,.45,black,'grille');
   at(0,8.09,18.12,3.5,.12,.57,red,'lit');
   p(16.89*u,.029,16.89*v,4.82,4.82,red,'pool');
   k.shaft(stage,u*17.03,7.97,v*17.03,4,6,red,.32);
  }
  const low=9.1+.7*sin(i*1.5);
  at(0,low+6,17.4,3.18,12,1.92,i%4?iron:lead,'sheet');
  at(0,low+6,16.39,1.29,11.85,.11,black,'grille');
  at(0,low+1.6,16.32,.065,3.15,.1,col,'lit');
  at(0,low-.04,17.3,2.48,.1,1.54,red,'lit');
  at(1.32,low+3.45,16.37,.12,6.59,.24,chrome);
  for(let j=0;j<3;j++)at(-1.19+.27*j,low+4.14,16.41,.135,8.14,.13,black);
  for(let j=0;j<4;j++)at(.03,low+3.72+.23*j,16.29,.84,.062,.12,j%3?chrome:red,j%3?'steel':'lit');
  if(i%16>1&&i%16<15){
    at(-1.44,4.05,18.02,.13,5.34,.43,lead);
    at(-1.49,3.86,17.84,.11,4.97,.25,ink);
    for(let j=0;j<3;j++)at(.91-.23*j,7.44,18.01,.071,.46,.23,amber,'lit',-.58);
    label(u*17.977-.57*v,7.42,v*17.977+.57*u,1.04,.31,'N  '+String(i).padStart(2,'0'),'#a3b6c4','',front);
  }
  if(i%4===2){
    // Flying buttresses reach the bearing under the overhead iris.
    r([17.7*u,7.08,17.7*v],[11.3*u,15.7,11.3*v],.61,iron,'sheet');
    r([17.2*u,7.02,17.2*v],[10.8*u,15.58,10.8*v],.093,white,'lit');
    k.shaft(stage,u*11.6,14.55,v*11.6,4.8,14,white,.16);
  }
 }
 // Fixed pillars, dual shutdown terminals and moving cover.
 const terminals=[],links=[];
 for(const s of sides){
   // Two independent power leads remain identifiable from across the shutdown chamber.
   const port=group(stage,'Relay link');
   const trace=k.work(port);
   trace.r([s*.28,2.95,.22],[s*13.95,1.64,0],.017,s===1?amber:teal,'lit');
   k.glow(port,s*13.95,1.64,0,2,2,s===1?amber:teal,.72);
   trace.finish();links.push(port);
 }
 for(const s of sides){
   const x=10.8*s,z=3.7*s;
   p(x,.019,z,5.8,5.8);b(x,3.4,z,2.21,6.8,2.22,ink,'sheet');
   for(const j of sides){
    b(x+.94*j,3.34,z,.24,6.44,2.36,chrome,'steel');
    b(x,3.42,z+j*1.112,1.18,5.12,.08,black,'grille');
    b(x,3.42,z+j*1.169,.109,4.78,.052,white,'lit');
    b(x+1.075*j,3.27,z,.12,6.28,.65,ivory,'enamel');
   }
   for(const j of sides){
     for(let t=0;t<4;t++)b(x+j*1.15,2.48+t*.19,z,.033,.072,.43,lead);
     label(x,4.51,z+1.18*j,.81,.47,s<0?'I':'II','#e4f6ff','',j>0?0:Math.PI);
     b(x+j*.71,3.49,z,.129,3.21,2.29,lead);
   }
   for(const y of [.36,1.17,5.3,6.35])b(x,y,z,2.39,.27,2.42,y===5.3?red:iron,y===5.3?'lit':'steel');
   k.consoleAt(q,s*14,0,s<0?teal:amber,'NEXUS',-s*H);
   const t=k.hoop(stage,s*14,.027,0,1.44,.063,s<0?teal:amber);t.material=t.material.clone();terminals.push(t);
   const light=group(stage,'Relay position',s*14,0,0);
   const card=k.work(light);card.b(0,2.62,0,.14,1.2,1.23,ink,'grille');
   card.b(0,2.01,0,.19,.05,1.27,s<0?teal:amber,'lit');
   card.label(-s*.087,2.65,0,.72,.93,s<0?'A':'B',css(s<0?teal:amber),'',-s*H);
   for(const z of [-.55,.55])card.b(0,1.09,z,.08,2.17,.08,bronze);
   card.finish();
   label(s*12.1,.022,0,1.07,1.25,s<0?'A':'B',css(s<0?teal:amber),'',-s*H,-H);
 }
 const blocks=walls.map((a,i)=>{
   const obj=group(stage,'Movable shield '+(i+1)),l=k.work(obj);
   l.b(0,1.26,0,4.42,2.51,.71,lead,'sheet');
   for(const j of sides){
     l.b(j*2.11,1.29,0,.35,2.57,.91,ink);
     l.b(0,1.42,j*.358,3.63,1.36,.096,0x8e99a4,'enamel');
     l.b(0,1.42,j*.422,3.57,.25,.037,black,'grille');
     l.b(0,2.33,j*.378,3.84,.055,.055,red,'lit');
     for(const v of sides){
      l.b(j*2.28,1.26,v*.34,.128,2.31,.14,lead);
      l.b(j*2.302,1.35,v*.185,.04,1.27,.14,chrome);
      l.b(j*2.32,1.34,v*.18,.04,.95,.067,red,'lit');
      for(let t=0;t<4;t++)l.b(j*1.57,1.78+t*.06,v*.431,.29,.025,.015,lead);
      l.label(j*1.45,.92,v*.42,.51,.18,'V 0'+(i+1),'#162334','',v>0?0:Math.PI);
    }
    l.label(0,1.42,j*.45,1.67,.122,'hazard','#ff953d','',j>0?0:Math.PI)
   }
   l.p(0,.017,0,7.63,2.9);l.p(0,.021,0,5,1.35,red,'pool');l.finish();return obj;
 });
 const rotor=group(stage,'Orbital crown'),w=k.work(rotor);
 for(const [y,rad,h,c] of [[10.91,6.14,.12,red],[11.13,6.14,.14,red],[11.69,6.33,.56,chrome],[12.8,7.5,.35,red],[13.22,8.27,.23,ink],[14.93,10.8,.44,lead],[16.21,11.33,.22,white]]){
  k.arc(stage,0,y,0,rad,h,c,c===red||c===white?'lit':'steel').material.side=T.DoubleSide;
  k.hoop(stage,0,y-h/2,0,rad,.48,c,c===red||c===white?'lit':'steel').rotation.x=H;
 }
 for(let i=0;i<28;i++){
  const a=i*tau/28,u=sin(a),v=cos(a);
  w.b(u*8.65,13.36,v*8.65,1.16,2.96,4.46,iron,'sheet',a,0,-.54);
  w.b(u*8.65,11.75,v*8.65,.22,.082,4.27,i%4?red:white,'lit',a,0,-.54);
  for(const s of sides)w.b(u*7.25+s*v*.37,11.04,v*7.25-u*s*.37,.122,.54,1.54,bronze,'steel',a,0,-.7);
  w.b(u*6.76,11.6,v*6.76,1.09,1.43,.68,black,'grille',a);
 }
 w.finish();
 k.disk(stage,0,21,0,20,.51,black);
 k.disk(stage,0,19.5,0,4.72,.81,red,'lit');
 for(let i=0;i<7;i++)k.hoop(stage,0,18.9-i*.96,0,4.37+i*.15,.097,red).rotation.x=H;
 k.glow(stage,0,14.2,0,18,14,red,.56);
 k.shaft(stage,0,14.52,0,8,15.3,red,.23);
 // The atrium breathes even with the actor samples hidden.
 const flecks=[],shades=[];
 for(let i=0;i<540;i++){
   const a=i*2.39996,rad=1.5+(i*73%121)*.051;
   flecks.push(rad*cos(a),((i*29)%307)*.043,rad*sin(a));shades.push(1,.04+(i%9)*.032,.017);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(flecks,3));g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
 const ash=new T.Points(g,new T.PointsMaterial({vertexColors:true,size:.037,opacity:.67,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 stage.add(ash);
 const shadow=group(stage,'Contact'),pad=k.work(shadow);
 for(const j of sides){
   pad.p(.43*j,.026,-.21,1.63,1.86);
   pad.p(.43*j,.028,-.007,.85,1.26);
 }
 pad.p(.23,.021,-1.19,3.29,5.42);pad.finish();
 const alert=group(stage,'Override');
 for(let i=0;i<16;i++)k.hoop(alert,0,.028,0,12.56,.11,red,'lit',i*tau/16,.31);
 q.finish();
 return (st,eye,t)=>{
   shadow.visible=st.show!==false;
   ash.rotation.y=t*.071;
   const xyz=g.attributes.position;
   for(let i=0;i<xyz.count;i++)xyz.setY(i,(t*(.3+i%5*.073)+flecks[i*3+1])%13.2);
   xyz.needsUpdate=true;
   rotor.rotation.y=.034*t;alert.visible=st.override>.01;
   doors.forEach((o,i)=>o.position.y=(1-(st.coreDoors?.[i]??st.lock))*4.68);
   blocks.forEach((o,i)=>{
    o.visible=!st.broken?.[i];
    const [x,z,,,,yaw]=slab(walls[i],st.slides[i]);o.position.set(x,0,z-arcZ);o.rotation.y=yaw;
   });
   links.forEach((o,i)=>o.visible=st.show&&st.override>.59&&!st.relay[i]);
   terminals.forEach((o,i)=>o.material.color.set(st.relay[i]?blue:i?amber:teal));
 };
}
