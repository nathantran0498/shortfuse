export const ranks=['Iron','Bronze','Silver','Gold','Platinum','Diamond','Emerald','Amethyst','Prismatic','Challenger'];
const tiers=['I','II','III'];
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const placements=3;
// The final minute of 14 January belongs to season 1 in Vietnam.
export const seasonTwoStart=Date.parse('2027-01-15T00:00:00+07:00');
export const season=(date=new Date())=>date.getTime()<seasonTwoStart?'1':'2';
export const seasonNote=id=>id==='1'?'Kết thúc lúc 23:59 ngày 14/01/2027 (GMT+7)':'';
// Preserve standings already earned under the old quarterly identifier.
export const seasonId=id=>id==='2026-Q4'?'1':id;
export function freshRank() {
  return {season:season(),games:0,elo:1350,points:null};
}

// One continuous rating carries excess RR across promotions and demotions.
export function division(points) {
  if(points==null) return {index:-1,label:'Chưa xếp hạng',rr:null};
  const step=Math.min(27,Math.floor(points/100)),index=Math.floor(step/3);
  return {index,label:ranks[index]+(index===9?'':' '+tiers[step%3]),rr:points-step*100};
}
export function seedLobby(profile,roster,viewer,random=Math.random) {
  // Sample the full ladder during calibration. Both teams draw from the same lobby.
  const center=profile.games<placements?random()*2800:.65*profile.elo+.35*profile.points;
  for(const p of roster) {
    if(p===viewer) {p.rating=profile.points;continue;}
    p.rating=clamp(Math.round(center+(random()+random()-1)*320),0,3000);
    p.mastery=Math.min(1,p.rating/2700);
  }
  return profile;
}

// Settle against the actual opposing five, regardless of the final side.
export function settleRank(profile,viewer,roster,scores,acs) {
  const opponents=roster.filter(p=>p.team!==viewer.team);
  const enemy=opponents.reduce((sum,p)=>sum+p.rating,0)/opponents.length;
  const margin=scores[viewer.team]-scores[1-viewer.team],win=margin>0;
  const expected=1/(1+10**((enemy-profile.elo)/600));
  const performance=clamp((acs-150)/100,-1,1);
  const games=profile.games+1;
  if(games<=placements) {
    // Average independent placement estimates so a single mismatch can't set the rank.
    const estimate=enemy+Math.sign(margin)*(220+55*Math.abs(margin))+performance*260;
    const elo=clamp(Math.round(profile.elo+(estimate-profile.elo)/games),0,3000);
    return {season:profile.season,games,elo,points:games===placements?elo:null,delta:null};
  }
  const surprise=Number(win)-expected;
  const elo=clamp(Math.round(profile.elo+48*surprise+4*performance),0,3000);
  const correction=clamp((profile.elo-profile.points)/90,-4,4);
  const difficulty=clamp((enemy-profile.points)/100,-3,3);
  const change=Math.round((win?11:-7)+surprise*10+margin*.72+correction+difficulty+performance*2);
  const delta=win?clamp(change,1,30):Math.max(-profile.points,clamp(change,-20,-1));
  return {season:profile.season,games,elo,points:profile.points+delta,delta};
}
