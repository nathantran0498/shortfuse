import {labLayout} from '../src/maps/lab-layout.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createArena,distance,feet} from '../src/maps/arena.js';
import {advanceJump,jump} from '../src/core/movement.js';
import {heroes,startKit,tickKit} from '../src/agents/agents.js';
import {bankLayout} from '../src/maps/bank-layout.js';
import {Objective} from '../src/modes/pvp/objective.js';
import {bridgeOccludes,peakDistance,templeLayout} from '../src/maps/temple-layout.js';
import {planRound,plans,coverWithSmoke} from '../src/bots/tactics.js';
import {teamSize} from '../src/ui/draft.js';
import {nextBots} from '../src/ui/profile.js';
import {gates} from '../src/modes/pvp/rounds.js';
import {roundHonors} from '../src/audio/announcer.js';
import {metre} from '../src/agents/skills.js';

function modelLayout(name) {
  const data=readFileSync(new URL(`../assets/models/${name}.glb`,import.meta.url));
  const {nodes}=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  return nodes.find(n=>n.name===name).extras;
}
const quay=modelLayout('Quay');
function walk(arena,from,to) {
  const p={...from,height:0};
  let path=0;
  for(let i=0;i<45 && distance(p,to)>.01;i++) {
    const next=arena.next(p,to);
    assert(next,'unreachable '+JSON.stringify([p,to]));
    const n=Math.ceil(distance(p,next)/.14);
    const dx=(next.x-p.x)/n,dz=(next.z-p.z)/n;
    path+=distance(p,next);
    for(let j=0;j<n;j++) arena.move(p,dx,dz);
  }
  assert(distance(p,to)<.01,'blocked '+JSON.stringify([from,p,to]));
  return path;
}
const roster=[0,1].flatMap(team=>heroes.slice(0,teamSize(true)).map((hero,slot)=>({hero,slot,team,brain:{},hp:100,kills:0})));

test('team sizes, names and ACE count match the selected mode',()=>{
  assert.equal(teamSize(false),3);
  assert.equal(teamSize(true),5);
  assert.equal(new Set(nextBots('Rin',9)).size,9);
  const team=roster.map(p=>({...p}));
  team[0].kills=3;
  assert.equal(roundHonors(team,0,1)[0].id,'flawless');
  team[0].kills=5;
  assert.equal(roundHonors(team,0,1)[0].id,'ace');
});

for(const layout of [quay,templeLayout(),bankLayout(),labLayout()]) {
  const map=layout.name||'Quay';
  test(map+' allows setup on both sites from every defender spawn before gates fall',()=>{
    const arena=createArena(layout),seen=new Set();
    arena.setGates(gates);
    const [x,z]=layout.bomb;
    for(const {team,slot} of roster) {
      const p=arena.spawn(team,slot);
      assert(arena.clear(p.x,p.z));
      seen.add(JSON.stringify(p));
      if(team) walk(arena,p,{x,z});
      else for(const site of layout.sites) {
        assert(site.z-3-gates[0]>=1.99*metre);
        assert(walk(arena,p,site)/6.35<30);
        const front={x:site.x,z:site.z-3};
        walk(arena,site,front);
        arena.move(front,0,-4);
        assert(front.z>gates[0]);
      }
    }
    assert.equal(seen.size,10);
    assert(!arena.open(...layout.sites));
  });

  test(map+' covers both sites in buy and keeps all planned lanes reachable',()=>{
    const arena=createArena(layout);
    for(const style of plans) for(const side of [0,1]) {
      arena.setGates(gates);
      const order=planRound(layout,roster,arena,style,side);
      const posts=new Set();
      for(const p of roster.filter(p=>!p.team)) {
        const {hold}=order.assignments.get(p);
        posts.add(JSON.stringify(hold));
        walk(arena,arena.spawn(0,p.slot),hold);
      }
      assert.equal(posts.size,5);
      arena.setGates(null);
      const routes=roster.filter(p=>p.team).map(p=>order.assignments.get(p));
      if(style==='default') assert.deepEqual(routes.map(r=>r.lane).sort(),['A','A','B','B','mid']);
      if(style==='flank') assert.equal(routes.filter(r=>r.flank).length,1);
      if(style==='push') assert(routes.every(r=>r.lane===order.main.name));
      for(const [i,task] of routes.entries()) {
        let start=arena.spawn(1,i);
        for(const target of [...task.route,task.hold,task.site]) {
          walk(arena,start,target);
          start=target;
        }
      }
      const controller=roster.find(p=>p.team && p.hero==='Bastion');
      Object.assign(controller,{x:order.main.x,z:9,kit:{E:1}});
      const smokes=[];
      const skills={objects:[],cast:(p,key,yaw,pitch,buy,pos)=>smokes.push(pos)};
      assert(coverWithSmoke(controller,order,{layout},skills,arena,null,25));
      assert(smokes[0].z>order.main.z);
      assert(!coverWithSmoke(controller,order,{layout},skills,arena,null,26));
    }
  });
}

