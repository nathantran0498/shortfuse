import * as T from 'three';
import {paint,scenery} from './scenario-scenery.js';
import {tracks,stages} from './scenario-stages.js';

const sides=[-1,1],steel=0x273342,rubber=0x101821,silver=0x99adba,ceramic=0x98aab0,
  enamel=0x058586,cream=0xe8e3d3,amber=0xffb134,signal=0xff4025,strip=0xb4ffff;

// Static occlusion, tile wear and light spill use the same metres as navigation.
function platform({name,layout,gates}){
  const [w,d]=layout.bounds;
  let seed=12;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  return paint(2048,3072,(c,W,H)=>{
    c.scale(W/(2*w),H/(2*d));c.translate(w,d);
    function rect(color,x,z,s,t){c.fillStyle=color;c.fillRect(x-s/2,z-t/2,s,t);}
    rect('#172432',0,0,2*w,2*d);
    for(let x=-w;x<w;x++)for(let z=-d;z<d;z++){
      rect('#304556',x+.5,z+.5,.985,.985);
      rect('rgba(211,211,234,'+random()*.075+')',x+.5,z+.5,.985,.985);
    }
    for(const k of sides){
      const x=k*tracks.x;
      rect('#131c28',x,0,2*tracks.half,48);
      for(let z=-d;z<d;z+=.62){
        rect('#2a343e',x,z,2.54,.23);
        for(const a of sides)rect('#5a646b',x+a*.8,z,.36,.13);
      }
      for(const a of sides){
        rect('#86939a',x+a*.8,0,.123,48);rect('#34404c',x+a*.8+.05,0,.044,48);
        rect('#e3b452',x+a*1.61,0,.215,48);
        for(let j=-d;j<d;j+=.21)rect('#3d260ca0',x+a*1.61,j,.17,.036);
        rect('#dee1bd',x+a*1.87,0,.047,48);
      }
      rect('#54c6bf88',k*2.15,0,.08,48);
      for(let j=-23;j<24;j+=1.4)rect('#c9e5d982',k*2,j,.055,.68);
      for(const z of [-13,0,13]){
        c.save();c.translate(0,z);c.scale(1,k);
        rect('#bcddd78a',0,1.3,.28,.96);
        for(const a of sides){c.save();c.translate(a*.25,1.56);c.rotate(a*.76);rect('#bcddd78a',0,0,.21,.83);c.restore();}
        c.restore();
      }
    }
    c.fillStyle='#e1fff392';c.textAlign='center';c.font='900 1.1px sans-serif';
    for(const z of [-13,0,13])c.fillText(name,0,z+.38,3.54);
    c.globalCompositeOperation='lighter';
    function spill(x,z,s,t,color){
      c.save();c.translate(x,z);c.scale(s,t);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(1,'#00000000');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const z of [-20,-10,0,10,20]){
      spill(0,z,6,8,'#68ddd646');
      for(const k of sides)spill(10*k,z,5,5,'#fd8d402d');
    }
    for(const [x,z] of gates)spill(x,z,5,6,'#f738208e');
    for(const k of sides)for(const j of sides)spill(13*k,4*j,5,4,'#de46234b');
    c.globalCompositeOperation='source-over';
    for(let i=0;i<45000;i++){
      rect(i%2?'#06131b3a':'#d2faff16',random()*2*w-w,random()*2*d-d,.02+random()*.13,.025);
    }
    for(const [x,z,s,t] of layout.walls){
      c.shadowColor='#030916';c.shadowBlur=50;
      rect('#101923',x,z,s,t);rect('#101923',x,z,s,t);c.shadowBlur=0;
      rect('#080f1d88',x,z,s+.12,t+.12);
    }
  });
}

