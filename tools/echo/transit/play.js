import {comm} from '../../../src/modes/campaign/echo-kit.js';
import {launch} from '../breach/play-app.js';
import {transitBattle,stops} from '../../../src/modes/campaign/echo-transit.js';
import {buildTransit} from '../../../src/maps/transit.js';
import {labels} from '../../../src/modes/campaign/transit-griffin.js';
import {raised,diff,towards} from '../../../src/modes/campaign/breach-path.js';
import {scene} from './play-scene.js';

function movie({ctx,rect,text,X,H,W,mint,paper},g,mode,elapsed){
  const intro=mode==='intro',t=intro?elapsed:g.film;
  const caption=intro?t<2?'SCOUT    /    Ta vừa chạy nhanh hơn tàu à?':'CHỈ HUY    /    Nó phải vòng núi. Bẻ ghi sang đường hai!':
    t<4?'':t<8.8?'MIRO    /    Khoan. Có ai vừa xuống tàu à?':t<13?'':'LOA SÂN GA    /    “Tôi qua trước.”';
  const fade=intro?0:Math.max(0,1-Math.abs(t-4)*2.9,1-Math.abs(t-12.98)*3);
  rect(0,0,W,H*.1,'#03080d');rect(0,H*.9,W,H*.1,'#03080d');
  text(intro?'02     /     T R A N S I T     •     BẺ GHI':'00     /     M I R A G E     •     GA SỐ 0',23,H*.051,15,mint,'left',800,W*.66);
  text('Space   /   Bỏ qua',W-24,H*.051,13,paper,'right');
  text(comm(g,caption),X,H*.947,18,paper,'center',600,W-34);
  if(fade){ctx.globalAlpha=fade;rect(0,0,W,H,'#03070d');ctx.globalAlpha=1}
  if(!intro&&t>15.22){
    if(t<15.34)rect(0,0,W,H,'#eaffffca');
    else {rect(0,0,W,H,'#030305ed');for(const x of [-1,1])rect(X+x*.31*W,H*.61,21,3,'#ec3225')}
  }
}
function hud({text,circle,title,project,X,Y,W,mint,amber},g){
  const {s,me:p,boss:b}=g;
  if(p.up&&s.beam<18)title(p.eye<1.2?'GIỮ THẤP    /    DẦM NGANG':'DẦM THẤP    /    GIỮ CTRL',107,17,p.eye<1.2?mint:amber);
  if(g.warning){
    const a=diff(towards(p,g.warning),p.yaw);
    text((a>0?'◀  ':'')+'VIỆN BINH   '+(Math.abs(a)>1.7?'PHÍA SAU':'ĐANG TỚI')+(a<=0?'  ▶':''),W-26,184,12,amber,'right',800);
  }
  if(s.phase!==4||!b.hp)return;
  const spots=b.sockets(),eye=raised(p,p.eye);
  let picked,dist=35;
  for(const [id,pos] of Object.entries(spots)){
    if(!b.parts[id]||!g.nav.sight(eye,pos))continue;
    const q=project(pos);if(!q)continue;
    const delta=Math.hypot(q.x-X,q.y-Y);
    circle(q.x,q.y,delta<24?8:5,id.startsWith('Engine')?amber:mint,1.7);
    if(delta<dist){dist=delta;picked=id}
  }
  if(picked)title(labels[picked],Y+66,13,amber);
  if(!project(spots.Hull))title(diff(towards(p,b),p.yaw)>0?'◀   GRIFFIN':'GRIFFIN   ▶',162,12,amber);
}
export const stage={build:(world,load)=>buildTransit(world,load,null,true),battle:transitBattle,scene,areas:stops,hud,movie,
  intro:'<small>Shortfuse　/　ECHO　 ·　 02</small><h1>TRANSIT</h1><p><b>GA SỐ 0</b>　　 HELIOS　 /　 Tuyến xuyên núi</p><p>Bẻ ghi để chặn đoàn tàu, giành lại máy chủ và đưa cả đội vượt qua cầu cạn tới MIRAGE.</p>',
  tips:'<p>Đi theo dấu xanh. Giữ F để lên nóc từ toa 06 và xuống ở 05. Giữ Ctrl khi dầm ngang tới. Bắn chốt đỏ trên cửa trái 05 để mở lối bên hông. Trong toa máy chủ, đi theo đèn trên sàn. Khi Griffin xuất hiện, nhắm hai động cơ từ toa 04 hoặc cửa sổ toa 02.</p>'
};
if(typeof ECHO_LINKED==='undefined'||!ECHO_LINKED)launch(stage);
