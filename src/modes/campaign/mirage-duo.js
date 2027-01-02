import {at,raised,d,aim,diff,ball,clamp,towards} from './breach-path.js';
import {center} from './breach-ai.js';

export const reviveDelay=10, contactDelay=1.56;
const ready=p=>p.hp>0;
const top=p=>raised(p,1.22);
const close=(g,p)=>g.party.filter(ready).sort((a,b)=>d(a,p)-d(b,p));
function play(e,clip,wait){
  e.clip=clip;e.age=0;e.limit=wait;e.aim=null;e.guard=false;e.healing=false;e.serial++;
}
export function gemini(){
  const duo={markers:[],twins:[],intercept:()=>false,trace:()=>null,start,tick,hit,
    get hp(){return this.twins.reduce((t,e)=>t+e.hp,0)}};
  function start(g){
    g.engaged=true;duo.startAt=g.time;
    const a=g.spawn('Alpha',-7.35,-121.72,{yaw:.53});
    const b=g.spawn('Beta',7.35,-123.77,{yaw:-.53,y:3.88});
    duo.twins=[a,b];
    for(const e of duo.twins){
      e.twin=true;e.serial=0;e.cycle=0;e.side=1;e.eye=1.55;play(e,'Ready',e===a?1.35:4.35);
    }
    g.emit('shatter',{pos:top(a)});g.emit('shatter',{pos:top(b)});
    g.say('ALPHA  /  Cậu chọn ai trước?        BETA  /  Chọn kỹ đi.',3.4);
  }
  // Resolve overdue revivals before any hits this frame, including shots fired before AI ticks.
  function expire(g){
    if(!duo.down||g.time<=duo.deadline+1e-8)return;
    const e=duo.down;e.hp=.3*e.max;e.dead=null;e.killer=null;
    play(e,'Revive',2.1);duo.down=null;duo.deadline=null;duo.remaining=0;g.emit('relink');
    g.say(e.type+' hồi sinh với 30% máu. Cân bằng hai thanh máu trước khi hạ!');
  }
  function hit(g,e,zone,damage,who,pos){
    expire(g);
    if(!e.hp||g.s.done)return;
    const shield=e.guard&&Math.abs(diff(towards(e,who),e.yaw))<1.07&&zone!=='blast';
    if(shield)damage*=.085;
    else if(e.clip==='Hit_Body')damage*=1.9;
    if(e.clip==='Revive'&&e.age<.72)return;
    const amount=Math.min(e.hp,damage);
    e.hp-=amount;who.damage+=amount;e.hit=.16;
    g.emit('impact',{who,pos,e,zone:shield?'shield':zone});
    if(!g.s.shifted&&e.hp<=e.max/2){
      g.s.shifted=true;g.nav.refresh();g.emit('doors');
      g.say('Vách kính đang hạ! Beta đổi tầng, Alpha che chân dốc.');
      duo.swap=true;
    }
    if(e.hp)return;
    e.dead=g.time;e.killer=who;play(e,'Fall',Infinity);
    const other=duo.twins.find(q=>q!==e);
    if(other.hp){
      duo.down=e;duo.land=g.time+contactDelay;duo.deadline=duo.land+reviveDelay;
      duo.beep=4;duo.remaining=reviveDelay;
      if(other.guard||other.clip==='Heal'||other.clip==='Shield')play(other,'Ready',.32);
      g.emit('collapse',{e});
    }else{
      duo.down=null;duo.deadline=null;duo.remaining=0;
      for(const twin of duo.twins){
        twin.killer.kills++;g.bossCredit?.(twin.killer,100);g.emit('kill',{who:twin.killer,e:twin,zone:'body'});
        g.emit('shatter',{pos:top(twin)});
      }
      g.s.done=true;g.engaged=false;g.s.locked=g.arenaLocked=false;g.nav.refresh();
      g.emit('doors');g.emit('sever');
      g.say('Đã phá liên kết Gemini. Tập hợp đủ đội trên thang NEXUS.',5);
    }
  }
  function run(g,e,p,dt,stop){
    e.yaw=towards(e,p);
    g.nav.steer(e,p,e.speed,dt,stop);
    e.y=g.nav.floor(e.x,e.z);
  }
  function alpha(g,e,dt){
    const group=close(g,e);
    let p=e.target?.hp?e.target:group[0];if(!p)return;
    if(e.age>=e.limit){
      if(e.clip==='Dash'){play(e,'Combo',2.33);return}
      if(e.clip==='Flash'){play(e,'Ready',.21);return}
      if(duo.swap&&!duo.down){
        duo.swap=false;e.goal=at(9,-105,0);play(e,'Run',1.68);return;
      }
      if(e.clip!=='Ready'&&e.clip!=='Run'){play(e,'Ready',duo.down?.23:.72);return}
      e.target=p=group.find(q=>g.nav.sight(top(e),center(q)))||group[0];
      if(d(p,e)>15||Math.abs(e.y-p.y)>1.25){
        e.goal=p;play(e,'Run',.74);
      }else if(e.cycle%3===1){
        e.cycle++;play(e,'Flash',2.1);
        g.emit('lock');
      }else{
        e.cycle++;play(e,'Dash',1.65);e.yaw=towards(e,p);
        e.aim=aim(e,e.yaw,0,Math.min(15,d(e,p)+.32));e.origin=at(e.x,e.z,e.y);
        g.emit('lock');
      }
    }
    const u=e.age,just=t=>u>=t&&u-dt<t;
    if(e.clip==='Run')run(g,e,e.goal,dt,1);
    if(e.clip==='Flash'){
      e.yaw=towards(e,p);
      if(just(1.07)){
        const flare=raised(e,1.88);g.emit('blast',{pos:flare,r:1.46,flash:true});
        for(const q of group)if(d(q,e)<14&&Math.abs(diff(towards(q,e),q.yaw))<1.26&&g.nav.sight(center(q),flare)){
          q.flash=1.13;if(q.id)q.cool=Math.max(q.cool,1.13);
        }
      }
    }
    if(e.clip==='Dash'&&u>.68&&u<1.26){
      const len=Math.min(d(e,e.aim),dt*29);
      if(!len)return;
      const q=aim(e,e.yaw,0,len);
      if(!g.nav.can(q.x,q.z)){
        const pillar=g.nav.boxes.find(a=>a[5]==='gate'&&a[2]===2.46&&Math.hypot(q.x-a[0],q.z-a[1])<2.3);
        if(pillar){
          play(e,'Hit_Body',1.5);g.emit('blast',{pos:top(e),r:1.25});
          g.say('Alpha choáng · Bắn lõi ngực!',1.45);
        }else play(e,'Combo',2.33);
        return;
      }
      e.x=q.x;e.z=q.z;e.y=g.nav.floor(q.x,q.z);
    }
    if(e.clip==='Combo'){
      if(u<.42)e.yaw=towards(e,p);
      for(const time of [.45,.97,1.67])if(just(time)){
        g.emit('knife-hit',{e});
        for(const q of group)if(d(q,e)<2.74&&Math.abs(q.y-e.y)<1.4&&Math.abs(diff(towards(e,q),e.yaw))<1.49&&g.nav.sight(top(e),center(q)))g.damage(q,e.power,e);
      }
    }
  }
  function beta(g,e,a,dt){
    if(e.age>=e.limit){
      const targets=close(g,e);
      if(!targets.length)return;
      const pick=targets.filter(p=>g.nav.sight(top(e),center(p)));
      const p=e.target=pick[e.cycle%pick.length]||targets[0];e.yaw=towards(e,p);
      if(e.clip==='Run'){
        if(d(e,e.goal)>1.4&&e.runTime<9){play(e,'Run',.58);return}
        play(e,'Precision',3.2);e.aim=center(p);g.emit('sniper',{e});
      }else{
        const n=e.cycle++;
        if(n===0||duo.down&&pick.length&&n%3!==0){
          play(e,'Precision',3.2);e.aim=center(p);g.emit('sniper',{e});
        }else if(!duo.down&&n%4===1&&pick.length)play(e,'Shield',3.4);
        else if(!duo.down&&n%4===2&&a.hp<a.max)play(e,'Heal',3.2);
        else if(!pick.length||n%4===3||duo.down||g.s.shifted&&!e.left){
          e.side*=-1;e.runTime=0;
          if(g.s.shifted&&!e.left){e.left=true;e.goal=at(7,-105,0)}
          else e.goal=duo.down?g.nav.nearest(p):at(e.side*11,-120,3.6);
          play(e,'Run',.58);
        }else{play(e,'Precision',3.2);e.aim=center(p);g.emit('sniper',{e})}
      }
    }
    const p=e.target;
    if(e.clip==='Run'){
      e.runTime+=dt;
      // Leap the gap from the containment plinth onto the right balcony once.
      if(e.y>3.65&&e.x<9.4){
        e.x=Math.min(9.4,e.x+dt*4.6);e.z=Math.min(-120,e.z+dt*7);
        if(e.x>=9.4){e.z=-120;e.y=3.6}
      }else run(g,e,e.goal,dt,.48);
    }
    const u=e.age;
    if(e.clip==='Precision'&&e.aim){
      if(u<1.24&&p.hp){e.aim=center(p);e.yaw=towards(e,p)}
      if(u>=1.78&&u-dt<1.78){
        const from=raised(e,1.54),end=aim(from,e.yaw,Math.atan2(e.aim.y-from.y,d(from,e.aim)),48);
        const block=g.nav.line(from,end);let first=block,hit=null;
        for(const q of g.party)if(q.hp){
          const t=ball(from,end,center(q),.51);if(t<first){first=t;hit=q}
        }
        if(hit)g.damage(hit,e.power,e);
        g.emit('shot',{who:e,from,to:at(from.x+(end.x-from.x)*first,from.z+(end.z-from.z)*first,from.y+(end.y-from.y)*first),hit:!!hit});
        e.aim=null;
      }
    }
    if(e.clip==='Shield')e.guard=!duo.down&&u>.35&&u<2.87;
    if(e.clip==='Heal'){
      e.yaw=towards(e,a);e.healing=a.hp>0&&u>.52&&u<2.8&&g.nav.sight(top(e),top(a));
      if(e.healing)a.hp=Math.min(a.max,a.hp+dt*119);
    }
  }
  function tick(g,dt){
    const [a,b]=duo.twins;
    if(duo.down){
      duo.remaining=clamp(duo.deadline-g.time,0,10);
      if(duo.remaining>0&&Math.ceil(duo.remaining)<duo.beep){
        duo.beep=Math.ceil(duo.remaining);g.emit('countdown');
      }
      expire(g);
    }
    for(const e of duo.twins){e.age+=dt;e.hit-=dt}
    if(a.hp)alpha(g,a,dt);
    if(b.hp)beta(g,b,a,dt);
  }
  return duo;
}
