import {architect as stats} from './echo-balance.js';
import {at,ball,raised,d,towards,clamp,diff,aim,lerp} from './breach-path.js';
import {center} from './breach-ai.js';
import {arcZ,slab,walls} from '../../maps/nexus-layout.js';

const hints={Scout:'Rời đường đỏ. Tia xuyên cả vách!',Bastion:'Rời vùng pháo kích!',Miro:'Bắn thiết bị trước xung khóa!',Myth:'Bắn liên tục để chặn hồi máu!'};
const adapted={Suture:'veil',Warden:'disarm',Bruma:'storm',Dune:'sand',Vitra:'weaken',Amore:'perfume',Coda:'shock',Speare:'shock'};
const arms=['I','II','III'];
const visible=(g,p)=>p.hp&&g.nav.sight(raised(g.boss,2.18),center(p));
const project=(a,b,len)=>lerp(a,b,len/Math.max(.1,d(a,b)));
export function architect(){
  const b={x:0,y:0,z:arcZ,yaw:0,eye:2.7,type:'The Architect',hp:stats.hp,max:stats.hp,
    band:1,state:'ANALYSIS',parts:{...stats.parts},markers:[],joints:{},clip:'Ready',age:0,
    core:at(0,arcZ+.57,3.32),hot:0,open:false,start,trace,hurt,clock,tick,intercept:()=>false};
  let history=[],nextRay=0,nextX=0,nextCrush=0,cycle=0,deck=[],card=0,close=0,lastHit=0,second=0,nextTick=0;
  function play(clip){b.clip=clip;b.age=0}
  function start(g){
    g.engaged=g.s.map.show=true;
    nextRay=g.time+2.4;positions(0);
    const ids=g.party.map(p=>p.hero);
    while(deck.length<[1,2,4][g.s.difficulty])deck.push(...ids.splice(Math.floor(g.rand()*ids.length),1));
    g.say('THE ARCHITECT  /  Lần này, ai sẽ quay lại cứu cậu?');
  }
  function positions(dt){
    const a=b.yaw;
    b.core=aim(raised(b,3.32),a,0,.56);
    for(const [i,key] of arms.entries()){
      const r=b.ray,extended=r&&r.arm===key;
      const idle=aim(raised(b,i===2?5.07:3.2),a+[1.6,-1.6,3.14][i],0,i===2?.97:2.82);
      const goal=extended?aim(raised(b,1.7),r.axis+.26,0,3.32):idle;
      b.joints[key]=b.joints[key]?lerp(b.joints[key],goal,Math.min(1,dt*6)):goal;
    }
  }
  function trace(a,z){
    let best;
    const test=(point,r,zone)=>{
      const t=ball(a,z,point,r);
      if(t<(best?.t??1))best={t,target:b,zone};
    };
    if(!b.final)for(const k of arms)if(b.parts[k])test(b.joints[k],.69,k);
    test(b.core,.53,'Core');
    if(!b.final)for(const h of [.65,1.83,2.56,3.76])test(raised(b,h),h>3?.61:.93,'Hull');
    return best;
  }
  function jointHit(g,zone,amount,who){
    const n=Math.min(b.parts[zone],amount);
    b.parts[zone]-=n;if(who)who.damage+=n;
    if(!b.parts[zone]&&n){
      g.emit('blast',{pos:b.joints[zone],r:1.87});g.say('Tay '+zone+' đã vỡ.',1.8);
      if(zone==='III')g.s.map.targets=g.s.map.slides.slice();
      if(b.ray?.arm===zone)b.ray.cancel=true;
    }
  }
  function cancel(g){
    b.cast=b.ray=b.crush=b.sweep=b.buff=g.s.device=null;
  }
  function hurt(g,zone,amount,who){
    if(who?.empRounds)amount*=1.35;
    if(!g.engaged||!b.hp||g.mode!=='live')return;
    const t=g.time;
    if(b.final){
      if(t>b.deadline+1e-8)return;
      if(zone!=='Core'||!b.open)return;
      if(!who.id)b.choice='core';
    }else if(arms.includes(zone)){
      jointHit(g,zone,amount*(b.ray?.arm===zone?2:1),who);return;
    }
    const floor=b.final?0:b.max*.05;
    const n=Math.min(b.hp-floor,amount*(b.final?1:zone==='Core'&&b.band>=3?2:t<b.hot?1.5:1));
    b.hp-=n;who.damage+=n;lastHit=t;history.push({t,id:who.id,n});
    if(b.final){if(!b.hp&&g.campaign){who.kills++;g.bossCredit(who,0)}return}
    if(b.hp<=floor){
      b.final=true;b.state='TỰ HỦY';b.deadline=t+30;b.remaining=30;nextTick=t;
      b.markers.length=0;cancel(g);second=0;b.open=false;play('Charge');
      g.s.map.targets=g.s.map.slides.slice();g.s.map.override=1;
      g.say('30 giây. Phá lõi hoặc ngắt trạm A và B!');return;
    }
    if(b.hp<=b.max*.35&&b.band<3){
      b.band=3;b.state='OVERRIDE';cancel(g);play('Override');
      g.s.map.override=1;nextCrush=t+2;nextRay=t+5.25;
      g.echo.deploy(0,g.s.difficulty?2:1,true);if(g.s.difficulty===2)second=t+4;
      g.say('Giáp đã mở. Bắn lõi đỏ!');return;
    }
    if(b.band===1&&b.hp<=b.max*.7){
      b.band=2;b.state='REPLICATION';cancel(g);nextX=t;nextRay=t+5;
    }
  }
  function target(g){
    const scores=[0,0,0,0];
    history=history.filter(h=>g.time-h.t<=8);
    for(const h of history)scores[h.id]+=h.n;
    return g.party.filter(p=>visible(g,p)).sort((x,y)=>scores[y.id]-scores[x.id])[0];
  }
  function lock(g,p){
    const arm=['II','III','I'][cycle++%3];
    const from=raised(b,1.89);
    b.ray={target:p,axis:towards(b,p),from,to:project(from,center(p),20),arm:b.parts[arm]&&b.band<3?arm:null,at:g.time};
    g.emit('tap');play(b.ray.arm==='II'?'Deploy':b.ray.arm==='III'?'Wall':'Mark');
  }
  function line(g,from,to,power,r,ignore=false){
    const end=ignore?to:lerp(from,to,g.nav.line(from,to));
    g.emit('cannon',{from,to:end});
    for(const p of g.party)if(p.hp&&ball(from,end,center(p),r)<1)g.damage(p,power,b);
    return end;
  }
  function fire(g,q){
    const end=line(g,q.from,q.to,stats.laser,.84);
    const k=q.arm,m=g.s.map;
    if(k&&b.parts[k]&&ball(q.from,end,b.joints[k],.65)<1){
      jointHit(g,k,600,null);q.cancel=true;g.say('Tia đã trúng tay '+k+' · Ngắt chiêu!',1.5);
    }
    if(k&&!q.cancel&&b.parts[k]){
      if(k==='II'){
        const count=g.enemies.filter(e=>e.hp&&e.type==='Wasp').length;
        for(let i=count;i<2;i++)g.unit('Wasp',i?4:-4,arcZ-3);
      }
      if(k==='III')for(const i of q.walls)m.targets[i]=1-m.targets[i];
    }
    if(b.parts.I)b.sweep={at:g.time,angle:towards(b,end),hit:new Set()};
    b.ray=null;play('Laser');nextRay=g.time+(g.time<b.buff?1.35:3.4);
  }
  function copy(g,p){
    const id=deck[card++%deck.length],pos=at(p.x,p.z,.12),from=raised(b,1.4);
    const c=b.cast={id,pos,from,to:project(from,center(p),20),at:g.time,hint:hints[id]||'Rời vòng đỏ trước khi xung quét chạm đất!'};
    c.to.y=1.4;
    if(id==='Miro'){
      const spot=g.nav.nearest(at(p.x*.6,arcZ+(p.z-arcZ)*.6,0));
      g.s.device={...spot,y:.88,hp:120};c.pos=g.s.device;
    }
    play('Replicate');g.emit('lock');g.say(id+'  /  X  ·  '+c.hint,2.6);
  }
  function resolve(g,c){
    const t=g.time;
    if(c.id==='Scout')line(g,c.from,c.to,stats.scout,1.25,true);
    if(c.id==='Bastion'){
      g.emit('blast',{pos:c.pos,r:4.3});
      for(const p of g.party)if(d(p,c.pos)<4.3)g.damage(p,stats.bastion,c.pos);
    }
    if(c.id==='Miro'){
      if(g.s.device.hp)for(const p of g.party)if(p.hp&&d(p,c.pos)<12.5){
        if(p.id)p.cool=2;else p.freeze=1.5;
        p.mark=5;
      }
      g.s.device=null;
    }
    const kind=adapted[c.id];
    if(kind){
      g.emit('blast',{pos:c.pos,r:4.3});
      if(['storm','sand','veil','perfume'].includes(kind))g.smoke.push({...c.pos,life:4});
      for(const p of g.party)if(p.hp&&d(p,c.pos)<4.3){
        g.damage(p,kind==='shock'?stats.shock:stats.area,b);
        if(kind==='weaken'){p.weakUntil=t+7;p.mark=7}
        else if(p.id)p.cool=2;
        else if(['shock','disarm'].includes(kind))p.freeze=1.8;
        else p.flash=.83;
      }
    }
    if(c.id==='Myth')b.buff=t+6;
    b.hot=Math.max(t,b.buff||0)+2;nextX=b.hot+10;nextRay=t+1.3;b.cast=null;
  }
  function clock(t){
    b.remaining=Math.max(0,b.deadline-t);
    const elapsed=30-b.remaining;
    b.open=(elapsed+1e-8)%3>=2||Math.abs(elapsed-30)<1e-8;
  }
  function tick(g,dt){
    b.age+=dt;
    const t=g.time,map=g.s.map;
    if(b.final){
      clock(t);
      if(t>=nextTick){g.emit('tap');nextTick=t+(b.remaining<=5?.5:1)}
      if(g.me.action?.startsWith('relay'))b.choice='relay';
      if(!g.me.hp&&(!b.choice||b.remaining<4))b.choice=b.remaining>5?'relay':'core';
      return;
    }
    if(second&&t>=second){second=0;g.echo.deploy(2,2,true)}
    if(b.buff>t&&t-lastHit>.5)b.hp=Math.min(b.max*.7,b.hp+dt*stats.mythHeal);
    const p=target(g);
    if(p&&!b.ray&&!b.cast)b.yaw+=clamp(diff(towards(b,p),b.yaw),-dt,dt);
    positions(dt);
    if(b.cast){if(t-b.cast.at>=2.6)resolve(g,b.cast);return}
    if(b.ray){
      const q=b.ray,age=t-q.at;
      if(!q.fixed){
        q.to=project(q.from,center(q.target),20);
        q.to.y=clamp(q.to.y,.1,9);
        if(q.arm==='III'&&!q.walls&&age>.9){
          q.walls=walls.map((o,i)=>i).sort((a,b)=>distance(a)-distance(b)).slice(0,2);
          function distance(i){const [x,z]=slab(walls[i],map.slides[i]);return d(q.target,{x,z})}
        }
        if(age>=1.8){q.fixed=true;q.foot={x:q.target.x,z:q.target.z};g.emit('tap')}
      }
      if(age>=2.7)fire(g,q);
      return;
    }
    if(b.sweep){
      const q=b.sweep,u=(t-q.at)/1.52;
      const a=raised(b,1.23),end=aim(a,q.angle-.96+u*1.92,0,18);
      q.from=a;q.to=lerp(a,end,g.nav.line(a,end));
      for(const v of g.party)if(!q.hit.has(v)&&ball(a,q.to,center(v),.56)<1){
        q.hit.add(v);g.damage(v,stats.sweep,b);
      }
      if(u>=1||!b.parts.I)b.sweep=null;
      return;
    }
    if(b.crush){
      if(t-b.crush.at>=1.78){
        const {i,pos}=b.crush;
        map.broken[i]=true;g.emit('blast',{pos,r:3});
        for(const v of g.party)if(d(v,pos)<3)g.damage(v,stats.crush,pos);
        b.crush=null;nextCrush=t+5;
      }
      return;
    }
    if(b.band===2&&p&&t>=nextX){copy(g,p);return}
    if(b.band===3&&t>=nextCrush&&map.broken.includes(false)){
      const i=map.broken.indexOf(false),[x,z]=slab(walls[i],map.slides[i]);
      b.crush={i,pos:at(x,z,.15),at:t};play('Crush');g.emit('lock');return;
    }
    if(p&&t>=nextRay){lock(g,p);return}
    if(t>=close&&g.party.some(q=>visible(g,q)&&d(q,b)<3.26)){
      for(const q of g.party)if(visible(g,q)&&d(q,b)<3.26)g.damage(q,stats.melee,b);
      close=t+2.4;play('Crush');g.emit('bash',{e:b});
    }else if(b.age>3.1&&b.clip!=='Ready')play('Ready');
  }
  return b;
}
