import * as T from 'three';
import {distance} from '../../maps/arena.js';
import {concealed} from './scenario-hunters.js';

const tau=2*Math.PI,up=new T.Vector3(0,1,0);
const mint=0x5affbf,ice=0x62dfff,amber=0xffbe61,lilac=0xc299ff;
const colors={heat:0xff943b,pull:lilac,drag:lilac,spread:ice,charge:lilac,echo:lilac,
  trigger:amber,decoy:0xff95ce,armed:0xff95ce,fireline:amber,aid:mint,fence:ice,
  link:mint,rescue:mint,slow:ice,guard:mint,shock:ice,markedHit:0xffefaa,counter:amber,focus:amber,crack:amber};
const sounds={
  heat:'cardHeat',pull:'cardPull',spread:'cardSpread',charge:'cardCharge',echo:'cardEcho',
  trigger:'cardTrap',decoy:'cardDecoy',fireline:'cardLine',fence:'cardFence',aid:'cardAid',
  heal:'cardHeal',link:'cardLink',rescue:'cardRescue',shock:'cardShock',
  counter:'cardBreak',focus:'cardFocus',crack:'cardBreak'
};

// Pick one spatial cue for a simultaneous group, favouring the listener's
// own rescue/shield over distant combat. Never queue stale effects.
function cardAudio(game,audio){
  const last=new Map();
  let next=0,pending=null;
  return {
    offer(e,eye){
      const name=e.kind==='wall'?(e.cover?'cardCover':'cardSupport'):sounds[e.kind];
      if(!name||game.time<next||game.time-(last.get(name)??-1)<.38)return;
      const local=e.target===eye||e.ally===eye||e.owner===eye;
      const source=e.kind==='shock'?e.owner:e;
      const d=distance(eye,source);
      if(d>22||game.skills.separated(eye,source))return;
      const rank=(local?4:e.r?2:1)-d/18;
      if(!pending||rank>pending.rank)pending={name,source,rank};
    },
    flush(){
      if(!pending)return;
      const {name,source}=pending;
      audio.play(name,0,source);
      last.set(name,game.time);next=game.time+.16;pending=null;
    },
    clear(){last.clear();next=0;pending=null;}
  };
}