test('Temple bridge and tunnel connect to both sites and the rear path',()=>{
  const arena=createArena(templeLayout());
  assert(bridgeOccludes({x:4,y:1.63,z:-21},{x:4,y:1.63,z:6}));
  assert(!bridgeOccludes({x:4,y:1.63,z:-21},{x:4,y:4.8,z:-12}));
  assert(!bridgeOccludes({x:-4,y:1.63,z:-21},{x:-4,y:1.63,z:6}));
  assert.equal(arena.ground(4,-7),3.2);
  assert.equal(arena.ground(-4,-7),0);
  assert.equal(arena.ceiling(-4,-7),3.14);
  for(const x of [-4,4]) {
    const exit={x,z:6.6};
    walk(arena,{x,z:-21},exit);
    for(const site of templeLayout().sites) {
      const turn={x:Math.sign(site.x)*11.5,z:10.2};
      walk(arena,exit,turn);
      walk(arena,turn,site);
    }
    walk(arena,exit,{x:0,z:40});
  }
});

test('Scenic peaks stay outside the arena and both spawns have solid corner walls',()=>{
  const layout=templeLayout(),arena=createArena(layout);
  for(let i=0;i<78;i++) {
    const a=i*2.39996,r=peakDistance(a,56,22,layout.bounds);
    assert(Math.abs(r*Math.cos(a))>=31+22 || Math.abs(r*Math.sin(a))>=43+22);
  }
  for(const side of [-1,1]) for(const end of [-1,1]) {
    for(const height of [0,.7,3.22]) {
      const p={x:side*16,z:end*38,height};
      assert(arena.clear(p.x,p.z));
      for(let i=0;i<40;i++) arena.move(p,0,end*.15);
      assert(Math.abs(p.z)<(end===1?40:41));
      assert(!arena.clear(side*16,end*42));
      assert(!arena.clear(side*28,end*39));
    }
  }
});

test('Tunnel screens break straight sightlines and leave a walkable zigzag under the roof',()=>{
  const layout=templeLayout(),arena=createArena(layout);
  const screens=layout.walls.filter(w=>w[5]==='screen');
  assert.equal(screens.length,3);
  for(const [x,z,w,d,h] of screens) {
    assert(h>1.86 && h<arena.ceiling(x,z));
    assert(!arena.clear(x,z));
  }
  for(let x=-7.6;x<-1.33;x+=.2) assert(!arena.open({x,z:-20},{x,z:5}));
  const start={x:-4.6,z:-21},exit={x:-4.6,z:6.6};
  const path=walk(arena,start,exit);
  assert(path>distance(start,exit) && path<34);
  walk(arena,exit,start);
});

