import {cardSprites,tile} from './card-sprites.js';
import {distance} from '../../maps/arena.js';
import {concealed} from './scenario-hunters.js';

const tau=2*Math.PI;
const mint=0x5affbf,ice=0x62dfff,amber=0xffbe61,lilac=0xc299ff;
const colors={heat:0xff6717,pull:lilac,drag:lilac,spread:ice,charge:lilac,echo:lilac,
  trigger:amber,decoy:0xff95ce,armed:0xff95ce,fireline:amber,aid:mint,fence:ice,
  link:mint,rescue:mint,slow:ice,guard:mint,shock:ice,impact:0xffc179,markedHit:0xffefaa,counter:amber,focus:amber,crack:amber};
const sounds={
  heat:'cardHeat',pull:'cardPull',spread:'cardSpread',charge:'cardCharge',echo:'cardEcho',
  trigger:'cardTrap',decoy:'cardDecoy',fireline:'cardLine',fence:'cardFence',aid:'cardAid',
  heal:'cardHeal',link:'cardLink',rescue:'cardRescue',shock:'cardShock',
  counter:'cardBreak',focus:'cardFocus',crack:'cardBreak'
};

// Only cards that have actually been picked can fire during this wave.
const byCard={1:'heat',2:'pull',10:'counter',13:'spread',14:'focus',24:'trigger',33:'fireline',
  35:'fence',39:'crack',40:'decoy',47:'shock',49:'rescue',51:'link'};