// Thin boundaries leave the floor clear for enemy wind-ups and acid. All
// rings, brackets, links and sparks share a single bounded instance buffer.
export function cardEffects(root,game,audio){
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:.78
  }),768);
  batch.name='Card cues';batch.frustumCulled=false;batch.visible=false;batch.count=0;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.setColorAt(0,new T.Color());batch.instanceColor.setUsage(T.DynamicDrawUsage);
  root.add(batch);
  const stamp=new T.Object3D(),axis=new T.Vector3(),color=new T.Color(),probe=new T.Vector3();
  const mixer=cardAudio(game,audio),active=[],marked=new Set();
  function bar(x,y,z,dx,dy,dz,width,tint,strength){
    if(batch.count>=batch.instanceMatrix.count||strength<=0)return;
    const length=axis.set(dx,dy,dz).length();
    if(length<.001)return;
    stamp.position.set(x+dx*.5,y+dy*.5,z+dz*.5);
    stamp.quaternion.setFromUnitVectors(up,axis.multiplyScalar(1/length));
    stamp.scale.set(width,length,width);stamp.updateMatrix();
    batch.setMatrixAt(batch.count,stamp.matrix);
    batch.setColorAt(batch.count++,color.setHex(tint).multiplyScalar(strength));
  }
  function plus(x,y,z,size,tint,alpha){
    bar(x-size,y,z,2*size,0,0,size*.5,tint,alpha);
    bar(x,y,z-size,0,0,2*size,size*.5,tint,alpha);
  }
  function clear(){
    active.length=0;batch.visible=false;batch.count=0;mixer.clear();
  }
  function receive(kind,e){
    if(kind==='start'||kind==='end'||kind==='travel'||kind==='waveComplete'||kind==='boarding'){clear();return;}
    if(kind!=='cardFx'||game.intermission||game.collapse||game.station?.boarding)return;
    if(e.target&&concealed(e.target))return;
    const eye=game.me.hp?game.me:game.bots.find(b=>b.hp)||game.me;
    mixer.offer(e,eye);
    if(e.kind==='heal')return; // The health pulse uses the existing healing view.
    const field=e.line||e.kind==='heat'||e.kind==='aid';
    const group=field?'field':e.r?'burst':'accent';
    const life=e.life??(group==='accent'?.32:.5);
    // Co-located explosions share the widest front. Inward pulls and
    // countdowns carry different timing information and stay distinct.
    const front=group==='burst'&&e.kind!=='pull'&&e.kind!=='charge';
    const same=active.find(a=>front&&a.front?distance(e,a)<.85&&game.time-a.at<.2:
      a.kind===e.kind&&(e.target?a.target===e.target:e.line?a.line===e.line:distance(e,a)<.28));
    if(same){
      if(front&&same.r>=e.r)return;
      if(!front&&game.time-same.at<.09&&e.kind!=='aid')return;
      active.splice(active.indexOf(same),1);
    }
    active.push({...e,front,group,life,at:game.time});
    if(active.length>48){
      const i=active.findIndex(a=>a.group==='accent');
      active.splice(Math.max(0,i),1);
    }
  }
  function ring(o,r,y,tint,strength,width,clip=false,elapsed=0){
    const count=32;
    for(let i=0;i<count;i++){
      const a=(i+.5)*tau/count,c=Math.cos(a),s=Math.sin(a);
      const x=o.x+c*r,z=o.z+s*r;
      probe.set(x,y,z);
      if(clip&&(!game.arena.open(o,probe)||game.skills.separated(o,probe)))continue;
      const half=r*(i%4===0?.095:.073);
      bar(x+s*half,y,z-c*half,-2*s*half,0,2*c*half,width,tint,strength*(i/count<elapsed?.23:1));
    }
  }
  function radial(e,u,tint,alpha,eye){
    const {kind,r}=e,o=e.target||e;
    const y=game.arena.ground(o.x,o.z)+.055;
    if(kind==='aid'){
      const used=e.aid.has(eye);
      if(used)alpha*=.22;
      ring(o,r,y,tint,alpha,.04,false,u);
      for(let i=0;i<8;i++){
        const a=tau*i/8,x=o.x+Math.cos(a)*(r-.32),z=o.z+Math.sin(a)*(r-.32);
        if(!used)plus(x,y,z,.13,tint,alpha*1.4);
      }
      return;
    }
    if(kind==='charge'){
      ring(o,.38+.68*(1-u),y+.18+.78*(1-u),tint,1.25,.035);
      return;
    }
    const heat=kind==='heat',pull=kind==='pull';
    const radius=heat?r:pull?r*(1-u):r*(1-(1-u)**3);
    const pulse=heat?1-(u*3)%1:1-u;
    ring(o,radius,y,tint,alpha*(.7+.5*pulse),.041,true,heat?u:0);
    for(let i=0;i<12;i++){
      const a=tau*i/12+u*(pull?.65:.14),c=Math.cos(a),s=Math.sin(a);
      const d=radius*(heat?.8+.09*Math.cos(i*7+u*18):.95);
      const x=o.x+d*c,z=o.z+d*s;
      probe.set(x,y,z);
      if(!game.arena.open(o,probe)||game.skills.separated(o,probe))continue;
      if(heat){
        const flicker=(i*.618+u*5)%1,h=.08+.26*(1-flicker);
        bar(x,y,z,.08*s,h,.08*c,.043,tint,alpha);
        bar(x+.08*s,y+h,z+.08*c,-.075*s,h*.52,-.075*c,.024,amber,alpha*(1-flicker));
        continue;
      }
      const step=pull?-.55:.12*pulse,h=pull?.05:.4*pulse;
      bar(x,y,z,c*step,h,s*step,.034,tint,alpha);
    }
  }
  function boundary(e,u,alpha){
    const [a,b]=e.line,dx=b.x-a.x,dz=b.z-a.z;
    const len=Math.hypot(dx,dz)||1,c=dx/len,s=dz/len;
    const fire=e.kind==='fireline',fence=e.kind==='fence';
    const r=e.r*(fire?1-(1-u)**3:1);
    const y=game.arena.ground(a.x,a.z)+.06;
    const shield=e.cover&&e.wall.age<=8;
    for(const side of [-1,1]){
      const x=a.x-side*s*r,z=a.z+side*c*r;
      const tint=fire?amber:fence?ice:shield&&(!e.support||side===1)?mint:ice;
      bar(x,y,z,dx,0,dz,.044,tint,alpha);
      const end=side===1?b:a;
      for(let j=0;j<12;j++){
        const angle=Math.atan2(dz,dx)+(side===1?-.5:.5)*Math.PI+j*tau/24;
        const ox=r*Math.cos(angle),oz=r*Math.sin(angle);
        bar(end.x+ox,y,end.z+oz,r*Math.cos(angle+tau/24)-ox,0,r*Math.sin(angle+tau/24)-oz,.04,tint,alpha);
      }
      for(let j=0;j<8;j++){
        const t=(j+.5)/8;
        if(fence)bar(x+dx*t,y,z+dz*t,side*2*s*r+c*.46,0,-side*2*c*r+s*.46,.024,tint,alpha*.4);
        else if(fire)bar(x+dx*t,y,z+dz*t,0,.55*(1-u),0,.05,tint,alpha);
        else bar(x+dx*t,y,z+dz*t,side*s*.2,0,-side*c*.2,.04,tint,alpha*(1-u));
      }
    }
  }
  function accent(e,u,tint,alpha,eye){
    const {target:q,kind}=e;
    const base=game.arena.ground(q.x,q.z)+(q.height||0);
    const y=base+(kind==='drag'||kind==='rescue'?.32:1.05);
    if(kind==='link'){
      const a=e.ally;
      if(q.hp&&a.hp){
        for(const p of [q,a])ring(p,.68+.22*u,base+.09,tint,alpha,.042);
        if(game.arena.open(q,a))bar(q.x,y,q.z,a.x-q.x,0,a.z-q.z,.036,tint,alpha);
      }
    }else if(kind==='guard'||kind==='slow'){
      const r=kind==='guard'?.62:.48;
      for(let i=0;i<8;i++){
        const a=tau*i/8;
        bar(q.x+r*Math.sin(a),base+.05,q.z+r*Math.cos(a),0,.12+.42*u,0,.035,tint,alpha);
      }
    }else if(kind==='rescue'){
      plus(q.x,base+.08,q.z,.45,tint,alpha);
      ring(q,.88-u*.38,base+.06,tint,alpha,.04);
    }else if(kind==='shock'){
      for(let i=0;i<6;i++){
        const left=i%2?-.22:.22;
        bar(q.x+left,y+.74-i*.23,q.z,-2*left,-.23,0,.055,tint,alpha);
      }
    }else{
      const dir=Math.atan2(eye.z-q.z,eye.x-q.x)+Math.PI*.5;
      for(let j=0;j<6;j++){
        const a=j*tau/6,dx=Math.cos(a)*Math.cos(dir),dz=Math.cos(a)*Math.sin(dir),dy=Math.sin(a);
        const d=kind==='focus'||kind==='drag'?.62-.33*u:.27+.38*u;
        bar(q.x+d*dx,y+d*dy,q.z+d*dz,dx*.16,dy*.16,dz*.16,.04,tint,alpha);
      }
    }
  }
  function update(eye){
    batch.count=0;
    if(game.intermission||game.collapse||game.station?.boarding){clear();return;}
    mixer.flush();
    const limits={field:6,burst:4,accent:8};
    marked.clear();
    for(let i=active.length-1;i>=0;i--){
      const e=active[i],wall=e.wall;
      if(game.time-e.at>=e.life||wall&&!game.skills.objects.has(wall)){
        active.splice(i,1);continue;
      }
      e.range=distance(e.target||e,eye);
    }
    if(!active.length){batch.visible=false;return;}
    active.sort((a,b)=>a.range-b.range||b.at-a.at);
    const crowded=active.filter(e=>e.group!=='accent'&&e.range<18).length>=4;
    for(const e of active){
      const {group,wall,target}=e;
      if(!limits[group]||e.range>28||wall&&(wall.disabled||!wall.owner.hp||wall.age>e.life))continue;
      if(target&&concealed(target))continue;
      if(group==='accent'){
        if(marked.has(target))continue;
        marked.add(target);
      }
      limits[group]--;
      const u=wall?wall.age/e.life:(game.time-e.at)/e.life;
      const fade=Math.min(1,(1-u)*(group==='field'?7:2));
      const alpha=fade*fade*(group==='accent'?1.1:crowded?.46:.82);
      const tint=colors[e.kind];
      if(e.line)boundary(e,u,alpha);
      else if(group==='accent')accent(e,u,tint,alpha,eye);
      else radial(e,u,tint,alpha,eye);
    }
    batch.visible=batch.count>0;
    if(batch.visible)batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
  }
  return {receive,update};
}
