import {nestGlyphs,nestSigns,nestTask} from './hivemind-hud.js';
import {gardenGlyphs,gardenSigns,gardenTask} from './greenhouse-hud.js';
import {stationGlyphs,stationSigns,stationTask} from './station-hud.js';
import {fuelTimeText} from './dock-layout.js';
import {Vector3} from '../../../vendor/three.module.min.js';
import {distance} from '../../maps/arena.js';

// The same pictogram follows the active job from the sidebar to the world.
const strokes={
  ...nestGlyphs,...stationGlyphs,...gardenGlyphs,
  radio:'M5 10h14v11H5zM8 10V2m0 12h8m-8 3h4M13 4q4 1 4 4m-3-7q6 1 7 7',
  fuel:'M4 8l6-5h7l3 5v13H4zM9 8h11M4 4l2-2 2 2m0 8 8 6m0-6-8 6',
  generator:'M4 5h16l2 3v10H2V8zM5 18v2m14-2v2M13 8l-3 4h4l-3 4M5 9h2m-2 3h2m10-3h2m-2 3h2',
  pin:'M4 10h16v11H4zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  winch:'M3 21h9M6 21V6l4-4v19M3 7h18l-11-5m7 5v6c0 2 3 1 3 4a3 3 0 1 1-6 0M6 16l4-4',
  beacon:'M7 21h10l-2-10H9zM8 11V6l4-3 4 3v5zM2 6l3 1M2 11l3-1m14-3 3-1m-3 4 3 1M8 16h8',
  defend:'M12 2l9 4v5c0 5-4 9-9 11C7 20 3 16 3 11V6zM8 12l3 3 5-6',
  repair:'M21 6a6 6 0 0 1-7.6 7.6L6 21a2.2 2.2 0 0 1-3-3l7.4-7.4A6 6 0 0 1 18 3l-4 4 3 3z',
  boat:'M2 12l10-3 10 3-4 6-6 2-6-2zM6 11V6h12v5M12 6V2m0 9v7',
  clear:'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0M11 12h2',
};
const icons=Object.fromEntries(Object.entries(strokes).map(([kind,path])=>[kind,
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>']));
const locations=['Phòng điều hành','Khu kỹ thuật','Bãi cẩu hàng','Cầu tàu'];
const glyph={fuelA:'fuel',fuelB:'fuel',tankA:'generator',tankB:'generator',pinA:'pin',pinB:'pin'};
const two=n=>String(n).padStart(2,'0');
const time=n=>two(Math.floor(n/60))+':'+two(n%60);
const meters=n=>Math.ceil(n)+' m';
const html=(el,value)=>{
  if(el._last===value)return;
  el._last=value;el.innerHTML=value;
};

export function dockTask(s){
  const d=s.dock;
  if(d.wave===1&&d.done)return {icon:'generator',title:'Đã khôi phục nguồn điện',hint:'Cả hai bình đã đầy',count:d.delivered};
  if(d.done||d.arrived&&s.remaining)return {icon:'clear',title:'Dọn sạch bầy còn lại',hint:'Còn '+s.remaining+' zombie'};
  if(d.wave===0)return {icon:'radio',title:'Gửi tín hiệu SOS',hint:'Dùng bộ đàm trong phòng trực'};
  if(d.wave===1){
    const mine=d.cans.find(c=>c.worker===s.me),carry=d.carried;
    const ally=d.cans.find(c=>c.owner&&c.owner!==s.me||c.worker&&c.worker!==s.me);
    const title=carry?'Mang can '+carry.id.at(-1)+' về máy phát':mine?'Nạp bình '+mine.id.at(-1):
      d.delivered&&ally?'Yểm trợ '+(ally.owner||ally.worker).hero:'Tìm can nhiên liệu';
    const hint=d.squad.clearing&&!mine?.filling?d.squad.porter.hero+' đang dọn đường':mine?mine.filling?'Đang nạp':'Đã dừng · Giữ phím để nạp tiếp':
      ally?.filling?ally.filling.hero+' đang nạp bình '+ally.id.at(-1):
      ally?.owner?ally.owner.hero+' đang mang can '+ally.id.at(-1):
      ally?.connected?'Bình '+ally.id.at(-1)+' đang tạm dừng':'Mỗi bình cần '+fuelTimeText+' để nạp đầy';
    return {icon:'fuel',title,hint,count:d.delivered,drop:!!carry,fuel:d.cans};
  }
  if(d.defending){
    const {hp,maxHP}=d.device;
    const {mechanic,progress}=d.squad;
    const paused=!hp;
    const name=d.wave===2?'tủ điều khiển':'đèn hiệu';
    return {icon:hp?'defend':'repair',title:(hp?'Bảo vệ ':'Sửa ')+name,hp,maxHP,
      seconds:Math.ceil(d.duration-d.elapsed),danger:hp<maxHP/3,
      paused,hint:mechanic?mechanic.hero+(progress?' đang sửa · '+Math.floor(progress*100/d.squad.repairSeconds)+'%':' phụ trách sửa chữa'):
        paused?(s.remaining?'Dọn nhóm hiện tại · Sửa để tiếp tục':'Tạm ngừng tiếp viện'):null};
  }
  if(d.wave===2){
    return d.pins.size?{icon:'pin',title:'Tháo chốt container',hint:'Mở khóa hai đầu kiện hàng',count:2-d.pins.size}:
      {icon:'winch',title:'Bật cần cẩu',hint:'Dùng tủ điều khiển để nâng hàng'};
  }
  if(!d.active)return {icon:'beacon',title:'Bật đèn hiệu',hint:'Dẫn thuyền cứu hộ vào bến'};
  return {icon:'boat',title:'Lên thuyền cứu hộ',hint:'Tập kết ở cuối cầu tàu'};
}

const percent=c=>Math.min(100,Math.floor(c.filled*100/c.port.seconds+1e-7));
function fuelGauges(cans){
  return '<div class="dockFuel">'+cans.map(c=>{
    const pct=percent(c);
    return '<div class="'+(c.delivered?'full':c.filling?'running':'')+'"><span>'+c.id.at(-1)+'</span><strong>'+pct+
      '%</strong><i style="width:'+pct+'%"></i></div>';
  }).join('')+'</div>';
}

function summary(panel,s,key){
  const task=s.assignment?.task??(s.nest?nestTask(s,key):s.garden?gardenTask(s):s.station?stationTask(s):dockTask(s)),wave=s.wave;
  const area=s.assignment?.area??(s.nest?nestSigns:s.garden?gardenSigns:s.station?stationSigns:locations)[wave];
  const {icon,title,hint,count,hp,maxHP,seconds,drop,danger}=task;
  const tone=icon==='uv'?'uv':danger?'danger':icon==='defend'||icon==='boat'||icon==='train'||icon==='drone'?'safe':'goal';
  if(panel.dataset.tone!==tone)panel.dataset.tone=tone;
  const detail=drop?'<kbd>'+key('KeyG')+'</kbd> Thả can nhiên liệu':task.fuel&&s.dock.filling(s.me)?
    'Nhả <kbd>'+key('KeyF')+'</kbd> để chiến đấu':hint;
  const step=count==null?'':'<span class="dockCount">'+count+'<i>/'+(task.total??2)+'</i></span>';
  const info=task.bar!=null?
    '<div class="dockStats"><span>'+task.stat+'</span><strong>'+(seconds==null?Math.floor(task.bar*100)+'%':time(seconds))+'</strong></div>'+
    '<div class="dockHealth"><i style="width:'+task.bar*100+'%"></i></div><div class="dockHint">'+detail+'</div>':hp==null?'<div class="dockHint">'+detail+'</div>':
    '<div class="dockStats"><span>'+hp+' / '+maxHP+' HP</span><strong>'+(task.paused?'Ⅱ ':'')+time(seconds)+'</strong></div>'+
    '<div class="dockHealth"><i style="width:'+hp/maxHP*100+'%"></i></div>'+
    (hint?'<div class="dockHint">'+hint+'</div>':'');
  const gauges=task.switches?fuelGauges(task.switches.map(q=>({port:q,id:q.id,filled:q.held,delivered:q.held>=q.seconds,filling:q.operator}))):
    task.fuel?fuelGauges(task.fuel):task.gauges||'';
  html(panel,'<div class="dockArea"><span>0'+(wave+1)+'</span>'+area+'</div>'+
    '<div class="dockLine">'+icons[icon]+'<strong>'+title+'</strong>'+step+'</div>'+gauges+info);
}

// Work in screen pixels so clipping and merging account for the actual HUD size.
export function locateGoal(camera,eye,q,v,width,height){
  const dx=q.x-eye.x,dz=q.z-eye.z;
  const right=dx*camera.matrixWorld.elements[0]+dz*camera.matrixWorld.elements[2];
  const side=right<0?-1:1;
  const anchor=q.id?.startsWith('fuel')?1.08:q.id?.startsWith('pin')?1.35:1.85;
  v.set(q.x,q.anchor??anchor,q.z).project(camera);
  const x=width*(1+v.x)*.5,y=height*(1-v.y)*.5;
  const pad=Math.min(width*.22,94);
  if(v.z>1||v.z<0||x<pad||x>width-pad){
    return {edge:side,x:side<0?pad*.7:width-pad*.7,y:height*.51};
  }
  // Leave the reticle and the wave banner clear, including on a steep aim.
  const limit=Math.abs(x-width/2)<85?height*.5-24:height*.74;
  return {edge:0,x,y:Math.max(height*.23,Math.min(y-8,limit))};
}

function drawPins(pins,goals,camera,eye,near,v,panel,mergeFuel=true){
  let first;
  const width=window.innerWidth,height=window.innerHeight;
  for(let i=0;i<pins.children.length;i++){
    const el=pins.children[i],q=goals[i];
    if(!q||near===q){el.toggleAttribute('hidden',true);continue;}
    const kind=q.icon||glyph[q.id]||q.id||'defend';
    const pos=locateGoal(camera,eye,q,v,width,height);
    const padding=mergeFuel?78:Math.min(141,64+(q.label?.length||0)*3.7);
    if(panel&&pos.x<panel.right+padding&&pos.y<panel.bottom+62){
      if(pos.edge)pos.y=panel.bottom+24;
      else pos.x=Math.min(width-94,panel.right+padding);
    }
    if(first&&Math.abs(pos.x-first.x)<178&&Math.abs(pos.y-first.y)<54){
      el.toggleAttribute('hidden',true);
      // Two locks viewed along the same aisle share a single waypoint.
      if(!mergeFuel||first.kind==='footprint'||['flower','beam','vent','strand','cleaver','footprint'].includes(kind))continue;
      const name=kind==='bolt'?'Cầu dao ×2':first.kind!==kind?'Nhiên liệu ×2':kind==='pin'?'Chốt ×2':kind==='generator'?'Bình ×2':'Can ×2';
      drawPin(first.node,first,first.kind,name,first.range);
      continue;
    }
    const name=q.id?.startsWith('fuel')?'Can '+q.id.at(-1):q.label||'Bảo vệ';
    first={...pos,node:el,kind,range:meters(distance(q,eye))};
    drawPin(el,pos,kind,name,first.range);
  }
}
function drawPin(el,{x,y,edge},kind,name,range){
  el.toggleAttribute('hidden',false);
  el.style.left=x+'px';el.style.top=y+'px';
  if(el.dataset.edge!==String(edge))el.dataset.edge=edge;
  if(el.dataset.kind!==kind)el.dataset.kind=kind;
  html(el,icons[kind]+(edge?'':'<strong>'+name+'</strong>')+'<span>'+range+'</span>');
}

export function dockGuidance(key,root=document){
  const panel=root.getElementById('dockTask'),pins=root.getElementById('dockPins');
  const prompt=root.getElementById('dockUse'),v=new Vector3();
  // Read after layout, never after writing the HUD in the frame loop.
  let bounds;
  const observer=new ResizeObserver(()=>{
    bounds=panel.hidden?null:panel.getBoundingClientRect();
  });
  observer.observe(panel);
  observer.observe(document.documentElement);
  return (s,camera,eye,help,hide)=>{
    const d=s.assignment??s.nest??s.garden??s.station??s.dock;
    panel.toggleAttribute('hidden',!d||hide||!!s.intermission);
    pins.toggleAttribute('hidden',panel.hidden||!s.me.hp);
    if(pins.hidden)prompt.toggleAttribute('hidden',true);
    if(panel.hidden)return;
    summary(panel,s,key);
    if(pins.hidden)return;
    const near=d.near();
    prompt.toggleAttribute('hidden',!near||!!help);
    if(!prompt.hidden){
      const can=d.cans?.find(c=>c.port===near);
      const elapsed=can?can.filled:near.held??(d.action===near?d.progress:0);
      const label=can&&elapsed>0?'nạp tiếp bình '+can.id.at(-1):near.label[0].toLowerCase()+near.label.slice(1);
      const verb=s.nest?(near.operator&&near.operator!==s.me?near.operator.hero+' đang thao tác':
        (near.operator?'Đang ':'Giữ để ')+(s.nest.wave?'cắt ':'')+label):near.operator===s.me?'Đang đóng cầu dao '+near.id:can?.filling?'Đang nạp bình '+can.id.at(-1):'Giữ để '+label;
      const left=can||s.assignment||s.station||s.nest?Math.ceil((near.seconds-elapsed)*10-1e-8)/10:near.seconds;
      html(prompt,'<kbd>'+key('KeyF')+'</kbd><strong>'+verb+'</strong><span>'+String(left).replace('.',',')+' s</span><i></i>');
      prompt.style.setProperty('--held',Math.min(1,elapsed/near.seconds));
    }
    const goals=d.markers().sort((a,b)=>Number(b.icon==='footprint')-Number(a.icon==='footprint')||distance(eye,a)-distance(eye,b));
    drawPins(pins,goals,camera,eye,near,v,(s.assignment||s.garden||s.nest)&&bounds,!s.assignment);
  };
}
