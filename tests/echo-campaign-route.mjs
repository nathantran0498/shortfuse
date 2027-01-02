import {stamp,validCheckpoint} from '../src/core/checkpoint.js';
import {battle} from '../src/modes/campaign/breach-combat.js';
import {transitBattle} from '../src/modes/campaign/echo-transit.js';
import {mirageBattle} from '../src/modes/campaign/echo-mirage.js';
import {nexusBattle} from '../src/modes/campaign/echo-nexus.js';
import {campaign,attach,draft,advance,boundary,restore} from '../src/modes/campaign/echo-campaign.js';
import {d,at,towards,raised} from '../src/modes/campaign/breach-path.js';
import {center,canSee,detectable} from '../src/modes/campaign/breach-ai.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const blocks=JSON.parse(readFileSync(new URL('./fixtures/echo-transit-blocks.json',import.meta.url)));
const tick=(g,seconds,input={})=>{for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60,input)};
const first='A',route='truck',roof=false,branch='core';
// A route driven by ordinary movement, aiming and interactions. At every
// intermission discard the world and continue in a newly constructed map.
test('ECHO / clear 16 phases with a JSON round trip at each mid-stage supply stop',()=>{
let stops=0,wins=0;
let run=campaign();
run=advance(run,run,draft(run,()=>0),1);
function load(g){
  attach(g,run);
  {
    g.mode='shop';g.openStore(true);g.buy('med');g.buy('light');g.leaveShop(true);
  }
  return g;
}
function restart(g){
  run.resume=boundary(g,g.s.phase+1);
  const wave=run.stage*4+run.resume.phase-1;
  assert.ok(validCheckpoint(stamp({id:crypto.randomUUID(),mode:'echo',level:'normal',stage:run.stage+1,
    wave,bestWave:wave,party:run.party.map(p=>({hero:p.hero,name:p.hero})),echo:run})), 'live save at wave '+wave);
  let r=restore(JSON.stringify({time:Date.now(),run}));
  assert.ok(r);
  const next=attach([()=>battle(()=>{},1),()=>transitBattle(blocks,()=>{},203),()=>mirageBattle(null,()=>{},301),()=>nexusBattle(null,()=>{},401)][run.stage](),r);
  assert.equal(next.s.phase,run.resume.phase);
  stops++;
  next.mode='shop';next.openStore(true);
  for(const [i,p] of g.party.entries()){
    const q=next.party[i];
    for(const key of ['hero','gun','sidearm','money','hp','armor','ultimate','damage','med','frag','upgrades','chips'])
      assert.deepEqual(q[key],p[key],key+' / '+p.hero+' / stop '+stops);
  }
  next.leaveShop(true);return next;
}
function done(g){
 assert.equal(g.mode,'won',g.objective+' / '+g.detail+' / '+g.time+'s');
 assert.equal(g.s.phase,4);
 assert.equal(g.me.chips.length,++wins);
 if(!g.nexus)run=advance(run,g,draft(g,()=>0),1);
}

{let g=load(battle(()=>{},1)),p=g.me;
  let next=0,old,path,strafe=1;
  for(let frame=0;frame<60*300;frame++){
    if(g.mode==='shop'){
      assert.ok(g.queue<=0);
      g.buy('damage');g.buy('light');g.buy('med');g=restart(g);p=g.me;old=null;continue;
    }
    if(g.mode==='won'||g.mode==='failed')break;
    if(p.hp&&p.hp<=p.max-50&&p.med)g.skill('5');
    if(p.hp&&p.ultimate>=p.ultMax&&!p.boost)g.skill('X');
    const s=g.s,k=s.phase;
    const e=g.enemies.filter(e=>e.hp&&g.nav.sight(raised(p,p.eye),raised(e,e.eye))&&(k>1||g.assault&&e.z>38)&&(!e.hunt?.cloaked||e.visible>0||d(p,e)<2))
      .sort((a,b)=>d(a,p)-d(b,p))[0];
    const target=e?raised(e,e.shield?.35:e.eye+(e.eye>1?.17:0)):g.engaged&&g.boss.hp?g.boss.sockets().Hull:null;
    const gate=s.warehouse==='badge'||s.warehouse==='reader'?s.warehouse:s.route?'warehouse':route;
    const id=k===1?gate:k===2?s.stations[first]?first:first==='A'?'B':'A':k===3?'link':g.engaged?g.boss.hp?'exit':'tunnel':'lift';
    let goal=g.points[id];
    if(k===4&&g.lift===-4.5&&!g.engaged)goal=g.points.exit;
    if(g.engaged&&g.boss.hp){
      // Keep moving across the clear lane to dodge cannon locks and rockets.
      if(p.x*strafe>8)strafe*=-1;
      goal=at(strafe*10,-39);
    }
    if(!old||d(old,goal)>.7||g.time>next){old=goal;path=g.nav.route(p,goal);next=g.time+.7}
    while(path.length&&d(p,path[0])<.2)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    if(target){
      p.yaw=towards(p,target);p.pitch=Math.atan2(target.y-p.y-p.eye,d(p,target));
    }
    const delta=path.length?towards(p,path[0])-p.yaw:0,
      move=path.length&&d(p,goal)>.6&&!(k===3&&s.connected)&&s.status==='active'&&p.hp?1:0;
    g.tick(1/60,{x:-Math.sin(delta)*move,z:Math.cos(delta)*move,run:g.engaged,trigger:!!target,press:true,ads:!!target,use:g.near?.id===id});
  }

 done(g);
}

{let g=load(transitBattle(blocks,()=>{},203)),p=g.me,s=g.s,b=g.boss;
  let goal,path=[],next=0,climbed=false;
  for(let frame=0;frame<360*60;frame++){
    if(g.mode==='shop'){g.buy('light');g.buy('damage');g=restart(g);p=g.me;s=g.s;b=g.boss;goal=null;continue}
    if(g.mode==='won'||g.mode==='failed')break;
    if(g.mode==='ending'){tick(g,17);continue}
    if(p.hp&&p.hp<56&&p.med)g.skill('5');
    if(p.ultimate>=7&&!p.boost)g.skill('X');
    const eye=raised(p,p.eye);
    const enemy=g.enemies.filter(e=>e.hp&&detectable(p,e)&&g.nav.sight(eye,raised(e,e.eye))).sort((a,b)=>d(p,a)-d(p,b))[0];
    const target=enemy?raised(enemy,enemy.shield?.25:enemy.eye):g.engaged&&b.hp?b.sockets().Hull:null;
    if(target){
      p.yaw=towards(p,target);p.pitch=Math.atan2(target.y-eye.y,d(p,target));
    }
    let dest=g.task,ladder=roof&&s.phase===2&&!s.split&&(p.up||!climbed);
    if(s.step===3)dest=at(-.4,90,0);
    if(s.step===5&&!dest)dest=at(.1,58,0);
    if(s.phase===3&&s.connected&&!dest)dest=at(.1,37.5,0);
    if(g.engaged&&b.hp)dest=at(.1,53.8,0);
    if(s.routed)dest=at(.1,0,0);
    if(ladder)dest=at(0,p.up?68:94,0);
    if(p.up)climbed=true;
    if(g.cleaning&&g.enemies.some(e=>e.hp)&&!enemy){
      const e=g.enemies.find(e=>e.hp);dest=e.airborne?at(0,54,0):e;
    }
    if(dest&&(!goal||d(goal,dest)>.5||g.time>next)){
      goal=dest;path=p.up?[goal]:g.nav.route(p,goal);next=g.time+.52;
    }
    while(path.length&&d(p,path[0])<.19)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    const delta=path.length?towards(p,path[0])-p.yaw:0;
    const move=!!dest&&path.length&&d(p,dest)>.57&&s.status==='active'?1:0;
    const use=g.near&&(ladder?g.near.id==='roof':g.near.id!=='roof');
    g.tick(1/60,{use,duck:p.up&&s.beam<9,x:-Math.sin(delta)*move,z:Math.cos(delta)*move,press:true,trigger:!!target,ads:!!target});
  }

 done(g);
}

{let g=load(mirageBattle(null,()=>{},301)),s=g.s,p=g.me;
  for(let frame=0,goal,path=[],next=0;frame<60*340;frame++){
    if(g.mode==='shop'){g.buy('light');g.buy('damage');g.buy('med');g=restart(g);p=g.me;s=g.s;goal=null}
    if(g.mode==='ending'){g.tick(17);continue}
    if(g.mode!=='live')break;
    if(p.hp<70&&p.med)g.skill('5');
    if(p.ultimate>=7&&!p.boost)g.skill('X');
    const eye=raised(p,p.eye);
    const priority=t=>(t.twin?-t.hp*.01:0)+d(t,p);
    const enemy=g.enemies.filter(e=>e.hp&&(!e.carrier||s.found>g.time)&&detectable(p,e)&&canSee(g,p,e)).sort((a,b)=>priority(a)-priority(b))[0];
    let dest=g.task,aim=enemy&&raised(enemy,enemy.shield?.26:enemy.eye);
    if(s.phase===1&&s.vehicle&&s.step===1)dest=at(s.vehicle.x+2*Math.sin(s.vehicle.yaw),s.vehicle.z+2*Math.cos(s.vehicle.yaw),0);
    if(s.phase===2&&s.cleared!==3){
      const c=s.cores[s.selected];
      if(c.until>g.time&&g.nav.sight(eye,raised(c,2.2))){aim=raised(c,2.2)}
      if(g.task?.id==='left'||g.task?.id==='right'){
        if(g.nav.sight(eye,g.task)&&d(p,g.task)<9){aim=g.task}
      }
    }
    if(s.phase===3&&!s.step&&s.found>g.time)dest=s.courier;
    if(g.cleaning)dest=enemy||g.enemies.find(e=>e.hp);
    if(g.engaged)dest=enemy?null:g.enemies.find(e=>e.hp&&e.twin);
    if(s.done)dest=g.points.rally;
    if(aim){p.yaw=towards(p,aim);p.pitch=Math.atan2(aim.y-eye.y,d(p,aim))}
    if(dest&&(!goal||d(goal,dest)>.8||next<g.time)){
      goal={...dest};path=g.nav.route(p,dest);next=g.time+.6;
    }
    while(path.length&&d(path[0],p)<.18)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    const move=dest&&path.length&&d(p,dest)>(dest.time?1.39:dest.hp?1.8:.24)?1:0;
    const delta=move?towards(p,path[0])-p.yaw:0;
    const use=!!g.near&&!['gate','route','lift'].some(v=>g.near.id.startsWith(v));
    g.tick(1/60,{use,trigger:!!aim,press:true,x:-Math.sin(delta)*move,z:Math.cos(delta)*move,ads:!!aim});
  }

 done(g);
}

{let g=load(nexusBattle(null,()=>{},401)),{s,me:p,boss:b,points:q}=g;
  const dt=1/30;
  let goal,path=[],replan=0;
  for(let i=0;i<30*275;i++){
    if(g.mode==='shop'){g.buy('damage');g.buy('med');g.buy('light');g=restart(g);p=g.me;s=g.s;b=g.boss;q=g.points;goal=null}
    if(g.mode==='ending'){g.tick(26);continue}
    if(g.mode!=='live')break;
    if(p.hp&&p.hp<68&&p.med)g.skill('5');
    if(p.hp&&p.ultimate>=7&&!p.boost)g.skill('X');
    const foes=g.enemies.filter(o=>o.hp&&canSee(g,p,o)).sort((a,b)=>d(a,p)-d(b,p));
    const e=foes[0];
    let dest,target;
    if(s.phase===1){
      if(s.laser?.fixed&&s.laser.target===p)dest=at(0,-3,0);
      else if(s.locks.some(Boolean))dest=s.locks[0]?q.pad0:q.pad1;
      else if(!s.stopped)dest=q.bridge;
    }else if(s.phase===2)dest=q.A;
    else if(s.phase===3)dest=s.step?q.print:at(.8,-54,0);
    else dest=!s.step?q.erase:s.step===1?q.court:b.final&&branch==='relay'?q.relay0:at(0,-122,0);
    if(g.cleaning||s.phase===3&&s.step===3)dest=e||g.enemies.find(o=>o.hp);
    if(e)target=e.shield?raised(e,.32):e.type==='Wasp'?center(e):raised(e,e.eye+.17);
    if(!target&&s.phase===3&&!s.stopped)target=q.cell;
    if(!target&&g.engaged&&(!b.final||b.open&&branch==='core'))target=b.core;
    const use=g.near&&g.near.id===dest?.id&&(!e||b.final||p.hp>55);
    if(target){p.yaw=towards(p,target);p.pitch=Math.atan2(target.y-p.y-p.eye,d(p,target))}
    if(dest&&(!goal||d(goal,dest)>.8||replan<=g.time)){
      goal={...dest};path=g.nav.route(p,dest);replan=g.time+.51;
    }
    while(path.length&&d(p,path[0])<.23)path.shift();
    while(path.length>1&&g.nav.clear(p,path[1]))path.shift();
    const move=dest&&path.length&&d(p,dest)>.53?1:0;
    const delta=move?towards(p,path[0])-p.yaw:0;
    g.tick(dt,{x:-Math.sin(delta)*move,z:Math.cos(delta)*move,run:true,trigger:!!target,press:true,use});
  }

 done(g);
}
assert.equal(stops,12);
assert.equal(wins,4);
});
