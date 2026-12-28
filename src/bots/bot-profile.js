// Milliseconds for an unexpected contact. A recent, independent cue shortens
// recognition. Suppression at a sound snapshot uses a separate delay.
export const reactions=[[500,650],[440,550],[380,480],[330,420],[290,360],
  [250,320],[220,290],[195,260],[170,230],[150,210]];
export const styles=['aggressive','patient','mechanical','tactical','support','unpredictable','clutch','lurker','anchor'];
const preferences={
  Vanguard:['aggressive','mechanical','unpredictable','lurker'],
  Controller:['tactical','patient','support'],
  Defender:['patient','clutch','tactical','anchor'],
  Initiator:['support','aggressive','tactical','lurker']
};
export function personality(role,random=Math.random) {
  const choices=random()<.58?preferences[role]??styles:styles;
  return choices[Math.floor(random()*choices.length)];
}
export function recognition(p,alerted,random=Math.random) {
  if(p.mastery==null) return (alerted?.14:.26)+random()*.15;
  const rank=Math.min(9,Math.floor((p.rating??p.mastery*2700)/300));
  const [min,max]=reactions[rank];
  const roll=random();
  const t=p.style==='mechanical'?roll*.8:roll;
  return (min+(max-min)*t)*(alerted?.66:1)/1000;
}
export function composure(p) {
  return Math.max(0,Math.min(1,(p.mastery??.5)+.035*(p.confidence||0)+(p.style==='clutch' && p.brain?.alone ? .15 : 0)));
}

// Keep form on the actor, never on a shared agent definition or profile.
export function adjustConfidence(p,delta) {
  if(p?.brain) p.confidence=Math.max(-1,Math.min(1,(p.confidence||0)*.85+delta));
}
export function clearMatchAI(roster,match,order) {
  for(const p of roster) {
    if(p.brain) {
      p.brain.tracks?.clear();
      p.brain=null;
      delete p.mastery;
      delete p.rating;
      delete p.style;
      delete p.confidence;
      delete p.finalBuy;
      p.target=p.waypoint=p.goal=null;
    }
  }
  for(const sides of match?.staff??[]) for(const log of sides) log.length=0;
  if(match) match.staff=null;
  order?.assignments.clear();
  for(const c of order?.calls??[]) {
    c.bots.length=0;
    c.leader=c.combo=c.floor=c.suggestion=null;
    c.reports.clear();c.pushes.clear();c.spent.clear();
    c.trails.clear();c.screens?.clear();c.holds.length=0;
    c.history=c.reserved=c.screenGap=c.tap=null;
  }
}