test('All four Temple site perches require a high jump, support a landing and let agents drop back down',()=>{
  const layout=templeLayout(),arena=createArena(layout);
  const sites=new Objective(layout,arena);
  const perches=arena.boxes.filter(b=>b.perch && sites.siteAt({x:(b.left+b.right)/2,z:(b.near+b.far)/2}));
  assert.equal(perches.length,4);
  for(const b of perches) {
    const x=(b.left+b.right)/2,z=(b.far+b.near)/2;
    assert(b.height>=2.5*metre && b.height<=2.7*metre);
    const dir=Math.sign(x-layout.sites.find(s=>s.x*x>0).x);
    const p={hero:'Myth',hp:100,x:x-dir*2.9,z,height:0,ground:0,rise:0,team:1};
    const sounds=[],audio={play:id=>sounds.push(id)};
    assert(arena.clear(p.x,z));
    jump(p);
    for(let i=0;i<40;i++) {advanceJump(p,.02);arena.move(p,.125*dir,0);}
    assert.equal(p.ground,0);
    assert(!arena.perchAt(p.x,z));
    startKit(p,true,true);
    p.kit.flight=.33;
    tickKit(p,.33);
    assert(p.rise>10);
    for(let i=0;i<62;i++) {
      advanceJump(p,.02,audio);
      const y=feet(p);
      if(Math.abs(p.x-x)>.07) arena.move(p,.125*dir,0);
      assert(Math.abs(y-feet(p))<1e-7);
    }
    assert.equal(p.ground,b.height);
    assert.equal(p.height,0);
    assert.equal(p.rise,0);
    assert.deepEqual(sounds,['land']);
    assert(arena.clear(x,z,feet(p)));
    assert(!arena.clear(x,z));
    const objective=new Objective(layout,arena);
    objective.carrier=p;
    assert(objective.siteAt(p));
    assert(!objective.action(p));
    objective.drop(p);
    const drop=objective.position;
    assert(arena.clear(drop.x,drop.z));
    const ally={...drop,team:1,hp:100};
    assert.equal(objective.pickup([ally]),ally);
    const site=layout.sites.find(s=>s.x*x>0);
    assert(arena.next(p,site));
    for(let i=0;i<18;i++) arena.move(p,-dir*.125,0);
    assert.equal(p.ground,0);
    assert.equal(p.height,b.height);
    for(let i=0;i<40;i++) advanceJump(p,.02,audio);
    assert.equal(feet(p),0);
    assert.deepEqual(sounds,['land','land']);
  }
});

test('Bank has two separate site levels, independent routes and shorter defensive rotations',()=>{
  const layout=bankLayout(),arena=createArena(layout);
  assert.deepEqual(layout.bounds.map(n=>2*n/metre),[64,78]);
  assert(!arena.open({x:0,z:-31},{x:0,z:9}));
  for(const site of layout.sites) {
    const s=site.name==='A'?1:-1;
    assert.equal(arena.ground(site.x,site.z),s*4.6);
    const main={x:s*26,z:0},mid={x:s*14,z:10};
    const attackers=[],defenders=[];
    for(let slot=0;slot<5;slot++) {
      const start=arena.spawn(1,slot);
      attackers.push(walk(arena,start,site));
      defenders.push(walk(arena,arena.spawn(0,slot),site));
    }
    assert(Math.max(...defenders)<Math.min(...attackers));
    for(const [entrance,blocked] of [[main,[s*14,10,10,6,12]],[mid,[s*26,0,16,2,12]]]) {
      arena.setWalls([blocked]);
      walk(arena,arena.spawn(1,0),entrance);
      walk(arena,entrance,site);
      arena.setWalls([]);
    }
    const objective=new Objective(layout,arena);
    const agent={...site,hp:100,team:1};
    objective.carrier=agent;
    assert.equal(objective.hold(agent,4),'planted');
    assert.equal(objective.hold({...agent,team:0},7),'defused');
  }
});

test('Bank perches use the local storey for jumping, landing and dropped equipment',()=>{
  const arena=createArena(bankLayout());
  const perches=arena.boxes.filter(b=>b.perch && b.height-b.base>2);
  assert.equal(perches.length,7);
  for(const b of perches) {
    const x=(b.left+b.right)/2,z=(b.near+b.far)/2,ground=arena.ground(x,z);
    const edge=arena.dropPoint({x,z});
    assert(edge && arena.clear(edge.x,edge.z));
    assert.equal(arena.ground(edge.x,edge.z),ground);
    assert(!arena.clear(x,z));
    const h=b.height-ground;
    assert(h>=2.5*metre && h<=2.7*metre);
    const p={...edge,hero:'Myth',hp:100,height:0,ground,rise:0};
    startKit(p,true,true);
    p.kit.flight=.33;tickKit(p,.33);
    for(let i=0;i<58;i++) {
      advanceJump(p,.02);
      if(i>=22 && i<38) arena.move(p,(x-edge.x)/16,(z-edge.z)/16);
    }
    assert.equal(feet(p),b.height);
    assert(distance(p,{x,z})<.01);
    assert.equal(p.height,0);
    for(let i=0;i<16;i++) arena.move(p,(edge.x-x)/16,(edge.z-z)/16);
    for(let i=0;i<40;i++) advanceJump(p,.02);
    assert.equal(feet(p),ground);
  }
});

test('Bank entrances stop a high jump under each lintel, including the basement',()=>{
  const arena=createArena(bankLayout());
  for(const x of [25.5,-25.5]) {
    const ground=arena.ground(x,5.9);
    const p={x,z:4.55,ground,height:2.7,rise:0};
    arena.move(p,0,.5);
    assert.equal(p.z,4.55);
    p.height=0;
    arena.move(p,0,.5);
    assert.equal(p.z,5.05);
    assert(p.headroom>1.95 && p.headroom<2.1);
  }
});

