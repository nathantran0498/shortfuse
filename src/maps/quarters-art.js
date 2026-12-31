
import {texture} from './map-geometry.js';

// Perspective tram painted onto the bricked-up bay at Phùng Hưng.
export function trainPoster(){
  return texture(1024,864,c=>{
    const poly=(color,...xy)=>{
      c.fillStyle=color;c.beginPath();for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.closePath();c.fill();
    };
    const line=(color,w,...p)=>{
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();
    };
    const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
    const soot='#302c28',ivory='#f3d7a4',cream='#ceb992',red='#a74b35',iron='#454741';
    for(const [x,d] of [[77,888],[94,674]]){
      line(soot,9,x,500,d,864);line(cream,4,x,498,d,862);
    }
    for(let i=1;i<14;i++)line(soot,5,94+i*44,550+i*24,185+i*51,544+i*23);
    line(soot,5,520,292,445,175,574,120,638,247);
    line(soot,4,218,144,823,106);
    poly(soot,126,415,569,224,813,241,818,698,580,720,126,556);
    for(let i=0;i<7;i++)circle(156+i*64,542+i*23,15+3*i,soot);
    poly(cream,135,421,565,250,565,658,135,529);
    poly(red,135,496,564,514,564,652,135,526);
    for(let i=0;i<9;i++){
      const a=i/9,b=(i+.84)/9,x=138+421*a,X=138+421*b;
      poly(iron,x,428-135*a,X,428-135*b,X,477+8*b,x,477+8*a);
      line(soot,3,x,478+8*a,x,530+118*a);
      line(ivory,2,x+4,431-135*a,x+4,471+8*a);
    }
    poly(ivory,578,249,803,259,809,657,579,664);
    poly(red,580,509,806,497,806,648,581,656);
    for(let j=0;j<3;j++){
      const x=589+j*71;
      poly(soot,x,308,x+62,309,x+62,477,x,479);
      poly(iron,x+3,316,x+58,318,x+3,445);
      line(cream,3,x,336,x+65,336);
    }
    for(const [r,ink] of [[29,soot],[22,cream],[16,iron],[12,ivory]])circle(688,566,r,ink);
    line(soot,12,557,675,836,671);line(cream,5,564,670,828,665);
    for(const x of [604,781]){
      line(soot,10,x,634,x,702);circle(x,689,21,iron);circle(x-3,686,12,soot);
    }
    poly(soot,568,249,589,226,650,212,782,221,816,257);
    line(cream,7,125,413,579,218,774,214,812,237);
    c.textAlign='center';c.font='800 27px "Be Vietnam",sans-serif';c.fillStyle=soot;c.fillText('BỜ HỒ',690,294);
    c.fillStyle=ivory;c.font='800 17px "Be Vietnam",sans-serif';c.fillText('06',687,630);
    // Scuff the lettering and pigments while keeping the underlying brick joints.
    const img=c.getImageData(0,0,1024,864);
    let s=32;
    for(let i=3;i<img.data.length;i+=4){
      s=Math.imul(s,1664525)+1013904223>>>0;
      img.data[i]*=s%8===1?.1:.59+.37*(s%733)/733;
    }
    c.putImageData(img,0,0);
  });
}

export function shopPrint(){
  // Repeated shutters and kick plates share a material across the street.
  return texture(512,512,c=>{
    function rect(t,...a){c.fillStyle=t;c.fillRect(...a);}
    rect('#333c38',0,0,512,512);
    for(let i=0;i<2;i++){
      const l=i*253+4;
      rect('#a5aaa1',l,5,249,504);rect('#7a8c7b',l+8,10,227,489);
      for(let h=33;h<356;h+=18){
        rect('#b1b5a5',l+22,h,204,11);rect('#4a574b',l+22,h+11,204,7);
      }
      rect('#a3aa99',l+20,372,206,110);rect('#81887a',l+30,382,186,90);
      rect('#535952',l+47,390,149,76);rect('#919788',l+52,396,139,60);
      rect('#ded0a4',l+(i?4:231),309,12,44);
    }
  });
}

