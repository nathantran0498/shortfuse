import {aftershock} from './coda/coda-motion.js';
import {surge} from './speare/speare.js';
import {strikeTime} from './bastion/bastion-motion.js';
import {beams} from '../effects/beams.js';
import {duration} from '../effects/status-effects.js';
import {MathUtils,Quaternion} from '../../vendor/three.module.min.js';
const smooth=MathUtils.smoothstep;

// Seconds from equip to ready, commitment to release, and follow-through.
// Players, full-body bots and spectating hands sample the same clock.
const toss={tossing:true,wind:0,recover:.34};
const moves={
  interceptor:{ready:.49,wind:.15,recover:.49},
  magnet:{ready:.48,...toss,recover:.49},
  gate:{ready:.48,wind:.14,recover:.49},
  disarm:{ready:.62,...toss,recover:.51},
  prism:    {ready:.36,...toss},
  optic:    {ready:.41,wind:0,recover:duration.channel+.23},
  footdisc: {ready:.32,...toss,recover:.24},
  interrupter:{ready:.36,...toss},
  sensor:   {ready:.35,wind:.15,recover:.27},
  aftershock:{ready:.44,wind:0,recover:aftershock.delay+.25},
  atomizer: {ready:.33,wind:.16,recover:.24},
  perfume:  {ready:.36,wind:.17,recover:.27},
  wild:     {ready:.45,wind:.18,recover:.38},
  shockorb: {ready:.51,...toss,recover:.28},
  scrambler:{ready:.39,...toss},
  surge:    {ready:.45,wind:0,recover:surge.delay},
  satchel:  {ready:.32,...toss},
  flash:    {ready:.30,...toss},
  grenade:  {ready:.34,...toss},
  trap:     {ready:.36,...toss,recover:.29},
  drone:    {ready:.38,wind:.16,recover:.24},
  laser:    {ready:.44,wind:0,recover:beams.laser.delay+.26},
  wall:     {ready:.39,wind:.18,recover:.31},
  smoke:    {ready:.37,wind:.12,recover:.24},
  barrage:  {ready:.37,wind:strikeTime,recover:.30},
  alarm:    {ready:.38,wind:.17,recover:.28},
  camera:   {ready:.35,wind:.15,recover:.27},
  lock:     {ready:.44,wind:.20,recover:.37},
  warp:     {ready:.34,wind:.11,recover:.24},
  rift:     {ready:.35,wind:.13,recover:.28},
  tether:   {ready:.40,wind:.14,recover:.29},
  cocoon:   {ready:.41,wind:.11,recover:.35},
  mistJet:  {ready:.34,wind:0,recover:.38},
  pressure: {ready:.35,...toss},
  coldSmoke:{ready:.42,wind:.12,recover:.32},
  cyclone:  {ready:.52,wind:0,recover:.68},
  sandwall: {ready:.38,wind:.14,recover:.32},
  quicksand:{ready:.33,...toss},
  sandorb:  {ready:.40,...toss},
  sandstorm:{ready:.53,wind:.23,recover:.43}
};
export const cocoonRelease=moves.cocoon.ready+moves.cocoon.wind;
export const usesDevice=kind=>Object.hasOwn(moves,kind);

