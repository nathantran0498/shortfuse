import * as T from '../../vendor/three.module.min.js';
import {paint} from './breach-geometry.js';
import {breachTiming} from '../modes/campaign/echo-breach.js';

const aqua='#74f7e8',amber='#ffad57',ink='#0b2031',white='#e4f4ff',muted='#8aafc4';
const panels={
  post:['02','SECURITY'], reader:['01','ACCESS'], A:['A','OPTICS'],B:['B','RELAY'],
  shutter:['03','SHUTTERS'], tunnel:['04','TRANSIT']
};
function screen(c,id,value){
  const accent=id==='line'||id==='A'||id==='reader'?amber:aqua;
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const text=(str,x,y,size,color=white,limit=720,weight=800)=>{
    c.font=weight+' '+size+'px Be, sans-serif';c.fillStyle=color;c.fillText(str,x,y,limit);
  };
  const line=(points,color,width=2)=>{
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  };
  const ring=(x,y,r,color,width=2,start=0,end=2*Math.PI)=>{
    c.beginPath();c.arc(x,y,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  const grad=c.createLinearGradient(0,0,740,430);
  grad.addColorStop(0,'#17364b');grad.addColorStop(.59,'#081a28');grad.addColorStop(1,'#0a2332');
  box(0,0,768,432,grad);
  for(let x=0;x<768;x+=24)box(x,0,1,432,'#719cc222');
  for(let y=0;y<432;y+=24)box(0,y,768,1,'#719cc222');
  box(0,0,768,59,ink);box(0,57,768,2,'#386283');
  box(24,20,7,21,accent);
  text('H E L I O S',44,40,24,white);text('/   '+(panels[id]?.[1]||{line:'NORTH LINE',radar:'SURVEILLANCE',link:'CONTROL',signal:'SIGNAL'}[id]),218,40,23,accent);
  for(let k=0;k<6;k++)box(660+k*14,38-k*3,9,4+3*k,k===5?muted:accent);
  if(id==='radar'){
    const x=226,y=247;
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30;line([154,i%5?148:140].map(r=>[x+Math.sin(a)*r,y+Math.cos(a)*r]),muted,2);
    }
    for(const r of [43,93,138])ring(x,y,r,'#419aab');
    line([[x,98],[x,396]],'#367e90');line([[77,y],[375,y]],'#367e90');
    for(let i=0;i<34;i++)ring(x,y,4*i,'#65fff32a',4,-1.15,.12);
    line([[x,y],[x+137,y+16]],aqua,3);
    for(const [dx,dy] of [[28,-63],[85,-38],[-91,47],[104,31]]){
      ring(x+dx,y+dy,9,amber,3);box(x+dx-3,y+dy-3,6,6,white);
    }
    text('SECTOR  07',431,125,39);
    for(const [i,name] of ['GATE','RELAY','CONTROL','TRANSIT'].entries()){
      const h=185+53*i;
      text('0'+(i+1),432,h,19,muted);text(name,493,h,22,white);box(430,h+12,275,2,'#335667');
      box(689,h-16,12,12,i===3?amber:aqua);
    }
  }else if(id==='line'){
    text('TRANSIT',37,147,61);text('FREIGHT   /   04',484,143,26,amber);
    line([[0,286],[193,286],[304,175],[548,175],[664,291],[768,291]],'#425566',6);
    line([[0,232],[296,232],[400,336],[635,336],[768,203]],amber,9);
    for(const [x,y] of [[88,232],[296,232],[511,336],[635,336]]){
      ring(x,y,16,amber,6);ring(x,y,8,ink,13);ring(x,y,3,white,6);
    }
    text('DEPOT',43,290,21,muted);text('LIFT',271,201,22);text('SECTOR  04',436,389,21,muted);
    text('NORTH',597,284,20);
  }else if(id==='signal'){
    text('RF   /   LINK',28,117,31);
    for(let j=0;j<4;j++){
      const data=[];
      for(let i=0;i<340;i++)data.push([38+i*2,176+j*59+6*Math.sin(i*.13)+Math.cos(i*2.7)*Math.pow(Math.sin(i*.029+j),12)*26]);
      line(data,j===1?amber:aqua,2);
    }
    text('RX   01   /   04',514,117,22,muted);
  }else if(id==='link'){
    const [time,source]=value.split('|'),on=Number(time)>=0;
    const contact={camera:'CAM 07',patrol:'TUẦN TRA',wasp:'WASP'}[source]||'KHÔNG NHẬN DIỆN';
    const pct=on?Math.min(100,Math.floor(100*Number(time)/breachTiming.download)):0;
    const state=!on?'MÁY TRẠM   /   03':pct===100?'MẪU HÀNH VI   /   ĐANG GHI':time>=30?'HELIOS    →    TRANSIT   /   04':
      time>=15?'DẤU VẾT    /    '+contact:'ĐANG TRÍCH XUẤT NHẬT KÝ';
    text('ECHO',29,224,116);text(state,38,303,33,pct===100?amber:aqua,682);
    ring(607,182,74,'#305068',10);
    if(pct)ring(607,182,74,aqua,10,-Math.PI/2,(pct/50-.5)*Math.PI);
    text(pct+'%',562,197,37,white,94);
    for(let i=0;i<50;i++)box(36+14*i,351,10,31,i*2<pct?aqua:'#315165');
  }else{
    const [code,name]=panels[id],ok=value==='ok';
    const color=ok?aqua:amber;
    text(code,28,295,225,white,303);
    text(name,364,175,58,white,375);box(365,198,360,3,muted);
    const label=id==='shutter'?value:id==='reader'&&value==='ready'?'SCAN ID':ok?
      (id==='A'||id==='B'?'OFFLINE':'GRANTED'):(id==='A'||id==='B'?'ACTIVE':'LOCKED');
    text(label,364,280,48,color,360);
    box(28,350,710,40,color);
    for(let i=0;i<20;i++)line([[535+i*11,350],[518+i*11,390]],ink,6);
  }
  for(let i=0;i<432;i+=5)box(0,i,768,1,'#09193222');
}

// A given display uploads only when its mission state changes. In particular
// the download counter refreshes at most once a second while the link is up.
export function displays(mats,art){
  const active=new Map();
  function place(id,x,y,z,w,h,tilt=0){
    const key='LCD '+id;
    if(!mats[key]){
      const map=paint(768,432,()=>{});
      mats[key]=new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false});
      mats[key].name='HELIOS / '+id;
      active.set(id,{map,context:map.image.getContext('2d')});
    }
    art.decal(x,y,z,w,h,0xffffff,key,0,tilt);
  }
  function update(s){
    const shutter=s.shift>0?'MOVING':s.west===undefined?'STANDBY':s.west?'WEST LOCK':'EAST LOCK';
    const value={link:(s.link?Math.floor(s.download??breachTiming.download):-1)+'|'+(s.source||''),
      shutter,reader:s.scanning?'ready':s.cleared?'ok':'locked',post:s.side?'ok':'locked',
      A:s.A?'ok':'active',B:s.B?'ok':'active',tunnel:s.tunnel?'ok':'locked'};
    for(const [id,d] of active){
      const v=value[id]||'';
      if(v===d.value)continue;
      d.value=v;screen(d.context,id,v);d.map.needsUpdate=true;
    }
  }
  return {place,update};
}
