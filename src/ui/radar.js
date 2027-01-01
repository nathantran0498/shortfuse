import {metre} from '../effects/sand.js';
import {limitedSight} from '../effects/remote-effects.js';
import {drawCastRanges} from './skill-radar.js';
import {isZone,zoneState} from '../effects/zones.js';
import {soundMeters,soundRadius} from '../audio/acoustics.js';
import {gates} from '../modes/pvp/rounds.js';

// A step remains visible until the next footfall. A shot lasts a little longer.
// Keep both ranges independently when running and firing at the same time.
export function createNoiseTrail() {
  const until=new Map();
  function emit(kind,now=performance.now()) {
    const end=now+(kind==='step'?390:kind==='jump'?550:kind==='land'?640:820);
    until.set(kind,Math.max(end,until.get(kind)||0));
  }
  function read(now=performance.now()) {
    let kind,expires=0;
    for(const [key,end] of until) {
      if(end<=now) {until.delete(key);continue;}
      if(!kind || soundMeters[key]>soundMeters[kind] ||
         (soundMeters[key]===soundMeters[kind] && end>expires)) {
        kind=key;
        expires=end;
      }
    }
    return kind && {meters:soundMeters[kind],radius:soundRadius(kind),opacity:Math.min(1,(expires-now)/160)};
  }
  return {emit,read,clear:()=>until.clear()};
}

const circle=Math.PI*2;
// Sample a cached noise texture instead of drawing stale contacts under a filter.
function makeInterference(width,height) {
  const tile=document.createElement('canvas'),g=tile.getContext('2d');
  const rows=Math.ceil(128*height/width);
  tile.width=256;tile.height=128+rows;
  const pixels=g.createImageData(tile.width,tile.height);
  let seed=71;
  for(let i=0;i<pixels.data.length;i+=4) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const v=(seed>>>25)*((i&1024) ? .52 : .9);
    pixels.data[i]=8+v*.7;
    pixels.data[i+1]=21+v;
    pixels.data[i+2]=32+v*1.1;
    pixels.data[i+3]=255;
  }
  g.putImageData(pixels,0,0);
  return (ctx,now)=>{
    const frame=Math.floor(now/65);
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(tile,frame*47%128,frame*79%128,128,rows,0,0,width,height);
    const y=frame*9%(height+80)-80;
    ctx.fillStyle='#7ce6ef33';ctx.fillRect(0,y,width,18);
    ctx.fillStyle='#020e1b88';ctx.fillRect(0,y+23,width,5);
    ctx.fillStyle='#8df5ff33';ctx.fillRect(0,y+35,width,2);
    // Crossed-out signal, kept still while the scan line rolls past.
    ctx.translate(width/2,height/2);
    ctx.fillStyle='#091621de';ctx.beginPath();ctx.arc(0,0,58,0,circle);ctx.fill();
    ctx.strokeStyle='#e1f7ff';ctx.lineWidth=6;ctx.lineCap='round';
    for(const r of [12,25,38]) {
      ctx.beginPath();ctx.arc(0,20,r,-2.33,-.81);ctx.stroke();
    }
    ctx.beginPath();ctx.moveTo(-29,-28);ctx.lineTo(29,30);
    ctx.strokeStyle='#091621';ctx.lineWidth=15;ctx.stroke();
    ctx.strokeStyle='#ffa79c';ctx.lineWidth=6;ctx.stroke();
    ctx.restore();
  };
}

