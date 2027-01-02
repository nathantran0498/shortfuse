import {replica} from './echo-balance.js';
import {at,raised,d,towards,diff,clamp,ball} from './breach-path.js';
import {canSee,center} from './breach-ai.js';
import {replicaSquad} from './echo-scan.js';
import {inside} from '../../maps/nexus-layout.js';
import {guns} from '../../weapons/loadout.js';

import {kit as abilities,observeTeam} from './echo-kit.js';
export function copies(g){
  const {s,party}=g,h=s.habits,level=s.difficulty;
  let record=[],nextX=0,seen=null,signal=0;
  function observe(dt){observeTeam(g,h,dt)}
  function snapshot(){
    record=replicaSquad(party).map(({hero,role,kit},i)=>({
      identity:hero,role,kit,gun:!i&&party[i].slot===3?'knife':!i&&party[i].slot===2?party[i].sidearm||'usp':party[i].gun||'ak'
    }));
    const side=h.left>h.right?-1:1;
    const ranked=[[side<0?'left':'right',Math.abs(h.left-h.right)],['stack',h.stack],['smoke',h.smoke*4],['rescue',h.rescue*2]];
    s.learned=ranked.sort((a,b)=>b[1]-a[1]).slice(0,level+1).map(a=>a[0]);
    s.read={left:'Chúng giữ trái. Đi vòng phải!',right:'Chúng giữ phải. Đi vòng trái!',stack:'Tản ra, chúng đợi ta tụ lại!',smoke:'Chúng canh lối ra khỏi khói.',rescue:'Coi chừng khi cứu người.'}[s.learned[0]];
    nextX=g.time+9;
  }
  function deploy(start,count,summoned){
    if(!record.length)snapshot();
    const hp=Math.round((summoned?replica.summonedHP:replica.hp)*replica.hpScale[level]);
    for(let i=start;i<start+count;i++){
      const data=record[i],a=[-8,-3.9,3.9,8][i],gun=guns[data.gun];
      const o=g.unit('Replica',a,summoned?-139:-89,{...data,kit:{...data.kit,X:summoned?0:data.kit.X},hp,max:hp,copy:true,index:i,summoned,
        scaleDamage:[1,1.15,1.30][level],
        cd:[0,0,0],next:g.time+1.2+i*.76,ammo:gun?.capacity??0,usedX:summoned,order:null,
        flank:at((s.learned.includes('left')?-1:s.learned.includes('right')?1:Math.sign(a))*(i%2?8:4),summoned?-125:-80,0)});
      o.yaw=towards(o,party[i]);
    }
  }
  function damage(p,n,e){g.damage(p,n*e.scaleDamage,e)}
  function execute(e,c){
    const {pos,kind}=c;
    const near=party.filter(p=>p.hp&&d(p,pos)<3.4);
    if(kind==='haste'||kind==='overdrive')e.fast=g.time+(kind==='haste'?4:7);
    if(kind==='overdrive')e.boost=true;
    if(kind==='flash'){
      g.emit('blast',{pos,flash:true,r:2.5});
      for(const p of party)if(p.hp&&d(p,pos)<6&&g.nav.sight(center(p),pos)){
        if(!p.id)p.flash=.7;else p.cool=Math.max(p.cool,1.3);
      }
    }
    if(kind==='dash'){
      const a=towards(e,pos);
      for(let n=0;n<18;n++)g.nav.move(e,.2*Math.sin(a),.2*Math.cos(a));
    }
    if(kind==='intercept')for(const ally of g.enemies)if(ally.hp&&ally.copy)ally.shield=ally.maxShield=55;
    if(['veil','storm','sand','perfume','curtain'].includes(kind))g.smoke.push({...pos,life:5});
    if(['stun','spray','mist','decoy','snare','suppress','shock','disarm','weaken','storm','veil','sand','perfume'].includes(kind)){
      g.emit('blast',{pos,r:c.x?6:3.4});
      for(const p of party)if(p.hp&&d(p,pos)<(c.x?6:3.4)&&g.nav.sight(pos,center(p))){
        if(['shock','snare','sand'].includes(kind))damage(p,c.x?26:12,e);
        if(kind==='weaken'){p.mark=6;p.weakUntil=g.time+6}
        else if(kind==='suppress'&&!p.id)for(const k in p.cd)p.cd[k]+=4;
        else if(p.id)p.cool=Math.max(p.cool,c.x?2:1);
        else if(['spray','mist','perfume','veil','sand','storm'].includes(kind))p.flash=.72;
        else p.freeze=Math.max(p.freeze,c.x?1.4:.7);
      }
    }
    if(kind==='jump')e.jump=.83;
    if(kind==='guard')e.shield=e.maxShield=69;
    if(kind==='wall'&&!s.wall){
      const z=e.z+Math.sign(pos.z-e.z)*2.2;
      const trial=[e.x,z,3,.31,2.1];
      if([-1.7,0,1.7].every(dx=>g.nav.can(e.x+dx,z))&&![...party,...g.enemies].some(o=>inside(o.x,o.z,trial,.5))){
        s.wall=at(e.x,z,1.05);s.wall.until=g.time+5;g.nav.refresh();g.emit('doors');
      }
    }
    if(kind==='smoke')g.smoke.push({...pos,life:4});
    if(['alarm','trap'].includes(kind))e.trap={...pos,until:g.time+8};
    if(['camera','scan'].includes(kind)){
      for(const p of party)if(d(p,pos)<8)p.mark=4;
      g.emit('scan',{pos});
    }
    if(['pulse','barrage'].includes(kind)){
      for(const p of near)if(g.nav.sight(pos,center(p)))damage(p,kind==='barrage'?42:19,e);
      g.emit('blast',{pos,r:3.4});
    }
    if(kind==='lock')for(const p of near){if(p.id)p.cool=1.8;else p.freeze=1.4}
    if(kind==='beam'){
      g.emit('cannon',{from:c.from,to:c.end});
      for(const p of party)if(ball(c.from,c.end,center(p),1.15)<1)damage(p,48,e);
    }
  }
  function tick(e,dt){
    const t=g.time;
    for(const k of ['cool','flash','visible','hit','load','alert'])e[k]-=dt;
    for(const k of ['stun','nearsight','suppressed','deaf'])e.kit[k]=Math.max(0,e.kit[k]-dt);
    if(e.kit.suppressed)e.cast=null;
    e.age+=dt;
    if(e.boost&&e.hit<-.6)e.hp=Math.min(e.max,e.hp+dt*4);
    if(e.jump>0){e.jump=Math.max(0,e.jump-dt);e.y=6*e.jump*(.83-e.jump)}
    if(e.trap){
      if(t>e.trap.until)e.trap=null;
      else if(party.some(p=>p.hp&&d(p,e.trap)<1.85)){
        for(const p of party)if(d(p,e.trap)<3){p.mark=4;damage(p,12,e)}
        g.emit('blast',{pos:e.trap,r:2});e.trap=null;
      }
    }
    if(e.flash>0||e.kit.stun){e.cast=null;return}
    if(e.cast){
      if(t>=e.cast.endTime){execute(e,e.cast);e.cast=null}
      return;
    }
    const rank=p=>d(p,e)-(s.learned.includes('rescue')&&(p.action||p.saving)?9:0);
    const p=e.target=party.filter(p=>p.hp&&(!e.kit.nearsight||d(e,p)<3.2)&&canSee(g,e,p)).sort((a,b)=>rank(a)-rank(b))[0];
    if(p){seen=center(p);signal=t+2}
    const last=p||(t<signal?seen:e.alert>0&&!e.kit.deaf?e.last:null);
    const partner=g.enemies.find(o=>o!==e&&o.copy&&o.hp&&(o.cast||o.load>0)&&d(e,o)<9);
    const goal=last||partner||e.flank;
    e.yaw+=clamp(diff(towards(e,goal),e.yaw),-6*dt,6*dt);
    const fast=e.boost||t<e.fast;
    const melee=e.gun==='knife';
    if(!p||d(e,p)>(melee?1.53:13))g.nav.steer(e,goal,fast?5:3.45,dt,.44);
    else g.nav.move(e,Math.sin(t*2+e.id)*dt*1.67,0);
    if(!p||e.load>0||Math.abs(diff(towards(e,p),e.yaw))>.32)return;
    if(t>=e.next&&!e.kit.suppressed){
      const x=!e.usedX&&t>=nextX;
      let i=x?3:e.cd.findIndex(v=>t>=v);
      if(!x&&s.learned.includes('stack')&&e.cd[1]<=t&&party.some(q=>q!==p&&q.hp&&d(q,p)<3))i=1;
      if(i>=0){
        const kind=abilities[e.identity][i],from=center(e),pos=center(p);
        if(s.learned.includes('smoke')&&g.smoke.length&&i===1)Object.assign(pos,g.smoke.at(-1));
        const k=29/Math.max(d(e,p),1);
        e.cast={kind,key:'QCEX'[i],at:t,from,pos,end:at(from.x+(pos.x-from.x)*k,from.z+(pos.z-from.z)*k,1.34),endTime:t+(x?2.55:.73),x};
        if(x){e.usedX=true;e.kit.X=0;nextX=t+4.5;g.say('ECHO  /  '+e.identity+'  ·  X',2.45)}
        else e.cd[i]=t+replica.cooldown*replica.cooldownScale[level];
        e.next=t+4;g.emit('lock');return;
      }
    }
    if(e.cool>0)return;
    if(melee){
      if(d(e,p)<1.85){
        e.cool=.83;e.fire=t;g.emit('copy-slash',{who:e});
        damage(p,22,e);
      }
      return;
    }
    const gun=guns[e.gun],hit=g.rand()<clamp(.76+.041*level-d(e,p)*.019-(gun.capacity-e.ammo)%4*.05,.23,.74);
    const to=center(p);if(!hit)to.x+=.8;
    if(hit)damage(p,gun.damage.body*replica.gunFactor,e);
    g.emit('shot',{from:raised(e,e.eye),to,who:e,hit});e.fire=t;
    e.cool=Math.max(.17-level*.009,gun.delay)*(fast?.74:1)+(e.ammo%4?0:.51);
    if(!--e.ammo){e.ammo=gun.capacity;e.load=2.5;g.emit('reload',{who:e})}
  }
  return {observe,snapshot,deploy,tick};
}
