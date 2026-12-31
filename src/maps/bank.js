import {bankPrint} from './bank-print.js';
import {bankLighting,bankMaterials,clad,groundLight} from './bank-materials.js';
import {fittings} from './bank-art.js';
import {batch,texture} from './map-geometry.js';
import * as T from '../../vendor/three.module.min.js';
import {bankLayout,bankGround as ground,halfWidth as W,halfLength as L,storey as H,staffLintel,coffers} from './bank-layout.js';

const pi=Math.PI,brass=0xe4af59,bronze=0x976032,ink=0x14242d,jade=0x145253,
  walnut=0x71382c,steel=0x537085,chrome=0xa8bdc6,leather=0x852f37,
  ivory=0xe6d7b3,black=0x10151b,white=0xfff0cf,light=0xffdf9a,cyan=0x97e9ff;
const pick=(a,i)=>a[i%a.length];

export async function createBank() {
  const {maps,parts}=await bankMaterials();
  const scene=new T.Group(),layout=bankLayout();
  layout.illuminate=bankLighting;scene.name=layout.name;scene.userData=layout;
  let seed=2567;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const lit={vertexColors:true,side:T.DoubleSide};
  const solid=batch(scene,new T.MeshLambertMaterial(lit));
  const detail=batch(scene,new T.MeshLambertMaterial(lit),false);
  const lamp=batch(scene,new T.MeshBasicMaterial(lit),false,false);
  const tile=batch(scene,new T.MeshStandardMaterial({
    ...lit,map:maps.paving,normalMap:maps['paving-n'],roughness:.42
  }));
  const stone=clad(scene,maps.marble,null,5.7);
  const steelwork=clad(scene,maps.panel,maps['panel-n'],3.95);
  const joinery=clad(scene,maps.walnut,null,2.55);
  const veneer=clad(scene,maps.walnut,null,2.55,false);
  const fabric=batch(scene,new T.MeshLambertMaterial({...lit,map:maps.rug}),false,false);
  const ceiling=batch(scene,new T.MeshBasicMaterial(lit),true,false);
  const shade=batch(scene,new T.MeshBasicMaterial({...lit,transparent:true,depthWrite:false,map:texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#000b');g.addColorStop(.58,'#0007');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  })}),false,false);
  const cube=new T.BoxGeometry(),disc=new T.CylinderGeometry(.5,.5,1,32);
  const box=(...a)=>solid.shape(cube,...a),trim=(...a)=>detail.shape(cube,...a);
  const glow=(...a)=>lamp.shape(cube,...a),cyl=(...a)=>solid.shape(disc,...a);
  const art=fittings(scene,maps,parts,glow,cyl),print=bankPrint(scene);
  const timber=(...a)=>joinery.shape(cube,...a),wood=(...a)=>veneer.shape(cube,...a);
  const gild=art.strip;
  function label(text,x,y,z,w,h,angle=pi,floor=false,color='#ffdc86',bg='') {
    const map=texture(768,Math.max(64,Math.round(768*h/w)),(c,width,height)=>{
      if(bg) {
        const fill=c.createLinearGradient(0,0,0,height);
        fill.addColorStop(0,bg);fill.addColorStop(1,'#081b24');
        c.fillStyle=fill;c.fillRect(0,0,width,height);
        c.lineWidth=height*.026;c.strokeStyle=color;
        c.strokeRect(height*.043,height*.043,width-height*.086,height*.914);
      }
      c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      c.font='800 '+Math.round(height*(bg?.64:.78))+'px "Be Vietnam",sans-serif';
      c.fillText(text,width/2,height*.49,width*.96);
    });
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    sign.raycast=()=>{};sign.userData.unlit=true;
    sign.rotation.y=angle;if(floor) sign.rotateX(-pi/2);
    sign.position.set(x,y,z);scene.add(sign);
  }
  function shadow(x,y,z,w,d) {
    const a=w*.88+.32,b=d*.88+.32;
    shade.quad([x-a,y+.014,z+b],[x+a,y+.014,z+b],[x+a,y+.014,z-b],[x-a,y+.014,z-b],white);
  }

  // Connecting floor sections share their landings with the movement
  // model. Narrow brass nosings mark each tread without bobbing the camera.
  function floor(x1,x2,z1,z2,color,roof=8) {
    const corners=[[x1,z2],[x2,z2],[x2,z1],[x1,z1]].map(([x,z])=>[x,ground(x,z),z]);
    tile.quad(...corners,color,(x2-x1)/6,(z2-z1)/6);
    ceiling.quad(...corners.map(([x,y,z])=>[x,y+roof,z]),0x192639);
  }
  floor(-W,W,-L,-25,0xe3ceb4,9);
  floor(-9,9,-25,L,0xafada5);
  // Close the one-unit step between the high lobby ceiling and the three exits.
  box(ink,0,8.5,-25,2*W,1,.12);
  function stairs(x1,x2,z1,z2,across) {
    const len=across?x2-x1:z2-z1;
    for(let i=0;i<24;i++) {
      const t=(i+.5)/24;
      const x=across?x1+len*t:(x1+x2)/2,z=across?(z1+z2)/2:z1+len*t;
      trim(i%4===0?brass:ink,x,ground(x,z)+.012,z,across?.072:x2-x1,.022,across?z2-z1:.072);
    }
  }
  for(const s of [-1,1]) {
    const x1=s>0?19:-W,x2=s>0?W:-19;
    floor(x1,x2,-25,-9,0xb4b8b3);
    floor(x1,x2,-9,2,s>0?0xb6997c:0x87949e);
    stairs(x1,x2,-9,2,false);
    floor(x1,x2,2,33,s>0?0xd6b18b:0x8a99a5);
    for(const z of [7,26]) {
      const start=s>0?9:-19;
      floor(start,start+10,z,z+6,0xb3ad9f);
      stairs(start,start+10,z,z+6,true);
    }
  }
  // Marble plinths, fluted walls and bars of warm indirect light.
  function wall(x,z,w,d) {
    const y=ground(x,z);
    const vault=x<-18 && z>2;
    const office=x>18 && z>2;
    // Wrap the wing around the landings rather than tinting the lobby.
    (vault?steelwork:stone).shape(cube,vault?0x889bb7:office?0x337775:0xe1dac9,x,4,z,w,18,d);
    for(const level of new Set([y,0,...(Math.abs(x)>=9 && z>2?[Math.sign(x)*H]:[])])) {
      const dark=vault?0x1e3448:office?0xca947a:0x154144;
      (office?wood:trim)(dark,x,level+.77,z,w+.032,1.55,d+.032);
      for(const v of [.14,1.48,4.7]) gild(vault?chrome:brass,x,level+v,z,w+.067,.064,d+.067);
      for(let i=-w/2+.4;i<w/2;i+=1.25) trim(ink,x+i,level+.8,z,.045,1.25,d+.046);
      for(let i=-d/2+.4;i<d/2;i+=1.25) trim(ink,x,level+.8,z,w+.046,1.25,.045);
    }
    for(let i=-w/2+.6;i<w/2;i+=2.3) {
      gild(vault?steel:bronze,x+i,4,z,.14,18,d+.055);
      trim(ink,x+i+.1,4,z,.04,18,d+.056);
    }
    for(let i=-d/2+.6;i<d/2;i+=2.3) gild(vault?steel:bronze,x,4,z+i,w+.055,18,.13);
  }
  wall(0,-L-.35,2*W,.7);wall(0,L+.35,2*W,.7);
  for(const s of [-1,1]) {
    wall(s*(W+.35),-20,.7,44);wall(s*(W+.35),(2+L)/2,.7,L-2);
    for(let z=-37;z<34;z+=7) {
      const y=ground(s*W,z);
      const x=s*(W-.08);
      trim(ink,x,y+3.25,z,.12,3.16,4.55);
      print.windowPane(x-.087*s,y+3.25,z,z>2 && s<0);
      for(const t of [-1,1]) {
        gild(z>2 && s<0?chrome:brass,x-.08*s,y+3.25+1.56*t,z,.13,.074,4.61);
        gild(z>2 && s<0?steel:bronze,x-.08*s,y+3.25,z+2.25*t,.12,3.19,.085);
      }
      for(let j=-2;j<=2;j++) trim(ink,x-.13*s,y+3.25,z+j*.85,.05,2.98,.052);
      for(let j=-1;j<=1;j++) trim(ink,x-.13*s,y+3.25+j*.85,z,.06,.065,4.36);
    }
  }
  function coffer(x,y,z,w,d,c) {
    trim(ink,x,y,z,w,.18,d);
    trim(0x354b5b,x,y-.13,z,w-.38,.13,d-.38);
    const t=Math.min(w,d);
    for(const size of [.33,.37])
      gild(brass,x,y-.21,z,t*size,.035,t*size,pi/4);
    trim(ink,x,y-.24,z,.31*t,.035,.31*t,pi/4);
    glow(c,x,y-.27,z,.22*t,.045,.22*t,pi/4);
    for(const s of [-1,1]) {
      glow(c,x,y-.21,z+s*(d*.5-.42),w-.82,.04,.095);
      trim(brass,x+s*(w*.5-.42),y-.21,z,.09,.04,d-.82);
    }
  }
  for(const [x,y,z,w,d] of coffers) {
    coffer(x,y,z,w,d,x< -10 && z>0?cyan:light);
    if(x< -10 && z>5) for(const dx of [4,4.55,5.1])
      cyl(steel,x+dx,y-.85,z,.4,6.03,.4,0,0,pi/2);
  }
  for(const s of [-1,1]) for(const z of [10,29])
    for(let i=0;i<4;i++) glow(s>0?light:cyan,s*(10.3+i*2.5),6+s*(i+.5)*H/4,z,.22,.14,5.7);

  // Hanging, tiered Art Deco chandelier and the lobby's suspended wordmark.
  art.chandelierModel();
  box(ink,0,4.8,-25.55,17.9,3.25,.5);
  for(const y of [3.25,6.34]) trim(brass,0,y,-25.55,17.95,.09,.58);
  for(const s of [-1,1]) {
    art.sunburst(6.55*s,4.36,-25.89,1.29);
    for(let i=0;i<5;i++) gild(brass,s*(8.2+i*.127),4.81,-25.86,.067,2.2-.236*i,.095);
    label(s>0?'←  A   /   02':'B   /   −01  →',s*14,3.05,-25.12,7.6,1.5,pi,false,'#ffe491','#103539');
    for(const y of [2.28,3.82]) trim(brass,s*14,y,-25.12,7.65,.065,.1);
    for(const x of [4.3,7]) trim(bronze,s*x,7.64,-25.55,.09,2.6,.09);
    for(const x of [4.6,5]) trim(x===5?jade:brass,s*x,.009,-33,.13,.015,15);
  }
  label('A U R E L I A',0,5.18,-25.82,9.5,1.67);
  label('N A T I O N A L    B A N K',0,4,-25.82,7,.68,pi,false,'#e6f7ef');
  label('MID',.65,1.38,-25.33,2.4,.81,pi,false,'#ffeeb8','#14313b');
  function sheet(x,y,z,money=false) {
    const a=rand()*pi*2,w=money?.27:.33,d=money?.135:.46;
    if(money) return art.notes(x,y,z,a,w,d);
    print.paper(x,y,z,a,w,d,pick([white,ivory,0xbed5dd],Math.floor(rand()*3)));
  }
  function scatter(x,y,z,w,d,n,money=false) {
    for(let j=0;j<n;j++) sheet(x+w*(rand()-.5),y+.022+rand()*.016,z+d*(rand()-.5),money);
  }
  function monitor(x,y,z,a=0) {
    trim(black,x,y+.045,z,.53,.09,.32,a);
    trim(steel,x,y+.23,z,.12,.41,.12,a);
    trim(ink,x,y+.56,z,.94,.56,.09,a);
    print.screen(x,y+.56,z,a);
    trim(black,x,y+.045,z-.49,.61,.045,.24);
  }
  function bullion(x,y,z,cash,count) {
    for(let row=0;row<count;row++) {
      const n=count-row;
      for(let j=0;j<n;j++) {
        const u=x+(j-(n-1)*.5)*.35,v=y+.069+.14*row;
        if(cash) {
          box(0x81917b,u,v,z,.326,.136,.57);
          art.notes(u,v+.07,z,pi/2,.567,.325);
          trim(ivory,u,v,z,.333,.146,.088);
        } else art.bar(u,v-.067,z);
      }
    }
  }
  function file(x,y,z,w,h,d,c) {
    box(c,x,y+h/2,z,w,h,d);
    const n=Math.floor(h/.48);
    for(const s of [-1,1]) for(let i=0;i<n;i++) {
      const v=y+(i+.5)*h/n;
      trim(i%2?steel:0x476270,x,v,z+s*d*.5,w-.09,h/n-.04,.046);
      trim(ink,x,v+.06,z+s*(d*.5+.04),w*.34,.085,.07);
      trim(ivory,x,v-.072,z+s*(d*.5+.04),w*.23,.055,.021);
    }
  }
  for(const [x,z,w,d,top,kind,y,prop] of layout.walls) {
    if(kind==='wall') {wall(x,z,w,d);continue;}
    shadow(x,y,z,w,d);
    const h=top-y,c=x<0 && z>0?steel:jade;
    switch(prop) {
      case 'column':
      case 'broken': {
        const broken=prop==='broken';
        box(ink,x,y+.23,z,w,.46,d);
        stone.shape(cube,c,x,y+h/2,z,w-.12,h-.32,d-.12);
        for(const v of [1.06,h-1.17]) gild(brass,x,y+v,z,w-.044,.053,d-.044);
        for(const dy of [.42,.59,h-.29,h-.09])
          box(dy===h-.09?ink:brass,x,y+dy,z,w,dy===h-.09?.18:.087,d);
        for(const s of [-1,1]) for(let i=-3;i<=3;i++) {
          gild(brass,x+i*w/8,y+h/2,z+s*(d-.12)/2,.047,h-.9,.035);
          gild(brass,x+s*(w-.12)/2,y+h/2,z+i*d/8,.035,h-.9,.047);
        }
        if(broken) {
          for(let i=0;i<15;i++) {
            const dx=(rand()-.5)*w,dz=(rand()-.5)*d;
            trim(0xaea497,x+dx,top-.08,z+dz,.24,.18,.25,rand(),rand()-.5);
            trim(0x9d9687,x+dx*1.6,y+.08,z+dz*1.65,.24,.16,.26,rand(),rand()-.5);
          }
          for(const s of [-1,1]) for(let j=0;j<3;j++)
            trim(black,x+j*.26,top-.45-j*.28,z+s*(d/2-.05),.062,.41,.02,0,(j%2?-.88:.63));
        }
        break;
      }
      case 'barricade': {
        // Cabinets behind an overturned boardroom table with crossed braces.
        const n=Math.ceil(w/1.46);
        // A steel backing at the centre closes the vertical seams between
        // the file cabinets, even above the overturned desk.
        box(steel,x,y+h/2,z,w,h,.17);
        for(let i=0;i<n;i++) file(x-w/2+w/n*(i+.5),y,z,w/n-.025,h-(i%3)*.17,d-.26,ink);
        for(const s of [-1,1]) {
          timber(0xc39b8a,x,y+1.03,z+s*(d/2-.1),w,1.88,.2);
          for(const v of [.18,.64,1.42,1.97]) trim(steel,x,y+v,z+s*(d/2+.025),w,.12,.08);
          for(const u of [-.28,.28]) {
            const a=Math.atan(1.76/(w*.42));
            for(const sign of [-1,1]) trim(chrome,x+w*u,y+1.06,z+s*(d/2+.085),Math.hypot(w*.42,1.76),.13,.09,0,sign*a);
            for(const dx of [-.19,.19]) for(const v of [.25,1.84]) trim(bronze,x+w*(u+dx),y+v,z+s*(d/2+.13),.1,.1,.07);
          }
        }
        for(const dx of [-.44,.44]) trim(0xec842f,x+w*dx,y+h/2,z,.12,h+.06,d+.27);
        box(black,x-.4,y+h+.1,z,1.25,.17,.67,.4,-.12);
        scatter(x,y,z,w+2,d+4,37);
        break;
      }
      case 'partition':
        box(c,x,y+h/2,z,w,h,d);
        for(const a of [.19,.68,h-.23,h-.08]) trim(brass,x,y+a,z,w+.04,.08,d+.04);
        for(let i=0;i<6;i++) trim(ink,x-w/2+(i+.5)*w/6,y+h*.53,z,w/6-.06,1.27,d+.035);
        for(let i=0;i<6;i++) trim(ink,x,y+h*.53,z-d/2+(i+.5)*d/6,w+.03,1.27,d/6-.06);
        break;
      case 'files':
        for(const a of [-1,1]) file(x+a*w*.25,y,z,w/2,h-.1,d,ink);
        box(steel,x,top-.05,z,w,.1,d);
        for(const s of [-1,1]) trim(brass,x+s*w*.38,y+h/2,z,.06,h+.01,d+.09);
        break;
      case 'books':
      case 'lockers':
        box(ink,x,y+h*.5,z,w,h,d);
        for(let i=0;i<5;i++) {
          const v=y+i*.5;
          trim(brass,x,v+.055,z,w+.1,.064,d);
          if(prop==='books') for(let j=0;j<36;j++) {
            const zh=z+(j-17.5)*.205,bh=.31+rand()*.116;
            trim(pick([leather,walnut,jade,0xa06c31,ivory,0x303e68],Math.floor(rand()*6)),x-w/2,v+.085+bh/2,zh,.16,bh,.19);
            for(const lift of [.13,bh+.036])trim(brass,x-w/2-.085,v+lift,zh,.015,.013,.163);
          }
          else for(let j=0;j<13;j++) {
            trim(steel,x+w/2,v+.3,z+(j-6)*.59,.09,.45,.56);
            const u=z+(j-6)*.59;
            trim(ink,x+w/2+.052,v+.31,u,.03,.27,.371);
            gild(chrome,x+w/2+.068,v+.31,u,.026,.242,.34);
            trim(black,x+w/2+.09,v+.31,u,.042,.06,.112);
            gild(brass,x+w/2+.124,v+.31,u,.061,.038,.14);
          }
        }
        break;
      case 'door': {
        art.vault(x,y,z,h/2);
        for(let i=0;i<21;i++) trim(i%2?steel:ink,x+1.3+rand()*2,y+.08,z-2.5+rand()*5,.32,.16,.3,rand()*3,rand()-.5);
        break;
      }
      case 'treasure':
        box(ink,x,y+.38,z,w,.76,d);
        for(let i=0;i<3;i++) trim(brass,x,y+.09+i*.31,z,w+.03,.047,d+.03);
        for(let i=0;i<Math.floor(w/1.33);i++) for(const dz of [-.45,.35])
          bullion(x-w*.5+.74+i*1.36,y+.77,z+dz,rand()<.34,4);
        scatter(x,y,z,w+2,d+3,32,true);
        break;
      case 'seats':
        box(ink,x,y+.27,z,w,.54,d);
        box(leather,x,y+.9,z+d*.39,w,.71,d*.22);
        for(let i=0;i<4;i++) trim(leather,x+w*(i-1.5)/4,y+.6,z,w/4-.05,.21,d*.65);
        break;
      default: {
        const teller=prop==='teller',desk=prop==='executive',u=teller?1.2:.88;
        if(desk) timber(0xeac8a8,x,y+u/2,z,w,u,d);
        else stone.shape(cube,jade,x,y+u/2,z,w,u,d);
        if(desk) timber(0xffddb2,x,y+u,z,w,.105,d);
        else stone.shape(cube,ivory,x,y+u,z,w,.105,d);
        for(const side of [-1,1]) for(let j=0;j<Math.round(w/.32);j++)
          gild(brass,x-w/2+.15+.32*j,y+.48,z+side*(d/2+.018),.032,u-.32,.033);
        for(const a of [.13,u-.13]) trim(brass,x,y+a,z,w,.065,d);
        if(teller) {
          for(let i=-10;i<=10;i++) trim(brass,x+i*.418,y+2.51,z+.52,.043,2.4,.047);
          trim(ink,x,y+3.67,z+.52,w,.18,.21);
        }
        for(let i=0;i<Math.ceil(w/3.15);i++) monitor(x-w*.5+1.04+2.76*i,y+u+.06,z+.13,.34-i*.23);
        scatter(x,y+u+.05,z,w-.43,d-.38,15);
        scatter(x,y,z,w+4,d+4,35);
        // Swivel chair knocked onto its side and an upturned waste bin.
        const end=x+w*.28;
        trim(ink,end,y+.51,z-d*.5-.22,.68,.78,.15,.33,.82);
        trim(black,end+.3,y+.3,z-d*.5-.35,.59,.13,.62,.43,.57);
        for(let j=0;j<5;j++) trim(steel,end+.33,y+.17,z-d*.5-.5,.72,.064,.065,j*.62);
        if(desk) {
          timber(0xc68c58,x,y+.43,z-d/2-.055,w-.23,.54,.06);
          gild(brass,x,y+.43,z-d/2-.112,1.92,.4,.06);
          label('DIRECTOR',x,y+.43,z-d/2-.15,1.74,.34,pi,false,'#261b19');
          for(const dx of [-2.44,-2.22,2.22,2.44]) trim(brass,x+dx,y+.48,z-d/2-.1,.052,.68,.09);
          art.lamp(x+1.65,y+u+.055,z-.42);
        }
      }
    }
  }
  // Separate strongroom and director's suite entrances.
  for(const s of [-1,1]) {
    const x=25.5*s,y=s*H,accent=s>0?brass:cyan;
    for(const j of [-1,1]) {
      box(ink,x+2.58*j,y+2.35,5.9,.34,4.7,1.66);
      for(const side of [-1,1]) {
        glow(accent,x+2.58*j,y+2.3,5.9+.836*side,.055,4.44,.024);
        gild(s>0?brass:steel,x+2.71*j,y+2.3,5.9+.836*side,.073,4.49,.045);
      }
      if(s<0) for(let i=0;i<8;i++) trim(chrome,x+2.58*j,y+.31+i*.56,5.9,.43,.22,1.8);
    }
    box(ink,x,y+5.94,5.9,5.55,3.95,1.68);
    for(const v of [-.77,.77]) glow(accent,x,y+3.96,5.9+v,5.57,.056,.063);
    for(const u of [-1.67,0,1.67]) {
      trim(steel,x+u,y+3.944,5.9,1.24,.046,.54);
      glow(s>0?light:cyan,x+u,y+3.918,5.9,1.12,.03,.42);
    }
    label(s>0?'A   /   EXECUTIVE':'B   /   VAULT',x,y+4.73,5.02,5.18,1.24,pi,false,s>0?'#ffe3b0':'#b6f3ff');
    label(s>0?'A   ↑':'B   ↓',s*30,2.88,-16.16,3.4,2.25,pi,false,'#ffe7b7','#15333a');
    label(s>0?'←  A':'B  →',s*3.32,2.72,s>0?12.11:16.11,3.27,1.38,pi,false,'#ffdda4','#15333a');
    const z=19;
    if(s>0) {
      fabric.quad([22.15,y+.015,22.95],[29.85,y+.015,22.95],
        [29.85,y+.015,15.05],[22.15,y+.015,15.05],0xffffff);
      for(const a of [-1,1]) {
        trim(brass,26+a*3.63,y+.019,z,.12,.014,7.57);
        trim(brass,26,y+.019,z+a*3.75,7.36,.014,.1);
      }
    }
    for(const j of [-1,1]) {
      glow(accent,26*s+3*j,y+.035,z,.078,.022,6.06);
      glow(accent,26*s,y+.035,z+3*j,6.06,.022,.078);
    }
    label(s>0?'A':'B',s*26,y+.06,z,3.4,3.4,pi,true,s>0?'#ffe784':'#adffff');
    // A border set outside the actual planting square never covers the HUD markers.
    if(s<0) for(const k of [-1,1]) {
      gild(steel,-26+3.41*k,y+.012,z,.42,.02,7.21);
      gild(steel,-26,y+.012,z+3.41*k,6.4,.02,.42);
      for(let i=-10;i<=10;i++) {
        trim(ink,-26+3.41*k,y+.027,z+i*.302,.284,.011,.081,.34);
        trim(ink,-26+i*.302,y+.027,z+3.41*k,.081,.011,.284,.34);
      }
    }
    // Signature feature wall behind the desk / cash pallets.
    const lintelHeight=8-staffLintel,mid=y+staffLintel+lintelHeight/2;
    box(ink,26*s,mid,25.5,5.06,lintelHeight,2.05);
    for(const a of [-1,1]) trim(brass,26*s+a*2.5,mid,24.44,.09,lintelHeight,.09);
    trim(brass,26*s,y+staffLintel+.05,24.44,5.05,.1,.1);
    for(const j of [-1,1]) for(let n=0;n<4;n++)
      trim(brass,s*26+j*(1.52+n*.24),y+5.26,24.44,.11,2.7-n*.5,.09);
    art.sunburst(s*26,y+6.75,24.407,1.04,s>0?brass:chrome);
    label(s>0?'A':'B',s*26,y+5.27,24.43,2.9,3.26,pi,false,s>0?'#ffde8e':'#8de8ff');
    for(const k of [1,2,3]) scatter(25*s,y,11+4*k,11,5,21,s<0);
    for(const dz of [10,29]) {
      const sign=s>0?'A   /   02':'B   /   −01';
      label(sign,s*19.05,y+2.48,dz===10?16.1:24,3.8,1.2,pi*s/2,false,'#fce6be','#182934');
    }
  }
  for(const z of [-37,-28,-20,-10,1,19,35]) scatter(0,0,z,16,7,47);
  for(const u of [-1,1]) for(const z of [-31,-20,-13]) scatter(25*u,0,z,14,6,38);
  // Staff wayfinding and service lights at the rear entrance.
  label('B   ←',-.04,2.89,34.08,2.4,.86,0,false,'#b6f3ff','#11262c');
  label('→   A',-.04,1.85,34.08,2.4,.86,0,false,'#ffe3b0','#11262c');
  for(const s of [-1,1]) {
    label(s>0?'A   /   02':'B   /   −01',s*6.45,3,33.95,4.7,1.08,0,false,'#ffe8b4','#132832');
    for(const dx of [-2,2]) trim(bronze,s*6.45+dx,5.72,33.92,.06,4.58,.06);
  }
  // Burst deposit drawers, scattered bundles, a broken office chair.
  for(const dz of [16.4,17.8,19.7,21.8]) {
    trim(steel,-32.25,-H+1.25,dz,1,.44,.57);
    trim(ink,-32.24,-H+1.48,dz,.92,.015,.49);
    trim(brass,-31.74,-H+1.27,dz,.09,.093,.15);
    bullion(-31.3,-H+.04,dz-.32,true,2);
  }
  for(let i=0;i<9;i++) {
    const x=-29.46+rand()*1.18,z=22+rand()*1.48;
    bullion(x,-H+.035,z,i%3===0,1+i%2);
  }
  for(const s of [-1,1]) {
    const x=26+s*2.5,z=22;
    trim(ink,x,H+.5,z,.14,1.15,.86,0,.77*s);
    trim(leather,x-.24*s,H+.37,z,.14,.98,.77,0,.77*s);
    trim(ink,x+.29*s,H+.48,z,.76,.13,.73,0,.77*s);
    trim(steel,x+.56*s,H+.38,z,.11,.57,.11,0,.77*s);
    for(let i=0;i<4;i++) trim(ink,x+.71*s,H+.32,z,.84,.061,.067,i*pi/4,.39*s);
  }
  // Large, skewed pieces distinguish the ruined lobby from the intact wing.
  for(const [x,z] of [[-5,-23.4],[4.8,-13.7],[-2,-5.85]]) {
    box(walnut,x,2.68,z,2.05,.24,.92,.17,.17);
    box(ink,x+.25,2.91,z,1.25,.12,.78,-.43,.24);
    trim(steel,x-.78,2.78,z-.3,.08,.84,.07,.1,-.55);
    trim(steel,x+.73,3.03,z-.3,.08,.74,.07,.1,-.55);
  }
  // Broken offcuts left in the path.
  for(const z of [-20,-11,-2,5]) for(let i=0;i<19;i++) {
    trim(i%2?walnut:steel,rand()*15-7.5,.052,z+rand()*3,.15+rand()*.6,.08,.12,rand()*pi);
  }
  for(const b of [solid,detail,ceiling,lamp,shade,stone,steelwork,joinery,veneer,fabric,art,print]) b.finish();
  groundLight(tile.finish(),layout);
  cube.dispose();disc.dispose();
  return {scene};
}