export function createRadar(layout) {
  const canvas=document.getElementById('radar'),ctx=canvas.getContext('2d');
  const side=document.getElementById('side'),noise=document.getElementById('noise');
  const trail=createNoiseTrail();
  const [w,h]=layout.bounds;
  const extent=35*metre;
  canvas.width=canvas.height=480;
  const cx=canvas.width/2,cy=canvas.height/2,scale=cx/extent;
  // Cache the entire arena, including lanes farther than 35 m from its origin.
  // Only the circular viewport pans and turns. The world scale stays constant.
  const base=document.createElement('canvas'),map=base.getContext('2d');
  const bx=Math.max(cx,Math.ceil((w+1)*scale)),by=Math.max(cy,Math.ceil((h+1)*scale));
  base.width=bx*2;base.height=by*2;
  map.setTransform(scale,0,0,scale,bx,by);
  function boundary(c) {
    c.beginPath();
    if(layout.outline) {
      for(const [x,z] of layout.outline) c.lineTo(x,z);
      c.closePath();
    } else c.rect(-w,-h,2*w,2*h);
  }
  map.save();
  boundary(map);
  map.clip();
  map.fillStyle='#1c3441';
  map.fillRect(-w,-h,2*w,2*h);

  map.fillStyle='#cbeef321';
  const grid=10*metre;
  for(let i=-Math.floor(w/grid);i<=Math.floor(w/grid);i++) map.fillRect(i*grid,-h,.12,2*h);
  for(let i=-Math.floor(h/grid);i<=Math.floor(h/grid);i++) map.fillRect(-w,i*grid,2*w,.12);
  if(layout.baseLine) for(const side of [1,-1]) {
    map.fillStyle=side>0?'#35cef73b':'#ff88433b';
    map.fillRect(-w,side*layout.baseLine,2*w,side*(h-layout.baseLine));
    map.fillStyle=side>0?'#66e3ff':'#ff985c';
    map.fillRect(-w,side*layout.baseLine-.16,2*w,.32);
  }
  for(const [x,z,width,depth,,kind] of layout.walls) {
    if(kind==='edge') continue;
    map.fillStyle=layout.outline && kind==='perch'?'#bb8c48':'#637e8b';
    map.fillRect(x-width/2,z-depth/2,width,depth);
    map.fillStyle='#a1bac3';
    map.fillRect(x-width/2,z-depth/2,width,.32);
  }

  map.restore();
  map.strokeStyle='#9bbdc3aa';map.lineWidth=.28;
  boundary(map);map.stroke();

  function disk(x,z,r,fill,stroke,width) {
    ctx.beginPath();ctx.arc(x,z,r,0,circle);
    ctx.fillStyle=fill;ctx.fill();
    ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
  }
  let interference,lastEye,lastX,lastZ,lastYaw,lastJammed,lastBuying,lastSite,lastCarrier,lastCount,age=Infinity;
  function invalidate(){age=Infinity;}
  function draw(player,roster,yaw,objective,buying,contacts=[],objects=[],pings=[],blasts=[],seen,preview,dt) {
    const eye=player.remote||player,heading=player.remote?.yaw??yaw,unit=extent/33;
    // Limit idle redraws to 30 Hz. Never delay aim, a new contact, a
    // sound cue or losing vision. Unscheduled draws refresh immediately.
    const jammed=player.hp>0 && limitedSight(player);
    age+=dt??Infinity;
    if(age<1/30-1e-7 && eye===lastEye && player.hp && !preview && eye.x===lastX && eye.z===lastZ &&
       heading===lastYaw && jammed===lastJammed && buying===lastBuying && objective?.site===lastSite &&
       objective?.carrier===lastCarrier && contacts.length===lastCount && !pings.length && !blasts.length)return;
    age=0;lastEye=eye;lastX=eye.x;lastZ=eye.z;lastYaw=heading;lastJammed=jammed;lastBuying=buying;
    lastSite=objective?.site;lastCarrier=objective?.carrier;lastCount=contacts.length;
    // Do not leak a marker beyond the rim just because its icon has width.
    const inRange=p=>(p.x-eye.x)**2+(p.z-eye.z)**2<=extent*extent;
    // World forward is (-sin(yaw), -cos(yaw)). Turn the map by +yaw
    // and undo it locally for text, elevation hints and non-directional icons.
    function upright(x,z,size=unit) {
      ctx.translate(x,z);ctx.rotate(-heading);ctx.scale(size,size);
    }
    const title=layout.targets?'Tập bắn':!objective?(player.team?'Đội đỏ':'Đội xanh'):player.team?'Tấn công':'Phòng thủ';
    if(side.textContent!==title) side.textContent=title;
    canvas.parentElement.classList.toggle('attack',!!player.team);
    if(player.hp===0) trail.clear();
    const pulse=!jammed && trail.read();
    const label=pulse?pulse.meters+' m':'—';
    if(noise.textContent!==label) {
      noise.textContent=label;
      noise.classList.toggle('audible',!!pulse);
    }
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.beginPath();ctx.arc(cx,cy,cx,0,circle);ctx.clip();
    if(jammed) {
      interference??=makeInterference(canvas.width,canvas.height);
      interference(ctx,performance.now());
      ctx.restore();
      return;
    }
    ctx.translate(cx,cy);ctx.rotate(heading);
    ctx.scale(scale,scale);
    ctx.translate(-eye.x,-eye.z);
    ctx.drawImage(base,-bx/scale,-by/scale,2*bx/scale,2*by/scale);
    if(buying) {
      ctx.save();boundary(ctx);ctx.clip();
      ctx.fillStyle=player.team?'#ff9755':'#67f2ff';
      ctx.fillRect(-w,gates[player.team]-.35,w*2,.7);
      ctx.restore();
    }
    if(pulse) {
      ctx.globalAlpha=pulse.opacity;
      disk(player.x,player.z,pulse.radius,'#53ffca1c','#071923a0',1.05*unit);
      ctx.lineWidth=.56*unit;ctx.strokeStyle='#76ffda';ctx.stroke();
      ctx.globalAlpha=1;
    }
    ctx.save();boundary(ctx);ctx.clip();
    drawCastRanges(ctx,player,objects,blasts,unit,buying,seen,preview);
    ctx.restore();
    if(!buying) for(const o of objects) {
      if(!isZone(o)) continue;
      const {artillery,color,fraction,slice}=zoneState(o,player);
      ctx.save();
      boundary(ctx);ctx.clip();
      disk(o.x,o.z,slice,color+'34','#0a101bd0',1.05*unit);
      if(!artillery) ctx.setLineDash([2*unit,unit]);
      ctx.strokeStyle=color;ctx.lineWidth=.65*unit;ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();ctx.arc(o.x,o.z,Math.max(0,slice-.85*unit),-Math.PI/2,circle*fraction-Math.PI/2);
      ctx.lineWidth=.4*unit;ctx.strokeStyle='white';ctx.stroke();
      ctx.translate(o.x,o.z);ctx.scale(unit,unit);
      if(artillery) disk(0,0,1.2,color,'#15182a',.45);
      else {
        ctx.rotate(Math.PI/4);
        ctx.fillStyle=color;ctx.fillRect(-1.45,-1.45,2.9,2.9);
        ctx.strokeStyle='#15182a';ctx.lineWidth=.55;ctx.strokeRect(-1.45,-1.45,2.9,2.9);
      }
      ctx.restore();
    }
    for(const t of layout.sites||[]) if(inRange(t)) {
      ctx.save();
      upright(t.x,t.z,Math.max(1,unit*.84));
      ctx.fillStyle=t.name==='A'?'#ffbf63':'#6cecf1';
      ctx.fillRect(-3,-3,6,6);
      ctx.fillStyle='#082530';ctx.font='800 5px "Be Vietnam", sans-serif';ctx.textAlign='center';
      ctx.fillText(t.name,0,1.8);
      ctx.restore();
    }
    for(const t of layout.targets||[]) if(t.visible && inRange(t.position))
      disk(t.position.x,t.position.z,.68,'#ffbc70','#241610',.22);
    for(const ping of pings) if(ping.team===player.team && inRange(ping)) {
      ctx.save();
      upright(ping.x,ping.z);
      ctx.globalAlpha=Math.min(1,ping.life*5);
      disk(0,0,1.1,'#56ffde','#071923',.5);
      disk(0,0,2+2*(1-ping.life),'transparent','#56ffde',.55);
      const dy=ping.y-(player.ground||0)-(player.height||0);
      if(Math.abs(dy)>1.6) {
        ctx.scale(1,Math.sign(dy));ctx.beginPath();
        ctx.moveTo(-1.6,-4.6);ctx.lineTo(0,-6.2);ctx.lineTo(1.6,-4.6);
        ctx.lineWidth=.8;ctx.stroke();
      }
      ctx.restore();
    }
    // A dead teammate stays at the point of death until spawn resets hp and position.
    for(const p of roster) if(p.team===player.team && !p.hp && p!==player && inRange(p)) {
      ctx.save();
      upright(p.x,p.z);
      ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(-1.6,-1.6);ctx.lineTo(1.6,1.6);
      ctx.moveTo(-1.6,1.6);ctx.lineTo(1.6,-1.6);
      ctx.strokeStyle='#06131e';ctx.lineWidth=1.8;ctx.stroke();
      ctx.strokeStyle='#9ccaff';ctx.lineWidth=.98;ctx.stroke();
      ctx.restore();
    }
    for(const mark of contacts) if(inRange(mark)) {
      ctx.save();
      upright(mark.x,mark.z);
      if(mark.lost) {
        disk(0,0,2.95,'#171e27','#ffcd72',.46);
        ctx.fillStyle='#ffda84';ctx.textAlign='center';
        ctx.font='800 5px "Be Vietnam", sans-serif';
        ctx.fillText('?',0,1.7);
      } else {
        ctx.rotate(Math.PI/4);
        ctx.fillStyle='#ff394f';ctx.fillRect(-1.8,-1.8,3.6,3.6);
        ctx.strokeStyle='#310d1a';ctx.lineWidth=.9;ctx.strokeRect(-1.8,-1.8,3.6,3.6);
        ctx.strokeStyle='#fff3ec';ctx.lineWidth=.4;ctx.strokeRect(-1.8,-1.8,3.6,3.6);
      }
      ctx.restore();
    }
    for(const p of roster) if(p.team===player.team && p.hp && p!==player && inRange(p)) {
      const color='#3695ff';
      ctx.save();
      ctx.translate(p.x,p.z);ctx.rotate(-p.group.rotation.y);ctx.scale(unit,unit);
      ctx.fillStyle=color;
      ctx.beginPath();ctx.moveTo(0,-2.9);ctx.lineTo(-1.26,-1);ctx.lineTo(1.26,-1);ctx.fill();
      disk(0,0,1.65,color,'#cce8ff',.35);
      ctx.restore();
    }
    if(objective && (objective.site || player.team===1)) {
      const p=objective.carrier||objective.position;
      ctx.strokeStyle='#ffb532';ctx.lineWidth=.75;
      if(inRange(p)) ctx.strokeRect(p.x-2,p.z-2,4,4);
    }
    if(player.hp===0) {ctx.restore();return;}
    if(player.remote && inRange(player)) disk(player.x,player.z,1.6*unit,'#fff','#071927',.5*unit);
    upright(eye.x,eye.z);
    const cone=ctx.createLinearGradient(0,0,0,-12);
    cone.addColorStop(0,'#ffffff70');cone.addColorStop(1,'#ffffff00');
    ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,14,-2.18,-.96);ctx.fill();
    ctx.fillStyle='#fff';ctx.strokeStyle='#071927';ctx.lineWidth=.55;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(0,-3.4);ctx.lineTo(2.4,2.4);ctx.lineTo(0,1.5);ctx.lineTo(-2.4,2.4);
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
  }
  return {draw,
    emit(kind,now){invalidate();trail.emit(kind,now);},
    clear(){invalidate();trail.clear();}
  };
}
