import {rescueCocoon} from './bot-cocoon.js';
import {entryUtility} from './bot-entry.js';
import {smokeResponse} from './bot-concealment.js';
import {signalFor} from './radio-strategy.js';
import {distance} from '../maps/arena.js';
import {prepareWeapon} from './bot-combat.js';
import {bestClue,findTarget} from './bot-ai.js';
import {botCast} from '../agents/casting.js';
import {handsBusy} from '../agents/hand-actions.js';
import {botMission,coverWithSmoke} from './tactics.js';
import {tacticalGoal,workDecision} from './playbook.js';
import {disengage} from './bot-movement.js';
import {teamCast,keepWeapon,checkedCasts} from './bot-utility.js';

export function missionFor(p,order,objective,player,roster,map,now,left) {
  if(objective.carrier===p) {
    const site=objective.siteAt(p)||order.squads[1].plantSite;
    if(site) {
      if(p.brain.routeGoal && distance(p.brain.routeGoal,site)>.25) p.plan=0;
      return site;
    }
  }
  const task=order.assignments.get(p);
  if(!p.team && !objective.site && task.reinforce && !(p.brain.disengageUntil>now))
    return task.reinforce;
  if(!objective.site && objective.carrier && task.bypassUntil>now && left>18) {
    while(task.index<task.route.length && distance(p,task.route[task.index])<.85) task.index++;
    if(task.index<task.route.length) return task.route[task.index];
    task.bypassUntil=0;
  }
  const normal=botMission(p,order,objective,player,roster,map,now,left);
  const signal=signalFor(p,objective,now);
  if(signal && normal!==objective.position && !(p.brain.disengageUntil>now)) {
    if(signal.goal) return signal.goal;
    if(signal.mode==='rush') return normal;
  }
  return order.calls?tacticalGoal(p,order,objective,normal,now,map):normal;
}
export function shouldWork(p,objective,mission,now,left) {
  if(p.brain.escape || p.kit.stun || p.remote || handsBusy(p)) return false;
  const action=objective.action(p);
  if(!action) {
    if(objective.worker===p) objective.interrupt(p);
    return false;
  }
  // The entire painted zone is a legal plant, regardless of an earlier waypoint.
  if(action==='defuse' && objective.worker!==p && distance(p,mission)>=1.2) return false;
  const threat=!p.brain.callout?.cocoonFrom && now-p.brain.callout?.time<1 && distance(p,p.brain.callout)<12;
  return workDecision(p,objective,left,now,threat);
}

export function chooseAction(p,order,objective,mission,map,roster,spotting,now,left,dt) {
  const b=p.brain,task=order?.assignments.get(p);
  const onTask=objective && (objective.carrier===p || mission===objective.position);
  const planting=objective?.carrier===p && order.squads[1].plantSite===mission;
  const urgent=onTask && (planting || left<(objective.site?14:18));
  const target=p.remote?null:findTarget(p,roster,map,now,urgent?8:35);
  const call=order?.calls?.[p.team];
  const response=!target && smokeResponse(p,call,objective,map,now);
  const rushing=urgent || !!response;
  const contactInfo=bestClue(p,now,map)||spotting.nearest(p);
  // A captive is a lane to watch, not a target for more utility.
  const clue=contactInfo?.cocoonFrom?null:contactInfo;
  if(target) {
    b.keepUntil=now+.22+.26*(p.mastery??.5);
    b.lastSeen={x:target.x,z:target.z,ground:target.ground,height:target.height,duck:target.duck,slot:target.slot,team:target.team,time:now};
  }
  const stopWorker=target && target===objective?.worker;
  const rescue=rescueCocoon(p,p.castSkills,roster,target,clue,now,rushing || stopWorker || handsBusy(p));
  if(rescue) {
    prepareWeapon(p,target,now,map,roster,true,clue);
    b.scan=b.detour=null;
    return {rescue,mode:'normal'};
  }
  const changing=target && p.guns[1]?.ammo===0 && p.guns[2]?.ammo && (p.motion.slot!==2 || p.motion.busy);
  const entering=!b.rescue && !planting && !target && entryUtility(p,call,task,objective,mission,response,map,roster,now,left);
  if((!planting || p.remote) && !b.rescue && !entering && !response && !b.escape && !(order?.calls && target && b.readyAt>now) && !p.kit.stun && !map.inBase(p) &&
      (p.remote || (!changing && !p.motion.reloading))) {
    // A near corner is unsafe for a wind-up even before the rival appears.
    const imminent=b.holding && clue && (clue.sound || distance(p,clue)<9);
    const keep=now<b.keepUntil || (rushing && !target) || imminent;
    const casts=keep?keepWeapon(p.castSkills):p.castSkills;
    // Use the last confirmed angle from safety, never a hidden live opponent.
    const contact=b.lastSeen && now-b.lastSeen.time<1.6?b.lastSeen:b.callout;
    const known=contact && now-contact.time<1.6?contact:null;
    const recentWall=p.hero==='Suture' && known && known===b.lastSeen && now-known.time<.65;
    const indirect=!p.remote && !p.kit.flash && (!keep || recentWall) && known && !known.cocoonFrom && !map.open(p,known)?known:null;
    if(order?.calls) teamCast(p,order,objective,casts,map,target,clue,now,dt,roster,indirect);
    else if(!order || !coverWithSmoke(p,order,objective,casts,map,target||clue,now))
      botCast(p,checkedCasts(casts,map,roster,now,target||indirect||clue),target||indirect,clue,dt,!!order,{map,now,roster});
  }
  if(p.action || p.kit.dash || p.kit.pulling || p.remote) return {};
  const contact=order?.style==='contact' && call?.firstContact===Infinity;
  const rush=rushing || b.press || now<b.boltWindow?.until || task?.trade || task?.decoy || (order && !objective.site && p.team &&
    (order.style==='push' || (order.style==='contact' && !contact) ||
     (call?.execute && now-call.execute<5)) && !clue && !task.rotate);
  const quiet=order && !objective.site && p.team && left>24 && (contact || order.style==='late' ||
    order.style==='slow'||task.flank||task.rear||p.style==='patient') && p.z>-24;
  const mode=rushing?'rush':signalFor(p,objective,now)?.mode||(rush?'rush':quiet?'quiet':'normal');
  if(target || rushing) {b.scan=null;b.detour=null;}
  let plan=!handsBusy(p) && prepareWeapon(p,target,now,map,roster,rushing || !!b.rescue,clue);
  if(plan && !target && clue?.sound) plan.watch=clue.sound;
  if(b.escape) {
    const watch=target||clue||mission||b.escape;
    return {target,plan:{goal:b.escape,watch},mode:'rush',rushing:true,clue};
  }
  if(call && target && !rushing && !plan && !handsBusy(p)) {
    if(b.isolate && now-b.crossThreat?.time<.6 && distance(target,b.crossThreat)>3)
      disengage(p,b.crossThreat,now,map,roster);
    if(b.alone && now>=b.readyAt) {
      for(const mark of call.reports.values()) {
        if(!mark.cocoonFrom && now-mark.time<1 && distance(mark,target)>3 && distance(mark,p)<18) {
          disengage(p,mark,now,map,roster);break;
        }
      }
    }
    if(now<b.disengageUntil && b.exit && distance(p,b.exit)>.2) plan={goal:b.exit,watch:target};
  }
  if(response?.push && b.routeGoal && distance(b.routeGoal,response.push)>.25) p.plan=0;
  return {target,plan,mode,rushing,clue:response?.push||contactInfo,...response};
}
