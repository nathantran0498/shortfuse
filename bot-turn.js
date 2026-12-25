import {distance} from './arena.js';
import {prepareWeapon} from './bot-combat.js?v=combat1';
import {bestClue,findTarget} from './bot-ai.js?v=igl1';
import {botCast} from './casting.js?v=rank1';
import {handsBusy} from './hand-actions.js?v=optics1';
import {botMission,coverWithSmoke} from './tactics.js?v=igl1';
import {tacticalGoal,workDecision} from './playbook.js';
import {disengage} from './bot-movement.js';
import {teamCast} from './bot-utility.js';

export function missionFor(p,order,objective,player,roster,map,now,left) {
  const normal=botMission(p,order,objective,player,roster,map,now,left);
  return order.calls?tacticalGoal(p,order,objective,normal,now,map):normal;
}
export function shouldWork(p,objective,mission,now,left) {
  if(p.kit.stun || p.remote || handsBusy(p)) return false;
  const working=objective.worker===p;
  if(!working && (!objective.action(p) || distance(p,mission)>=(p.team?1.5:1.2))) return false;
  const threat=now-p.brain.callout?.time<1 && distance(p,p.brain.callout)<12;
  return workDecision(p,objective,left,now,threat);
}

export function chooseAction(p,order,objective,mission,map,roster,spotting,now,left,dt) {
  const b=p.brain,task=order?.assignments.get(p);
  const onTask=objective && (objective.carrier===p || mission===objective.position);
  const rushing=onTask && left<(objective.site?14:18);
  const target=p.remote?null:findTarget(p,roster,map,now,rushing?8:35);
  const clue=bestClue(p,now,map)||spotting.nearest(p);
  const changing=target && p.guns[1]?.ammo===0 && p.guns[2]?.ammo && (p.motion.slot!==2 || p.motion.busy);
  if(!(order?.calls && target && b.readyAt>now) && !p.kit.stun && !map.inBase(p) &&
      (p.remote || (!changing && !p.motion.reloading))) {
    const casts=p.castSkills;
    if(order?.calls) teamCast(p,order,objective,casts,map,target,clue,now,dt,roster);
    else if(!order || !coverWithSmoke(p,order,objective,casts,map,target||clue,now))
      botCast(p,casts,target,clue,dt,!!order);
  }
  if(p.action || p.kit.dash || p.kit.pulling || p.remote) return {};
  const call=order?.calls?.[p.team];
  const contact=order?.style==='contact' && call?.firstContact===Infinity;
  const rush=rushing || task?.trade || task?.decoy || (order && !objective.site && p.team &&
    (order.style==='push' || (order.style==='contact' && !contact) ||
     (call?.execute && now-call.execute<5)) && !clue && !task.rotate);
  const quiet=order && !objective.site && p.team && left>24 && (contact || order.style==='late' ||
    order.style==='slow'||task.flank||task.rear||p.style==='patient') && p.z>-24;
  const mode=rush?'rush':quiet?'quiet':'normal';
  if(target || rushing) {b.scan=null;b.detour=null;}
  let plan=!handsBusy(p) && prepareWeapon(p,target,now,map,roster,rushing,clue);
  if(call && target && !rushing && !plan && !handsBusy(p)) {
    if(b.alone && now>=b.readyAt) {
      for(const mark of call.reports.values()) {
        if(now-mark.time<1 && distance(mark,target)>3 && distance(mark,p)<18) {
          disengage(p,mark,now,map,roster);break;
        }
      }
    }
    if(now<b.disengageUntil && b.exit && distance(p,b.exit)>.2) plan={goal:b.exit,watch:target};
  }
  return {target,plan,mode,rushing,clue};
}
