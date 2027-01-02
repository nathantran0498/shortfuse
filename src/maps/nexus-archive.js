import * as T from '../../vendor/three.module.min.js';
import {group,css,H,tau,sides,iron,black,chrome,ink,red,amber,white,blue,teal,bronze,ivory,lead} from './nexus-kit.js';
export function bridges(o,k){
 const q=k.work(o),{b,r,p,d,label}=q;
 k.deck(q,6,22,16);k.deck(q,18,16,-10,0x525967);
 b(0,4.61,19,6,.35,6,black);b(0,2.35,22,6,4.7,.21,lead,'sheet');
 b(0,2.25,21.86,.1,4.5,.1,red,'lit');
 for(const s of sides){
  b(s*3.14,2.3,19,.28,4.6,6,iron,'sheet');
  b(s*2.89,1.26,19,.15,.11,6,chrome);
  b(s*2.98,3.81,19,.15,.088,6,white,'lit');
  k.cover(q,6.7*s,10,2.5,1.4,1.34,amber);
  k.cover(q,7.05*s,-5,2,1.3,1.25,amber);
  k.cover(q,s*5.28,2.6,.97,3.4,2,amber);
  for(const z of [-9.87,15.81]){
   b(s*6,.53,z,6,1.06,.16,iron,'grille');
   b(s*6,1.103,z,6,.07,.14,amber,'lit');
  }
  q.rail(8.88*s,3,25.99);
  for(const x of [4.23,8.34]){
    b(x*s,.009,3,.19,.016,26,ink);
    b(x*s,.02,3,.048,.014,26,amber,'lit');
  }
  for(let i=0;i<12;i++)b(s*4.76,.013,14.38-i*2.12,.46,.019,.094,chrome);
  for(let i=0;i<9;i++){
   const z=18.1-i*4.52;
   for(let j=0;j<2;j++){
    const x=(14.75+j*5.7)*s,y=-6+Math.cos(i*1.83+j)*6;
    // Low-lying server monoliths hang from the transit rails over the chasm.
    b(x,y,z,3.49,24,3.66,ink,'sheet');
    d(x-s*1.76,y+.2,z,2.94,18.84,0x9a7c7a,'rack',-s*H);
    b(x-s*1.78,y+2,z+1.6,.114,20,.13,red,'lit');
    for(const h of [-10,-7.5,6,11.75])b(x,h+y,z,3.63,.19,3.89,lead);
    for(const off of [-1.09,1.09])r([x,y+12,z+off],[x,23,z+off],.098,iron);
    b(x,12+y,z,2,.13,2,red,'lit');
   }
  }
  b(24*s,0,2,1.82,52,50,black);
  for(const j of [0,1,2]){
   const z=14-j*10.47;
   b(s*9.25,1,z,.52,24,1.26,lead,'sheet');
   b(s*8.92,5.23,z,.21,9,.12,amber,'lit');
   b(s*7.8,9.65,z,.59,5.81,.67,iron,'steel',0,s*.61);
   b(s*7.34,9.45,z,.13,5.28,.71,chrome,'steel',0,s*.61);
   b(s*8.87,1.72,z,.29,2.66,.82,black);
  }
  b(s*2.99,8.17,10.8,.62,9.66,.68,iron);
  b(s*2.99,5.2,10.8,.73,1.03,.76,ivory,'steel');
  b(s*2.99,4.03,10.8,.7,.24,.84,bronze);
  const g=group(o,'Laser mount',s*3,3.47,10.8);g.rotation.x=1.448;
  k.lens(g,0,0,0,1.53);
  const cap=k.work(g);
  for(const dia of [.28,.485,.574])k.ring(g,0,.68,0,dia,.019,dia===.485?amber:lead,dia===.485?'lit':'steel');
  k.disk(g,0,.675,0,.284,.06,lead);
  k.disk(g,0,.725,0,.19,.05,black);
  for(let i=0;i<24;i++){
   const a=i*tau/24;
   cap.b(.394*sin(a),.705,.394*cos(a),.038,.088,.164,i%6===0?bronze:iron,'steel',a);
  }
  for(let j=-2;j<=2;j++)cap.b(0,.76,.058*j,.22,.025,.014,chrome);
  cap.finish();
  for(const j of sides){
   b(3*s+j*.67,3.85,10.8,.24,1,.62,iron);
   r([3*s+j*.61,3.48,10.8],[3*s+j*.92,3.48,10.8],.24,bronze);
   b(3*s+j*.45,5.8,10.8,.12,2,.18,black);
   r([3*s+j*.3,6.49,10.8],[j*1.66+3*s,12.26,10.8],.063,bronze);
  }
  b(3*s,12.66,10.8,5,.6,7.6,lead);
  k.glow(o,s*3,3.44,10.14,1.6,1.6,red,.6);
  b(3*s,1.23,-7,1.49,2.46,1,lead,'sheet');
  b(3*s,1.32,-6.46,1.33,1.6,.15,ivory,'enamel');
  const eye=group(o,'Ceramic interlock',s*3,1.36,-6.36);eye.rotation.x=-H;
  k.lens(eye,0,0,0,1.18);
  const bezel=k.ring(o,3*s,1.36,-6.27,.535,.031,amber,'lit');bezel.rotation.x=0;
  label(3*s,2.29,-6.49,.96,.18,s===1?'LOCK   02':'LOCK   01','#ffb550');
  p(s*3,.027,-5.85,2.4,1.7,amber,'pool');
  k.hoop(o,s*3,.021,-3.54,1.22,.041,amber);
  label(s*3,.02,-3.54,.91,.71,s<0?'01':'02','#ffcb70','',0,-H);
  b(6*s,-1.08,-13,.23,3.62,5.91,iron);
  for(let i=0;i<6;i++)b(s*5.09,-1.44,-9.94,6.86,.129,.7,chrome,'steel',0,s*.47);
 }
 for(let i=0;i<3;i++){
  const z=14-i*10.47;
  b(0,12.08,z,19,.53,1.18,black);
  b(0,11.71,z,11.37,.16,.65,white,'lit');k.shaft(o,0,11.66,z,14.56,14,white,.16);
 }
 for(const s of sides){
   for(let j=0;j<3;j++){
    const x=(4.7+j*3.6)*s;
    b(x,6.87,-15.49,3.21,11.23,.68,iron,'sheet');
    d(x,6.81,-15.126,2.93,10.63,0xb09fa2,'rack');
    b(x+1.61,6.8,-15.18,.102,11.91,.24,amber,'lit');
    b(x,1.21,-15.24,3.4,.25,.94,bronze);
   }
  }
 for(const s of sides){
   b(s*3.99,7,-15.12,.23,14,.42,iron);
   b(s*3.82,3.9,-14.95,.086,7.8,.096,amber,'lit');
   k.shaft(o,s*4.82,10.2,-14.88,5.8,10.2,amber,.31);
  }
 b(0,-19,1,57,.2,52,ink);b(0,23,1,57,.2,52,black,'grille');
 for(const z of [-16.8,23.5]){
  if(z<0){for(const s of sides)b(s*14.5,0,z,23,48,.5,black);b(0,15,z,6,20,.5,black);b(0,-10,z,6,19.98,.5,black)}else b(0,0,z,52,48,.5,black);
  for(let x=-20;x<=20;x+=4){
   if(z<0&&x===0)continue;
   b(x,0,z+.41,3.52,38,.47,ink,'sheet');
   b(x,3,z+.67,.09,21,.06,red,'lit');
  }
 }
 // Keep a complete aperture through the far bulkhead.
 k.cover(q,0,-1,2,.94,1.1,amber);k.consoleAt(q,1.92,-8.54,amber,'GRID');
 const swing=group(o,'Rotating bridge',0,0,-13),u=k.work(swing);
 u.b(0,-.19,0,5.95,.38,6.12,lead,'grip');
 for(const s of sides){
  u.rail(s*2.91,0,6);u.b(2.47*s,.018,0,.12,.031,5.99,amber,'lit');
 }
 u.label(0,.021,0,2.88,.52,'hazard','#ffab47','',0,-H);
 u.finish();
 const beam=group(o,'Locked laser'),ray=k.work(beam);
 ray.r([3,3.47,10.8],[3,1.36,-6.19],.03,0xff6646,'lit');
 k.glow(beam,3,1.35,-6.05,2.41,2.41,red,.87);ray.finish();
 q.finish();
 return st=>{swing.rotation.y=st.swing*H;beam.visible=st.beam>0;beam.scale.x=st.side||1;beam.children[0].scale.setScalar(st.beam>1.8?1.4:.52)};
}
export function archive(o,k){
 const q=k.work(o),{b,d,p,r,label}=q;
 k.deck(q,30,-16,-22.1);k.deck(q,30,-39.9,-46);
 k.deck(q,30,-29.9,-32.1);
 k.endcap(q,-16,30,14,1,amber,'ARCHIVE');
 label(0,4.98,-16.354,3.99,.54,'OPTICAL BRIDGE','#ffbc66','',Math.PI);
 k.endcap(q,-46,30,12,1,white,'FABRICATION');
 b(0,11.41,-31,30,.46,30,black,'grille');
 b(0,-8.26,-31,6,.45,24,ink);
 const screens=[];
 for(const z of [-26,-36]){
   for(const j of sides){
    b(0,.57,z+j*3.89,4.48,1.14,.08,ink,'grille');
    b(0,1.16,z+j*3.89,4.48,.046,.13,white,'lit');
   }
   const a=group(o,'Crossfire shutter',0,0,z),w=k.work(a);
   for(let i=0;i<8;i++){
     w.b(0,2+i*.73,0,.46,.72,7.66,lead,'sheet');
     w.b(0,1.73+i*.73,0,.485,.067,7.46,black);
   }
   w.b(0,1.58,0,.48,.118,7.69,amber,'lit');w.finish();screens.push(a);
 }
 for(const s of sides){
  const col=s<0?teal:amber,name=s<0?'A':'B';
  b(s*8.61,-.24,-31,12.78,.48,17.8,lead,'deck');
  b(s*9,9.33,-31,12.1,.64,29.78,ink,'sheet');
  for(const z of [-26,-36])q.rail(s*2.27,z,7.78);
  b(15.28*s,5.55,-31,.56,11.1,30,black);
  for(let i=0;i<10;i++){
    const z=-17.5-3*i;
    b(s*14.86,4.42,z,.36,8.82,2.97,iron,'steel');
    for(const j of sides)d(s*14.66,4.33,z+.69*j,1.23,7.17,white,s<0?'archive':'bank',-s*H);
    b(s*14.47,4.33,z,.15,7.32,.067,col,'lit');
    b(s*14.55,1,z,.41,1.81,.38,lead);
    b(s*14.38,4.58,z,.09,8.6,2.89,0xbdeaff,'glass');
    b(9.1*s,8.84,z,11.32,.25,.42,lead);
    b(8.21*s,8.67,z,6.7,.12,.29,i%2?col:white,'lit');
    if(i%2===0)k.shaft(o,s*11.9,8.5,z,6.4,8.9,col,.26)
  }
  for(const j of sides){
   k.cover(q,s*7.9,-31+10.4*j,4.3,1.4,1.4,col);
   k.cover(q,s*5.45,-31+j*5.7,.92,2.9,1.2,col);
   const z=-31+j*6;
   b(s*11.5,1.375,z,.98,2.75,4.3,ivory,'enamel');
   b(s*11,1.49,z,.16,1.28,3.91,black,'grille');
   b(s*10.9,2.1,z,.04,.068,3.77,col,'lit');
   b(s*3.3,7.54,z,.39,3.44,2.03,iron,'sheet',0,0,.55);
  }
  for(const z of [-26,-36]){
   b(s*.39,6.38,z,.32,1.13,7.91,chrome);
   b(s*1.93,7.12,z,3.48,.73,.51,iron);
   b(s*.39,6.16,z,.39,.078,7.81,col,'lit');
   b(s*.3,-3.77,z,.28,7.3,7.91,black,'grille');
   for(const zz of [z-3.9,z+3.9])b(s*.47,3.78,zz,.25,5.27,.22,iron);
  }
  for(const z of [-16.57,-45.48]){
    const a=z< -30?0:Math.PI,D=z< -30?1:-1;
    b(s*9,4.92,z,8.3,7.05,.42,lead,'sheet');
    for(let j=-3;j<=3;j++){
     const x=s*9+j*1.05;
     d(x,4.77,z+D*.224,.96,6.26,0xa3b8bf,s<0?'archive':'bank',a);
     b(x+.5,4.79,z+D*.26,.067,6.72,.12,chrome);
    }
    b(s*9,4.83,z+D*.32,3.56,4.27,.16,black,'grille');
    label(s*9,5.27,z+D*.411,2.14,2.31,name,css(col),'',a);
    label(s*9,3.52,z+D*.411,2.34,.28,s<0?'ARCHIVE':'UPLINK',css(white),'',a);
  }
  k.cover(q,3.96*s,-31,1.31,2.05,1.27,col);
  b(s*12.95,1.06,-31,1.35,2.12,2.12,iron,'steel');
  d(s*12.266,1.3,-31,1.9,.95,white,s<0?'ACCESS':'GRID',-s*H);
  const x=s*9,z=-31;
  k.hoop(o,x,.024,z,3.5,.088,col);
  k.hoop(o,x,.024,z,3.27,.035,col);
  p(x,.02,z,10,10,col,'pool');
  label(x,.031,z,1.47,2.24,name,css(white),'',0,-H);
  for(let j=0;j<32;j++)b(x+3.09*Math.sin(j*tau/32),.024,z+3.09*Math.cos(j*tau/32),.072,.027,j%4?.09:.23,col,'lit',j*tau/32);
  // Suspended drum, projected capture ring and ventilated plenum.
  k.disk(o,x,8.58,z,1.85,1.12,iron);k.disk(o,x,8.36,z,1.94,.14,col,'lit');
  for(const j of sides)for(const u of sides)r([x+2*j,7.68,z+u*2],[x+j*2.26,9.31,z+u*2.26],.135,chrome);
  k.disk(o,x,7.34,z,3.79,.93,black);k.disk(o,x,7.88,z,3.48,.27,lead);
  for(const y of [6.78,7.23,7.58])k.ring(o,x,y,z,3.71,.069,col,'lit');
  k.ring(o,x,6.84,z,2.83,.186,white,'lit');
  k.shaft(o,x,6.91,z,7.35,7.26,col,.28);
  for(let i=0;i<6;i++){
   const a=i*tau/6,u=sin(a),v=cos(a);
   b(x+u*3.75,7.34,z+v*3.75,1.37,1.36,.072,ink,'sheet',a);
   label(x+u*3.805,7.34,z+v*3.805,.91,1.14,name,css(col),'',a);
  }
  for(const z of [-26,-36]){
   b(s*2.35,-4,z,.47,8,7.8,ink,'grille');
   b(s*2.078,-.48,z,.058,.14,7.8,col,'lit');
  }
 }
 q.finish();return st=>screens.forEach((a,i)=>a.position.y=-7.69*st.shutters[i]);
}
const {sin,cos}=Math;
