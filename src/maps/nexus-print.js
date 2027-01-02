import * as T from '../../vendor/three.module.min.js';
import {group,css,H,tau,sides,iron,black,chrome,ink,red,amber,white,blue,teal,bronze,ivory,lead} from './nexus-kit.js';
import {docks} from './nexus-layout.js';
const {cos,sin}=Math;
function cradle(o,k){
 const {work,hoop,disk}=k,q=work(o),{b,r,d,p}=q;
 // Floating gantry with cutaway laminated shield. The front forks stay clear of the scan line.
 for(const [y,rad,h,col,top] of [[.092,1.53,.19,ink,1.53],[.234,1.52,.108,chrome,1.4],[.34,1.42,.082,blue,1.38],[.427,1.39,.118,lead,1.26],[.51,1.14,.056,black,1.14],[3.54,1.36,.19,ink,1.52],[3.7,1.53,.11,white,1.53],[3.94,1.55,.38,ivory,1.47],[4.23,1.37,.24,black,1.37],[4.49,.93,.38,lead,1.04],[5.2,.76,1.24,chrome,.76]]){
   disk(o,0,y,0,rad,h,col,col===blue||col===white?'lit':'steel',top);
 }
 for(const [y,rad,col] of [[.552,.86,teal],[.552,1.095,blue],[3.42,.9,white],[4.44,1.02,blue],[5.47,.771,white]]){
  k.ring(o,0,y,0,rad,.027,col,'lit')
 }
 p(0,.021,0,5,5);p(0,.026,.5,5.2,4,blue,'pool');p(0,.56,0,1.72,1.69,blue,'pool');
 for(let i=0;i<24;i++){
  const a=i*tau/24,x=sin(a),z=cos(a);
  b(x*1.12,3.43,z*1.12,.149,.066,.39,i%3?lead:blue,i%3?'steel':'lit',a);
  b(x*.78,4.88,z*.78,.057,.64,.09,i%3?black:bronze,'steel',a);
  b(x*1.42,.26,z*1.42,.129,.26,.184,iron,'steel',a);
 }
 for(const x of [-.15,.15])p(x,.564,.045,.39,.74);
 for(const s of sides){
  b(1.325*s,1.92,-.25,.24,3.08,.43,ivory,'enamel');
  b(1.323*s,1.92,-.017,.14,2.27,.044,iron,'grille');
  b(1.323*s,1.93,.019,.052,1.98,.038,blue,'lit');
  r([s*.71,.46,-1.025],[s*.71,3.45,-1.025],.12,ink);
  r([s*.61,.46,-.93],[s*.61,3.45,-.93],.04,white,'lit');
  for(const y of [.72,1.08,2.91,3.27]){
    b(1.21*s,y,.04,.27,.14,.67,black);
    b(1.21*s,y,.31,.18,.09,.28,bronze);
  }
  k.conduit(o,[[s*.53,4.82,-.19],[s*1.7,4.74,-.44],[s*1.94,3.69,-.39],[s*1.91,1.16,-.4],[s*1.33,.26,-.27]],.073,ink);
  k.conduit(o,[[s*1.24,4.11,.04],[s*1.72,3.69,-.05],[s*1.72,1.16,.01],[s*1.35,.21,.12]],.049,bronze);
  for(let i=0;i<14;i++)b(s*1.085,.86+i*.156,.799,.012,.012,i%4?.044:.13,white,'lit',s*.61);
 }
 k.arc(o,0,1.96,0,1.347,2.956,0x94daff,'glass',-.5*tau,.99*tau);
 for(const y of [.621,3.289,3.332])k.ring(o,0,y,0,1.35,.008,blue,'lit');
 k.shaft(o,0,3.4,-.34,2.56,3.12,blue,.68);
 k.glow(o,0,3.36,.12,3.9,.86,white,.58);
 q.finish();
}
function gantry(o,k,s){
 const q=k.work(o),{b,r}=q,points=[[0,8,0],[0,6.8,0],[s*1.9,5.22,0],[s*1.06,3.78,0],[s*.24,3.58,0]];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],v=points[i],w=.42-.055*i;
  r(a,v,w,ink);r(a.map((x,j)=>x*.78+v[j]*.22),a.map((x,j)=>x*.22+v[j]*.78),w*1.13,ivory);
  const [x,y]=v;
  r([x,y,-w*1.57],[x,y,w*1.57],w*1.43,lead);
  for(const j of sides)r([x,y,j*w*1.52],[x,y,j*w*1.65],w*.84,amber,'lit');
 }
 k.conduit(o,[[0,7.43,-.31],[s*1.01,7.05,-.48],[s*2.14,5.84,-.32],[s*1.42,4.56,-.41],[s*1.16,3.72,-.32]],.086,black);
 const lens=k.lens(o,s*.24,3.28,0,.75);
 b(0,7.92,0,1.8,.45,2.21,iron);
 q.finish();
}
export function foundry(o,k){
 const q=k.work(o),{b,d,p,label}=q;
 k.deck(q,16,-50,-65);k.deck(q,27,-65,-97,0x687586);
 k.passage(o,-46,-50,blue);k.passage(o,-97,-101,red);
 k.endcap(q,-50,16,8,-1,blue,'FUSION');
 k.endcap(q,-65,27,9,1,blue,'REPLICA   /   04');k.endcap(q,-97,27,9,1,red,'CORE');
 label(0,4.95,-65.359,4.05,.48,'FABRICATION',css(white),'',Math.PI);
 b(0,8.2,-57.5,16,.4,15,ink,'grille');
 b(0,9.23,-81,27,.45,32,ink,'sheet');
 for(const s of sides){
  k.wall(o,s*8,-57.5,-s*H,15,8,amber);
  b(s*6.86,.69,-57.6,2,1.38,9.9,iron,'sheet');
  for(let i=0;i<32;i++){
    const z=-52.88-i*.3;
    q.r([6.02*s,1.43,z],[s*7.73,1.43,z],.125,i%3?chrome:lead);
  }
  for(let i=0;i<5;i++){
    const z=-53.18-i*2.1;
    b(s*6.86,1.94,z,1.25,.77,1.19,lead,'grille');
    for(const j of sides){
     b(s*6.86,1.94,z+.43*j,1.29,.82,.091,chrome);
     b(s*6.86,1.94,z+.43*j,1.32,.11,.11,amber,'lit');
    }
    b(s*6.86,2.34,z,.97,.09,.52,black);
    label(s*6.21,2.05,z,.68,.162,'C  /  0'+(i+1),'#e7efff','',-s*H);
   }
  for(const [x,z,w,h,l] of [[3.74,-55,1.85,1.22,1.5],[4.19,-62.3,2.6,1.25,1.4]])k.cover(q,x*s,z,w,l,h,amber);
  for(const z of [-51.24,-56.43,-61.17,-64.43])b(s*6.38,6.28,z,.41,3.67,.21,ink);
  for(const y of [4.8,5.84,7.09])b(6.33*s,y,-57.5,.27,.18,15,chrome);
  b(s*3.57,7.61,-57.5,.48,.11,15,white,'lit');
  const crane=group(o,'Manipulator',4.68*s,0,-57.52);
  gantry(crane,k,s);
  b(4.68*s,7.98,-57.5,.32,.37,15,chrome);
 }
 // A train of high voltage cells crosses the security aperture.
 const trolley=group(o,'Capacitor • shuttle'),tq=k.work(trolley);
 for(const x of [-.69,0,.69]){
   tq.r([x,1.38,0],[x,2.34,0],.22,amber,'lit');
   tq.r([x,1.36,0],[x,2.34,0],.29,0x61e8ff,'glass');
   for(const y of [1.45,2.26])tq.r([x,y-.12,0],[x,y+.12,0],.328,ink);
 }
 tq.b(0,2.51,0,2.48,.23,.9,chrome);tq.b(0,1.31,0,2.41,.21,.87,black);tq.finish();
 k.cover(q,0,-60.5,2.8,1.9,1.28,amber);k.consoleAt(q,2.34,-58.7,amber,'IRIS');
 for(const s of sides)b(0,1.33,-60.5+s*.77,3.8,.13,.11,chrome);
 // The four suspended printers form the far wall of a symmetrical crossfire arena.
 const printer=group(o,'Print row'),scans=[];
 for(const [i,x] of docks.entries()){
  const pod=group(printer,'Replica / 0'+(i+1),x,0,-92);
  cradle(pod,k);
  b(x,6.14,-92,4.9,.9,2.73,lead,'sheet');
  b(x,6.11,-90.55,4.64,.83,.18,black);
  label(x,6.14,-90.445,3.4,.46,'R E P    /    0'+(i+1),'#a6f5ff');
  for(const j of sides){
   for(let g=0;g<5;g++){
    const u=x+1.53*j;
    b(u,3.85+g*.047,-91.98,.095,.019,.92,lead);
   }
   b(x+2*j,7.4,-92,.27,3,.46,chrome);
   b(x+1.88*j,6.18,-90.44,.065,.48,.035,teal,'lit');
  }
  // Backlit datum spines and side-mounted process screens follow each station.
  b(x,2.19,-93.37,1.76,4.39,.29,black,'grille');
  d(x,2.35,-93.2,1.45,3.64,0x96a7b7,'print');
  for(const s of sides)b(x+s*.85,2.33,-93.1,.038,3.62,.06,white,'lit');
  b(x-1.21,1.24,-91.32,.54,.41,.12,ink);
  d(x-1.21,1.24,-91.255,.48,.24,0xffffff,'IRIS');
  label(x-1.21,1.52,-91.24,.48,.109,'0'+(i+1)+'    /    DNA','#ceffff');
  for(let a=0;a<20;a++){
   const phi=-.6+a*.063;
   b(x+1.346*sin(phi),.85,-92+1.346*cos(phi),.044,a%5===0?.084:.031,.012,blue,'lit',phi);
  }
  const scan=group(pod,'Laser sweep'),t=k.work(scan);
  k.ring(scan,0,0,0,1.315,.009,teal,'lit');
  for(const s of sides){
   t.b(s*1.215,0,.123,.219,.133,.52,ink,'steel');
   t.b(s*1.17,0,.315,.089,.081,.27,chrome);
   t.b(s*1.164,0,.476,.139,.055,.083,teal,'lit');
  }
  for(const j of [-1,1])t.b(0,0,j*.38,2.42,.013,.011,teal,'lit');
  const laser=k.disk(scan,0,0,0,1.25,.009,teal,'lit');
  laser.material=laser.material.clone();laser.material.transparent=true;
  laser.material.opacity=.17;laser.material.depthWrite=false;laser.material.blending=T.AdditiveBlending;
  k.glow(scan,0,0,.79,3.4,.24,teal,.57);
  t.finish();scans.push(scan);
 }
 for(const j of sides){
   for(const x of [-2.36,2.36])k.cover(q,x,-81+j*3.16,1.38,1.38,2.06,j<0?red:blue);
   for(const s of sides){
    k.cover(q,s*7.09,-81+j*5.05,3.3,1.15,1.35,j<0?red:blue);
    k.cover(q,s*9.32,-81+j*1.9,1.8,1.14,1.13,j<0?red:blue);
    const x=11.93*s,z=-81+j*5.9;
    b(x,1.86,z,2.64,3.72,3.2,ivory,'enamel');
    b(x-s*1.28,1.91,z,.34,2.26,2.91,ink,'grille');
    b(x-s*1.43,2.95,z,.083,.05,2.78,blue,'lit');
    p(x,.022,z,5.4,6.6);
   }
 }
 for(const s of sides){
  k.wall(o,s*13.5,-81,-s*H,32,9,blue);
  for(let i=0;i<6;i++){
    const z=-67.8-i*5.2;
    b(s*13.1,4.5,z,.58,9,.4,ivory,'steel');
    b(s*12.52,7.41,z,.53,3.52,.58,ivory,'steel',0,s*.76);
    b(s*11.7,6.49,z-.22,.52,2.53,.29,ink,'steel',0,s*.76);
    b(s*10.4,6.44,z,2.43,.136,3.6,0xc9edff,'lit');
    k.shaft(o,10.4*s,6.4,z,4.75,6.5,blue,.17);
  }
  for(let j=0;j<4;j++){
   const x=s*(4.47+j*2.54);
   b(x,3.44,-96.61,2.3,6.8,.21,lead,'sheet');
   d(x,3.4,-96.48,2.08,6.4,0x99a3b8,'print');
   b(x,3.4,-96.43,2.16,6.49,.032,0x62c5ff,'glass');
   b(x-1.2,3.45,-96.29,.134,6.78,.38,chrome);
  }
  for(const x of [2.17,8.51]){
    b(s*x,8.77,-81,.71,.34,32,chrome);
    b(s*x,8.58,-81,.38,.06,32,white,'lit');
  }
  for(const x of [1.47,9.69]){
    b(s*x,.013,-81,.129,.026,31.61,black);
    b(s*x,.029,-81,.034,.012,31.61,blue,'lit');
  }
  b(s*12.61,2.63,-81,.31,5.27,.58,ink);
  b(s*12.43,2.57,-81,.069,5.14,.16,teal,'lit');
 }
 for(let i=0;i<7;i++){
   const z=-67.6-i*4.5;
   b(0,8.39,z,24,.34,.61,iron,'sheet');
   b(0,8.18,z,11.6,.11,.28,0xe6feff,'lit');
   b(0,8.12,z+.4,11.6,.05,.06,blue,'lit');
 }
 b(0,7.45,-91.78,20.8,1.61,1.56,ink);
 label(0,7.48,-90.97,10.32,.89,'R E P L I C A    /    0 4','#d1faff');
 for(const s of sides){
  b(s*8.68,7.43,-90.96,2.36,.062,.05,blue,'lit');
  b(0,.015,-81+s*.25,26.5,.023,.084,teal,'lit');
  label(0,.027,-81+s*1.24,2.43,.4,'hazard',css(s===1?white:red),'',s===1?0:Math.PI,-H);
 }
 b(0,5.61,-81,26.7,.56,.72,iron);
 b(0,5.29,-81,26.55,.072,.18,teal,'lit');
 const shield=group(o,'Ballistic glass',0,0,-81),f=k.work(shield);
 f.b(0,2.61,0,26.72,5.22,.089,0x5fd1ff,'glass');
 for(const h of [.26,1.15,1.23,4.92])f.b(0,h,0,26.74,.021,.1,teal,'lit');
 for(let i=-6;i<=6;i++){
  f.b(i*2,2.61,0,.04,5.22,.12,chrome);
  f.label(i*2+.99,1.55,.066,.69,.133,'hazard','#aafffa');
 }
 f.finish();
 const gates=[-65,-97].map(z=>k.shutter(o,z));q.finish();
 return (st,eye,t)=>{
   trolley.position.set(Math.sin(st.press)*.52,0,-60.5);
   gates.forEach((o,i)=>o.position.y=4.56*(1-(st.printDoors?.[i]??st.printLock)));
   shield.position.y=(st.shield-1)*5.27;
   for(const o of scans){
     o.visible=st.scan>=0;
     o.position.y=3.25-2.62*Math.min(st.scan/2.7,1);
   }
 };
}