test('Every five-player defense gets distinct posts, including Speare and Dune',()=>{
  const layout=bankLayout(),arena=createArena(layout);
  for(let mask=0;mask<2**heroes.length;mask++) {
    const players=heroes.filter((_,i)=>mask & (1<<i)).map(hero=>({team:0,hero}));
    if(players.length!==5) continue;
    const order=planRound(layout,players,arena);
    const posts=players.map(p=>order.assignments.get(p).hold);
    assert.equal(new Set(posts.map(p=>JSON.stringify(p))).size,5);
    assert(posts.every(p=>arena.clear(p.x,p.z)));
  }
});

test('all agents clear the staff door and land on the office desk or vault stacks during setup',()=>{
  const arena=createArena(bankLayout());
  arena.setGates(gates);
  for(const hero of heroes) for(const side of [-1,1]) for(const dt of [.016,.033]) {
    const x=26*side,z=26.15;
    const p={hero,x,z,hp:100,height:0,rise:0,ground:arena.ground(x,z)};
    startKit(p,true,true);
    arena.move(p,0,0);
    jump(p);
    for(let i=0;i<1/dt;i++) {
      advanceJump(p,dt);
      if(p.z>23.25) arena.move(p,0,-6.35*dt);
    }
    const top=arena.perchAt(x,23.2);
    assert(top && Math.abs(p.z-23.2)<.2,hero+' failed to clear the doorway');
    assert.equal(p.ground,top.height);
    assert.equal(p.height,0);
    for(let i=0;i<1/dt;i++) {
      advanceJump(p,dt);
      if(p.z>20) arena.move(p,0,-6.35*dt);
    }
    assert.equal(feet(p),arena.ground(x,20));
  }
});

for(const map of [templeLayout(),quay,labLayout()]) test(map.name+' has boosts reachable with Phi Bộ only and a safe drop',()=>{
  const arena=createArena(map);
  const perches=arena.boxes.filter(b=>b.perch);
  assert.equal(perches.length,map.name==='Lab'?8:10);
  for(const b of perches) {
    assert(b.height>=2.5*metre && b.height<=2.7*metre);
    const x=(b.left+b.right)/2,z=(b.near+b.far)/2;
    const start=[[b.left-1.1,z,1,0],[b.right+1.1,z,-1,0],[x,b.near-1.1,0,1],[x,b.far+1.1,0,-1]]
      .find(([u,v])=>arena.clear(u,v));
    assert(start,'No approach at '+x+','+z);
    const [u,v,dx,dz]=start;
    const p={x:u,z:v,hero:'Myth',team:1,hp:100,height:0,ground:0,rise:0};
    startKit(p,true,true);
    for(const skill of [false,true]) {
      Object.assign(p,{x:u,z:v});
      if(skill) {p.kit.flight=.33;tickKit(p,.33);}
      else jump(p);
      for(let i=0;i<70;i++) {
        advanceJump(p,.02);
        if(!arena.perchAt(p.x,p.z)) arena.move(p,dx*.12,dz*.12);
      }
      assert.equal(p.ground,skill?b.height:0,'Unexpected landing at '+x+','+z);
      assert.equal(p.height,0);
    }
    const drop=arena.dropPoint(p);
    assert(drop && arena.clear(drop.x,drop.z));
    arena.move(p,-dx*.58,-dz*.58);
    assert.equal(feet(p),b.height);
    for(let i=0;i<40;i++) advanceJump(p,.02);
    assert.equal(feet(p),0);
  }
});

for(const map of [templeLayout(),quay,labLayout()]) test(map.name+' boundary matches solid walls, even above the highest jump',()=>{
  const arena=createArena(map);
  const inside=(x,z)=>map.outline.reduce((count,[a,b],i)=>{
    const [c,d]=map.outline[(i+1)%map.outline.length];
    return count+Number((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b));
  },0)%2;
  let clipped=0;
  for(let x=-31;x<=31;x+=.5) for(let z=-map.bounds[1]+.25;z<map.bounds[1];z+=.5) {
    if(inside(x,z)) continue;
    clipped++;
    assert(!arena.clear(x,z,6.2),'Outside boundary at '+x+','+z);
  }
  assert(clipped>(map===quay?3000:2000));
});

