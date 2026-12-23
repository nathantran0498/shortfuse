import * as T from './vendor/three.module.min.js';
import {beams,hitsAgent} from './beams.js?v=scoutLaser1';

// Use the same flat-ended volume for warning and damage, even behind cover.
export function laserThreat(objects,pov) {
  if(!pov?.hp) return null;
  let urgent=null;
  for(const o of objects) {
    if(o.kind!=='laser' || o.owner.team===pov.team || !o.owner.hp || o.age>=beams.laser.delay) continue;
    if((!urgent || o.age>urgent.age) && hitsAgent(o,pov)) urgent=o;
  }
  return urgent;
}

export function laserWarning(hud) {
  const el=document.createElement('div');
  el.id='laserWarning';el.hidden=true;
  el.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 2 1 21h22Z"/><path d="M12 9v5m0 3v1"/></svg>LASER<i></i>';
  hud.append(el);
  return (objects,pov)=>{
    const source=laserThreat(objects,pov);
    el.hidden=!source;
    if(!source) return;
    const t=source.age/beams.laser.delay;
    el.style.setProperty('--charge',t);
    el.style.setProperty('--pulse',.78+.22*Math.cos(2*Math.PI*(3*t+3*t*t)));
  };
}

const cylinder=new T.CylinderGeometry(1,1,1,18);
const hoop=new T.TorusGeometry(1,.014,6,48);
const frame=new T.EdgesGeometry(new T.BoxGeometry());
const axis=new T.Vector3(0,1,0);
const palettes=new Map();
function finish(color,opacity,line=false) {
  const key=[color,opacity,line].join('/');
  if(!palettes.has(key)) {
    const material=line?T.LineBasicMaterial:T.MeshBasicMaterial;
    palettes.set(key,new material({color,transparent:true,opacity,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false}));
  }
  return palettes.get(key);
}

// Geometry is shared across casts. The outer rails mark the exact bounds;
// only the interior light converges toward the muzzle.
export function laserEffect(o,discharge=false) {
  const root=new T.Group(),r=o.radius,len=o.length;
  root.position.copy(o.start);root.rotation.set(o.pitch,o.yaw,0,'YXZ');
  const rails=new T.LineSegments(frame,finish(0xff7638,discharge?.74:.38,true));
  rails.scale.set(r*2,r*2,len);rails.position.z=-len/2;
  root.add(rails);
  const track=new T.Group();
  root.add(track);
  const tubes=[[0xfff6d5,1],[0xff8b2b,.55],[0xff3824,.19],[0xff4c15,.075]].map(([color,a])=>{
    const part=new T.Mesh(cylinder,finish(color,a));
    track.add(part);return part;
  });
  const waves=Array.from({length:5},(_,i)=>{
    const ring=new T.Mesh(hoop,finish(i%2?0xff6c27:0xffc454,discharge?.82:.68));
    root.add(ring);return ring;
  });
  const streaks=Array.from({length:24},(_,i)=>{
    const m=new T.Mesh(cylinder,finish(i%3?0xff8829:0xfff6b8,.88));
    track.add(m);return m;
  });
  const origin=new T.Vector3(),end=new T.Vector3(0,0,-len),dir=new T.Vector3();
  const emitter=o.owner?.model?.scene?.getObjectByName('Gadget_X');
  root.userData.animate=(dt,pov,elapsed=0)=>{
    const t=discharge?Math.min(1,elapsed/.46):Math.min(1,o.age/beams.laser.delay);
    const fade=discharge?(1-t)**2:1;
    if(!discharge || elapsed<.12) {
      if(pov===o.owner && !pov.remote) {
        // Correct for the separate 60° viewmodel and 68° world lenses.
        const f=Math.tan(34*Math.PI/180)/Math.tan(Math.PI/6);
        origin.set(.184*f,-(.133+.012*t)*f,-.985);
      } else if(emitter?.parent.visible && emitter.parent.parent?.visible) {
        origin.set(0,.065,-.407);
        root.worldToLocal(emitter.localToWorld(origin));
      } else origin.set(.08,-.29,-.73);
    }
    dir.subVectors(end,origin);
    const distance=dir.length();
    track.position.copy(origin);track.quaternion.setFromUnitVectors(axis,dir.normalize());
    const pulse=.5+.5*Math.sin((3*t+3*t*t)*Math.PI*2);
    const radius=discharge?r*.24*fade:.008+.021*t*t+.006*pulse;
    for(const [i,m] of tubes.entries()) {
      const width=radius*[1,1.65,2.62,4][i];
      m.scale.set(width,distance,width);m.position.y=distance/2;
    }
    for(const [i,m] of waves.entries()) {
      const u=i===0?1:(i*.25+(discharge?t*1.5:t*.6+t*t*.75))%1;
      m.position.z=-len*u;
      m.scale.setScalar(r*fade*(i===0?.98:discharge?.93:.32+.55*u));
    }
    for(const [i,m] of streaks.entries()) {
      const u=(i*.618034+t*(discharge?1.1:.45+t*.65))%1;
      const a=i*2.4+t*(i%2?4:-4),size=.004+.009*(discharge?fade:t);
      const orbit=r*(.15+.54*u)*(discharge?1:.68+.18*pulse);
      const h=Math.min(.17+.72*(i%5)/5,2*distance*Math.min(u,1-u));
      m.position.set(Math.sin(a)*orbit,u*distance,Math.cos(a)*orbit);
      m.scale.set(size*fade,h,size*fade);
    }
  };
  root.userData.animate(0,null);
  return root;
}
