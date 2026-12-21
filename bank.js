import * as T from './vendor/three.module.min.js';
import {bankLayout,bankGround as ground,halfWidth as W,halfLength as L,storey as H,staffLintel} from './bank-layout.js?v=jump2';

const pi=Math.PI,brass=0xe4af59,bronze=0x976032,ink=0x14242d,jade=0x145253,
  walnut=0x71382c,oak=0xa65f40,steel=0x537085,chrome=0xa8bdc6,leather=0x852f37,
  ivory=0xe6d7b3,black=0x10151b,white=0xfff0cf,light=0xffdf9a,cyan=0x97e9ff;
const pick=(a,i)=>a[i%a.length];

// Bake repeated fittings into vertex-coloured batches. Only the solid
// batches take part in the gun raycast, never the paper or pool of light.
function batch(scene,material,solid=true,shade=true) {
  const positions=[],colors=[],uv=[];
  const point=new T.Vector3(),transform=new T.Matrix4(),rotation=new T.Euler();
  function vertex(x,y,z,c,f,u,v) {
    positions.push(x,y,z);colors.push(c.r*f,c.g*f,c.b*f);uv.push(u,v);
  }
  function shape(g,color,x,y,z,w,h,d,yaw=0,roll=0,pitch=0) {
    const c=new T.Color(color),p=g.attributes.position;
    transform.makeRotationFromEuler(rotation.set(pitch,yaw,roll,'YXZ'));
    for(let i=0;i<g.index.count;i++) {
      const j=g.index.getX(i);
      point.set(p.getX(j)*w,p.getY(j)*h,p.getZ(j)*d).applyMatrix4(transform);
      const f=shade?.84+.32*p.getY(j):1;
      vertex(x+point.x,y+point.y,z+point.z,c,f,g.attributes.uv.getX(j),g.attributes.uv.getY(j));
    }
  }
  function quad(a,b,c,d,color,w=1,h=1) {
    const tint=new T.Color(color);
    for(const [p,u,v] of [[a,0,0],[b,w,0],[c,w,h],[a,0,0],[c,w,h],[d,0,h]])
      vertex(...p,tint,1,u,v);
  }
  function finish() {
    const g=new T.BufferGeometry();
    for(const [name,data,n] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,n));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);
    if(!solid) mesh.raycast=()=>{};
    mesh.userData.unlit=!shade;
    scene.add(mesh);
  }
  return {shape,quad,finish};
}

function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}

function marble(rand) {
  return texture(768,768,(ctx,N)=>{
    ctx.fillStyle='#f2ebdf';ctx.fillRect(0,0,N,N);
    for(let i=0;i<240;i++) {
      let x=rand()*N,y=rand()*N;
      ctx.beginPath();ctx.moveTo(x,y);
      for(let j=0;j<34;j++) {
        x+=rand()*10-2;y+=rand()*9-7;ctx.lineTo(x,y);
      }
      ctx.strokeStyle=i%3?'#8e857519':'#ffffff9f';ctx.lineWidth=rand()*3;ctx.stroke();
    }
    for(let x=0;x<N;x+=192) for(let y=0;y<N;y+=192) {
      ctx.fillStyle='rgba(99,73,65,'+rand()*.085+')';ctx.fillRect(x,y,192,192);
      ctx.strokeStyle='#827d7b';ctx.lineWidth=1.6;ctx.strokeRect(x,y,192,192);
      ctx.fillStyle='#475158';ctx.beginPath();ctx.moveTo(x-11,y);ctx.lineTo(x,y-11);
      ctx.lineTo(x+11,y);ctx.lineTo(x,y+11);ctx.fill();
    }
  });
}

