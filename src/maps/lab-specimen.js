import * as T from '../../vendor/three.module.min.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';
import {texture} from './map-geometry.js';

const pi=Math.PI,turn=2*pi,lobes=9;
const polar=(a,r,h)=>new T.Vector3(Math.sin(a)*r,h,Math.cos(a)*r);
const color=h=>new T.Color(h);

// The bell, its folded underside and the roots of the feelers use the same
// contour. Fade the pleats out at the crown so the pole stays welded.
function mantle(a,t) {
  const f=Math.sin(t*1.8),l=a*lobes;
  const r=1.46*f*(1+.057*f*f*Math.cos(l)+.018*t*Math.cos(2*l));
  const y=1.34*Math.cos(1.8*t)+t*t*(.135*Math.cos(l)+.046*Math.cos(3*l));
  return polar(a,r,y);
}

function canals() {
  // One complete lobe. Paint branches across its meridians, from apex to rim.
  const map=texture(384,768,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [k,v] of [[0,'#b1fa84'],[.22,'#21b89d'],[.48,'#096773'],[.76,'#133451'],[.92,'#087478'],[.98,'#5af9cc'],[1,'#ffffaf']])
      g.addColorStop(k,v);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    const ridge=c.createLinearGradient(0,0,w,0);
    for(const [k,v] of [[0,'#001126a8'],[.21,'#00112600'],[.43,'#46f5a942'],[.55,'#c5ffff2e'],[.82,'#00112600'],[1,'#001126a8']])
      ridge.addColorStop(k,v);
    c.fillStyle=ridge;c.fillRect(0,0,w,h);
    c.lineCap='round';
    function trace(path,width) {
      for(const [weight,tint] of [[4,'#2bffc034'],[1,'#a8ffc8d9'],[.43,'#feffd5']]) {
        c.lineWidth=weight*width;c.strokeStyle=tint;c.stroke(path);
      }
    }
    for(const s of [-1,1]) {
      const path=new Path2D();
      path.moveTo(192,0);path.bezierCurveTo(192+s*56,217,192+s*9,363,192+s*65,492);
      path.bezierCurveTo(192+s*116,603,192+s*118,656,192+s*162,758);
      trace(path,4);
      for(let j=0;j<5;j++) {
        const y=245+83*j,branch=new Path2D();
        branch.moveTo(192+s*(j<2?32:42+(j-2)*26),y);
        branch.bezierCurveTo(192+s*99,y+25,192+s*108,y-11,192+s*144,y+87);
        trace(branch,1.8);
      }
      for(let i=0;i<146;i++) {
        const x=192+s*(8+173*(.5+.5*Math.sin(i*37.62)));
        const y=174+552*(.5+.5*Math.cos(i*43.13));
        c.beginPath();c.arc(x,y,i%7?1.4:4,0,turn);
        c.fillStyle=i%7?'#e5ffec50':'#bbffa8c9';c.fill();
      }
    }
    const glow=c.createRadialGradient(192,632,4,192,632,98);
    glow.addColorStop(0,'#ffffdf');glow.addColorStop(.45,'#98ffacbe');glow.addColorStop(1,'#00ffbb00');
    c.fillStyle=glow;c.fillRect(94,534,196,196);
  });
  map.repeat.set(lobes,1);map.offset.x=.5;map.wrapT=T.ClampToEdgeWrapping;
  return map;
}

function surface(cols,rows,point) {
  const g=new T.PlaneGeometry(1,1,cols,rows),p=g.attributes.position;
  for(let i=0;i<p.count;i++) {
    const v=point((i%(cols+1))/cols,Math.floor(i/(cols+1))/rows);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  g.computeVertexNormals();
  return g;
}

function tint(g,paint) {
  const p=g.attributes.position,colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++) paint(i,p.getY(i)).toArray(colors,i*3);
  g.setAttribute('color',new T.BufferAttribute(colors,3));
  return g;
}

function strand(points,radius,segments,base,tip) {
  const path=new T.CatmullRomCurve3(points);
  const g=new T.TubeGeometry(path,segments,radius,6),p=g.attributes.position;
  const origin=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<=segments;i++) {
    const t=i/segments;
    path.getPointAt(t,origin);
    for(let j=0;j<=6;j++) {
      const k=i*7+j;
      v.fromBufferAttribute(p,k).sub(origin).multiplyScalar(1-.96*t*t).add(origin);
      p.setXYZ(k,v.x,v.y,v.z);
    }
  }
  const a=color(base),b=color(tip);
  return tint(g,i=>{
    const t=Math.floor(i/7)/segments;
    return a.clone().lerp(b,t*t).multiplyScalar(.69+.29*Math.cos((i%7)*turn/6));
  });
}