// Small procedural prints shared by all façades. The display cases end
// flush with their jambs, so a dark recess never reads as an open passage.
export function emporium(market){
  return texture(768,640,c=>{
    const rect=(color,...p)=>{c.fillStyle=color;c.fillRect(...p);};
    function gradient(x,y,w,h,colors){
      const g=c.createLinearGradient(x,y,x+w,y+h);
      colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
      return g;
    }
    rect(gradient(0,0,0,640,['#0d110f','#443127','#1e1914','#3e271c']),0,0,768,640);
    for(let i=0;i<32;i++)rect('#0e0f0e68',i*24,0,3,640);
    for(let row=0;row<4;row++){
      const y=612-row*132;
      rect('#100e0c',0,y,768,24);rect('#865a3c',0,y,768,8);rect('#c39260',0,y,768,2);
      for(let j=0;j<8;j++){
        const x=22+j*91,w=84-j%2*6,h=67+(j*17+row*23)%37;
        if(market){
          const steel=gradient(x,0,w,0,['#292d2f','#a49b87','#fff6e0','#656161','#34393a','#938b7e','#abbcba','#44403c']);
          rect(steel,x,y-h,w,h);
          for(let k=0;k<=(row+j)%4;k++){
            rect('#201d1b',x-3,y-h+k*17-6,w+6,9);
            rect(steel,x-3,y-h+k*17-4,w+6,7);
            rect('#e0dac3',x-3,y-h+k*17-4,w+6,1);
          }
          rect(steel,x+6,y-h-12,w-12,6);rect('#a09c87',x+w/2-8,y-h-19,16,7);
        }else{
          const color=['#d14b2e','#d39646','#ad2132','#da8481','#ffd788','#225350'][(j+row*4)%6];
          rect(color,x,y-107,w,107);
          rect(gradient(x,0,w,0,['#260400bf','#ffffff22','#00000044','#00000080']),x,y-107,w,107);
          for(let k=0;k<5;k++)rect('#fdda8655',x,y-10-k*4,w,1);
        }
      }
    }
    for(const x of [0,369,746]){
      rect('#19150e',x,0,28,640);rect('#745637',x,0,12,640);rect('#ae845d',x+1,0,3,640);
    }
    rect(gradient(0,0,0,260,['#080907','#080907cd','#08090700']),0,0,768,260);
  });
}

export function filigree(){
  return texture(512,128,c=>{
    c.strokeStyle='#eef5eb';c.lineWidth=5;
    for(let i=0;i<6;i++){
      const x=(i+.5)*512/6;
      c.beginPath();c.ellipse(x,66,31,49,0,0,2*Math.PI);c.stroke();
      c.fillStyle='#abbaaa';c.fillRect(x-42,2,5,126);
      for(const y of [15,118]){
        c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill();
      }
    }
    for(const y of [3,124])c.fillRect(0,y-3,512,6);
  });
}
export function roofTiles(){
  return texture(768,256,c=>{
    for(let j=0;j<4;j++)for(let i=0;i<16;i++){
      const x=i*48,y=j*64;
      const g=c.createLinearGradient(x,0,x+48,0);
      for(const [t,v] of [[0,'#592819'],[.16,'#d77147'],[.42,'#f09860'],[.68,'#984731'],[1,'#683f30']])g.addColorStop(t,v);
      c.fillStyle=g;c.fillRect(x,y,48,62);
      c.fillStyle='#421e16';c.fillRect(x,y+59,48,5);
      c.fillStyle='#ffc98d';c.fillRect(x,y+57,48,2);
    }
  });
}
export function leaves(trailing){
  return texture(512,512,c=>{
    let s=142;
    const rnd=()=>(s=Math.imul(1664525,s)+1013904223>>>0)/4294967296;
    function leaf(x,y,r,a){
      c.save();c.translate(x,y);c.rotate(a);
      c.fillStyle=['#465224','#768635','#98a839','#677a27','#a2b748','#34411a'][Math.floor(rnd()*6)];
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-r*.6,r*.36,-r*.28,r*.83,0,r);
      c.bezierCurveTo(r*.29,r*.7,r*.56,r*.27,0,0);c.fill();
      c.fillStyle='#ffef9d66';c.fillRect(-.48,0,1,r*.7);
      c.restore();
    }
    if(trailing){
      for(let j=0;j<13;j++){
        const x=26+38*j,h=132+rnd()*330;
        for(let y=4;y<h;y+=7){
          const u=x+14*Math.sin(y*.025+j);
          c.fillStyle='#565426';c.fillRect(u,y,3,9);
          leaf(u,y,19+rnd()*24,(rnd()-.5)*3);
        }
      }
    }else{
      for(let j=0;j<29;j++){
        const a=rnd()*6.28,r=rnd()*163,x=256+Math.cos(a)*r,y=256+Math.sin(a)*r;
        c.strokeStyle='#504124';c.lineWidth=3;c.beginPath();c.moveTo(256,256);c.lineTo(x,y);c.stroke();
        for(let i=0;i<35;i++)leaf(x+102*(rnd()-.5),y+102*(rnd()-.5),17+32*rnd(),(rnd()-.5)*6.28);
      }
    }
  });
}

