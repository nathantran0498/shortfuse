import {aftershock} from './coda-motion.js?v=sonic2';
import {surge} from './speare.js';
import {strikeTime} from './bastion-motion.js';
import {beams} from './beams.js?v=scoutLaser1';
import {duration} from './status-effects.js?v=vitra78';
import {MathUtils,Quaternion} from './vendor/three.module.min.js';
const smooth=MathUtils.smoothstep;

// Seconds from equip to ready, commitment to release, and follow-through.
// Players, full-body bots and spectating hands sample the same clock.
const overhand={wind:.40,recover:.34};
const moves={
  prism:    {ready:.36,...overhand},
  optic:    {ready:.41,wind:0,recover:duration.channel+.23},
  footdisc: {ready:.32,wind:.14,recover:.24},
  interrupter:{ready:.36,...overhand},
  sensor:   {ready:.35,wind:.15,recover:.27},
  aftershock:{ready:.44,wind:0,recover:aftershock.delay+.25},
  atomizer: {ready:.33,wind:.16,recover:.24},
  perfume:  {ready:.36,wind:.17,recover:.27},
  wild:     {ready:.45,wind:.18,recover:.38},
  shockorb: {ready:.51,wind:.21,recover:.28},
  scrambler:{ready:.39,...overhand},
  surge:    {ready:.45,wind:0,recover:surge.delay},
  satchel:  {ready:.32,...overhand},
  flash:    {ready:.30,...overhand},
  grenade:  {ready:.34,...overhand},
  trap:     {ready:.36,wind:.16,recover:.29},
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
  echo:     {ready:.41,wind:.18,recover:.35},
  sandwall: {ready:.38,wind:.14,recover:.32},
  quicksand:{ready:.33,...overhand},
  sandorb:  {ready:.40,...overhand},
  sandstorm:{ready:.53,wind:.23,recover:.43}
};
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
  const {ready,wind,recover}=moves[kind];
  const tossing=['prism','footdisc','interrupter','shockorb','scrambler','satchel','flash','grenade','trap','quicksand','sandorb'].includes(kind);
  const lower=.105;
  let age=0,start=Infinity,abort=Infinity,miss=-Infinity,spent=false;
  return {
    restore,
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
      const laser=kind==='laser',flash=after-beams.laser.delay;
      const fold=smooth(age-abort,0,.17);
      const reset=1-smooth(t-miss,0,.15);
      const forward=dt=>smooth(dt,-wind*.64,.055)*(1-smooth(dt,.055,recover));
      // Lead the wrist with the forearm. The fingers open at release and
      // the wrist rolls through the throw before the elbow settles back.
      const follow=tossing?smooth(after,-.02,.082)*(1-smooth(after,.082,recover)):0;
      const swing=tossing?smooth(after,-wind*.74,.034)*(1-smooth(after,.06,recover)):forward(after);
      return {
        energy:laser?smooth(after,0,beams.laser.delay):0,
        follow,age:t,windTime:t-start,blend,spent,fold,raise:smooth(t,lower,ready),charge:smooth(t,lower+.045,ready),
        pull:laser||!wind?0:smooth(t-start,0,wind*.46)*(1-smooth(t-start,wind*.46,wind)),
        push:laser?0:Math.max(swing,reset*forward(0)),
        open:tossing?smooth(after,-.034,.049)*(1-.36*smooth(after,.12,recover)):Math.max(smooth(after,-wind*.34,.045),reset*smooth(0,-wind*.34,.045)),
        drop:Math.max(fold,kind==='aftershock'?smooth(after,aftershock.delay+.04,aftershock.delay+.25):kind==='optic'?smooth(after,duration.channel+.02,duration.channel+.22):kind==='surge'?0:laser?smooth(flash,.07,.26):smooth(after,.055,recover)),
        burst:laser?smooth(flash,-.01,.04)*(1-smooth(flash,.04,.2)):smooth(after,-.035,.015)*(1-smooth(after,.015,recover*.78)),
        size:(1-fold)*(1-smooth(after,-.025,.025))
      };
    }
  };
}