// One breathing shape, generated once. At the edge of the bell every connected
// part sees the same displacement. Lower in the water the filaments drift.
function breathingMesh(geo,material) {
  const p=geo.attributes.position,end=p.clone();
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=Math.max(0,-y-.52);
    const scale=1-.105*Math.exp(-y*y*1.43);
    end.setXYZ(i,x*scale+.12*d*Math.sin(y*3+z),y*1.063,z*scale+.085*d*Math.cos(y*3-x));
  }
  geo.morphAttributes.position=[end];
  const mesh=new T.Mesh(geo,material);
  mesh.raycast=()=>{};
  return mesh;
}

export function specimen07() {
  const group=new T.Group(),tissue=[],threads=[];
  group.name='Specimen 07';
  const bell=surface(144,32,(u,t)=>mantle(turn*u,t));
  const dome=breathingMesh(bell,new T.MeshBasicMaterial({
    map:canals(),transparent:true,opacity:.9,side:T.DoubleSide,forceSinglePass:true,depthWrite:false
  }));
  dome.renderOrder=1;
  group.add(dome);
  // A scalloped lip closes the bell from underneath, down to the luminous organ.
  const lip=surface(144,8,(u,t)=>{
    const a=u*turn,v=mantle(a,1);
    v.multiplyScalar(1-.64*t);v.y-=.093*Math.sin(t*pi)+.13*t;
    return v;
  });
  tissue.push(tint(lip,i=>{
    const a=(i%145)/144*lobes*turn,t=Math.floor(i/145)/8;
    return color(0x073c53).lerp(color(0x73ffbe),Math.pow(.5+.5*Math.cos(a*4),5)*.58+.34*(1-t));
  }));
  const seed=new T.SphereGeometry(1,48,24),p=seed.attributes.position;
  for(let i=0;i<p.count;i++) {
    const a=Math.atan2(p.getX(i),p.getZ(i)),h=p.getY(i),r=.65+.048*Math.sin(a*9+h*3);
    p.setXYZ(i,p.getX(i)*r,h*.84-.31,p.getZ(i)*r);
  }
  tissue.push(tint(seed,(i,y)=>{
    const a=Math.atan2(p.getX(i),p.getZ(i)),k=.5+.5*Math.cos(9*a+3*y);
    return color(0x20d694).lerp(color(0xfffe8a),.33+.67*k).lerp(color(0xffffed),.7*Math.exp(-16*(y+.62)**2));
  }));
  for(let j=0;j<lobes;j++) {
    const a=turn*j/lobes;
    const bulb=mantle(a,.82);
    const node=new T.SphereGeometry(1,10,7).scale(.112,.148,.071).rotateY(a);
    node.translate(bulb.x*1.014,bulb.y,bulb.z*1.014);
    tissue.push(tint(node,(_,y)=>color(0xf6ff97).lerp(color(0x48fdaa),Math.min(1,Math.abs(y-bulb.y)*6))));
    // Broad, frilled oral arms curl around the nucleus. The thin filaments
    // emerge at the bell margin and taper independently at their free ends.
    const arm=surface(6,32,(u,t)=>{
      const f=t*10+a*3,w=(u-.5)*(.43-.29*t);
      return polar(a+.61*t+.21*t*Math.cos(f)+w,.571+.262*Math.sin(t*pi)+.16*t+.105*t*Math.sin(f)+Math.abs(w)*.24*Math.sin(5*f),
        -.36-t*(1.59+.29*Math.cos(a*3))+w*.32*Math.sin(4*f));
    });
    tissue.push(tint(arm,(i,y)=>{
      const edge=Math.abs((i%7)-3)/3;
      return color(0x06404e).lerp(color(0x45d695),edge**3).multiplyScalar(.75+.23*Math.cos(y*20+a));
    }));
    for(const s of [-1,1]) {
      const angle=a+.146*s,root=mantle(angle,1);
      // Anchor inside the folded lip, with the strand continuing under it.
      root.x*=.932;root.z*=.932;root.y+=.097;
      const points=[root];
      const length=root.y+2.39+.26*Math.cos(a*4)+.14*s;
      for(let i=1;i<=12;i++) {
        const t=i/12;
        points.push(polar(angle+s*(.58*t+.18*Math.sin(8*t+a)*t),
          1.43+.24*Math.sin(8*t+a*2)*t-.5*t+.13*s*Math.sin(pi*t),root.y-length*t));
      }
      threads.push(strand(points,s>0?.048:.025,24,s>0?0x0a3246:0x378b75,s>0?0x62ffd5:0xedff91));
      if(s>0) {
        const glow=points.map(v=>new T.Vector3(v.x*1.028,v.y,v.z*1.028));
        threads.push(strand(glow,.011,24,0xdcff92,0x41dac3));
      }
    }
  }
  group.add(breathingMesh(mergeGeometries([...tissue,...threads]),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  return group;
}
