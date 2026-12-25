// Milliseconds for an unexpected contact. A recent, independent cue shortens
// recognition, but never authorizes a shot without fresh line of sight.
export const reactions=[[500,650],[440,550],[380,480],[330,420],[290,360],
  [250,320],[220,290],[195,260],[170,230],[150,210]];
export const styles=['aggressive','patient','mechanical','tactical','support','unpredictable','clutch'];
const preferences={
  Vanguard:['aggressive','mechanical','unpredictable'],
  Controller:['tactical','patient','support'],
  Defender:['patient','clutch','tactical'],
  Initiator:['support','aggressive','tactical']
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
  return Math.min(1,(p.mastery??.5)+(p.style==='clutch' && p.brain?.alone ? .15 : 0));
}