// The body stays in view while the first-person hands travel below the lens.
// Blend from the live grip into IK, then into frame zero of the actual draw.
export function gripTransition(scene,clips) {
  const bones=[];
  for(const side of ['L','R']) for(const arm of ['UpperArm','forearm','wrist']) {
    const bone=scene.getObjectByName(arm+side);
    bones.push({bone,from:new Quaternion(),to:new Map()});
  }
  for(const [slot,name] of [[1,'AKDraw'],[2,'Draw'],[3,'KnifeDraw']]) {
    const clip=clips.find(c=>c.name===name);
    for(const {bone,to} of bones) {
      const track=clip?.tracks.find(t=>t.name===bone.name+'.quaternion');
      if(track) to.set(slot,new Quaternion().fromArray(track.values));
    }
  }
  return slot=>{
    for(const {bone,from} of bones) from.copy(bone.quaternion);
    return (raise,drop)=>{
      const enter=1-smooth(raise,0,.59),exit=smooth(drop,.04,1);
      if(!enter && !exit) return;
      for(const {bone,from,to} of bones) {
        bone.quaternion.slerp(from,enter);
        if(exit && to.has(slot)) bone.quaternion.slerp(to.get(slot),exit);
      }
    };
  };
}
export function castMotion(kind,actor) {
  const slot=actor?.motion.slot;
  let holster=actor?.model?.motion?.holster?.();
  let blend;
  function restore() {
    holster?.(0);
    holster=null;
  }
  const {ready,wind,recover,tossing=false}=moves[kind];
  let strength=1;
  const lower=.105;
  let age=0,start=Infinity,abort=Infinity,miss=-Infinity,spent=false;
  return {
    restore,tossing,
    // The click has already created the projectile. Only animate the
    // empty hand from here, even when the gun is still being holstered.
    launched(shortThrow){
      spent=true;
      strength=shortThrow?.6:1;
      start=age;
    },
    get lowering(){return age<lower;},
    get dip(){return smooth(age,0,lower);},
    get spent(){return spent;},
    commit(immediate=false){if(!spent && abort===Infinity) start=Math.min(start,immediate||kind==='laser'||kind==='surge'?age:Math.max(age,ready));},
    retract(){if(!spent && abort===Infinity) abort=age;},
    advance(dt,cast,retry=false){
      if(age<lower) {
        holster?.(Math.min(1,(age+dt)/lower));
        if(age+dt>=lower) {
          blend=actor?.gripTransition?.(slot);
          restore();
        }
      }
      age+=dt;
      if(abort!==Infinity) return age-abort<.17;
      if(!spent && age+1e-8>=start+wind) {
        spent=cast();
        if(!spent) {
          // Failed placement keeps the same device equipped for another try.
          miss=start+wind;
          start=Infinity;
          return retry;
        }
      }
      return age+1e-8<start+wind+recover;
    },
    sample(){
      const t=Math.min(age,abort),after=t-start-wind;
      const raise=smooth(t,lower,ready);
      const fold=smooth(age-abort,0,.17);
      if(tossing) {
        // Reach forward first. The fingers uncurl ahead of the wrist,
        // which settles a little later than the elbow.
        const u=spent?after:-Infinity;
        const push=strength*smooth(u,0,.105)*(1-smooth(u,.12,recover));
        const follow=strength*smooth(u,.04,.16)*(1-smooth(u,.16,recover));
        const drop=Math.max(fold,smooth(u,.115,recover));
        return {
          age:t,windTime:t-start,blend,spent,fold,drop,push,follow,pull:0,
          raise:Math.max(raise,smooth(t,lower,lower+.08)*smooth(u,0,.08)),
          charge:smooth(t,lower+.045,ready),size:spent?0:1-fold,energy:0,
          burst:smooth(u,0,.035)*(1-smooth(u,.035,recover*.7)),
          open:smooth(u,0,.056)*(1-.4*drop)
        };
      }
      const laser=kind==='laser',flash=after-beams.laser.delay;
      const reset=1-smooth(t-miss,0,.15);
      const forward=dt=>smooth(dt,-wind*.64,.055)*(1-smooth(dt,.055,recover));
      return {
        energy:laser?smooth(after,0,beams.laser.delay):0,
        follow:0,age:t,windTime:t-start,blend,spent,fold,raise,charge:smooth(t,lower+.045,ready),
        pull:laser||!wind?0:smooth(t-start,0,wind*.46)*(1-smooth(t-start,wind*.46,wind)),
        push:laser?0:Math.max(forward(after),reset*forward(0)),
        open:Math.max(smooth(after,-wind*.34,.045),reset*smooth(0,-wind*.34,.045)),
        drop:Math.max(fold,kind==='aftershock'?smooth(after,aftershock.delay+.04,aftershock.delay+.25):kind==='optic'?smooth(after,duration.channel+.02,duration.channel+.22):kind==='surge'?0:laser?smooth(flash,.07,.26):smooth(after,.055,recover)),
        burst:laser?smooth(flash,-.01,.04)*(1-smooth(flash,.04,.2)):smooth(after,-.035,.015)*(1-smooth(after,.015,recover*.78)),
        size:(1-fold)*(1-smooth(after,-.025,.025))
      };
    }
  };
}