// Freehand paths in a square stencil. The uneven edge, atomised paint and
// drips are part of the transparent pigment, so the wall still shows through.
const strokes={
  A:[
    'M 62 413 Q 131 283 255 89 L 311 45 Q 314 197 385 391 L 316 366 Q 279 237 270 175 L 133 384 Z',
    'M 38 316 Q 165 266 455 226 L 412 267 Q 205 300 74 347 Z',
    'M 96 440 Q 255 397 451 397 L 409 418 Q 212 428 121 454 Z'
  ],
  B:[
    'M 167 122 L 225 93 Q 178 261 149 399 L 96 421 Q 124 254 167 122 Z',
    'M 72 163 C 222 22 447 19 403 146 Q 384 190 305 229 C 548 245 362 406 108 417 L 69 368 C 271 382 494 215 148 278 L 164 240 C 452 104 355 45 89 207 Z',
    'M 124 447 Q 218 410 435 390 L 388 417 L 136 462 Z'
  ],
  arrow:[
    'M 35 267 Q 170 221 377 229 L 410 274 Q 152 270 58 315 Z',
    'M 263 91 Q 340 137 479 241 L 469 270 Q 366 309 231 416 L 246 353 Q 301 293 393 247 L 276 147 Z'
  ]
};
export function sprayPaint(site,arrow=false){
  const glyph=arrow?'arrow':site;
  const pigment=site==='A'?'#bc301b':'#14538a';
  let seed=site==='A'?917:523;
  const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  return texture(512,512,c=>{
    const path=new Path2D(strokes[glyph].join(' '));
    c.lineJoin='round';
    // A narrow, broken ivory pass keeps the letters readable on dark stone.
    c.save();c.translate(4,5);c.strokeStyle='#f6e3b5';c.lineWidth=14;
    c.globalAlpha=.82;c.stroke(path);c.restore();
    c.fillStyle=c.strokeStyle=pigment;
    for(const [width,alpha] of [[39,.045],[24,.075],[13,.15],[6,.46]]){
      c.lineWidth=width;c.globalAlpha=alpha;c.stroke(path);
    }
    c.globalAlpha=.99;c.fill(path);
    const drops={
      A:[[83,390,60],[107,372,48],[350,350,88],[377,254,38],[184,300,53]],
      B:[[105,399,63],[128,395,35],[349,335,63],[355,155,33],[388,307,26]],
      arrow:[[68,297,68],[103,283,26],[274,364,58],[417,277,33]]
    };
    for(const [x,y,length] of drops[glyph]){
      const r=1.3+random()*2.5;
      c.beginPath();c.moveTo(x-r,y);c.lineTo(x+r,y);c.lineTo(x+.9,y+length);c.lineTo(x-1,y+length);c.fill();
      c.beginPath();c.ellipse(x,y+length,r*.84,r*1.5,0,0,Math.PI*2);c.fill();
    }
    const ink=c.getImageData(0,0,512,512);
    for(let i=3;i<ink.data.length;i+=4){
      if(!ink.data[i])continue;
      ink.data[i]*=random()<.052?random()*.4:.78+random()*.22;
    }
    c.putImageData(ink,0,0);
    for(let i=0;i<2600;i++){
      const x=Math.floor(random()*512),y=Math.floor(random()*512);
      if(ink.data[(512*y+x)*4+3]<85)continue;
      const radius=.45+random()**4*2.55;
      c.globalAlpha=.24+.55*random();
      c.beginPath();c.arc(x+random()*82-41,y+random()*86-43,radius,0,Math.PI*2);c.fill();
    }
  });
}
