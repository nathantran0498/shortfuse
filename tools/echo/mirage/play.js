import {comm} from '../../../src/modes/campaign/echo-kit.js';
import {launch} from '../breach/play-app.js';
import {mirageBattle,chapters} from '../../../src/modes/campaign/echo-mirage.js';
import {buildMirage} from '../../../src/maps/mirage.js';
import {d,diff,towards,raised} from '../../../src/modes/campaign/breach-path.js';
import {scene} from './play-scene.js';

function movie({ctx,rect,text,X,H,W,mint,paper,red},g,mode,elapsed){
  const intro=mode==='intro',t=intro?elapsed:g.film,replay=!intro&&t>=4&&t<8;
  const caption=intro?t<2?'[ Hai tiếng gõ từ phía bên kia ]':'MIRO    /    Bốn người. Sao lại có năm lượt vào?':
    t<4?'':t<8?'SCOUT    /    Thẻ đầu tiên được quét trước khi tàu tới.':t<10.65?'':t<11.35?'[ Hai tiếng gõ dưới sàn ]':
    t<13.36?(t<12?'MYTH':'LOA THANG MÁY')+'    /    “Tôi qua trước.”':'THE ARCHITECT    /    “Cảm ơn đã đưa ba người còn lại tới.”';
  rect(0,0,W,H*.1,'#03080d');rect(0,H*.9,W,H*.1,'#03080d');
  text(intro?'03     /     M I R A G E     •     GA SỐ 0':'ECHO     /     03      •      MỜI VÀO',23,H*.051,15,mint,'left',800,W*.63);
  text('Space   /   Bỏ qua',W-24,H*.051,13,paper,'right');
  if(replay){
    rect(0,H*.1,W,H*.8,'#37667633');
    for(let y=H*.1;y<H*.9;y+=5)rect(0,y,W,1,'#06142747');
    text('●    REC     /     00     •     LƯỢT 001',36,H*.166,15,red);
    text('− 00:00:14',W-39,H*.166,15,paper,'right');
  }else if(!intro&&t>=8&&t<10.7)text('04  NGƯỜI      /      04  DANH TÍNH',X,H*.23,17,mint,'center',800);
  text(comm(g,caption),X,H*.947,18,paper,'center',600,W-34);
  if(!intro){
    ctx.globalAlpha=Math.max(0,1-Math.abs(t-4)*4,1-Math.abs(t-8)*4,Math.min(1,(t-15.4)*2));
    rect(0,0,W,H*.9,'#03070d');ctx.globalAlpha=1;
    if(t>15.75)text('N E X U S     /     04',X,H*.49,34,paper,'center',800);
  }
}
function radar({circle,red,blue},g){
  if(g.s.phase===2&&g.s.cores[2].hp&&!g.cleaning){
    const a=g.time*1.6;
    for(let i=0;i<3;i++){
      const x=g.me.x+Math.cos(a+i*2)*11,z=g.me.z+Math.sin(a+i*2)*14;
      const split=Math.max(0,Math.sin(g.time*4+i))**5;
      for(const sign of [-1,1])circle(x+sign*split,z+sign*split*.46,.77,red);
    }
  }
  for(const e of g.boss.twins)if(e.hp)circle(e.x,e.z,1.46,e.type==='Alpha'?red:blue);
}
function hud({text,circle,title,project,Y,W,H,mint,red,blue,amber,cool},g){
  const {s,me:p,boss:b,time:t}=g;
  if(g.warning){
    const a=diff(towards(p,g.warning),p.yaw);
    text((a>0?'◀   ':'')+'TIẾP VIỆN   '+(Math.abs(a)>1.7?'PHÍA SAU':'ĐANG TỚI')+(a<=0?'   ▶':''),W-23,181,12,amber,'right',800);
  }
  if(!s.stopped&&s.phase===2){
    for(const o of [g.points.left,g.points.right,...s.cores]){
      if(o.hp===0||d(o,p)>17||o.i==null&&!s.cores[1].hp)continue;
      const pt=raised(o,o.i!=null?2.22:0),q=project(pt);
      if(q&&g.nav.sight(raised(p,p.eye),pt))circle(q.x,q.y,o.i==null?10:17,o.until<=t?amber:mint,1.6);
    }
  }
  if(s.phase===3&&!s.step){
    for(const v of s.projectors)if(v.hp&&d(p,v)<13){
      const q=project(v);if(q&&g.nav.sight(raised(p,p.eye),v))circle(q.x,q.y,9,cool,1.5);
    }
  }
  if(!g.engaged)return;
  b.twins.forEach((e,i)=>{
    const col=i?blue:red;
    if(e.hp&&!project(raised(e,1.35))){
      const right=diff(towards(p,e),p.yaw)<0;
      text((right?'':'◀   ')+e.type.toUpperCase()+(right?'   ▶':''),right?W-18:18,H*.57+i*24,13,col,right?'right':'left',800);
    }
  });
  const [a,be]=b.twins;
  if(a.clip==='Flash'&&a.age<1.07)title('QUAY LƯNG   /   FLASH',Y-105,15,amber);
  else if(be.aim&&d(p,be.aim)<1.1)title('BETA   /   NÉ NGANG',Y-105,15,blue);
  else if(a.aim&&a.target===p)title('ALPHA   /   TRÁNH ĐƯỜNG LAO',Y-105,15,red);
}
export const stage={name:'MIRAGE',heading:'ECHO   /   03     •     MIRAGE',duration:17,result:'Đã đến NEXUS',
  summary:'Liên kết Gemini đã đứt. Bốn người đi xuống, nhưng ai vừa lên tiếng?',
  build:buildMirage,battle:mirageBattle,scene,areas:chapters,hud,movie,radar,
  intro:'<small>Shortfuse　/　ECHO　 ·　 03</small><h1>MIRAGE</h1><p><b>GA SỐ 0</b>　　 HELIOS　 /　 Tầng kiểm định</p><p>Bốn đặc vụ, năm lượt vào. Cấp điện, phá ba lõi mô phỏng và tìm người đã dùng thẻ của bạn trước khi tàu đến.</p>',
  tips:'<p>Giữ F cạnh dấu nhiệm vụ. Theo xe nguồn trong vòng 3 m. Ở sảnh, đi qua ba ô A, bắn hai micro B rồi xoay ăng-ten C. Bắn các lõi đã mở theo thứ tự tùy chọn. Xả sương để tìm người thật và lấy thẻ. Trong đấu trường, hạ máu cả hai Gemini trước khi kết liễu cách nhau tối đa 10 giây. Giữ F để cứu đồng đội.</p>'
};
if(typeof ECHO_LINKED==='undefined'||!ECHO_LINKED)launch(stage);
