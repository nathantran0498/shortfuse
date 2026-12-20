// Gameplay and all three indicators use the same phase boundaries.
export const barrageDelay=2,barrageDuration=4,lockDelay=10,lockHealth=400;
export const isZone=o=>o.kind==='barrage'||o.kind==='lock';

export function zoneState(o,pov) {
  const artillery=o.kind==='barrage',ally=o.owner.team===pov.team;
  const firing=artillery && o.age+1e-8>=barrageDelay;
  const duration=artillery?(firing?barrageDuration:barrageDelay):lockDelay;
  const remaining=Math.max(0,duration+(firing?barrageDelay:0)-o.age);
  const edge=Math.hypot(o.x-pov.x,o.z-pov.z)-o.radius;
  const inside=edge<=(artillery?0:1e-8);
  const dangerous=artillery||!ally;
  const color=artillery?(firing?'#ff503b':'#ff943b'):(ally?'#55ffda':'#d091ff');
  return {artillery,ally,firing,remaining,fraction:Math.min(1,remaining/duration),
    edge,inside,dangerous,color};
}

// Only the lockdown device needs a timer above the ability bar.
export function zoneLabel(o,pov) {
  if(o.kind!=='lock') return null;
  const side=o.owner.team===pov.team?'ĐỒNG MINH':'ĐỐI PHƯƠNG';
  return o.owner.hero.toUpperCase()+' '+side;
}
