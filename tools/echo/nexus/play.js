import {comm} from '../../../src/modes/campaign/echo-kit.js';
import {launch} from '../breach/play-app.js';
import {nexusBattle,chapters} from '../../../src/modes/campaign/echo-nexus.js';
import {buildNexus} from '../../../src/maps/nexus.js';
import {d,diff,towards,raised} from '../../../src/modes/campaign/breach-path.js';
import {scene} from './play-scene.js';

const levels=['Thường','Khó','Ác Mộng'];
let level=0;
function settings(){
  return '<div class="actions">'+levels.map((l,i)=>'<button data-level="'+i+'" aria-pressed="'+(i===level)+'" class="'+(i===level?'main':'')+'">'+l+'</button>').join('')+'</div>';
}
function task(g){
  const {time:t,s,boss:b}=g;
  if(g.cleaning||s.status!=='active')return;
  const job={icon:'signal',title:g.objective,hint:g.detail};
  const list=a=>'<div class="echoParts">'+a.join('')+'</div>';
  if(s.phase===1)job.icon=s.locks.some(Boolean)?'beam':'bolt';
  if(s.phase===2){
    job.icon='defend';job.stat='Truyền dữ liệu';job.bar=s.download/30;job.seconds=Math.ceil(30-s.download);
    job.gauges=list(s.stores.map((n,i)=>'<span '+(!n&&s.auto[i]<=t?'class="goal"':'')+'>'+(i?'B':'A')+' · '+(s.auto[i]>t?'Tự giữ '+Math.ceil(s.auto[i]-t)+'s':n?n+' người':'Trống')+'</span>'));
  }
  if(s.phase===3){
    job.icon=['bolt','defend','signal','clear'][s.step];
    if(!s.step){job.stat='Nguồn điện';job.bar=g.points.cell.hp/310}
    if(s.step===2){job.stat='Quét đội hình';job.bar=s.map.scan/2.7}
  }
  if(s.phase===4&&g.engaged){
    job.icon='clear';job.danger=true;
    job.gauges=b.final?list(s.map.relay.map((v,i)=>'<span>'+(i?'B':'A')+' · '+(v?'Đã ngắt':'Đang nối')+'</span>')):
      list(Object.entries(b.parts).map(([id,hp])=>'<span '+(hp?'':'class="broken"')+'>'+id+' · '+Math.ceil(hp/9)+'%</span>'));
  }
  return job;
}
function radar({circle,red,blue},g){
  if(g.s.phase===2)for(const o of [g.points.A,g.points.B])circle(o.x,o.z,3.5,'#6de4cf55');
  if(g.engaged)circle(0,-131,1.52,red);
}
function hud({text,circle,title,project,Y,X,W,H,mint,red,amber,paper,ctx},g){
  const {s,time:t,boss:b,me:p}=g;
  if(g.warning){
    const a=diff(towards(p,g.warning),p.yaw);
    text((a>0?'◀   ':'')+'TIẾP VIỆN   '+(Math.abs(a)>1.7?'PHÍA SAU':'ĐANG TỚI')+(a<=0?'   ▶':''),W-23,181,12,amber,'right',800);
  }
  const target=(o,label,color,r=12)=>{
    const q=project(o);
    if(!q||!g.nav.sight(raised(p,p.eye),o))return;
    circle(q.x,q.y,r,color,1.6);
    if(label)text(label,q.x,q.y-r-11,12,color,'center',800);
  };
  const ray=s.laser||b.ray;
  if(ray){
    const local=ray.target===p;
    const msg=ray.fixed?'II    /    NÉ NGANG !':ray.good?'I    /    ĐÚNG TÂM  ·  CHỜ NHỊP HAI':'I    /    '+(s.phase===1?'VÀO VÒNG VÀNG':'DỤ TIA QUA KHỚP SÁNG');
    if(local){
      title(msg,Y-119,15,ray.good&&!ray.fixed?amber:red);
      ctx.setLineDash(ray.fixed?[]:[9,7]);circle(X,Y,ray.fixed?31:57-14*(t-ray.at),ray.good?amber:red,2.1);ctx.setLineDash([]);
    }else text('◎  '+ray.target.hero+'  /  '+(ray.fixed?'NÉ':'BỊ NGẮM'),X,Y-116,14,amber,'center',800);
  }
  if(s.phase===3&&!s.stopped)target(g.points.cell,'',amber,21);
  if(s.device?.hp)target(s.device,'MIRO  /  '+Math.ceil(s.device.hp),amber,15);
  for(const e of g.enemies)if(e.hp&&e.cast?.x)title('ECHO  /  '+e.identity.toUpperCase()+'    X',Math.min(Y+88,H-225),16,red);
  if(!g.engaged)return;
  if(b.final){
    target(b.core,b.open?'BẮN':'NẠP',b.open?paper:red,14+18*(b.remaining%3)/3);
    title((b.open?'◆  LÕI MỞ':'◇  CHỜ LÕI')+'     /     '+b.remaining.toFixed(1)+' s',Y-112,17,b.open?mint:b.remaining<5?red:amber);
  }else{
    for(const [id,o] of Object.entries(b.joints))if(b.parts[id])target(o,id,b.ray?.arm===id?amber:red);
    if(b.cast)title('X    /    '+b.cast.id.toUpperCase()+'     '+(2.6-t+b.cast.at).toFixed(1)+' s',Math.min(Y+88,H-225),17,red);
    if(b.crush&&d(p,b.crush.pos)<4)title('RỜI KHỐI CHẮN',Y-118,15,red);
    if(b.hot>t&&!(b.buff>t))title('PHẢN CÔNG  ×1,5',Y+94,14,mint);
  }
}
function movie({ctx,rect,text,X,H,W,mint,paper,red},g,mode,elapsed){
  const intro=mode==='intro',t=intro?elapsed:g.film;
  rect(0,0,W,H*.1,'#03080d');rect(0,H*.9,W,H*.1,'#03080d');
  text('04    /    N E X U S     •     NHỊP THỨ BA',23,H*.051,15,mint,'left',800,W*.65);
  text('Space   /   Bỏ qua',W-24,H*.051,13,paper,'right');
  const caption=intro?t<2?'[ Hai tiếng gõ sau cửa thang ]':'SCOUT    /    Nó bắn vào chỗ cái xe vừa đứng.':
    t<5?g.s.result==='relay'?'[ Hai trạm đã ngắt ]':'[ Lõi điều khiển bị phá hủy ]':
    t<6.8?'HELIOS    /    Đã xóa kho huấn luyện.':t<8.5?'[ Hai tiếng gõ ]':t<9?'[ Nhịp thứ ba ]':
    t<12?'MYTH    /    “Lần này tôi đi sau.”':t<20?'':t<24?'':'ECHO   /   “I know what you’ll do next.”';
  text(comm(g,caption),X,H*.95,17,paper,'center',600,W-40);
  if(intro)return;
  if(t>20&&t<25.25){
    const rows=['BACKUP RESTORED','COMBAT DATA COLLECTED','AGENTS REPLICATED    04/04','LEARNING COMPLETE'];
    rows.forEach((line,i)=>{if(t>20.21+i*.81)text(line,W*.13,H*.38+i*32,18,i===3?red:paper,'left',800)});
  }
  ctx.globalAlpha=Math.max(...[5,12,20,25.2].map(a=>Math.max(0,1-Math.abs(t-a)*3)),Math.min(1,Math.max(0,t-19)),0)*(t<20||t>=25.2?1:0);
  rect(0,H*.1,W,H*.8,'#03070c');ctx.globalAlpha=1;
  if(t>=25.2)text('S H O R T F U S E      /      E C H O',X,H*.47,29,paper,'center',800);
}
export const stage={name:'NEXUS',number:4,heading:'ECHO   /   04     •     NEXUS',duration:26,result:'Hoàn thành ECHO',
  outcome:g=>g.s.result==='relay'?'Đã ngắt cả hai trạm. The Architect ngừng hoạt động.':'Đã phá lõi The Architect trước khi tự hủy.',
  build:buildNexus,battle:(blocks,emit)=>nexusBattle(blocks,emit,Math.floor(Math.random()*2147483646)+1,level),scene,areas:chapters,hud,movie,radar,task,levels,settings,level:v=>level=v,
  intro:'<small>Shortfuse　/　ECHO　 ·　 04</small><h1>NEXUS</h1><p><b>NHỊP THỨ BA</b>　　 HELIOS　 /　 Buồng lõi</p><p>Dùng tia của HELIOS mở cầu, chiếm hai kho dữ liệu và đối đầu với bản sao của chính đội mình.</p>',
  tips:'<p>Đứng trong vòng vàng. Đến tiếng gõ thứ hai, né ngang. Phá cả hai khóa rồi giữ F để xoay cầu. Giữ kho A và B cùng lúc trong 30 giây. Bắn lõi trên ray, tập hợp trong phòng in và hạ bốn bản sao. Xóa kho huấn luyện trước khi vào buồng lõi. Khi boss còn 5% máu, bắn đúng nhịp lõi mở hoặc giữ F tại hai trạm. Giữ F để cứu đồng đội.</p>'
};
if(typeof ECHO_LINKED==='undefined'||!ECHO_LINKED)launch(stage);
