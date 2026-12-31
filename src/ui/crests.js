import {division,placements} from '../modes/pvp/ranked.js';

// Bright edge, metal, shadow, core. Each half is mirrored across the gem.
const metals=[
  ['e2e6e5','87919b','424652','232733'],
  ['ffe3b1','d88554','844128','422036'],
  ['ffffff','c4deeb','6f86a3','303f64'],
  ['fff9ba','ffc74b','b56619','683121'],
  ['f5fffd','66eccf','199497','15415a'],
  ['edffff','65cbff','3268eb','1d226d'],
  ['ecffca','36fba1','068760','004648'],
  ['fff0ff','d58bff','873cf2','441572'],
  ['fffdda','88faff','5153dd','492087'],
  ['fffbdc','ffcb68','cf653b','751836']
];
const wings=[
  'M19 32 34 39 40 64 23 53Z',
  'M14 24 36 39 32 62 17 50ZM23 58 43 70 46 82 29 71Z',
  'M9 23 32 32 36 55 16 42ZM12 48 36 60 45 81 21 64Z',
  'M6 16 35 30 33 51 15 39ZM9 43 33 55 36 67 17 57ZM20 63 42 73 47 86Z',
  'M10 9 33 30 36 49 19 40ZM3 37 28 49 38 67 14 57ZM15 63 40 71 47 85Z',
  'M5 17 31 27 41 53 17 40ZM2 44 25 49 39 68 14 59ZM21 65 42 73 43 89Z',
  'M19 5 36 24 34 47 22 32ZM3 20 20 34 29 54 11 43ZM4 49 32 59 44 77 21 69Z',
  'M11 6 37 29 30 48 15 35ZM1 33 25 48 32 63 10 55ZM5 63 34 67 47 88 25 77Z',
  'M22 1 37 24 33 45 22 31ZM4 12 21 33 30 54 8 42ZM0 49 28 55 37 69 13 64ZM15 74 36 71 46 92Z',
  'M11 0 39 25 32 47 16 31ZM1 19 26 43 30 56 9 43ZM0 49 29 59 43 74 19 68ZM12 77 37 74 45 93Z'
];
const sigils=[
  'M40 41H60V48H40Z','M37 39 50 45 63 39 50 55Z',
  'M50 29 59 45 50 60 41 45Z','M50 26 54 40 66 44 54 48 50 62 46 48 34 44 46 40Z',
  'M50 27 63 42 50 60 37 42ZM50 37 44 43 50 51 56 43Z',
  'M34 39 43 31 57 31 66 39 50 60ZM42 40 50 51 58 40Z',
  'M50 25 61 36 61 51 50 62 39 51 39 36ZM50 35 45 40 45 48 50 53 55 48 55 40Z',
  'M50 23 55 40 67 31 60 47 50 63 40 47 33 31 45 40Z',
  'M50 23 55 36 65 29 59 40 69 44 56 48 50 63 44 48 31 44 41 40 35 29 45 36Z',
  'M32 33 44 42 50 26 56 42 68 33 61 52 39 52ZM40 55H60L50 62Z'
];

export function crest(points,{iconOnly=false}={}) {
  const {index:i,label,rr}=division(points);
  const title=i<0?label:label+' · '+rr+' RR';
  const alt=iconOnly?'Huy hiệu xếp hạng':title;
  const svg=`<svg class="rankCrest" viewBox="0 0 100 100" role="img" aria-label="${alt}">`+
    (iconOnly?'':'<title>'+title+'</title>');
  if(i<0) return svg+'<path fill="#142532" stroke="#b5c4ce" stroke-width="4" d="M50 8 85 27 78 65 50 92 22 65 15 27Z"/><path fill="#88abb8" stroke="none" d="M16 36 3 27 10 49 19 55ZM84 36 97 27 90 49 81 55ZM28 62 50 77 72 62 50 85Z"/><path fill="none" stroke="#f0fafc" stroke-width="8" d="M39 38a11 11 0 1 1 16 10l-5 4v2m0 9v1"/></svg>';
  const [edge,mid,dark,core]=metals[i].map(c=>'#'+c);
  const half=right=>`<g transform="${right?'translate(100 0) scale(-1 1)':'translate(0 0)'}">
    <path d="${wings[i]}" fill="${right?dark:mid}" stroke="${edge}" stroke-width="1.3"/>
    ${i>=3?`<path fill="${i===8?right?'#ff7fe6':'#7cffcf':edge}" d="M12 29 27 39 30 47ZM11 51 30 59 30 62Z"/>`:''}
    <path fill="${right?dark:edge}" d="M50 7 22 29 25 56 50 86 50 72 32 52 31 33 50 20Z"/>
    <path fill="${right?mid:dark}" d="M22 29 31 33 32 52 25 56Z"/>
    <path fill="${right?edge:mid}" d="M50 7 22 29 31 33 50 20Z"/>
    <path fill="${right?mid:dark}" d="M50 20 31 33 32 52 50 72Z" opacity=".32"/>
    ${i>=6?`<path fill="${edge}" d="M49 1 35 10 33 18 49 7Z"/>`:''}
  </g>`;
  const pips=i===9?'':Array.from({length:Math.floor(points/100)%3+1},(_,j)=>j)
    .map((j,_,a)=>`<path transform="translate(${(j-(a.length-1)/2)*12} 0)" d="M50 87 55 92 50 99 45 92Z" fill="${edge}"/>`).join('');
  return svg+`<g stroke="none"><path fill="${core}" d="M50 7 78 29 75 56 50 86 25 56 22 29Z"/>
    ${half(false)}${half(true)}<path fill="${edge}" fill-rule="evenodd" d="${sigils[i]}"/>${pips}</g></svg>`;
}
export function rankBadge(profile) {
  const {label,rr}=division(profile.points);
  const detail=profile.games<placements?'Phân hạng '+profile.games+'/'+placements:
    rr+' RR'+(profile.delta!=null?' · '+(profile.delta>0?'+':'')+profile.delta+' RR':profile.delta===null && profile.games===placements?' · Đã phân hạng':'');
  return `<div class="rankBadge">${crest(profile.points)}<div>${label}<small>${detail}</small></div></div>`;
}
