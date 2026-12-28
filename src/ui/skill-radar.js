import {setupRanges} from '../agents/setup-ranges.js';
import {metre} from '../effects/sand.js';
import {interrupter,sensor,aftershock} from '../agents/coda/coda-motion.js';
import {surge} from '../agents/speare/speare.js';
import {wardenSpec} from '../agents/warden/warden-devices.js';

const tau=2*Math.PI;
const radial=new Set(['interceptor','magnet','disarm','cyclone','pressure','optic','trap','alarm','perfume','smoke','sandstorm','sandorb','satchel','shockorb',
  'scrambler','staticField','grenade','quicksand','sensor','interrupter']);
const seenByNobody=()=>false;

// All coordinates are still in world units. The radar applies side rotation and clipping.
export function drawCastRanges(ctx,player,objects,blasts,unit,buying,seen=seenByNobody,preview) {
  function draw(o,aiming=false) {
    const ally=o.owner.team===player.team;
    // The wave crosses cover. Only a player already warned by this charge
    // gets its perimeter without line of sight. Never draw a hidden device pin.
    const charging=o.kind==='disarm' && !aiming && !o.flying && o.age<wardenSpec.X.fuse;
    const dy=charging?(player.ground??0)+(player.height??0)-o.y:0;
    const warned=charging && player.kit?.disarmWarning>0 && Math.hypot(o.x-player.x,dy,o.z-player.z)<=o.radius+1e-8;
    if(!ally && (buying || (!warned && !o.disabled && !seen(o)))) return;
    const color=aiming?(o.valid?'#45ffdb':'#ff515a'):o.disabled?'#ffad53':!ally?'#ff686d':o.owner===player?'#67ffe0':'#86cbff';
    const pending=!o.disabled && (o.flying || o.kind==='interrupter' && !o.sweep ||
      o.kind==='sensor' && !o.active || o.kind==='perfume' && !o.trigger);
    ctx.save();
    ctx.translate(o.x,o.z);
    ctx.lineJoin='round';
    if(aiming) ctx.setLineDash([1.35*unit,.68*unit]);
    else if(pending) ctx.setLineDash([.86*unit,.55*unit]);
    function paint(fill=true) {
      if(fill) {ctx.fillStyle=color+(aiming?'26':pending?'12':'32');ctx.fill();}
      ctx.lineWidth=.68*unit;ctx.strokeStyle='#071b29a6';ctx.stroke();
      ctx.lineWidth=(aiming?.53:.37)*unit;ctx.strokeStyle=color;ctx.stroke();
    }
    function disk(r,x=0,z=0) {
      ctx.beginPath();ctx.arc(x,z,r,0,tau);paint();
    }
    if(o.disabled) {
      disk(1.08*unit);
      ctx.beginPath();
      for(const d of [-1,1]) {ctx.moveTo(-.65*unit,d*.65*unit);ctx.lineTo(.65*unit,-d*.65*unit);}
      paint(false);
    } else if(charging) {
      const r=Math.sqrt(Math.max(0,o.radius**2-dy**2));
      const remaining=wardenSpec.X.fuse-o.age;
      ctx.beginPath();ctx.arc(0,0,r,0,tau);paint(false);
      ctx.beginPath();ctx.arc(0,0,Math.max(0,r-.67*unit),-tau/4,tau*(remaining/wardenSpec.X.fuse-.25));
      ctx.strokeStyle=ally?'#a4eaff':remaining<=2?'#ff733e':'#dba4ff';ctx.lineWidth=.53*unit;ctx.stroke();
    } else if(o.kind==='gate' && o.end) {
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(o.end.x-o.x,o.end.z-o.z);paint(false);
      disk(.6*unit);disk(.6*unit,o.end.x-o.x,o.end.z-o.z);
    } else if(o.kind==='anchor') {
      const size=unit*(1.17+.12*Math.sin(4*o.age));
      ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(.72*size,0);
      ctx.lineTo(0,size);ctx.lineTo(-.72*size,0);ctx.closePath();paint();
    } else if(o.sweep) {
      ctx.globalAlpha=Math.min(1,(o.duration-o.age)/(o.duration-o.sweep));
      disk(o.radius*Math.min(1,Math.max(0,o.age/o.sweep)));
    } else if(o.kind==='cyclone') {
      ctx.beginPath();ctx.arc(0,0,o.radius,0,tau);
      ctx.moveTo(7*metre,0);ctx.arc(0,0,7*metre,0,tau,true);paint();
    } else if(radial.has(o.kind) || (aiming && (o.kind==='lock'||o.kind==='tether'))) {
      const radius=o.kind==='sensor'?sensor.range:o.kind==='interrupter'?interrupter.radius:o.radius;
      if(radius) disk(radius);
      if(o.kind==='alarm' && !o.trigger) {ctx.setLineDash([unit,.6*unit]);disk(setupRanges.alarm.trigger*metre);}
      if(o.kind==='trap') disk(setupRanges.trap.trigger*metre);
    } else if(o.kind==='wild') {
      ctx.beginPath();
      o.edges.forEach((r,i)=>{
        const a=tau*i/o.edges.length,d=Math.min(o.reach,r);
        ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d);
      });
      ctx.closePath();paint();
    } else if(o.kind==='surge'||o.kind==='laser'||o.kind==='warp') {
      const ult=o.kind==='surge',width=aiming?o.width:ult?surge.width:o.radius*2;
      const length=aiming?o.travel:ult?surge.range:Math.hypot(o.end.x-o.start.x,o.end.z-o.start.z);
      ctx.rotate(-o.yaw);
      ctx.beginPath();ctx.rect(-width/2,-length,width,length);paint();
      if(aiming) {
        ctx.setLineDash([]);
        ctx.beginPath();ctx.moveTo(-width/2,-length);ctx.lineTo(width/2,-length);paint(false);
      } else if(ult) {
        const z=-length*Math.min(1,o.age/surge.delay);
        ctx.beginPath();ctx.moveTo(-width/2,z);ctx.lineTo(width/2,z);paint(false);
      }
    } else if(o.kind==='wall'||o.kind==='sandwall'||o.kind==='rift') {
      ctx.rotate(-o.yaw);
      const d=o.d||.15;
      ctx.beginPath();ctx.rect(-o.w/2,-d/2,o.w,d);paint();
    } else if(o.kind==='atomizer'||o.kind==='echo') {
      const pump=o.kind==='atomizer';
      const half=pump?50*Math.PI/180:Math.atan(Math.tan(o.lens.fov*Math.PI/360)*o.lens.aspect);
      ctx.rotate(-(pump?o.base:o.yaw));
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,(pump?12:24)*metre,-tau/4-half,-tau/4+half);
      ctx.closePath();paint();
    } else if(ally && o.kind==='footdisc') {
      ctx.beginPath();ctx.moveTo(0,0);
      ctx.lineTo(o.dir.x*(o.limit-o.travel),o.dir.z*(o.limit-o.travel));
      ctx.setLineDash([unit,unit*.55]);paint(false);
      ctx.setLineDash([]);disk(.53*unit);
    } else if(ally && o.kind==='aftershock') {
      const a=-tau/4-o.yaw;
      ctx.beginPath();ctx.moveTo(0,0);
      ctx.arc(0,0,aftershock.range,a-aftershock.halfAngle,a+aftershock.halfAngle);
      ctx.closePath();paint(false);
      for(const mark of o.marks) disk(o.radius,mark.x-o.x,mark.z-o.z);
    } else if(ally && o.kind==='tether') {
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(o.target.x-o.x,o.target.z-o.z);paint(false);disk(.6*unit);
    }
    ctx.restore();
  }
  for(const o of objects) draw(o);
  for(const o of blasts) draw(o);
  if(preview && player.hp && !buying) {
    const {kind,at,edges,radius,width,travel,valid}=preview;
    draw({...at,owner:player,kind,edges,reach:radius,radius,width,travel,valid},true);
  }
}