export function createBank() {
  const scene=new T.Group(),layout=bankLayout();
  scene.name=layout.name;scene.userData=layout;
  let seed=2567;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const lit={vertexColors:true,side:T.DoubleSide};
  const solid=batch(scene,new T.MeshLambertMaterial(lit));
  const detail=batch(scene,new T.MeshLambertMaterial(lit),false);
  const lamp=batch(scene,new T.MeshBasicMaterial(lit),false,false);
  const tile=batch(scene,new T.MeshStandardMaterial({...lit,map:marble(rand),roughness:.56}));
  const ceiling=batch(scene,new T.MeshBasicMaterial(lit),true,false);
  const shade=batch(scene,new T.MeshBasicMaterial({...lit,transparent:true,depthWrite:false,map:texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#000b');g.addColorStop(.58,'#0007');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  })}),false,false);
  const cube=new T.BoxGeometry(),disc=new T.CylinderGeometry(.5,.5,1,32);
  const box=(...a)=>solid.shape(cube,...a),trim=(...a)=>detail.shape(cube,...a);
  const glow=(...a)=>lamp.shape(cube,...a),cyl=(...a)=>solid.shape(disc,...a);
  function label(text,x,y,z,w,h,angle=pi,floor=false,color='#ffdc86',bg='') {
    const map=texture(768,Math.max(64,Math.round(768*h/w)),(c,width,height)=>{
      if(bg) {c.fillStyle=bg;c.fillRect(0,0,width,height);}
      c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      c.font='800 '+Math.round(height*.78)+'px "Be Vietnam",sans-serif';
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
    ceiling.quad(...corners.map(([x,y,z])=>[x,y+roof,z]),0x27333e);
  }
  floor(-W,W,-L,-25,0xe3ceb4,9);
  floor(-9,9,-25,L,0xafada5);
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
    box(vault?0x445361:office?0x285253:0x938270,x,4,z,w,18,d);
    for(const level of new Set([y,0,...(Math.abs(x)>=9 && z>2?[Math.sign(x)*H]:[])])) {
      const dark=vault?0x1e3448:office?walnut:0x154144;
      trim(dark,x,level+.77,z,w+.032,1.55,d+.032);
      for(const v of [.14,1.48,4.7]) trim(vault?chrome:brass,x,level+v,z,w+.067,.064,d+.067);
      for(let i=-w/2+.4;i<w/2;i+=1.25) trim(ink,x+i,level+.8,z,.045,1.25,d+.046);
      for(let i=-d/2+.4;i<d/2;i+=1.25) trim(ink,x,level+.8,z,w+.046,1.25,.045);
    }
    for(let i=-w/2+.6;i<w/2;i+=2.3) {
      trim(vault?steel:bronze,x+i,4,z,.14,18,d+.055);
      trim(ink,x+i+.1,4,z,.04,18,d+.056);
    }
    for(let i=-d/2+.6;i<d/2;i+=2.3) trim(vault?steel:bronze,x,4,z+i,w+.055,18,.13);
  }
  wall(0,-L-.35,2*W,.7);wall(0,L+.35,2*W,.7);
  for(const s of [-1,1]) {
    wall(s*(W+.35),-20,.7,44);wall(s*(W+.35),18,.7,32);
    for(let z=-37;z<34;z+=7) {
      const y=ground(s*W,z);
      const x=s*(W-.08);
      trim(ink,x,y+3.25,z,.12,3.16,4.55);
      glow(z>2 && s<0?0x73bed8:0xffe6bd,x-.07*s,y+3.25,z,.04,2.96,4.35);
      for(let j=-2;j<=2;j++) trim(ink,x-.1*s,y+3.25,z+j*.85,.05,2.98,.052);
      for(let j=-1;j<=1;j++) trim(ink,x-.1*s,y+3.25+j*.85,z,.06,.065,4.36);
    }
  }
  function coffer(x,y,z,w,d,c) {
    trim(ink,x,y,z,w,.18,d);
    trim(0x40515a,x,y-.13,z,w-.38,.13,d-.38);
    for(const s of [-1,1]) {
      glow(c,x,y-.21,z+s*(d*.5-.42),w-.82,.04,.095);
      trim(brass,x+s*(w*.5-.42),y-.21,z,.09,.04,d-.82);
    }
  }
  for(const x of [-26,-6,6,26]) for(let z=-20;z<33;z+=6) {
    const y=ground(x,z);
    coffer(x,y+6.8,z,Math.abs(x)>10?13.5:5.8,5.6,x< -10 && z>0?cyan:light);
    if(x< -10 && z>5) for(const dx of [4,4.55,5.1])
      cyl(steel,x+dx,y+5.95,z,.4,6.03,.4,0,0,pi/2);
  }
  for(let x=-28;x<=28;x+=8) coffer(x,8.7,-33,7.8,14,light);
  for(const s of [-1,1]) for(const z of [10,29])
    for(let i=0;i<4;i++) glow(s>0?light:cyan,s*(10.3+i*2.5),6+s*(i+.5)*H/4,z,.22,.14,5.7);

  // Hanging, tiered Art Deco chandelier and the lobby's suspended wordmark.
  for(let i=0;i<3;i++) {
    const r=2.6-.64*i,y=7.6-i*.67;
    cyl(brass,0,y,-32,2*r,.14,2*r);
    for(let j=0;j<36;j++) {
      const a=j*pi/18;
      glow(light,Math.sin(a)*r,y-.37,-32+Math.cos(a)*r,.16,.7,.16);
    }
  }
  box(ink,0,4.8,-25.55,17.9,3.25,.5);
  for(const y of [3.25,6.34]) trim(brass,0,y,-25.55,17.95,.09,.58);
  for(const s of [-1,1]) {
    trim(brass,6*s,4.78,-25.83,1.74,1.74,.15,0,pi/4);
    trim(jade,6*s,4.78,-25.93,1.41,1.41,.15,0,pi/4);
    glow(light,6*s,4.78,-26,.77,.77,.06,0,pi/4);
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
    trim(money?0x79ad7b:pick([white,ivory,0xbed5dd],Math.floor(rand()*3)),x,y,z,w,.006,d,a);
    trim(money?0x255c43:steel,x,y+.005,z,w*.65,.004,money?.075:.018,a);
    if(!money) for(let i=1;i<=3;i++)
      trim(0x737b7c,x+Math.sin(a)*i*.036,y+.005,z+Math.cos(a)*i*.036,w*.6,.005,.009,a);
  }
  function scatter(x,y,z,w,d,n,money=false) {
    for(let j=0;j<n;j++) sheet(x+w*(rand()-.5),y+.022+rand()*.016,z+d*(rand()-.5),money);
  }
  function monitor(x,y,z,a=0) {
    trim(black,x,y+.045,z,.53,.09,.32,a);
    trim(steel,x,y+.23,z,.12,.41,.12,a);
    trim(ink,x,y+.56,z,.94,.56,.09,a);
    glow(0x489fa7,x-.05*Math.sin(a),y+.56,z-.05*Math.cos(a),.86,.47,.011,a);
    for(let j=0;j<4;j++) glow(cyan,x-.059*Math.sin(a),y+.43+.076*j,z-.059*Math.cos(a),.57-.08*j,.016,.01,a);
    trim(black,x,y+.045,z-.49,.61,.045,.24);
  }
  function bullion(x,y,z,cash,count) {
    for(let row=0;row<count;row++) {
      const n=count-row;
      for(let j=0;j<n;j++) {
        const u=x+(j-(n-1)*.5)*.35,v=y+.069+.14*row;
        trim(cash?0x699569:0xf3a627,u,v,z,.326,.136,.57);
        trim(cash?0xa4c68b:0xffdb4f,u,v+.066,z,.313,.029,.55);
        trim(cash?ivory:0xffc432,u,v,z,.087,.15,.585);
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
        box(c,x,y+h/2,z,w-.12,h-.32,d-.12);
        for(const dy of [.42,.59,h-.29,h-.09])
          box(dy===h-.09?ink:brass,x,y+dy,z,w,dy===h-.09?.18:.087,d);
        for(const s of [-1,1]) for(let i=-3;i<=3;i++) {
          trim(bronze,x+i*w/8,y+h/2,z+s*(d-.12)/2,.047,h-.9,.035);
          trim(bronze,x+s*(w-.12)/2,y+h/2,z+i*d/8,.035,h-.9,.047);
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
        for(let i=0;i<n;i++) file(x-w/2+w/n*(i+.5),y,z,w/n-.025,h-(i%3)*.17,d-.26,ink);
        for(const s of [-1,1]) {
          box(walnut,x,y+1.03,z+s*(d/2-.1),w,1.88,.2);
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
        for(const a of [-1,1]) file(x+a*w*.25,y,z,w/2-.03,h-.1,d,ink);
        box(steel,x,top-.05,z,w,.1,d);
        for(const s of [-1,1]) trim(brass,x+s*w*.38,y+h/2,z,.06,h+.01,d+.09);
        break;
      case 'books':
      case 'lockers':
        box(ink,x,y+h*.5,z,w,h,d);
        for(let i=0;i<5;i++) {
          const v=y+i*.5;
          trim(brass,x,v+.055,z,w+.1,.064,d);
          if(prop==='books') for(let j=0;j<36;j++)
            trim(pick([leather,walnut,jade,brass,ivory],Math.floor(rand()*5)),x-w/2,v+.26,z+(j-17.5)*.205,.16,.3+rand()*.1,.19);
          else for(let j=0;j<13;j++) {
            trim(steel,x+w/2,v+.3,z+(j-6)*.59,.09,.45,.56);
            trim(brass,x+w/2+.06,v+.3,z+(j-6)*.59,.065,.09,.1);
          }
        }
        break;
      case 'door': {
        // A detached steel disc, locking pins, wheel and exposed inner rings.
        const r=h/2;
        const tilt=.135;
        const axle=(v,t)=>[x+Math.cos(tilt)*t-Math.sin(tilt)*v,y+r+Math.sin(tilt)*t+Math.cos(tilt)*v];
        const layer=(color,scale,depth,t)=>cyl(color,...axle(0,t),z,h*scale,depth,h*scale,0,tilt-pi/2);
        layer(ink,1,1.12,0);layer(chrome,.966,1.14,0);layer(steel,.91,1.19,0);
        for(const s of [-1,1]) {
          layer(ink,.79,.12,s*.62);layer(steel,.75,.12,s*.69);
          layer(chrome,.35,.16,s*.79);layer(ink,.31,.16,s*.82);
          layer(brass,.15,.17,s*.95);
          for(let i=0;i<16;i++) {
            const a=i*pi/8,u=Math.sin(a),v=Math.cos(a);
            trim(ink,...axle(r*.86*v,s*.62),z+r*.86*u,.12,.146,.146,0,tilt,a);
            if(i%2===0) trim(chrome,...axle(r*.39*v,s*.79),z+r*.39*u,.16,r*.56,.22,0,tilt,a);
          }
        }
        for(let i=0;i<21;i++) trim(i%2?steel:ink,x+1.3+rand()*2,y+.08,z-2.5+rand()*5,.32,.16,.3,rand()*3,rand()-.5);
        for(const k of [-1,1]) {
          trim(chrome,x+1.24,y+r+k*1.57,z-1.32,.51,.45,.9,0,k*.36);
          trim(ink,x+1.6,y+r+k*1.57,z-1.32,.28,.33,.35,0,k*.36);
        }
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
        box(desk?walnut:jade,x,y+u/2,z,w-.1,u,d-.1);
        box(desk?oak:ivory,x,y+u,z,w,.105,d);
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
          trim(walnut,x,y+.43,z-.98,w-.23,.54,.08);
          trim(brass,x,y+.43,z-1.04,1.92,.4,.06);
          label('DIRECTOR',x,y+.43,z-1.08,1.74,.34,pi,false,'#261b19');
          for(const dx of [-2.44,-2.22,2.22,2.44]) trim(brass,x+dx,y+.48,z-1,.052,.68,.09);
          trim(brass,x+1.55,y+1.25,z,.068,.74,.068);
          glow(0x3bd6a6,x+1.55,y+1.62,z,.76,.28,.38);
        }
      }
    }
  }
  // Separate strongroom and director's suite entrances.
  for(const s of [-1,1]) {
    const x=25.5*s,y=s*H,accent=s>0?brass:cyan;
    for(const j of [-1,1]) {
      box(ink,x+2.58*j,y+2.35,5.9,.34,4.7,1.66);
      glow(accent,x+2.58*j,y+2.3,5.9,.072,4.44,1.7);
      if(s<0) for(let i=0;i<8;i++) trim(chrome,x+2.58*j,y+.31+i*.56,5.9,.43,.22,1.8);
    }
    box(ink,x,y+5.94,5.9,5.55,3.95,1.68);
    glow(accent,x,y+3.98,5.9,5.57,.11,1.75);
    label(s>0?'A   /   EXECUTIVE':'B   /   VAULT',x,y+4.73,5.02,5.18,1.24,pi,false,s>0?'#ffe3b0':'#b6f3ff');
    label(s>0?'A   ↑':'B   ↓',s*30,2.88,-16.16,3.4,2.25,pi,false,'#ffe7b7','#15333a');
    label(s>0?'←  A':'B  →',s*3.32,2.72,s>0?12.11:16.11,3.27,1.38,pi,false,'#ffdda4','#15333a');
    const z=19;
    if(s>0) {
      trim(leather,26,y+.007,z,7.7,.013,7.9);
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
    // Signature feature wall behind the desk / cash pallets.
    const lintelHeight=8-staffLintel,mid=y+staffLintel+lintelHeight/2;
    box(ink,26*s,mid,25.5,5.06,lintelHeight,2.05);
    for(const a of [-1,1]) trim(brass,26*s+a*2.5,mid,24.44,.09,lintelHeight,.09);
    trim(brass,26*s,y+staffLintel+.05,24.44,5.05,.1,.1);
    for(const j of [-1,1]) for(let n=0;n<4;n++)
      trim(brass,s*26+j*(1.52+n*.24),y+5.26,24.44,.11,2.7-n*.5,.09);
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
  for(const b of [solid,detail,tile,ceiling,lamp,shade]) b.finish();
  cube.dispose();disc.dispose();
  return {scene};
}