export function cardSounds(party){
  return party.flatMap(p=>p.cards.flatMap(({id})=>{
    if(id===27)return [sounds.aid,sounds.heal];
    if(id===32)return ['cardCover'];
    if(id===34)return ['cardSupport'];
    if(id===38)return [sounds.charge,sounds.echo];
    return byCard[id]?[sounds[byCard[id]]]:[];
  }));
}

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
  const {batch,sprite,floor,finish}=cardSprites(root);
  const probe={x:0,y:0,z:0};
  const mixer=cardAudio(game,audio),active=[],marked=new Set();
  function clear(){
    active.length=0;batch.visible=false;batch.count=0;mixer.clear();
  }
  function receive(kind,e,zone){
    if(kind==='hit'&&zone==='card'){
      receive('cardFx',{kind:'impact',x:e.x,z:e.z,target:e,life:.22});
      return;
    }
    if(kind==='start'||kind==='end'||kind==='travel'||kind==='waveComplete'||kind==='boarding'){clear();return;}
    if(kind!=='cardFx'||game.intermission||game.collapse||game.station?.boarding)return;
    if(e.target&&concealed(e.target))return;
    const eye=game.me.hp?game.me:game.bots.find(b=>b.hp)||game.me;
    mixer.offer(e,eye);
    if(e.kind==='heal')return; // The health pulse uses the existing healing view.
    const field=e.line||e.kind==='heat'||e.kind==='aid';
    const group=field?'field':e.r?'burst':'accent';
    const life=e.life??(group==='accent'?(e.kind==='markedHit'?.21:.46):.56);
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
  function visible(o,x,y,z){
    probe.x=x;probe.y=y;probe.z=z;
    return game.arena.open(o,probe)&&!game.skills.separated(o,probe);
  }
  // The peak of the atlas profile sits at 78% of the band width.
  function ring(o,r,y,tint,power,type=tile.rim,clip=false,elapsed=0,fill,spin=0){
    if(r<.04)return;
    const count=32,h=r*(type===tile.rim?.27:.48),outer=r+.22*h;
    const half=Math.PI/count,w=2*outer*Math.tan(half);
    for(let i=0;i<count;i++){
      const a=(i+.5)*tau/count,c=Math.cos(a),s=Math.sin(a);
      if(clip&&!visible(o,o.x+c*r,y,o.z+s*r))continue;
      if(fill)floor(fill,o.x+c*r*.5,y,o.z+s*r*.5,c,s,2*r*Math.tan(half),r,
        fill===tile.coals?0xff3908:tint,power*(fill===tile.spiral?1:.74),1,spin);
      floor(type,o.x+c*(outer-h/2),y,o.z+s*(outer-h/2),c,s,w,h,tint,
        power*(i/count<elapsed?.29:1),h/outer);
    }
  }
  function flare(o,y,tint,power,size){
    sprite(tile.glow,o.x,y,o.z,size,size,tint,power);
    sprite(tile.streak,o.x,y,o.z,size*1.44,size*.45,tint,power*.94);
  }
  function radial(e,u,tint,alpha,eye,crowded){
    const {kind,r}=e,o=e.target||e;
    const y=game.arena.ground(o.x,o.z)+.048;
    if(kind==='aid'){
      const used=e.aid.has(eye);
      if(used)alpha*=.28;
      ring(o,r,y,tint,alpha,tile.rim,false,u);
      if(used)return;
      for(let i=0;i<8;i++){
        const a=tau*i/8,c=Math.cos(a),s=Math.sin(a),v=(u*4+i*.38197)%1;
        const x=o.x+c*(r-.46),z=o.z+s*(r-.46);
        const glow=alpha*Math.sin(Math.PI*v);
        sprite(tile.heal,x,y+.14+.62*v,z,.34,.34,tint,glow);
        floor(tile.glow,x,y,z,c,s,1.65,1.7,tint,alpha*.55);
      }
      return;
    }
    if(kind==='charge'){
      const h=y+.64+(1-u)*.73,d=1.95-1.45*u;
      sprite(tile.vortex,o.x,h,o.z,d,d,tint,alpha,-u*tau);
      sprite(tile.vortex,o.x,h,o.z,d,d,tint,alpha,Math.PI-u*tau);
      flare(o,h,tint,alpha,.48+u*.73);
      return;
    }
    const heat=kind==='heat',pull=kind==='pull';
    const radius=heat?r:pull?r*(1-u*u):r*(1-(1-u)**3);
    const pulse=heat?1-(u*3)%1:1-u;
    const edge=heat?tile.embers:kind==='spread'||kind==='echo'?tile.arc:tile.rim;
    const fill=heat?tile.coals:pull?tile.spiral:kind==='echo'||kind==='spread'?tile.ripple:tile.dust;
    ring(o,radius,y,tint,alpha*(heat?.68+.21*pulse:1),edge,true,heat?u:0,crowded&&!pull?null:fill,pull?u*3:0);
    if(!heat){
      const flash=pull?u:Math.max(0,1-u*2.2);
      flare(o,y+.28,tint,alpha*flash,2.7);
      if(!pull)sprite(tile.impact,o.x,y+.37,o.z,1.5+u,1.5+u,tint,alpha*flash);
    }
    const count=crowded?5:heat?19:pull?5:12;
    for(let i=0;i<count;i++){
      const a=tau*i/count+u*(pull?3:.11)+(heat?.22*Math.cos(13*i):0),c=Math.cos(a),s=Math.sin(a);
      const seed=i*.618034%1,d=radius*(heat?.23+.69*seed:pull?.65:.94);
      const x=o.x+d*c,z=o.z+d*s;
      if(!visible(o,x,y,z))continue;
      if(heat){
        const v=(seed+u*4.7)%1,flicker=.45+.55*Math.sin(v*Math.PI);
        const h=(.33+.51*seed+.22*pulse)*flicker;
        floor(tile.glow,x,y,z,c,s,1.64,1.52,0xff410a,alpha*(.42+.26*pulse));
        sprite(tile.flame,x,y+h*.46,z,(i%2?-1:1)*h*1.2,h,0xff5608,alpha*flicker,.18*Math.sin(i+u*23));
        sprite(tile.glow,x+.18*s*v,y+.15+v*1.08,z-.17*c*v,.094,.19,amber,alpha*(1-v)*1.55);
      }else if(pull){
        sprite(tile.glow,x,y+.12,z,.38,.38,lilac,alpha);
        floor(tile.streak,x,y+.09,z,-s,c,radius*.51,.26,0x8660ff,alpha);
      }else{
        const size=(.48+.72*seed)*pulse;
        sprite(tile.streak,x,y+size*.36,z,size,.18,tint,alpha,1.57-.59*c);
        sprite(tile.glow,x,y+.04,z,.89,.69,tint,alpha*.72);
      }
    }
  }
  function boundary(e,u,alpha){
    const [a,b]=e.line,dx=b.x-a.x,dz=b.z-a.z;
    const len=Math.hypot(dx,dz)||1,c=dx/len,s=dz/len;
    const fire=e.kind==='fireline',fence=e.kind==='fence';
    const r=e.r*(fire?1-(1-u)**3:1);
    if(r<.03)return;
    const y=game.arena.ground(a.x,a.z)+.052;
    const shield=e.cover&&e.wall.age<=8;
    const h=Math.min(.32*r,.65),outer=r+.22*h,rim=outer-h*.5;
    const edge=fire?tile.embers:fence?tile.arc:tile.rim;
    for(const side of [-1,1]){
      const nx=-side*s,nz=side*c;
      const tint=fire?0xff7319:fence?ice:shield&&(!e.support||side===1)?mint:ice;
      const end=side===1?b:a;
      for(let j=0;j<12;j++){
        const angle=Math.atan2(dz,dx)-side*Math.PI/2+(j+.5)*Math.PI/12;
        const ox=Math.cos(angle),oz=Math.sin(angle);
        floor(edge,end.x+rim*ox,y,end.z+rim*oz,ox,oz,2*outer*Math.tan(Math.PI/24),h,tint,alpha,h/outer);
      }
      for(let j=0;j<8;j++){
        const t=(j+.5)/8,x=a.x+dx*t,z=a.z+dz*t;
        floor(edge,x+nx*rim,y,z+nz*rim,nx,nz,len/8,h,tint,alpha);
        if(fence){
          if(side===1)floor(tile.mesh,x,y,z,nx,nz,len/8,2*r,tint,alpha*.84);
          const v=(u*3+t)%1;
          sprite(tile.glow,x+nx*r,y+.38*v,z+nz*r,.16,.33,tint,alpha*(1-v));
        }else if(fire){
          const size=(.93+.26*Math.cos(7*j))*(1-u);
          sprite(tile.flame,x+nx*r,y+size*.45,z+nz*r,.94,size,tint,alpha);
          floor(tile.glow,x+nx*r,y,z+nz*r,nx,nz,1.44,1.78,amber,alpha);
        }else if(j%2===0){
          const a=alpha*(.73+.18*Math.cos(u*24+j));
          floor(shield&&tint===mint?tile.shield:tile.arrow,x+nx*(r-.49),y,z+nz*(r-.49),-nx,-nz,.53,.6,tint,a);
        }
      }
    }
  }
  function accent(e,u,tint,alpha,eye){
    const {target:q,kind}=e;
    const base=game.arena.ground(q.x,q.z)+(q.height||0);
    // Draw contact on the near side of the body. Depth testing still hides
    // these flashes behind intervening cover.
    const d=Math.hypot(eye.x-q.x,eye.z-q.z)||1;
    const x=q.x+.31*(eye.x-q.x)/d,z=q.z+.31*(eye.z-q.z)/d;
    const y=base+1.08;
    if(kind==='link'){
      const a=e.ally;
      if(q.hp&&a.hp){
        for(const p of [q,a]){
          const feet=game.arena.ground(p.x,p.z)+(p.height||0);
          ring(p,.68+.22*u,feet+.09,tint,alpha);
          if(p!==eye){
            const k=.35/(distance(p,eye)||1);
            sprite(tile.shield,p.x+(eye.x-p.x)*k,feet+1+.24*u,p.z+(eye.z-p.z)*k,.48,.51,tint,alpha*.81);
          }
        }
        const len=distance(q,a);
        if(len>.01&&game.arena.open(q,a)){
          const dx=a.x-q.x,dz=a.z-q.z;
          floor(tile.streak,q.x+dx/2,base+.1,q.z+dz/2,dz/len,-dx/len,len*1.6,.62,tint,alpha);
          sprite(tile.glow,q.x+dx*u,base+.17,q.z+dz*u,.78,.78,tint,alpha);
        }
      }
    }else if(kind==='guard'||kind==='slow'||kind==='drag'){
      const r=kind==='guard'?.62:.45;
      floor(tile.orbit,q.x,base+.08,q.z,Math.cos(5*u),Math.sin(5*u),r*3,r*3,tint,alpha);
      for(let i=0;i<5;i++){
        const a=tau*i/5+u*.84;
        const icon=kind==='guard'?tile.shield:tile.arrow;
        sprite(icon,q.x+r*Math.sin(a),base+.14+.35*(kind==='guard'?u:1-u),q.z+r*Math.cos(a),.31,.34,tint,alpha,kind==='guard'?0:Math.PI);
      }
    }else if(kind==='rescue'){
      sprite(tile.heal,q.x,base+.38+.44*u,q.z,.32,.32,tint,alpha*.82);
      ring(q,.88-u*.38,base+.06,tint,alpha);
    }else if(kind==='shock'){
      const phase=(q.id||0)*2.4,arc=Math.sin(phase+u*26);
      const width=(q.id%2?-1:1)*(.96+.23*arc);
      sprite(tile.bolt,x,y+.12,z,width,1.98+.35*Math.cos(phase),tint,alpha*.86,.26*arc);
      flare({x,z},y,tint,alpha*.77,1.08);
    }else if(kind==='impact'){
      const size=.52+.45*u;
      sprite(tile.impact,x,y,z,size,size,tint,alpha*.87,(q.id||0)*2.4);
      sprite(tile.glow,x,y,z,.54,.54,tint,alpha*.56);
    }else if(kind==='markedHit'||kind==='armed'){
      const size=.73+u*.44;
      sprite(tile.impact,x,kind==='armed'?base+.16:y,z,size,size,tint,alpha,1.31*u);
    }else{
      const icon=kind==='focus'?tile.focus:kind==='crack'?tile.crack:tile.bolt;
      const size=kind==='focus'?1.18-.54*u:.56+.16*u;
      sprite(icon,x,y+.19*u,z,size,size,tint,alpha);
      flare({x,z},y,tint,alpha*.31,1.15);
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
    // A dedicated ability hit (e.g. Shock) beats a generic spark on the same target.
    active.sort((a,b)=>a.range-b.range||b.at-a.at||(a.kind==='impact')-(b.kind==='impact'));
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
      else radial(e,u,tint,alpha,eye,crowded);
    }
    finish();
  }
  return {receive,update};
}
