import {displays} from './breach-displays.js';

const frame=0x1a2532,gun=0x43596a,black=0x0b141d,edge=0x8a9aa6,amber=0xffa243,mint=0x74f9ed;
export function equipment(art,mats,mark){
  const {box:b,bar:r}=art,lcd=displays(mats,art);
  function glass(id,x,y,z,w,angle=0){
    const h=w*9/16,pad=w*.044;
    const face=(dx,dy,dz,W,H,D,color,id='enamel')=>{
      b(x+dx,y+dy*Math.cos(angle)-dz*Math.sin(angle),z+dy*Math.sin(angle)+dz*Math.cos(angle),W,H,D,color,id,0,0,angle);
    };
    face(0,0,-.089,w+pad*2,h+pad*2,.15,frame);
    face(0,0,-.019,w+pad*.55,h+pad*.55,.031,black,'flat');
    face(w*.42,-h*.5-pad*.55,-.009,pad*.95,pad*.24,.014,mint,'lit');
    for(const s of [-1,1]){
      face(s*w*.52,0,-.012,pad*.28,h+pad,.013,gun);
      for(const k of [-1,1])face(s*w*.525,k*(h*.5+pad*.55),-.009,pad*.27,pad*.27,.019,edge);
    }
    lcd.place(id,x,y,z,w,h,angle);
  }
  function reader(x,y,z,id){
    b(x,y,z,.64,.98,.16,frame,'enamel');
    b(x,y+.112,z+.075,.589,.469,.092,gun);
    glass(id,x,y+.131,z+.135,.515);
    b(x,y-.134,z+.097,.501,.063,.055,black);
    b(x,y-.15,z+.131,.445,.014,.021,amber,'lit');
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)
      b(x+(i-1.5)*.106,y-.232-.075*j,z+.102,.086,.056,.039,i===3?j===2?mint:amber:edge,i===3?'lit':'enamel');
    b(x,y+.437,z+.057,.699,.066,.303,gun);
    for(const s of [-1,1])b(x+s*.286,y-.247,z+.08,.032,.405,.084,gun);
  }
  function consoleBox(x,y,z,w,d,h){
    const id=x<0?'A':x>10?'B':z< -60?'tunnel':'shutter';
    // The TRANSIT reader shares the right-hand jamb. Set the glass in front of its post.
    const offset=id==='tunnel'?.082:0;
    const width=Math.min(1,w*.8),front=z+d*.5;
    b(x,y+h*.44,z,w*.86,.88*h,d,frame,'enamel');
    b(x,y+.094,z,w,.188,d+.07,gun);
    b(x,y+.21,z,w*.93,.046,d+.074,black);
    b(x,y+.588,front,w*.63,.524,.044,gun,'grille');
    b(x,y+.577,front+.027,w*.55,.071,.018,frame);
    b(x,y+.87,front+.032,w*.51,.038,.025,id==='A'?amber:mint,'lit');
    for(const s of [-1,1]){
      b(x+s*w*.398,y+.599,front,.067,.724,.092,edge);
      b(x+s*w*.4,y+h-.096,z,.092,.326,d+.044,gun,'enamel');
    }
    b(x,y+h-.193,z,w*.94,.273,d+.02,gun,'enamel');
    b(x,y+h-.028,z,w,.089,d+.068,frame);
    b(x,y+h+.084,z-.18+offset,width*.62,.317,.143,gun);
    glass(id,x,y+h+width*.24+.11,z+.015+offset,width,-.18);
    // Sealed keypad, hardware override and recessed status LEDs.
    for(let j=0;j<3;j++)for(let i=0;i<6;i++){
      const key=i===5&&j===2;
      b(x+(i-2.7)*width*.099,y+h+.037,z+.124+j*.077,width*.081,.038,.059,key?mint:i===5?0xc87735:edge,key?'lit':'enamel');
    }
    for(const [h1,h2,radius,color,mat] of [[.014,.065,.09,black,'steel'],[.065,.109,.067,0xee4c21,'enamel']])
      r([x+width*.39,y+h+h1,z+.224],[x+width*.39,y+h+h2,z+.224],radius,color,mat);
    for(const s of [-1,1])b(x+s*width*.54,y+h+.014,z+.174,.027,.066,.401,edge);
  }
  function keyboard(x,y,z){
    b(x,y+.025,z,.852,.051,.342,black);
    for(let row=0;row<5;row++){
      for(let i=0;i<13;i++){
        if(row===4&&i>=4&&i<=8)continue;
        const gap=i===3&&row===4;
        const tint=i===0&&row===0?0xff7331:i===12&&row===3?0x3dbebf:row===0?0x6f8290:gun;
        b(x+(i-6+(gap?2.5:0))*.061,y+.06,z+(row-2)*.061,gap?.358:.051,.024,.049,tint,'enamel');
      }
    }
    b(x+.548,y+.016,z,.202,.018,.303,black);
    b(x+.549,y+.049,z,.111,.058,.181,gun);
    b(x+.548,y+.079,z-.031,.014,.011,.076,black);
    r([x+.546,y+.034,z-.092],[x+.45,y+.023,z-.254],.008,black);
  }
  function desk(x,y,z,w,d,h){
    const main=x===0,front=z+d*.5;
    b(x,y+h*.419,z,w*.93,h*.838,d*.93,frame,'enamel');
    b(x,y+.079,z,w*.96,.158,d*.966,black);
    b(x,y+h-.076,z,w,.152,d,gun,'enamel');
    b(x,y+h-.159,z,w*.978,.033,d*.987,black);
    b(x,y+h-.101,front,w*.925,.018,.009,mint,'lit');
    const count=main?3:1;
    for(let i=0;i<count;i++){
      const cx=x+(i-(count-1)*.5)*1.441,cz=z+(main?-.06:.652);
      const id=main?['radar','link','signal'][i]:x<0?'signal':'line';
      b(cx,y+.602,front-.042,main?1.357:1.168,.798,.109,gun,'enamel');
      b(cx,y+.476,front+.016,main?1.15:.986,.417,.034,0x384e5b,'grille');
      for(const s of [-1,1]){
        b(cx+s*(main?.62:.538),y+.6,front+.026,.053,.715,.056,edge);
        b(cx,y+.799+s*.064,front+.035,main?1.112:.958,.113,.052,frame);
        b(cx-.132,y+.799+s*.064,front+.067,.489,.016,.022,black);
        for(let j=0;j<4;j++)b(cx+.26+j*.055,y+.799+s*.064,front+.068,.027,.029,.021,j===i?amber:mint,'lit');
      }
      b(cx,y+h+.026,cz,.492,.052,.304,frame);
      b(cx,y+h+.245,cz-.066,.144,.433,.105,edge);
      r([cx+.212,y+h+.02,cz-.233],[cx+.092,y+h+.355,cz-.106],.021,black);
      glass(id,cx,y+h+.587,cz+.094,main?1.294:1.086,-.061);
      keyboard(cx-.077,y+h,cz+.543);
      if(!main){
        b(cx,y+h+.372,z-.757,.684,.748,1.131,frame,'enamel');
        b(cx,y+h+.398,z-1.329,.52,.537,.037,gun,'grille');
        for(const k of [-1,1])b(cx+k*.345,y+h+.62,z-.758,.049,.033,1,0xffb45c,'lit');
      }
    }
  }
  function wallScreen(x){
    b(x,2.531,-21.921,4.778,2.834,.185,frame,'enamel');
    glass(x<0?'radar':'line',x,2.56,-21.737,4.232);
    mark(x,1.222,-21.716,1.035,.192,'HELIOS','#9bb5c4');
  }
  return {reader,consoleBox,desk,wallScreen,update:lcd.update};
}