test('Temple keeps the ascent, upper walkway and damp passage under solid roofs',()=>{
  const layout=templeLayout(),arena=createArena(layout);
  assert.equal(layout.canopies.length,2);
  for(const [x,z,w,d,top,bottom] of layout.canopies) {
    assert(top>bottom && w>=7 && d>=25);
    for(let u=-19.9;u<5;u+=.25) {
      assert.equal(arena.ceiling(x,u),bottom);
      assert(bottom-arena.ground(x,u)>2);
    }
    const p={x,z,ground:arena.ground(x,z),height:0,hero:'Myth',hp:100,team:1,rise:0};
    startKit(p,true,true);
    arena.move(p,0,0);
    p.kit.flight=.33;
    tickKit(p,.33);
    let peak=0;
    for(let i=0;i<90;i++) {
      advanceJump(p,.016);
      peak=Math.max(peak,feet(p)+1.88);
      assert(feet(p)+1.88<=bottom+1e-6);
    }
    assert(Math.abs(peak-bottom)<1e-6);
    assert.equal(p.height,0);
  }
});

test('Temple shrine separates the full A and B courts even during a jump from a boost',()=>{
  const layout=templeLayout();
  // Keep only the core masonry above the maximum possible eye height.
  const highestEye=2.7*metre+3*metre+1.7*metre;
  const core=createArena({...layout,walls:layout.walls.filter(w=>w[4]>highestEye && w[5]==='wall')});
  const corners=layout.sites.map(site=>[-5,5].flatMap(dx=>[-5,5].map(dz=>({x:site.x+dx,z:site.z+dz}))));
  for(const a of corners[0]) for(const b of corners[1]) {
    assert(!core.open(a,b) && !core.open(b,a));
  }
});

for(const layout of [templeLayout(),labLayout()]) test(layout.name+' main routes stay on their own flank and defenders reach each site first',()=>{
  const arena=createArena(layout);
  for(const i of [0,1]) {
    const site=layout.sites[i],s=Math.sign(site.x);
    const order=planRound(layout,roster,arena,'push',i);
    const {route}=order.assignments.get(roster.find(p=>p.team));
    let last=route[0];
    for(const pt of route) {
      assert(pt.x*s>7 && arena.clear(pt.x,pt.z));
      const next=arena.next(last,pt);
      assert(next && next.x*s>7);
      last=pt;
    }
    const times=team=>roster.filter(p=>p.team===team).map(p=>walk(arena,arena.spawn(team,p.slot),site));
    assert(Math.max(...times(0))<Math.min(...times(1)));
  }
});

test('Lab fits the bunker envelope, has two independent Mid entrances and no cross-site angle',()=>{
  const layout=labLayout(),arena=createArena(layout);
  assert.deepEqual(layout.bounds.map(n=>2*n/metre),[56.5,89]);
  const [a,b]=layout.sites;
  const core=createArena({...layout,walls:layout.walls.filter(w=>w[5]==='wall' && w[4]>=arena.ceiling(0,0))});
  for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++) {
    const p={x:a.x+i,z:a.z+j},q={x:b.x-i,z:b.z-j};
    assert(!core.open(p,q) && !core.open(q,p));
    if(Math.max(Math.abs(i),Math.abs(j))<=3) assert(arena.clear(p.x,p.z) && arena.clear(q.x,q.z));
  }
  for(const site of layout.sites) {
    let at={x:2.4,z:5};
    for(const [x,z] of layout.routes.links[site.name]) {
      walk(arena,at,{x,z});
      at={x,z};
    }
    walk(arena,at,site);
  }
});

