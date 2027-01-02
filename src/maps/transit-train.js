import * as T from '../../vendor/three.module.min.js';
import {center,roof,cars} from './transit-layout.js';
import {group,kit,iron,ink,ash,red,cream,amber,ice,mint,black,chrome,H,sides} from './transit-kit.js';

// A shell lofted through horizontal stations. Individual front sheets can be glazing.
function nose(parent,mats,blocks){
  const w=kit(parent,mats,blocks),{b,r,d,label,p}=w;
  const sections=[ // height, half-width, foremost Z, chamfer, finish
    [-1.21,2.38,-9.65,.46],[-.74,2.53,-10.14,.61,iron],[-.56,2.46,-9.91,.49,black],
    [-.22,2.42,-9.89,.55,red],[.19,2.42,-9.97,.56,0xd53818],[.28,2.46,-9.99,.56,cream],
    [.86,2.46,-9.79,.54,0xf55224],[1.04,2.46,-9.65,.56,0xff733d],[1.15,2.45,-9.57,.57,ink],
    [2.88,2.34,-8.16,.5,0x659eb2],[3.08,2.43,-8.41,.53,ink],
    [3.34,2.39,-8.21,.52,red],[3.55,2.1,-7.82,.49,0xff7641]];
  const ring=([y,x,z,h])=>[[-x,y,-4.4],[-x,y,z+h],[-x+h,y,z],[x-h,y,z],[x,y,z+h],[x,y,-4.4]];
  const skin=(pts,material,color)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));
    const a=new T.Vector3(...pts[0]);
    const u=a.distanceTo(new T.Vector3(...pts[1]))*.45,v=a.distanceTo(new T.Vector3(...pts[3]))*.45;
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,u,0,u,v,0,v],2));
    const c=new T.Color(color);
    g.setAttribute('color',new T.Float32BufferAttribute(Array(4).fill(c.toArray()).flat(),3));
    g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals();
    const o=new T.Mesh(g,material);o.name='HLX / cab';o.castShadow=material!==mats.glass;o.receiveShadow=true;parent.add(o);
  };
  const paint=mats.enamel.clone();paint.side=T.DoubleSide;
  for(let i=1;i<sections.length;i++){
    const a=ring(sections[i-1]),c=ring(sections[i]);
    for(let j=0;j<5;j++)skin([a[j],a[j+1],c[j+1],c[j]],i===9?mats.glass:paint,sections[i][4]);
    if(i===9){
      for(let j=0;j<6;j++)r(a[j],c[j],.09,ink);
      for(const row of [a,c])for(let j=0;j<5;j++)r(row[j],row[j+1],.054,black);
    }
  }
  skin([[-2.1,3.55,-7.4],[2.1,3.55,-7.4],[2.1,3.55,-4.35],[-2.1,3.55,-4.35]],paint,ash);
  b(0,3.52,-7.44,3.35,.06,.76,iron);
  b(0,3.19,-6.45,4.06,.14,4.04,ink);
  r([0,1.11,-9.63],[0,2.9,-8.2],.082,ink);
  b(0,.565,-9.96,1.4,.34,.065,ink,'steel',0,0,.29);
  label(0,.57,-10.02,1.27,.295,'HELIOS','#fcf4db','',Math.PI,.29);
  b(0,-.78,-10.07,1.06,.43,.43,ink);b(0,-.73,-10.36,.53,.28,.57,ash);
  for(const s of sides){
    // Twin projector stacks and high-beam brows on the sloped nose.
    b(s*1.37,.58,-9.929,.94,.41,.118,black,'enamel',0,0,.28);
    for(const x of [1.19,1.48]){
      r([s*x,.57,-9.95],[s*x,.57,-10.04],.138,chrome);
      r([s*x,.57,-10.04],[s*x,.57,-10.06],.109,0xfff6ce,'lit');
    }
    b(s*1.754,.58,-10,.052,.3,.05,amber,'lit');
    b(s*1.05,3.135,-8.42,1.15,.117,.08,ice,'lit');
    b(s*1.34,-.57,-10.04,.92,.16,.28,ink);
    label(s*1.34,-.57,-10.188,.83,.135,'hazard','#fdb54a','',Math.PI);
    r([s*.33,1.18,-9.6],[s*1.53,1.64,-9.26],.033,black);
    r([s*1.53,1.64,-9.26],[s*.93,2.26,-8.75],.039,black);
    r([s*1.42,-.33,-10.02],[s*1.42,-.99,-10.05],.052,chrome);
    b(s*2.474,.62,-6.71,.028,.48,2.41,ink);
    label(s*2.493,.625,-6.71,2.18,.46,'HLX   —   01','#efeeee','',s*H);
    r([s*2.39,2.66,-6.85],[s*2.82,2.52,-6.88],.049,iron);
    b(s*2.82,2.29,-6.87,.29,.52,.134,ink,'steel',-.21*s);
    b(s*1.25,.5,-6.65,.64,.64,.66,ink);
    b(s*1.25,1.23,-6.32,.72,.93,.29,iron,'canvas',0,0,.128);
    b(s*1.25,.88,-6.58,.72,.168,.74,black,'canvas');
    b(s*1.25,1.27,-6.13,.59,.62,.077,ink,'enamel',0,0,.128);
    for(const a of sides){
      b(s*1.25+a*.349,1.25,-6.345,.08,.86,.35,ash,'canvas',0,0,.128);
      b(s*1.25+a*.421,1.17,-6.639,.103,.108,.68,ink);
      r([s*1.25+a*.175,1.61,-6.24],[s*1.25+a*.175,1.88,-6.24],.026,chrome);
    }
    for(let k=0;k<3;k++)b(s*1.25,1.096+k*.068,-6.075,.46,.032,.043,ash,'steel',0,0,.128);
    b(s*1.25,1.468,-6.034,.27,.049,.07,red,'enamel');
    b(s*1.25,1.83,-6.22,.52,.28,.21,ink,'canvas');
    b(s*1.21,1.25,-7.88,1.09,.61,.23,ink,'steel',0,0,-.23);
    d(s*1.21,1.25,-7.757,1,.5,0xffffff,s>0?'meter':'rail',0,-.23);
    w.block(s*1.22,-6.58,.79,1.1);
  }
  b(0,.55,-8,4.15,1.12,1.33,iron,'enamel');
  b(0,.86,-6.44,1.42,.24,1.94,ink);
  w.panel(0,-5.92,'rail');
  for(const s of sides){
    b(s*1.65,3.72,-3.35,.64,.24,1.24,iron);
    r([s*1.65,3.84,-3.35],[s*1.65,4.65,-3.73],.036,chrome);
  }
  for(let j=-3;j<=3;j++){
    b(.112*j,.154,-9.998,.061,.176,.091,ink);
    b(.112*j,-.198,-9.969,.063,.083,.087,iron);
  }
  for(const s of sides){
    b(s*1.46,-.972,-9.99,1.61,.38,.3,iron,'enamel',s*.13,0,.44);
    b(s*1.41,-1.135,-9.948,1.63,.08,.34,ash,'steel',s*.13);
    b(s*2.469,1.763,-4.69,.17,3.01,.46,ink);
    b(s*2.569,1.734,-4.71,.048,.98,.07,amber,'lit');
    r([s*.81,3.61,-6.65],[s*.81,3.72,-7.54],.106,ink);
    r([s*.81,3.72,-7.49],[s*.81,3.74,-7.69],.153,chrome);
    r([s*.81,3.74,-7.69],[s*.81,3.74,-7.711],.124,black);
    b(s*1.42,2.94,-7.36,1.04,.13,.71,iron);
  }
  p(0,.016,-5.87,4,4);w.finish();
}
function chassis(parent,mats,wheel){
  const truck=group(parent,'Bogie • HLX'),q=kit(truck,mats),{b,r}=q;
  b(0,-.71,0,3.71,.55,4.56,ink);
  for(const a of sides){
    r([-1.79,-1.09,a*1.27],[1.79,-1.09,a*1.27],.142,black);
    for(const s of sides){
      const m=wheel.clone();m.name='Rolling wheel';m.position.set(1.55*s,-1.09,a*1.27);if(s<0)m.rotation.y=Math.PI;truck.add(m);
      b(s*1.83,-.99,1.27*a,.21,.41,.54,iron);
      r([s*1.92,-1.08,a*1.27],[s*2.06,-1.08,a*1.27],.153,chrome);
      r([s*2.06,-1.08,a*1.27],[s*2.08,-1.08,a*1.27],.097,red);
      for(let j=0;j<6;j++)r([s*1.91,-1.1+.082*j,a*.51],[s*1.91,-1.04+.082*j,a*.51],.175,j%2?ash:iron);
    }
  }
  for(const s of sides){
    b(1.87*s,-.7,0,.24,.18,3.88,ash);
    b(1.87*s,-1.16,0,.18,.16,2,iron);
    r([s*2,-.8,-1.55],[s*2,-.8,1.55],.036,0xc19759);
  }
  q.finish();return truck;
}
function body(car,n,ctx,blocks){
  const {mats}=ctx,C=center(n),w=kit(car,mats,blocks,C),{b,r,p,d,label,crate,rail,block,panel}=w;
  const cap=group(car,'Roof / 0'+n),top=kit(cap,mats);
  const opening=n===6?4:n===5?-4:null;
  const accent=n===1?red:n===3?0x358fa0:0xcd4524;
  b(0,-.215,0,4.86,.4,17.22,ink);
  b(0,-.038,0,4.68,.076,17.24,0xbac7cf,'deck');
  b(0,-.77,0,3.82,.82,5.37,iron,'grille');
  for(const a of [-5.66,5.66]){
    const bogie=ctx.truck.clone(true);bogie.position.z=a;car.add(bogie);
  }
  if(n===1)nose(car,mats,blocks);
  for(const s of sides){
    b(s*2.384,-.16,0,.22,.32,17.21,iron,'enamel');
    b(s*2.507,-.085,0,.034,.068,17.21,amber,'enamel');
    b(2*s,-.88,0,.28,.74,4.89,ink,'grille');
    for(let j=-2;j<=2;j++)b(s*2.16,-.88,j*1.06,.055,.78,.13,ash);
    for(let j=-4;j<=4;j++){
      b(s*2.44,-.36,j*1.86,.11,.14,.28,chrome);
      b(s*2.51,-.31,j*1.86,.022,.059,.16,amber,'lit');
    }
    b(s*1.31,.007,0,.056,.012,16,0xf2b64a,'enamel');
    if(n===4){rail(s*2.33,0,16.88);continue}
    // Six structural bays with an observation band and inset sill on each side.
    for(let i=0;i<6;i++){
      const z=2.8*(i-2.5);
      if(n===1&&i===0)continue;
      const entry=ctx.playable&&n===5&&s<0&&(i===1||i===4)||n===6&&s<0&&(i===2||i===3);
      const window=n!==5&&(n!==2||i%3!==1);
      if(!entry){
        b(s*2.33,.61,z,.22,1.22,2.79,n===1?red:ash,'enamel');
        b(s*2.47,.76,z,.064,.36,2.79,accent,'enamel');
        b(s*2.48,.49,z,.061,.092,2.79,cream,'enamel');
        b(s*2.48,.29,z,.065,.085,2.79,iron);
        if(window){
          if(n===1||n===6||i===0||i===5)b(s*2.32,1.91,z,.04,1.43,2.81,0x779fb9,'glass');
          else b(s*2.32,2.53,z,.13,.17,2.81,ink);
        }else{
          b(s*2.33,1.93,z,.235,1.52,2.78,0x83919c,'sheet');
          b(s*2.47,1.87,z,.073,.93,2.31,iron,'grille');
          for(let j=0;j<5;j++)b(s*2.53,1.51+j*.18,z,.112,.055,2.35,ash);
        }
        b(s*2.19,1.22,z,.11,.09,2.8,chrome);
        if(i===1||i===4)label(s*2.512,.76,z,1.52,.341,'HELIOS','#fff1d3','',s*H);
      }
      b(s*2.33,2.96,z,.241,.72,2.795,iron,'enamel');
      b(s*2.4,3.223,z,.29,.124,2.8,accent,'enamel');
      if(i===5||i===1)label(s*2.46,2.91,z,1.78,.371,'T R  //  0'+n,'#f4ead8','',s*H);
      if(!entry||i===2){
        const a=z-1.4;
        b(s*2.33,1.63,a,.346,3.28,.141,iron);
        b(s*2.52,1.96,a,.08,1.31,.043,chrome);
      }
    }
    b(2.16*s,3.03,n===1?2:0,.14,.45,n===1?12.8:16.83,black);
    for(const j of [-6,-2,2,6]){
      if(n===1&&j===-6)continue;
      b(s*2.08,3.024,j,.05,.094,2.82,j===-6?amber:ice,'lit');
      b(s*2.116,.14,j,.042,.044,1.32,n===3?mint:amber,'lit');
      p(s*1.86,.024,j,1.8,3,0x264760,'pool');
    }
  }
  if(n!==4){
    const cover=(z,l)=>{
      top.b(0,3.4,z,4.96,.32,l,ash,'enamel');
      for(const s of sides)top.b(s*1.99,roof+.035,z,.099,.07,l,ink);
      top.b(0,roof+.01,z,1.81,.02,l,iron,'grip');
      for(const a of [-.96,.96])top.b(a,roof+.007,z,.074,.014,l,amber,'enamel');
    };
    if(opening!==null){
      const z=opening;
      cover((-8.62+z-1)/2,7.62+z);cover((8.62+z+1)/2,7.62-z);
      for(const s of sides){
        top.b(s*1.71,3.4,z,1.54,.32,2,ash,'enamel');
        top.b(s,roof+.041,z,.13,.08,2,amber);
        r([s*.46,.07,z+.83],[s*.46,roof+.44,z+.83],.048,amber);
      }
      for(let j=0;j<12;j++)r([-.46,.21+j*.292,z+.83],[.46,.21+j*.292,z+.83],.041,chrome);
      block(0,z+.83,1.08,.12,0,.08);
      label(0,2.74,z+.905,1.14,.29,'ROOF  ↑','#fff4da','#182637');
    }else cover(n===1?2.1:0,n===1?13:17.22);
    for(let j=-7;j<=7;j+=2){
      if((opening!==null&&Math.abs(j-opening)<1.5)||(n===1&&j<-4))continue;
      top.b(0,3.19,j,4.42,.115,.146,iron);
      if(j%4===1||j===-3){top.b(0,3.12,j,1.74,.07,.2,ice,'lit');p(0,.021,j,4.9,4,0x335169,'pool')}
    }
    for(const z of [-5,3,6])if(n<5&&!(n===1&&z<0)){
      for(const s of sides){
        top.b(s*1.46,3.7,z,.88,.26,1.81,iron,'enamel');
        top.b(s*1.46,3.84,z,.7,.034,1.53,ink,'grille');
        for(let j=-3;j<=3;j++)top.b(s*1.46,3.87,z+j*.197,.72,.029,.058,ash);
      }
    }
    for(const a of sides){
      if(n===1&&a===-1)continue;
      const z=a*8.48;
      for(const s of sides){
        b(s*1.85,1.61,z,1.15,3.2,.224,iron,'enamel');
        b(s*1.31,1.39,z,.138,2.78,.25,ink);
        for(const k of [-1,1])b(s*1.31,1.48,z+.131*k,.065,2.48,.021,n===3?mint:amber,'lit');
      }
      b(0,2.943,z,2.7,.62,.26,ink,'enamel');
      for(const k of sides)label(0,2.95,z+.14*k,1.79,.428,['','CAB','POWER','DATA','DECK','ARMOR','GUARD'][n]+'    0'+n,'#f6edda','',k<0?Math.PI:0);
      if(n===6&&a===1){
        b(0,1.38,z,2.53,2.76,.15,iron,'sheet');
        for(const s of sides)b(s*1.82,1.31,z+.17,.71,.16,.18,0xff3621,'lit');
      }
    }
  }
  if(n!==1){
    const join=group(car,'Coupler '+n+' / '+(n-1),0,0,-9),u=kit(join,mats);
    u.b(0,-.085,0,2.58,.16,1.22,ash,'grip');
    u.b(0,-.61,0,.65,.42,1.59,iron);
    for(const s of sides){
      u.b(s*1.27,.42,0,.076,.91,1.04,ink,'grille');
      u.b(s*1.27,.91,0,.102,.089,1.05,amber);
      u.r([s*.64,-.58,-.59],[s*.64,-1.11,0],.078,red);
      u.r([s*.64,-1.11,0],[s*.64,-.58,.59],.078,red);
    }
    if(n===6)u.b(0,3.475,0,3.63,.17,1.12,iron,'grip');
    u.finish();
  }
  if(n===6){
    const door=group(car,'Boarding door'),gate=kit(door,mats);
    gate.b(-2.32,1.32,0,.14,2.64,2.49,iron,'sheet');
    gate.b(-2.398,.83,0,.05,.42,2.49,red,'enamel');
    gate.label(-2.23,1.4,0,1.45,.327,'LOCKED','#ffc87e','#121824',H);
    gate.finish();
    crate(1.39,3,1.31,1.32,2);crate(-1.4,-4);crate(1.42,-6.61,1.18,1.8,1.36);
    b(-2.38,.59,1.98,.19,1.18,1.61,red);b(-2.38,.59,-1.98,.19,1.18,1.61,red);
    label(-2.47,2.96,0,2.3,.44,'BOARD    06','#ffdf93','',-H);
  }
  if(n===5){
    if(ctx.playable){
      b(-3.04,-.12,0,1.53,.23,11.24,iron,'deck');
      b(-3.59,.01,0,.08,.02,11.1,amber,'lit');rail(-3.77,0,11.17);
      for(const s of sides){
        for(const h of [.48,1.06])b(-3.04,h,5.55*s,1.49,.063,.065,amber);
        b(-2.36,2.69,4.2*s,.204,.13,2.72,amber);
      }
    }
    for(const [x,z,h] of [[1.33,5.5,1.75],[-1.3,2.55,1.21],[1.34,-4,1.56],[-1.36,-6.6,1.22]])crate(x,z,1.43,h,2.15,0x778179);
    panel(1.92,-1,'rail',0,-H);
  }
  if(n===4){
    const stop=group(car,'Cut gate'),fence=kit(stop,mats);
    fence.b(0,.51,8.45,4.82,1.04,.19,iron,'grille');
    fence.b(0,1.07,8.45,4.82,.095,.21,amber);
    fence.label(0,.66,8.339,2.31,.29,'hazard','#ffcb5d','#181d26',Math.PI);
    fence.finish();
    crate(1.31,3.77,1.66,1.36,2.39,0xaa542d);crate(-1.32,-3.42,1.72,1.62,2.7);
    panel(-1.86,6,'rail',0,H);
    b(0,.021,7.26,4.44,.031,.17,0xffffff,'enamel');
    for(const s of sides)label(1.77*s,.024,7.79,.87,.34,'hazard','#ffbd48','#272f37',0,-H);
  }
  if(n===3){
    for(const s of sides){
      for(const j of [-1,1]){
        for(let k=0;k<3;k++){
          const x=s*1.81,z=j*(2.11+k*.84);
          block(x,z,.82,.86,0,2.67);p(x,.024,z,2.41,2.3);
          b(x,1.335,z,.83,2.67,.84,iron,'enamel');
          b(x-s*.42,1.36,z,.043,2.44,.755,black,'grille');
          for(let l=0;l<9;l++){
            const y=.38+l*.244;
            b(x-s*.449,y,z,.027,.033,.625,ash);
            b(x-s*.462,y+.089,z+.215,.024,.042,.11,(l+k)%5?mint:amber,'lit');
          }
          d(x-s*.463,2.26,z,.64,.32,0xffffff,'server',-s*H);
          p(s*1.32,.023,z,1.26,2.6,0x157277,'pool');
        }
      }
      const col=s>0?amber:mint;
      panel(1.91*s,6*s,'meter',0,-s*H);
      b(2.13*s,2.14,6*s,.131,.88,.88,black);
      const nSides=s>0?24:3;
      const corner=i=>[s*2.03,2.13+.312*Math.cos(i*Math.PI*2/nSides),6*s+.312*Math.sin(i*Math.PI*2/nSides)];
      for(let j=0;j<nSides;j++)r(corner(j),corner(j+1),.036,col,'lit');
      for(let k=0;k<2;k++){
        const x=s*(.98+k*.108);
        const pts=[[0,.055,0],[x,.055,s*.96],[x,.055,s*5.42],[1.83*s,.055,6*s]];
        for(let j=0;j<3;j++)r(pts[j],pts[j+1],.037,k?black:col,k?'steel':'lit');
      }
    }
    panel(0,0,'server',0,0,1.05);
    d(0,1.28,-.13,1.04,.52,0xffffff,'server',Math.PI);
    b(0,1.67,0,.32,.085,.18,amber,'lit');
  }
  if(n===2||n===1){
    for(const s of sides)for(const z of (n===2?[-5.7,1.1,5.94]:[1.32,5.96])){
      if(n===2&&s>0&&z===1.1)continue;
      block(s*1.81,z,.82,2.01);
      b(s*1.81,1.07,z,.82,2.14,2.01,n===2?0x9a7543:ash,'enamel');
      d(s*1.39,1.48,z,1.23,.615,0xffffff,n===2?'meter':'rail',-s*H);
      b(s*1.389,.53,z,.035,.56,1.73,ink,'grille');
      for(let k=0;k<3;k++)r([s*(1.56+k*.17),2.13,z+.28],[s*(1.56+k*.17),3.21,z+.28],.064,k===1?red:iron);
      p(s*1.78,.019,z,2.5,3.51);
    }
  }
  w.finish();top.finish();ctx.roofs.push(cap);
}
export function makeTrain(parent,mats,wheel,blocks,playable=false){
  const train=group(parent,'HELIOS / North line 7749'),tail=group(train,'Cut / 05 + 06'),coaches=[],roofs=[];
  const truck=chassis(new T.Group(),mats,wheel);
  for(let n=1;n<=6;n++){
    const car=group(n>4?tail:train,'0'+n+' / '+cars[n],0,0,center(n));
    body(car,n,{truck,mats,roofs,playable},blocks);coaches.push(car);
  }
  // Door leaves slide into the end frames. Their opening follows the walk limits.
  const locks=[];
  for(const [car,end,after] of [[5,-1,5],[3,1,6],[3,-1,10]]){
    for(const s of sides){
      const door=group(coaches[car-1],'Interlock '+after+' / '+s,s*.636,0,end*8.48);
      const q=kit(door,mats);
      q.b(0,1.32,0,1.27,2.64,.17,iron,'sheet');
      q.b(0,1.32,0,1.28,.36,.199,ink,'enamel');
      q.b(-s*.563,1.32,0,.063,2.53,.218,red,'lit');
      q.label(0,1.32,.114,1,.213,'hazard','#ffae34','#101524');
      q.finish();locks.push({door,s,after});
    }
  }
  return {train,tail,coaches,roofs,locks};
}
