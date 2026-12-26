import * as T from './vendor/three.module.min.js';
import {duration} from './status-effects.js?v=sonic2';

// A sheet wraps around the body, so back-facing fragments can pass behind
// the silhouette. Textures are created once per world, never per frame.
function texture(width,height,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');
  c.lineJoin=c.lineCap='round';
  draw(c);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function path(c,points,stroke,width,fill) {
  c.beginPath();
  for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  if(fill) {c.closePath();c.fillStyle=fill;c.fill();}
  if(stroke) {c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}

function emblem(kind) {
  const lock=kind==='slow',silence=kind==='suppressed';
  return texture(256,256,c=>{
    c.translate(128,128);
    const color=lock?'#c190ff':silence?'#ff61e8':'#55ffc4';
    const halo=c.createRadialGradient(0,0,28,0,0,124);
    halo.addColorStop(0,color+'ad');halo.addColorStop(1,color+'00');
    c.fillStyle=halo;c.fillRect(-128,-128,256,256);
    c.shadowColor=color;c.shadowBlur=16;
    if(silence) {
      c.beginPath();c.arc(0,0,66,0,Math.PI*2);
      c.fillStyle='#320e45';c.fill();
      c.strokeStyle='#ffc2fa';c.lineWidth=10;c.stroke();
      path(c,[-24,39,1,-42,24,-42,10,-9,36,-9,-13,42,0,7,-27,7],null,0,'#e697ff');
      path(c,[-64,-64,64,64],'#5a1659',27);
      path(c,[-64,-64,64,64],'#fff2ff',12);
    } else if(lock) {
      c.beginPath();c.arc(0,-24,38,Math.PI,Math.PI*2);
      c.strokeStyle='#f9efff';c.lineWidth=16;c.stroke();
      path(c,[-60,-13,-45,-28,45,-28,60,-13,60,49,46,63,-46,63,-60,49],
        '#e9c9ff',9,'#2a0d54');
      c.fillStyle='white';c.beginPath();c.arc(0,9,14,0,Math.PI*2);c.fill();
      path(c,[0,17,0,37],'white',13);
      for(const s of [-1,1]) path(c,[s*104,-19,s*82,7,s*104,33],'#dfaaff',9);
    } else {
      path(c,[-4,-78,-74,-54,-64,20,-29,57,-8,16,-37,7],
        '#acffde',8,'#06352f');
      path(c,[26,-72,74,-54,64,20,7,79,29,2,1,-6],
        '#acffde',8,'#06352f');
      c.shadowColor='#ffb842';
      path(c,[18,-94,-11,-3,14,10,-15,82],'#ffc674',10);
      path(c,[18,-94,-11,-3,14,10,-15,82],'#fffde2',4);
    }
  });
}

function fractures(c) {
  for(let j=0;j<10;j++) {
    c.save();c.translate(j*102.4+51,111+46*Math.sin(j*4));
    c.rotate(.24+.48*Math.cos(j*2));
    c.scale(.7+.3*Math.sin(j*5),.75+.24*Math.cos(j*3));
    const gold=j%4===1;
    c.shadowBlur=12;c.shadowColor=gold?'#ffc135':'#00ffb2';
    path(c,[0,-88,23,-21,-7,65,-18,-6],gold?'#ffe489':'#87ffcd',3,gold?'#eca6378f':'#00b2828f');
    path(c,[0,-88,1,-15,-7,65,-18,-6],null,0,gold?'#fff3b9':'#caffeb');
    path(c,[-18,-6,1,-15,23,-21],'white',3);
    path(c,[-18,58,-12,71,-24,97,-27,79],null,0,'#a3ffda');
    c.restore();
  }
}

function bands(c,kind) {
  const lock=kind==='slow',glitch=kind==='suppressed',sand=kind==='quicksand';
  const color=lock?'#c191ff':glitch?'#ff81ec':sand?'#ffbc60':'#62efff';
  c.shadowColor=color;c.shadowBlur=13;
  for(let x=0;x<1024;x+=128) {
    if(lock) {
      path(c,[x,106,x+32,106,x+49,90,x+98,90,x+113,106,x+128,106,
        x+128,149,x+96,149,x+79,165,x+32,165,x+16,149,x,149],color,5,'#39126cc9');
      path(c,[x+43,122,x+79,122,x+79,138,x+43,138,x+43,122],'#fff6ff',6);
      for(const y of [67,188]) path(c,[x,y,x+88,y],color,5);
    } else if(glitch) {
      for(let j=0;j<6;j++) {
        const y=42+j*32;
        path(c,[x+12*j,y,x+12*j+45+18*Math.cos(x+j),y],j%2?color:'#f7ceff',j%3?5:12);
      }
      path(c,[x+24,159,x+79,94,x+44,94,x+91,46],'#ab66ff',8);
    } else {
      const y=140+50*Math.sin(x*.014);
      path(c,[x,y,x+74,y-26,x+117,y-57],color,7);
      path(c,[x+14,y+26,x+49,y+14],'#fff',4);
      path(c,[x+83,y+8,x+95,y-2,x+84,y+21],color,3,'white');
    }
  }
}

const dimensions={
  weak:[1.19,.38,.93],slow:[.31,.39,.59],suppressed:[.92,.36,.55],
  chill:[.26,.43,.48],quicksand:[.18,.44,.39]
};

export function bodyEffects(world) {
  const textures=new Map(),cache=new WeakMap();
  const cylinder=new T.CylinderGeometry(1,1,1,36,1,true);
  const offset=new T.Vector3(),point=new T.Vector3();
  let time=0;
  function make(kind) {
    const lock=kind==='slow',weak=kind==='weak';
    if(!textures.has(kind)) textures.set(kind,{
      strip:texture(1024,256,c=>weak?fractures(c):bands(c,kind)),
      icon:lock||weak||kind==='suppressed'?emblem(kind):null
    });
    const {strip,icon}=textures.get(kind);
    const wrap=new T.Mesh(cylinder,new T.MeshBasicMaterial({map:strip,side:T.DoubleSide,
      transparent:true,depthWrite:false,toneMapped:false}));
    wrap.name='Status-'+kind;
    world.add(wrap);
    let badge;
    if(icon) {
      badge=new T.Sprite(new T.SpriteMaterial({map:icon,transparent:true,depthWrite:false,toneMapped:false}));
      badge.name=wrap.name+'-symbol';badge.renderOrder=1;
      world.add(badge);
    }
    return {wrap,badge};
  }
  function show(p,kind,life,camera,skills,pov) {
    const [y,r,h]=dimensions[kind];
    const duck=p.duck||0,body=y>.6;
    point.set(p.x,(p.ground||0)+(p.height||0)+y-(body?.33:.055)*duck,p.z);
    // Do not let the outer rim show a hidden enemy around a corner.
    if(skills.blocked(camera.position,point,pov) || skills.covered(camera.position,point)) return;
    offset.subVectors(camera.position,point);
    const d=offset.length();
    if(d<.48) return;
    let layers=cache.get(p);
    if(!layers) cache.set(p,layers={});
    const {wrap,badge}=layers[kind]??=make(kind);
    const age=Math.max(0,(duration[kind]||life)-life);
    const entry=1-T.MathUtils.smoothstep(age,0,.38);
    const alpha=T.MathUtils.smoothstep(life,0,.29);
    const weak=kind==='weak',lock=kind==='slow';
    const pulse=Math.sin(time*4.4);
    const radius=r*(1+.56*entry+.035*pulse);
    wrap.position.copy(point);
    wrap.position.y+=weak?.038*pulse:lock?.69*entry:.01*pulse;
    wrap.scale.set(radius,h*(1-.16*duck),radius);
    wrap.rotation.y=time*(weak?.88:lock?-1.55:kind==='suppressed'?3.3:2.4)+entry;
    wrap.rotation.z=weak?.09*pulse:0;
    wrap.material.opacity=alpha*(weak?.78+entry*.19:.94);
    wrap.visible=true;
    if(badge) {
      badge.position.copy(point).addScaledVector(offset,Math.min(.43,d*.46)/d);
      badge.position.y+=lock?.69*entry:.045;
      badge.scale.setScalar((weak?.34:.32)*(1+.32*entry+.04*pulse));
      badge.material.opacity=alpha;
      badge.visible=true;
    }
  }
  return (roster,pov,camera,dt,skills,buying)=>{
    time+=dt;
    for(const p of roster) {
      const layers=cache.get(p);
      if(layers) for(const kind in layers) {
        layers[kind].wrap.visible=false;
        if(layers[kind].badge) layers[kind].badge.visible=false;
      }
      if(buying || !p.hp || p===pov || p.group?.visible===false || !p.model?.scene.visible) continue;
      const k=p.kit;
      if(k.weak) show(p,'weak',k.weak,camera,skills,pov);
      if(k.suppressed) show(p,'suppressed',k.suppressed,camera,skills,pov);
      if(k.slow) show(p,'slow',k.slow,camera,skills,pov);
      else if(k.chill||k.pressure) show(p,'chill',Math.max(k.chill||0,k.pressure||0),camera,skills,pov);
      else if(k.quicksand) show(p,'quicksand',k.quicksand,camera,skills,pov);
    }
  };
}
