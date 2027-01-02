import {track} from './transit-landscape.js';
import {group,kit,iron,ink,ash,red,cream,amber,ice,mint,black,chrome,H,sides} from './transit-kit.js';

export function buildStation(parent,mats,blocks){
  const station=group(parent,'North / inspection 02'),w=kit(station,mats,blocks),{b,r,p,d,label,crate,block,panel,rail}=w;
  track(w,0,-54,300);track(w,10,-54,300);
  b(0,-2.43,90,62,.93,318,iron,'cement');
  // The west service cut is open at each ramp. No platform face spans the cut.
  b(-14.5,-1,62,19,2,105,ash,'cement');
  b(-26,-1,38.25,4,2,57.5,ash,'cement');b(-26,-1,103.75,4,2,21.5,ash,'cement');
  b(-26,-1.81,80,4,.22,14,chrome,'grip');
  for(const s of sides){
    const z=80+s*10;
    b(-26,-.913,z,4,.121,Math.hypot(6,1.7),ash,'grip',0,0,-s*Math.atan(1.7/6));
    b(-25.99,1.15,80+s*7,3.9,.59,.19,ink);
    label(-26,1.155,80+s*7.11,3.27,.36,'SERVICE     02','#80f8f2','',s===1?0:Math.PI);
    b(-26,1.49,80+s*7,3.92,.13,.21,amber);
    for(let j=1;j<5;j++)b(-26,-1.673+j*.34,80+s*(7+1.2*j),2.46,.016,.07,amber);
  }
  b(-26,1.04,80,4,.36,14,iron,'grille');
  b(-24.04,-.39,80,.19,2.5,14,iron,'sheet');
  for(let j=0;j<5;j++){
    const z=74+j*3;
    b(-26,.807,z,1.82,.086,.26,ice,'lit');
    p(-26,-1.68,z,4.22,4.23,0x277583,'pool');
    b(-24.23,-.36,z,.22,2.49,.11,ash);
    for(const s of sides)b(-26+s*1.29,-1.681,z,.055,.021,2.43,mint,'lit');
  }
  for(let j=0;j<3;j++)r([-24.41,-1.34+j*.21,73],[-24.41,-1.34+j*.21,87],.084,j===1?red:chrome);
  rail(-23.95,70,6);rail(-23.95,90,6);rail(-24.08,80,14,.92,1.23);
  b(-7.04,-.023,82,4,.064,62,chrome,'deck');
  b(-5.36,.018,82,.39,.027,62,amber,'grip');
  b(-5.93,.018,82,.071,.027,62,cream);
  for(let z=58;z<113;z+=4){
    b(-5.05,.014,z,.11,.09,1.1,cream,'lit');
    p(-5.4,.046,z,2.8,3.31,0xd57322,'pool');
    b(-15.34,.008,z,17,.011,.026,iron);
  }
  for(let j=0;j<8;j++)b(-10.45,.023,60+6.6*j,.13,.03,4.86,cream,'enamel');
  for(const x of [-28.5,17.9]){
    const s=x<0?1:-1;
    b(x,4.7,89,1,14,310,iron,'cement');
    for(let k=0;k<3;k++)b(x+s*.64,7.64+k*.41,79,.34,.26,120,k===1?red:ash);
    b(x+s*.53,3,83,.109,.42,119,red,'enamel');
    for(let z=16;z<129;z+=8){
      b(x+s*.66,4.76,z,.65,13,.61,ash,'cement');
      b(x+s*.99,3.37,z,.07,1.13,.24,ice,'lit');
      d(x+s*1.08,3.37,z,6.2,7,0x64aaff,'pool',s*H);
      if(s===1){
        block(-27.47,z,1.02,.8);
        b(-27.87,1.6,z+3.88,.34,3.2,4.28,ink,'sheet');
        b(-27.44,3.35,z+3.88,.91,.21,4.7,ash);
        b(-27.018,3.27,z+3.88,.07,.076,3.36,amber,'lit');
        label(-27.65,2.04,z+3.88,1.39,.64,'B '+Math.floor(z/8),'#ffe9bb','',H);
      }
    }
  }
  // Vault and repeating triangular trusses, with a cold inspection lamp between warm bays.
  for(let j=0;j<18;j++){
    const a=(j+.5)*Math.PI/18;
    b(-5.3+23.1*Math.cos(a),10.2+23.1*Math.sin(a),80,4.16,.55,310,iron,'cement',0,a-H);
    for(let z=8;z<129;z+=12)b(-5.3+22.53*Math.cos(a),10.2+22.53*Math.sin(a),z,4.08,.85,.66,ash,'steel',0,a-H);
  }
  for(let z=8;z<128;z+=12){
    for(const x of [-12.5,6.2]){
      b(x,5.48,z,.62,13.38,.61,0x526577);
      b(x,1.08,z,1.16,3.07,1.13,ink,'cement');
      b(x,2.68,z,1.16,.162,1.14,red);
      for(const s of sides)b(x+s*.307,9.11,z,.39,6.9,.55,ash,'steel',0,-s*.73);
      if(x<0)block(x,z,1.27,1.19,0,11);
      for(const s of sides){
        b(x+s*.31,4.38,z,.21,2.05,.21,amber,'lit');
        d(x,4.4,z+s*.36,3,5,0xe37628,'pool',s<0?Math.PI:0);
      }
      p(x,.04,z,6,6);
    }
    for(const y of [10.74,12.49])b(-5,y,z,45.66,.27,.49,0x84523f);
    for(let i=0;i<22;i++)b(-26.84+2.06*i,11.62,z,2.59,.145,.19,ash,'steel',0,i%2?.71:-.71);
    for(const x of [-22,-9,0,11]){
      b(x,10.46,z,4.46,.42,.68,ink);b(x,10.23,z,4.09,.048,.56,ice,'lit');
      d(x,10.16,z,9,3.4,0x99ceff,'pool',0,-H);p(x,.035,z,10,14,0x355c83,'pool');
      if((x===0&&z%36===20)||(x===-22&&z%48===8)){
        b(x,8.1,z,6.48,1.45,.19,black,'enamel');
        for(const s of sides)r([x+2.64*s,8.7,z],[x+2.64*s,10.74,z],.033,iron);
        label(x,8.1,z+.106,5.91,1.06,x===0?'02   /   TRANSIT':'NORTH     ↑     02','#ffe3b3');
      }
    }
  }
  for(const z of [-43,226]){
    b(-5,9,z,57,50,1,black,'flat');
    for(let j=0;j<8;j++)for(const s of sides)b(s*4,1.4,z+(z<0?1:-1)*(j*4+3),.18,.42,.19,amber,'lit');
  }
  // Rear maintenance passage wraps around a raised glazed dispatch cabin.
  b(-20,1.54,79,8,3.08,10,iron,'sheet');b(-20,3.08,79,8.32,.24,10.32,ash,'deck');
  b(-20,6.8,79,8.61,.23,10.59,ink,'grip');
  for(const s of sides){
    const x=-20+3.93*s;
    b(x,3.67,79,.18,.94,10,ash,'enamel');
    b(x,5.36,79,.07,2.45,10,0x9de8ff,'glass');
    b(x,6.31,79,.23,.34,10,ice,'lit');
    for(let j=0;j<=5;j++)b(x,4.91,74+2*j,.141,3.42,.11,ink);
    for(const side of sides){
      const xx=-20+side*2.79,z=79+5*s;
      b(xx,3.78,z,2.4,1.16,.2,iron);
      b(xx,5.51,z,2.41,2.21,.072,0x89c5e7,'glass');
      b(-20+side*1.61,4.88,z,.19,3.49,.19,ink);
      b(-20+side*1.61,4.78,z+.11*s,.061,2.74,.082,mint,'lit');
    }
    for(let j=0;j<20;j++){
      const t=(j+1)*.16,z=79+s*(12.8-j*.4);
      b(-20,t/2,z,3.24,t,.41,ash,'deck');
      b(-20,t-.028,z+s*.186,3.21,.056,.061,j%4?ink:amber);
    }
    for(const a of sides){
      const x=-20+a*1.62;
      r([x,1,79+s*13],[x,4.19,79+s*5],.049,amber);
      for(let j=0;j<5;j++)b(x,.52+j*.8,79+s*(13-j*2),.073,1.02,.073,iron);
    }
  }
  b(-20,6.19,84,7.99,.95,.41,ink);
  label(-20,6.19,84.22,5.71,.79,'DISPATCH   /   02','#90ffe8');
  label(-15.983,1.72,79,4.72,1.08,'HELIOS','#e8ded4','',H);
  w.d(-23.61,4.98,79,4.21,2.105,0xffffff,'rail',H);
  panel(-19,78,'rail',3.2,0,1.32);
  panel(-17.37,77.72,'meter',3.2,.02);
  p(-18.89,3.22,78,5,4,0x207d74,'pool');
  for(const [x,z,h] of [[-15,97,1.2],[-14.6,99,1.5],[-11,86,1.28],[-9,71,1.3],[-10,95,1.52],[-17,63,1.74],[-23,62,1.41],[-7,106,1.28]])crate(x,z,1.64,h,1.75);
  for(const z of [94,96,98,100]){
    for(const a of sides)b(-20+a*.34,.014,z,.8,.017,.14,amber,'enamel',-a*.56);
    p(-20,.039,z,2.4,1.7,0x6b4116,'pool');
  }
  for(const x of [-23,-17]){
    b(x,6.43,79,.24,.18,7.69,ice,'lit');
    b(x,7.13,79,1.81,.53,3.7,ash,'grille');
  }
  for(const z of [62,98]){
    b(-25.87,1.7,z,1.08,3.4,2.21,iron,'enamel');
    block(-25.87,z,1.08,2.21);
    d(-25.318,2,z,1.83,.915,0xffffff,'rail',H);
    b(-25.32,.7,z,.21,.65,1.79,ink,'grille');
    b(-25.25,2.82,z,.18,.09,1.95,mint,'lit');
  }
  panel(-5.83,88.28,'rail');block(-8,80,.81,.89,0,1);
  b(-8,.47,80,.93,.94,.92,red,'enamel');b(-8,.908,80,.68,.21,.66,ink);
  const lever=group(station,'Switch / 02',-8,1,80),a=kit(lever,mats);
  a.r([0,0,0],[0,.81,0],.048,chrome);a.b(0,.83,0,.54,.151,.18,amber,'lit');a.finish();
  const blade=group(station,'Switch blades',0,-1.52,71),sw=kit(blade,mats);
  for(const x of [-1.44,1.44])sw.b(x,0,-5,.113,.094,10,ash);
  sw.finish();
  const lift=group(station,'Drawbridge',-5,0,90),l=kit(lift,mats);
  l.b(1.36,-.079,0,2.72,.155,2.82,ash,'grip');
  for(const s of sides){
    l.b(1.37,.035,s*1.27,2.7,.072,.14,amber);
    l.b(1.37,-.167,s*1.22,2.69,.123,.21,ink);
    l.b(1.34,.016,s*.97,2.4,.03,.06,mint,'lit');
  }
  l.finish();w.finish();
  return {station,lift,lever,blade};
}
export function terminus(root,mats){
  const station=group(root,'00 / Mirage'),w=kit(station,mats),{b,r,label}=w;
  track(w,0,-46,156);
  b(0,-2.18,32,48,.54,155,ash,'cement');b(0,10,32,48,.3,155,chrome,'enamel');
  b(0,4.67,-22,46,14,.51,chrome,'enamel');b(0,3.7,-21.71,15,3.86,.27,black);
  label(0,3.7,-21.55,12.38,2.53,'M I R A G E    /    00','#cbefff');
  for(const s of sides){
    b(s*11,-.97,33,15.4,1.94,140,cream,'enamel');
    b(s*3.55,.011,33,.15,.02,140,mint,'lit');
    for(let j=0;j<19;j++){
      const z=j*7-17;b(s*12,4.94,z,.26,9.87,6.85,chrome,'enamel');
      b(s*6.5,4.96,z,.22,10,.22,iron);
      b(s*6.5,4.68,z+3.5,.071,9.3,6.72,0x68d9ef,'glass');
      b(s*11.82,4.94,z,.051,8.92,.28,ice,'lit');
      b(s*4.44,9.69,z,8,.15,1.75,ice,'lit');
      if(j%2===0)label(s*11.78,2.65,z,3.2,1.67,'00','#203549','',-s*H);
      r([s*6.5,7.62,z],[s*3.98,9.73,z],.125,chrome);
    }
  }
  w.finish();return station;
}