test('Lab has a continuous Long and Short to each site plus a separate pair of Mid exits',()=>{
  const layout=labLayout(),arena=createArena(layout),r=layout.routes;
  const verify=(line,from=layout.bomb)=>{
    let [x,z]=from,length=0;
    for(const [u,v] of line) {
      assert(arena.clear(u,v) && arena.open({x,z},{x:u,z:v},.34),
        'Blocked painted route '+JSON.stringify([[x,z],[u,v]]));
      length+=Math.hypot(u-x,v-z);
      x=u;z=v;
    }
    return length;
  };
  verify(r.mid);
  for(const site of layout.sites) {
    const n=site.name,main=r[n],short=r.short[n],link=r.links[n];
    const length=verify(main),direct=verify(short);
    assert(length>direct+6);
    assert(main.every(([x,z])=>z<-27 || Math.abs(x)>18));
    assert(short.every(([x,z])=>z>10 || Math.abs(x)<18 && Math.abs(x)>9));
    assert(r.mid.every(([x])=>Math.abs(x)<7));
    const crossover=r.crossovers[n];
    const joins=(lane,[x,z])=>lane.some(([u,v])=>x===u && z===v);
    assert(joins(main,crossover[0]) && joins(short,crossover.at(-1)));
    verify(crossover.slice(1),crossover[0]);
    const ends=[crossover[0],crossover.at(-1)].map(([x,z])=>({x,z}));
    for(const [from,to] of [ends,[ends[1],ends[0]]]) {
      assert(walk(arena,from,to)<7.5,'Bot took the long way around '+n);
    }
    verify(link,r.mid.at(-1));
    verify(r.rear[n],r.mid.at(-1));
    for(const path of [main,short,link]){
      const [x,z]=path.at(-1);
      assert(Math.max(Math.abs(site.x-x),Math.abs(site.z-z))<=3);
    }
  }
  for(const side of [0,1]) {
    const order=planRound(layout,roster,arena,'default',side);
    const lanes=roster.filter(p=>p.team).map(p=>order.assignments.get(p))
      .map(t=>t.lane==='mid'?'mid':t.lane+(t.short?' short':' long'));
    assert.deepEqual(lanes.sort(),['A long','A short','B long','B short','mid']);
  }
});

test('Lab crossovers keep solid jambs and stop high jumps at the lintel',()=>{
  const layout=labLayout(),arena=createArena(layout);
  assert.equal(layout.canopies.length,2);
  for(const [x,z,w,d,,bottom] of layout.canopies) {
    const across=at=>arena.open({x:x-w/2-.5,z:at},{x:x+w/2+.5,z:at},0,1.63,1.63);
    assert(across(z));
    for(const side of [-1,1]) {
      assert(!across(z+side*(d/2+.2)));
      const start=x+side*(w/2+.1),p={x:start,z,height:bottom-1};
      arena.move(p,-side*.2,0);
      assert.equal(p.x,start);
      p.height=0;
      arena.move(p,-side*.2,0);
      assert.notEqual(p.x,start);
      assert.equal(arena.ceiling(p.x,p.z),bottom);
    }
  }
});

test('Shots cannot slip through narrow seams between walls and cover',()=>{
  for(const [layout,rays] of [
    [labLayout(),[[-25.98,-28,-25.98,-24,1.5],[10.02,-4,10.02,-1,1]]],
    [templeLayout(),[[27,-27.83,31,-27.83,1.5],[-7.98,-14.5,-7.98,-11.5,1.6],[-14,15.9,-18,15.9,1.5]]],
    [bankLayout(),[[34.13,32,34.13,39,6],[-34.13,32,-34.13,39,-3]]],
    [quay,[[-7.995,-7,-7.995,-3,1.55],[-24,24.93,-16,24.93,1.6]]],
    [modelLayout('Port'),[[8.4,11,8.4,16,1],[-8.4,-11,-8.4,-16,1]]]
  ]) {
    const arena=createArena(layout);
    for(const [x,z,u,v,y] of rays) {
      assert(!arena.open({x,z},{x:u,z:v},0,y,y),layout.name+' seam near '+[x,z]);
    }
  }
});

test('Lab structural walls shield every opening lane and both rooms, even above crates',()=>{
  const layout=labLayout(),arena=createArena(layout);
  const full=createArena({...layout,walls:layout.walls.filter(w=>w[4]>=layout.overhead())});
  // Rays must be blocked by floor-to-ceiling geometry even with all props removed.
  const row=z=>{
    const points=[];
    for(let x=-30;x<=30;x+=.25) if(arena.clear(x,z)) points.push({x,z});
    return points;
  };
  for(const offset of [0,4,8]){
    const attackers=row(gates[1]-.4+offset),defenders=row(gates[0]+.4-offset);
    for(const a of attackers) for(const b of defenders) assert(!full.open(a,b));
  }
  const rooms=[[],[]];
  for(let z=10.5;z<30;z+=1) for(let x=10.5;x<30;x+=1){
    for(const [side,u] of [[0,x],[1,-x]]) if(full.clear(u,z)) rooms[side].push({x:u,z});
  }
  for(const a of rooms[0]) for(const b of rooms[1]) assert(!full.open(a,b));
});
