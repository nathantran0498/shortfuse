import {agents,keys,startKit} from '../../agents/agents.js';
import {incomingDamage} from '../../weapons/loadout.js';

export function equipPractice(p,hero) {
  p.hero=hero;
  startKit(p,true,false);
  p.kit.refillSeconds=1;
  p.kit.refills={Q:[],C:[],E:[],X:[]};
  for(const key of keys) p.kit[key]=agents[hero][key].max;
}

export function measureHit(dummy,value) {
  // Measure the entire hit, including overkill, with the normal weakness modifier.
  const dealt=Math.round(incomingDamage(dummy,value)*100)/100;
  dummy.total=(dummy.recent>0?dummy.total:0)+dealt;
  dummy.recent=3;
  dummy.flash=.12;
  return dealt;
}

export function targetDrill(targets,changed) {
  let remaining=0,hits=0;
  function show(t,visible) {
    if(t.visible===visible) return;
    t.visible=visible;
    changed?.();
  }
  function reset(timed=false) {
    remaining=timed?60:0;hits=0;
    for(const t of targets) {show(t,true);t.delay=0;}
  }
  function hit(t) {
    if(!t.visible) return;
    show(t,false);t.delay=.75;
    if(remaining && ++hits===targets.length) {
      const result='Đủ '+hits+' bia · '+(60-remaining).toFixed(2)+' giây';
      reset();return result;
    }
  }
  function tick(dt) {
    if(remaining) {
      if((remaining-=dt)<=0) {
        const result='Hết giờ · '+hits+'/'+targets.length+' bia';
        reset();return result;
      }
    } else for(const t of targets) if(!t.visible && (t.delay-=dt)<=0) show(t,true);
  }
  return {hit,tick,reset,get remaining(){return remaining;},get hits(){return hits;}};
}
