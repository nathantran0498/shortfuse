// Gameplay and all three indicators use the same phase boundaries.
export const barrageDelay=2,barrageDuration=4,lockDelay=10,lockHealth=400;
export const isZone=o=>o.kind==='barrage'||o.kind==='lock';

export function zoneState(o,pov) {
  const artillery=o.kind==='barrage',ally=o.owner.team===pov.team;
  const firing=artillery && o.age+1e-8>=barrageDelay;
  const duration=artillery?(firing?barrageDuration:barrageDelay):lockDelay;
  const remaining=Math.max(0,duration+(firing?barrageDelay:0)-o.age);
  const dy=artillery?0:(pov.ground??0)+(pov.height??0)-(o.y??0);
  const edge=Math.hypot(o.x-pov.x,dy,o.z-pov.z)-o.radius;
  const slice=Math.sqrt(Math.max(0,o.radius**2-dy**2));
  const inside=edge<=(artillery?0:1e-8);
  const dangerous=artillery||!ally;
  const color=artillery?(firing?'#ff503b':'#ff943b'):(ally?'#55ffda':'#d091ff');
  return {artillery,ally,firing,remaining,fraction:Math.min(1,remaining/duration),
    edge,slice,inside,dangerous,color};
}

// Only the lockdown device needs a timer above the ability bar.
export function zoneLabel(o,pov) {
  if(o.kind!=='lock') return null;
  const side=o.owner.team===pov.team?'ĐỒNG MINH':'ĐỐI PHƯƠNG';
  return o.owner.hero.toUpperCase()+' '+side;
}

// Only a live opponent inside a charging device gets the personal warning.
export function lockWarning(objects,p) {
  if(!p.hp) return 0;
  let remaining=Infinity;
  for(const o of objects) {
    if(o.kind!=='lock'||o.owner.team===p.team||o.age>=lockDelay||o.hp<=0) continue;
    const state=zoneState(o,p);
    if(state.inside) remaining=Math.min(remaining,state.fraction);
  }
  return Number.isFinite(remaining)?remaining:0;
}
