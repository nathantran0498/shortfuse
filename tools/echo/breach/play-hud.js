import {display} from './campaign-hud.js';
import * as T from '../../../vendor/three.module.min.js';
import {d,at,raised,clamp,aim,diff,towards} from '../../../src/modes/campaign/breach-path.js';
import {center,detectable} from '../../../src/modes/campaign/breach-ai.js';
import {names} from '../../../src/modes/campaign/breach-sentinel.js';
const mint='#7cf6d6',red='#ff694b',paper='#fff',amber='#ffbe70',navy='#071424da',cool='#9dc4d8',blue='#52b7ff';
export function drawHUD(canvas,g,cam,mode,film,ads,tab,touch,stage=null){
  const w=innerWidth,h=innerHeight,scale=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  const ctx=canvas.getContext('2d'),k=clamp(Math.min(w/1380,h/775),.66,1.32),W=w/k,H=h/k,X=W/2,Y=H/2;
  ctx.setTransform(scale*k,0,0,scale*k,0,0);ctx.clearRect(0,0,W,H);
  if(mode!=='live')display(g,cam,mode);
  if(!['live','intro','ending'].includes(mode))return;
  const p=g.me,b=g.boss,s=g.s,t=g.time;
  function text(str,x,y,size=14,color=paper,align='left',weight=600,max=W){
    ctx.font=weight+' '+size+'px Be';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
    ctx.shadowColor='#021121bb';ctx.shadowBlur=3;ctx.fillText(str,x,y,max);ctx.shadowBlur=0;
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function circle(x,y,r,color,line=0,f=1){
    ctx.beginPath();ctx.arc(x,y,r,-Math.PI/2,Math.PI*(2*f-.5));
    if(line){ctx.strokeStyle=color;ctx.lineWidth=line;ctx.stroke()}else{ctx.fillStyle=color;ctx.fill()}
  }
  function bar(x,y,w,h,f,c=mint){rect(x,y,w,h,'#8196af70');rect(x,y,w*clamp(f,0,1),h,c)}
  function title(str,y,size=17,color=paper){
    const width=Math.min(W-14,str.length*size*.64+35);
    rect(X-width/2,y-size*.99,width,2*size,navy);
    text(str,X,y,size,color,'center',800,width-12);
  }
  function project(pos){
    const q=new T.Vector3(pos.x,pos.y,pos.z).project(cam);
    if(q.z>1||q.z< -1||Math.abs(q.x)>1||Math.abs(q.y)>1)return null;
    return {x:X*(1+q.x),y:Y*(1-q.y)};
  }
  const ui=stage&&{ctx,rect,bar,circle,text,project,title,W,H,X,Y,mint,red,amber,navy,cool,paper,blue};
  if(mode!=='live'){
    if(stage)return stage.movie(ui,g,mode,film);
    rect(0,0,W,H*.1,'#02060b');rect(0,H*.9,W,H*.1,'#02060b');
    const intro=mode==='intro';
    text(intro?'01    /    BREACH      •      HELIOS':'ECHO    /    TRANSIT',26,H*.05,14,mint);
    text('SPACE    /    BỎ QUA',W-26,H*.05,13,cool,'right');
    text(intro?film<2.45?'Chỉ huy   /   Thu hồi dữ liệu trước khi nó rời căn cứ.':g.party[1].hero+'   /   Tôi qua trước. Nghe hai tiếng gõ thì theo tôi.':
      g.film<2?'Chỉ huy   /   Mã đã nhận. Mở cửa đi.':g.film<4?'[ Hai tiếng gõ từ phía bên kia ]':g.film<10?'Loa nhà ga   /   Tôi qua trước. Nghe hai tiếng gõ thì theo tôi.':'… theo tôi.',X,H*.947,18,paper,'center',600,W-28);
    if(!intro){ctx.globalAlpha=clamp((g.film-12)/2,0,1);rect(0,0,W,H,'#000');ctx.globalAlpha=1}
    return;
  }
  const scoped=ads&&p.gun==='m700'&&p.slot===1&&!p.load;
  if(scoped){
    const r=Y*.91;ctx.beginPath();ctx.rect(0,0,W,H);ctx.arc(X,Y,r,0,Math.PI*2,true);
    ctx.fillStyle='#010810f7';ctx.fill('evenodd');rect(X-r,Y-1,r*2,2,'black');rect(X-1,Y-r,2,r*2,'black');
    for(let i=-4;i<=4;i++){rect(X+24*i,Y-5,1.5,10,'black');rect(X-5,Y+24*i,10,1.5,'black')}
  }
  if(p.hurt>.8){
    const grad=ctx.createRadialGradient(X,Y,Y*.42,X,Y,Y*1.55);grad.addColorStop(0,'#ff340000');grad.addColorStop(1,'#fa310d');
    ctx.globalAlpha=(p.hurt-.8)*.6;rect(0,0,W,H,grad);ctx.globalAlpha=1;
    if(g.hitBy){
      ctx.save();ctx.translate(X,Y);ctx.rotate(-diff(towards(p,g.hitBy),p.yaw));rect(-25,-102,50,5,red);ctx.restore();
    }
  }
  const visible=g.enemies.filter(e=>e.hp&&detectable(p,e)&&!e.twin&&(!e.carrier||s.found>t)&&(stage||s.phase>1||e.z>38)&&d(p,e)<57&&(e.visible>0||Math.abs(diff(towards(p,e),p.yaw))<.86&&g.nav.sight(raised(p,p.eye),center(e))));
  for(const e of visible){
    const q=project(raised(e,e.eye+(e.type==='Wasp'?.54:.72)));
    if(!q||q.y<75)continue;
    const show=e.wind>0||e.visible>0||d(e,p)<24,sz=show?55:20;
    if(show)text(e.copy?'///  '+e.identity+(e.cast?'  ◆':''):e.captain?'CHỈ HUY':e.wind>0?'SVD　!':e.type,q.x,q.y-12,12,e.captain||e.wind>0?amber:paper,'center',800);
    rect(q.x-sz/2-1,q.y-1,sz+2,6,navy);bar(q.x-sz/2,q.y,sz,4,e.hp/e.max,red);
    if(e.shield)bar(q.x-sz/2,q.y+6,sz,2,e.shield/e.maxShield,cool);
  }
  for(const ally of g.party.slice(1)){
    const q=project(raised(ally,2.11));if(!q||!ally.hp)continue;
    const msg=ally.saving?'Cứu '+ally.saving.hero:ally.action?'Đang thao tác':ally.hero;
    text(msg,q.x,q.y,13,blue,'center',800);circle(q.x,q.y+12,3,blue);
    if(ally.action)bar(q.x-23,q.y+18,46,3,ally.hold/(g.points[ally.action]?.time||2.2));
  }
  display(g,cam,mode,visible,stage,tab,scoped);
  if(p.hp&&!p.action){
    const gap=ads?3:6;
    if(!scoped)for(let i=0;i<4;i++){
      ctx.save();ctx.translate(X,Y);ctx.rotate(i*Math.PI/2);rect(-2,gap-1,4,9,'#071423bc');rect(-1,gap,2,7,paper);
      if(t<g.hitUntil){ctx.rotate(Math.PI/4);rect(-1.4,13,2.8,10,g.hitZone==='head'?red:amber)}ctx.restore();
    }
    circle(X,Y,1.55,mint);
  }
  if(stage)stage.hud(ui,g);
  else if(s.phase===4&&g.engaged&&b.hp){
    for(const [id,pos] of Object.entries(b.sockets())){
      if(!b.parts[id]&&!(s.vent&&id==='Vent'))continue;
      const q=project(pos);if(!q||!g.nav.sight(raised(p,p.eye),pos))continue;
      const near=Math.hypot(q.x-X,q.y-Y)<32;
      circle(q.x,q.y,near?7:4,id==='Vent'?mint:amber,1.5);
      if(near)title(names[id],Y+77,13,amber);
    }
  }
  if(t<g.killUntil)text('×  '+g.kill,X,Y+48,14,amber,'center',800);
  if(g.enemies.some(e=>e.wind>0&&e.target===p)||b.lock?.target===p||b.markers.some(m=>d(p,m.pos)<m.r))title(g.nexus&&s.laser&&!s.laser.fixed?'!   XẠ THỦ ĐANG NGẮM':'!   RỜI VÙNG NGẮM',Y-72,16,red);
  else if(b.mg?.target===p&&p.hp)title('SÚNG MÁY   /   DI CHUYỂN NGANG',155,14,amber);
  if(p.flash>0){ctx.globalAlpha=Math.min(.95,p.flash*1.86);rect(0,0,W,H,'#fff1be');ctx.globalAlpha=1}
}
