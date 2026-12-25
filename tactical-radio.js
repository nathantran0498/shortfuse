import {radioLabels} from './radio-lines.js';

export const radioOptions=[...Object.keys(radioLabels),'cancel'];
const reply=key=>key==='yes'||key==='no';
const go=lane=>({A:'go-a',B:'go-b',mid:'go-mid'})[lane];
const moving=p=>Math.hypot(p.brain.vx,p.brain.vz)>1.5;
const occupied=p=>p.target!=null || p.brain.escape || p.action || p.remote || p.kit?.stun;

// Read each actor's own assignment, including live changes of destination.
// A defender cannot see the attacking team's main site or their playbook.
function destination(p,task,now) {
  if(task?.helping) return task.helping.name;
  if(task?.supportUntil>now) return task.support.name;
  if(task?.rotate) return task.site.name;
  return task?.lane;
}
function intention(p,order,objective,now,buying) {
  const task=order?.assignments.get(p);
  if(!task) return moving(p)?'rushing':'holding';
  if(objective.site) return p.team?'holding':go(objective.site.name);
  const lane=destination(p,task,now);
  if(!p.team) {
    if(task.forward) return 'rushing';
    if(task.helping || task.supportUntil>now) return go(lane);
    return 'holding';
  }
  if((task.flank || task.rear) && objective.carrier!==p) return 'lurk';
  if(task.rotate) return go(lane);
  const execute=order.calls?.[p.team].execute;
  if(!buying && (execute && now-execute<5 || order.style==='push' && now<10)) return 'rushing';
  return go(lane);
}

function agreement(p,call,plan,order,objective,now) {
  if(call.key.startsWith('go-')) {
    if(objective?.site) return call.key===go(objective.site.name);
    return call.key===go(destination(p,order?.assignments.get(p),now));
  }
  if(call.key==='lurk') return !objective?.site && objective?.carrier!==call.actor;
  if(call.key==='rushing') return p.hp>35 && !p.motion?.reloading && plan!=='holding' && plan!=='lurk';
  return plan!=='rushing';
}

// One short conversation per squad. Replies attach to the original call,
// never to the last "yes". Game time freezes during pause.
export function createRadio(player,roster,voices,render) {
  let open=false,call,time,nextCall,checkAt,pending,declined;
  const announced=new Set();
  const alive=p=>p.hp>0 && p.team===player.team;
  const draw=()=>render(open);
  function close() {
    if(open) {open=false;draw();}
  }
  function reset() {
    open=false;call=pending=declined=null;
    time=checkAt=0;nextCall=7;
    announced.clear();
    draw();
  }
  function onDeath(p) {
    if(p===player) {open=false;pending=null;}
    if(call?.actor===p) call=null;
    draw();
  }
  function send(actor,key) {
    if(!alive(actor) || !voices.radio(actor,key)) return false;
    const answer=reply(key);
    if(answer && call && call.actor!==actor && !reply(call.key) && alive(call.actor)) {
      // A response acknowledges the original speaker, not a new request.
      // A declined suggestion gives another teammate the next turn.
      if(actor===player && key==='no') declined=call.actor;
      call.until=Math.max(call.until,time+3);
      if(actor===player) call.awaiting=false;
    } else {
      call={actor,key,until:time+(answer?3:7),replyAt:time+1.6,awaiting:!answer};
      nextCall=time+(actor===player?10:16);
    }
    draw();
    return true;
  }
  function input(code,physical,repeat=false) {
    const digit=open && /^(Digit|Numpad)[1-9]$/.test(physical) && Number(physical.at(-1));
    if(!digit && code!=='KeyV') return false;
    if(repeat) return true;
    if(!digit) {open=!open;draw();return true;}
    open=false;
    const key=radioOptions[digit-1];
    if(key==='cancel') draw();
    else {
      pending=null;
      // If this agent is calling their ultimate, keep only the latest
      // request and never send a late response to a different proposal.
      if(!send(player,key)) {
        pending={key,until:time+3,forCall:call};
        draw();
      }
    }
    return true;
  }
  function tick(dt,order,objective,now,buying) {
    time+=dt;
    if(call && (time>=call.until || !alive(call.actor))) {call=null;draw();}
    if(time<checkAt) return;
    checkAt=time+.2;
    if(pending) {
      if(!alive(player) || time>=pending.until || (reply(pending.key) && pending.forCall!==call) ||
          send(player,pending.key)) pending=null;
      return;
    }
    if(open || !alive(player)) return;
    if(call ? !call.awaiting || time<call.replyAt : time<nextCall) return;
    const bots=roster.filter(p=>p!==player && alive(p) && p!==call?.actor &&
      !occupied(p) && p!==objective?.worker && !p.shield);
    if(!bots.length) return;
    const plan=p=>intention(p,order,objective,now,buying);
    if(call) {
      const agrees=p=>agreement(p,call,plan(p),order,objective,now);
      const actor=bots.find(agrees)||bots[0];
      if(send(actor,agrees(actor)?'yes':'no')) call.awaiting=false;
      return;
    }
    const proposals=bots.filter(p=>p!==declined).map(actor=>({actor,key:plan(actor)})).filter(({key})=>key && !announced.has(key));
    // Prefer a team destination at spawn, a rotate or an execute in play.
    const lead=order?.calls?.[player.team].leader;
    const main=player.team && order && !objective.site && go(order.main.name);
    const choice=proposals.find(q=>q.key===main && q.actor===lead) ||
      proposals.find(q=>q.key===main) || proposals.find(q=>q.key!=='holding') || proposals[0];
    if(choice && send(choice.actor,choice.key)) {
      announced.add(choice.key);
      declined=null;
    } else if(!choice) {
      declined=null;
      nextCall=time+1;
    }
  }
  reset();
  return {input,tick,onDeath,close,reset};
}

// Only the keyboard picker lives on the right. Actual voices go through
// the existing speaker portraits and analyser on the left.
export function radioMenu(loadout,keyLabel) {
  const menu=document.createElement('div');
  menu.id='tacticalRadio';
  menu.setAttribute('aria-label','Thoại chiến thuật');
  menu.innerHTML='<div class="radioTitle"><i></i>Chiến thuật<kbd></kbd></div>'+
    radioOptions.map((key,i)=>'<div data-radio="'+key+'"><kbd>'+(i+1)+'</kbd>'+
      (radioLabels[key]||'Cancel')+'</div>').join('');
  loadout.prepend(menu);
  return open=>{
    menu.hidden=!open;
    if(open) menu.querySelector('kbd').textContent=keyLabel('KeyV');
  };
}
