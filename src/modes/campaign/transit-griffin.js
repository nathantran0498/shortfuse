import {griffin as stats} from './echo-balance.js';
import {at,ball,clamp,d,diff,towards} from './breach-path.js';
import {center} from './breach-ai.js';

export const hardpoints=stats.parts;
export const labels={Engine_L:'Động cơ trái',Engine_R:'Động cơ phải',Pod_L:'Bệ phóng trái',Pod_R:'Bệ phóng phải'};
const offsets={Engine_L:[1.23,1.33,.28],Engine_R:[-1.23,1.33,.28],Pod_L:[2.22,-.24,1.38],Pod_R:[-2.22,-.24,1.38],Hull:[0,.54,.18]};
const bay=pos=>Math.abs(pos.z-54)<8.54?54:Math.abs(pos.z-18)<8.54?18:0;
function missile(g,from,point,r,wait,damage,grenade=false){
  const pos=at(g.mirage||g.nexus?point.x:clamp(point.x,-1.92,1.92),point.z,.06);
  g.boss.markers.push({from,pos,r,wait,duration:wait,damage,grenade});
  g.emit('rocket',{from,to:pos});
}
export function impacts(g,dt){
  const list=g.boss.markers;
  for(let j=list.length-1;j>=0;j--){
    const m=list[j];
    if((m.wait-=dt)>0)continue;
    g.emit('blast',{pos:m.pos,r:m.r});
    for(const p of g.party){
      const range=d(m.pos,p);
      if(range<m.r&&Math.abs(p.y-m.pos.y)<2.6&&g.nav.sight({...m.pos,y:.28},center(p)))
        g.damage(p,m.damage*(1-.47*range/m.r),m.pos);
    }
    list.splice(j,1);
  }
}
export function juggernaut(g,e,dt){
  e.cool-=dt;e.hit-=dt;e.flash-=dt;e.visible-=dt;e.age+=dt;
  const priority=p=>d(p,e)-(g.nexus?Math.min(12,(p.damage-(p.previousDamage||0))/80):0);
  const targets=g.party.filter(p=>p.hp&&!p.up).sort((a,b)=>priority(a)-priority(b));
  const p=e.target=targets.find(p=>g.nav.sight(center(e),center(p)));
  if(e.launch>0){
    const prev=e.launch;e.launch+=dt;
    if(prev<1.45&&e.launch>=1.45){
      missile(g,at(e.x+.6*Math.cos(e.yaw),e.z-.6*Math.sin(e.yaw),1.4),e.point,2.98,1.46,53,true);
    }
    if(e.launch>=3.4){e.launch=0;e.cool=.27}
    return;
  }
  if(e.flash>0||e.load>0){e.load-=dt;return}
  if(!p&&!targets.length)return;
  const target=p||targets[0];
  e.yaw+=clamp(diff(towards(e,target),e.yaw),-dt*4,dt*4);
  if(!p||d(e,p)>8.5)g.nav.steer(e,target,2.05,dt,.68);
  if(!p)return;
  if(e.age>e.nextLaunch){
    e.launch=.001;e.point=at(p.x,p.z,0);e.nextLaunch=e.age+10;
    g.emit('lock');return;
  }
  if(e.cool>0)return;
  const hit=g.rand()<.56;
  if(hit)g.damage(p,e.power,e);
  g.emit('shot',{from:{x:e.x,y:1.48,z:e.z},to:center(p),who:e,hit});
  e.cool=--e.ammo%6?.129:.92;
  if(!e.ammo){e.ammo=24;e.load=3.6}
}
export function griffin(){
  const b={hp:stats.hp,max:stats.hp,type:'Griffin',parts:{...hardpoints},clock:0,markers:[],lock:null,
    x:17,y:5.1,z:52,eye:.54,yaw:-1.54,side:1,band:1,next:3,turn:0,passes:0,clip:'Pursuit',
    intercept:()=>false,sockets,trace,hurt,tick};
  function sockets(){
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw);
    const result={};
    for(const [key,[x,y,z]] of Object.entries(offsets)){
      const delta=b.offsets?.[key];
      result[key]=delta?at(b.x+delta.x,b.z+delta.z,b.y+delta.y):at(b.x+c*x+s*z,b.z+c*z-s*x,b.y+y);
    }
    return result;
  }
  function trace(a,end){
    const spots=sockets();let result;
    // Prioritise the exposed modules over overlapping hull spheres.
    for(const [id,pos] of Object.entries(spots)){
      if(id!=='Hull'&&!b.parts[id])continue;
      const t=ball(a,end,pos,id==='Hull'?1.52:id.startsWith('Engine')?.74:.71);
      if(t<=1&&(!result||t<result.t))result={target:b,zone:id,t};
    }
    return result;
  }
  function hurt(g,id,n,who){
    if(who?.empRounds)n*=1.35;
    if(!b.hp||!(n>0))return;
    if(id!=='Hull'&&b.parts[id]>0){
      const absorbed=Math.min(n,b.parts[id]);
      b.parts[id]-=absorbed;who.damage+=absorbed;
      if(who===g.me){b.focus=id;b.focusEnd=g.time+4}
      if(b.parts[id]<=0){
        g.emit('break-module',{id,pos:sockets()[id]});
        g.say(labels[id]+' đã vỡ.',1.65);
        if(id.startsWith('Engine'))b.stagger=2;
      }
      if(!b.parts.Engine_L&&!b.parts.Engine_R){b.hp=0;b.byEngines=true}
    }else{
      const hit=Math.min(b.hp,n);who.damage+=hit;b.hp-=hit;
    }
    g.s.hp=100*b.hp/b.max;
    if(!b.hp){
      b.lock=null;b.dead=g.time;who.kills++;g.bossCredit?.(who,90);
      g.emit('griffin-down',{pos:sockets().Hull});if(!g.campaign)g.me.money+=600;
      g.say('Griffin đã rơi! Lên đầu máy, cắm khóa để ngừng tiếp viện.');
    }
  }
  function deploy(g){
    const active=g.enemies.filter(e=>e.hp&&e.type==='Wasp').length;
    if(active>=3)return;
    const v=sockets().Hull;
    g.spawn('Wasp',v.x,v.z,{airborne:true,y:v.y-3.48,cool:1.65});
    g.emit('deploy',{pos:v});b.deploy=b.clock;
  }
  function tick(g,dt){
    if(!b.hp)return;
    b.clock+=dt;
    const band=b.hp>b.max*.7?1:b.hp>b.max*.35?2:3;
    if(band>b.band){
      b.band=band;b.side*=-1;b.turn=3.4;b.lock=null;b.next=b.clock+4.25;
      g.say(band===2?'Griffin đổi cánh! Wasp đang rời khoang bụng.':'Griffin hạ độ cao. Coi chừng hai loạt khóa liên tiếp.');
      if(band===2)deploy(g);
    }
    const damaged=!b.parts.Engine_L||!b.parts.Engine_R;
    b.stagger=Math.max(0,(b.stagger||0)-dt);
    b.turn=Math.max(0,b.turn-dt);
    const turn=Math.sin(Math.PI*b.turn/3.4),v=b.clock*.29;
    const close=b.fired?Math.max(0,Math.sin(Math.PI*clamp((b.clock-b.fired)/4,0,1))):0;
    b.x=b.side*(14+2*Math.sin(v)-close*4.3)*Math.cos(Math.PI*b.turn/3.4);
    b.z=37+19*Math.cos(v)-turn*35;
    b.y=(band===3?2.62:4.29)+.53*Math.sin(2*v)+turn*8-(damaged?.39:0);
    b.yaw=towards(b,at(0,36+12*Math.cos(v),0));
    const pods=['Pod_L','Pod_R'].filter(id=>b.parts[id]>0);
    b.clip=b.turn?'Pursuit':b.stagger?'Engine_Lost':b.lock?'Lock':b.clock-b.fired<1.8?'Salvo':b.clock-b.deploy<2.8?'Deploy':'Pursuit';
    if(b.stagger||b.turn)return;
    const seen=p=>p.hp&&bay(p)&&g.nav.sight(sockets().Hull,center(p));
    if(b.lock){
      const l=b.lock;
      if(!seen(l.target)){b.lock=null;b.next=b.clock+1.6;return}
      l.wait-=dt;
      if(l.wait>.32)l.point=center(l.target);
      if(l.wait<=0){
        if(pods.length){
          const id=pods[b.passes%pods.length];
          missile(g,sockets()[id],l.point,2.8,1.72,stats.primary);
          if(band>1&&pods.length>1)missile(g,sockets()[pods[(b.passes+1)%2]],at(-l.point.x,l.point.z+(l.point.z>bay(l.point)?-3:3),0),2.52,2.29,stats.secondary);
          b.fired=b.clock;
        }else l.target.mark=5;
        b.lock=null;b.next=b.clock+(band===3&&b.passes%2?1.05:3.5)+(damaged?2:0);
      }
    }
    if(!b.lock&&b.clock>=b.next){
      const list=g.party.filter(seen).sort((a,c)=>d(a,b)-d(c,b));
      if(list.length){
        const target=list[b.passes%list.length];
        b.lock={target,point:center(target),wait:band===3?1.36:1.92};
        g.emit('lock',{target});b.passes++;
      }else b.next=b.clock+.54;
    }
    if((!pods.length||band>1)&&b.clock-(b.deploy??-20)>(pods.length?11:5.4))deploy(g);
  }
  return b;
}