function electrify(scene){
  const canvas=paint(128,512,(c,w,h)=>{
    c.fillStyle='#ffffff31';c.fillRect(0,0,w,h);
    c.fillStyle='white';
    for(const x of [1,27,99,123])c.fillRect(x,0,4,h);
    for(let y=0;y<h;y+=32){
      c.fillRect(5,y,9,14);c.fillRect(114,y,9,14);
      c.beginPath();c.moveTo(67,y);c.lineTo(53,y+18);c.lineTo(63,y+18);
      c.lineTo(59,y+30);c.lineTo(75,y+12);c.lineTo(64,y+12);c.fill();
    }
  });
  canvas.wrapT=T.RepeatWrapping;canvas.repeat.y=6;
  const m=new T.Mesh(new T.PlaneGeometry(tracks.half*2,tracks.length*2),
    new T.MeshBasicMaterial({map:canvas,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  m.rotation.x=-Math.PI/2;m.position.y=.019;m.visible=false;scene.add(m);
  const segments=168,positions=new T.BufferAttribute(new Float32Array(segments*3),3);
  const bolts=new T.Line(new T.BufferGeometry().setAttribute('position',positions),
    new T.LineBasicMaterial({color:0xcbffff,transparent:true,depthWrite:false}));
  bolts.frustumCulled=false;scene.add(bolts);
  return r=>{
    m.visible=!!r;bolts.visible=!!r?.live;
    if(!r)return;
    m.position.x=r.x;m.material.color.set(r.live?0x3cffff:0xff9b08);
    m.material.opacity=r.live?.97:.62+.36*Math.sin(r.age*15);
    if(r.live)for(let i=0;i<segments;i++){
      positions.setXYZ(i,r.x+Math.sin(i*7.4+Math.floor(r.age*26)*.9)*.98,
        .08+.23*Math.abs(Math.sin(i*13.1+r.age*30)),(i/(segments-1)*2-1)*tracks.length);
    }
    positions.needsUpdate=true;
  };
}

export function station(scene,stage){
  const {box,light,sign,finish}=scenery(scene),lamps=[];
  scene.background=new T.Color(0x0e2029);scene.fog=new T.FogExp2(0x102536,.016);
  const fill=new T.DirectionalLight(0xbbfaff,1.44);fill.position.set(-4,10,5);
  const back=new T.DirectionalLight(0xffd1a5,1.23);back.position.set(4,3,-6);
  scene.add(fill,back,new T.HemisphereLight(0xb3dcff,0x647483,1.27));
  const floor=new T.Mesh(new T.PlaneGeometry(32,48),new T.MeshBasicMaterial({map:platform(stage)}));
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  const glow=(x,y,z,w,h,d,color)=>box(x,y,z,w,h,d,color,0,0,true);
  const roof=stage.layout.roof;
  box(0,(roof[4]+roof[5])/2,0,32,roof[4]-roof[5],48,rubber);
  // Ribbed ceiling, cable conduits and recessed luminaires.
  for(let z=-23.5;z<24;z+=1)box(0,6.29,z,32,.19,.085,steel);
  for(const k of sides){
    for(const x of [3.7,4,4.3,7.5,12.6])box(x*k,6.06,0,.14,.14,48,x<5?enamel:steel);
    for(const x of [1.9,6.7,10.35]){
      box(x*k,6.02,0,.52,.25,48,steel);
      for(let z=-22.5;z<24;z+=3){
        glow(x*k,5.88,z,.26,.05,2.53,x<9?strip:0xffcc88);
      }
    }
    box(0,3.2,24.15*k,32,6.4,.3,0x445569);
    box(16.15*k,3.2,0,.3,6.4,48,0x344457);
    for(const y of [.34,2.5,4.65]){
      box(0,y,24*k,32,.45,.09,y===2.5?enamel:steel);
      box(16*k,y,0,.09,.45,48,y===2.5?enamel:steel);
    }
    for(let n=-15;n<16;n+=1.5)box(n,3.18,24*k,.045,6.3,.08,steel);
    for(let n=-23;n<24;n+=1.5)box(16*k,3.18,n,.08,6.3,.045,steel);
    for(const j of sides){
      sign(j*7.2,3.25,23.9*k,k>0?Math.PI:0,4,1,stage.name,'#064544','#fefed8');
      box(j*7.2,4.02,23.86*k,4.5,.16,.4,steel);glow(j*7.2,3.93,23.72*k,4,.06,.15,strip);
    }
  }
  // Four stopped metro cars sit against the outer wall of the station.
  function train(x,z,w,d,h){
    const dir=-Math.sign(x),side=x+dir*w/2;
    box(x,.26,z,w-.35,.52,d,rubber);
    box(x,1.88,z,w,2.76,d,cream);
    box(x,3.35,z,w-.33,.18,d-.28,silver);
    box(x,1.01,z,w+.025,.62,d+.025,enamel);
    box(x,1.42,z,w+.035,.08,d+.03,amber);
    box(side,2.13,z,.07,1.13,d,rubber);
    for(let i=0;i<8;i++){
      const at=z-5.95+i*1.7;
      if(i===2||i===5){
        box(side,1.74,at,.095,2.26,1.66,steel);
        for(const k of sides){
          box(side+.06*dir,1.75,at+k*.39,.07,2.2,.74,silver);
          box(side+.1*dir,2.15,at+k*.39,.07,.87,.57,rubber);
          glow(side+.14*dir,2.15,at+k*.39,.04,.77,.48,0x376577);
        }
      }else{
        glow(side+.04*dir,2.12,at,.03,.88,1.46,i%3?0x325367:0xe2984b);
        box(side+.07*dir,2.12,at,.04,.9,.048,steel);
        box(side+.08*dir,2.4,at,.05,.05,1.48,steel);
      }
    }
    for(const k of sides){
      const t=z+k*d/2;
      box(x,2.12,t,w-.16,1.36,.12,rubber);
      for(const j of sides){
        box(x+j*.73,2.09,t+.07*k,1.32,.93,.06,0x294653);
        glow(x+j*1.12,1.12,t+.07*k,.3,.15,.11,signal);
        lamps.push(light(x+j*1.12,1.12,t+.13*k,signal,1.75));
      }
      sign(x,2.97,t+.09*k,k===1?0:Math.PI,1.72,.39,stages[0].name,'#0c1820','#ffac3c');
      box(x,.54,t,w-.28,.21,.26,steel);
    }
  }
  for(const [x,z,w,d,h,type] of stage.layout.walls){
    if(type==='train'){train(x,z,w,d,h);continue;}
    if(type==='pillar'){
      box(x,h/2,z,w,h,d,ceramic);
      for(let y=.25;y<6.1;y+=.33)box(x,y,z,w+.008,.014,d+.008,0x53646e);
      box(x,.3,z,w+.06,.6,d+.06,steel);
      box(x,2.72,z,w+.03,1.26,d+.03,enamel);
      box(x,2.01,z,w+.035,.1,d+.035,amber);
      box(x,5.52,z,w+.32,.73,d+.32,steel);
      box(x,5.9,z,w+.38,.1,d+.38,silver);
      for(const j of sides){
        sign(x,2.75,z+j*.805,j===1?0:Math.PI,1.3,.4,stage.name,'#003d43','#f6ffef');
        sign(x+j*.805,2.75,z,j*Math.PI/2,1.3,.4,stage.name,'#003d43','#f6ffef');
        glow(x+j*.65,2.78,z+.809,.05,1.14,.014,strip);
      }
    }else if(type==='kiosk'){
      box(x,h/2,z,w,h,d,steel);
      box(x,.61,z,w+.02,1.12,d+.02,0x428486);
      box(x,1.7,z,w+.03,1.06,d+.03,0x122536);
      box(x,1.16,z,w+.12,.09,d+.12,silver);
      for(const k of sides){
        sign(x,2.42,z+k*(d/2+.04),k===1?0:Math.PI,2.5,.48,'VÉ TÀU   /   TICKETS','#f3ad46','#101c28');
        glow(x,2.19,z+k*(d/2+.06),w,.052,.09,0xffda8c);
        for(let u=-1.4;u<=1.4;u+=.45)box(x+u,1.7,z+k*d/2,.036,1.04,.09,steel);
        for(const j of sides)box(x+j*w/2,1.33,z+k*d/2,.12,h,.12,silver);
      }
    }else{
      box(x,h/2,z,w,h,d,steel);
      const n=Math.round(w/.8);
      for(const k of sides)for(let i=0;i<n;i++){
        const u=x-w/2+(i+.5)*w/n;
        box(u,h/2,z+k*d/2,w/n-.06,h-.17,.05,0x436376);
        for(let j=0;j<3;j++)box(u,h-.28-j*.064,z+k*(d/2+.03),w/n*.62,.035,.02,rubber);
        box(u-.19,.96,z+k*(d/2+.04),.085,.26,.05,silver);
        glow(u+.18,1.56,z+k*(d/2+.04),.075,.03,.02,k===1?amber:strip);
      }
      for(const k of sides)sign(x+k*(w/2+.017),1.4,z,k*Math.PI/2,1.09,.36,'BAGGAGE','#073b4a','#ffce69');
    }
  }
  // Hanging directional boards and double-sided line markers.
  for(const z of [-15,-5,5,15]){
    box(0,5.65,z,32,.36,.54,steel);
    for(const k of sides){
      box(k*2.14,5.08,z,.071,1.14,.071,silver);
      box(k*5.08,4.98,z,.24,2.4,.23,steel,0,k*-.67);
    }
    box(0,4.15,z,5.42,1.04,.25,rubber);
    for(const k of sides){
      sign(-k*1.91,4.15,z+.14*k,k===1?0:Math.PI,1.24,.81,'02','#f6b636','#081624');
      sign(k*.7,4.15,z+.14*k,k===1?0:Math.PI,3.74,.81,k===1?'↑  LỐI RA  /  EXIT':'↓  '+stages[0].name,'#051921','#ecf9fa');
    }
    glow(0,3.63,z,5.04,.045,.28,strip);
  }
  for(const [i,[x,z]] of stage.gates.entries()){
    const side=Math.abs(x)>14,a=side?-Math.sign(x)*Math.PI/2:z>0?Math.PI:0;
    const s=Math.sin(a),c=Math.cos(a),bx=x-s,bz=z-c;
    const frame=(u,y,v,w,h,d,color,lit=false)=>box(bx+c*u+s*v,y,bz-s*u+c*v,w,h,d,color,a,0,lit);
    frame(0,1.82,.091,4.6,3.64,.05,0x030a0e);
    for(const k of sides){
      frame(2.35*k,1.8,.16,.3,3.6,.34,steel);
      frame(2.16*k,1.8,.21,.066,3.6,.12,signal,true);
      for(let j=0;j<4;j++)frame(2.36*k,.24+j*.36,.34,.22,.17,.03,amber);
    }
    frame(0,3.65,.15,5.1,.34,.4,steel);frame(0,3.53,.38,4.5,.11,.08,signal,true);
    sign(bx+.36*s,4.12,bz+.36*c,a,2.75,.65,'CỬA   0'+(i+1),'#b63523','#fff3df');
    lamps.push(light(bx+.45*s,3.48,bz+.45*c,signal,5.4));
  }
  finish();
  const pulse=electrify(scene);
  return (t,r)=>{
    pulse(r);lamps.forEach((l,i)=>l.material.opacity=.76+.22*Math.sin(t*4+i));
  };
}
