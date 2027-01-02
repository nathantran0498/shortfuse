// Original two-tone silhouettes on a 100-unit grid.
const w='#fff9e9',a='ACCENT',d='#102335';
const p=(s,f=w)=>`<path fill="${f}" fill-rule="evenodd" d="${s}"/>`;
const l=(s,f=w,width=5)=>`<path d="${s}" stroke="${f}" stroke-width="${width}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
const circle=(x,y,r,c=w)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const ring=(x,y,r,c=w,width=5)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" fill="none" stroke-width="${width}"/>`;
const g=(s,tx)=>`<g transform="${tx}">${s}</g>`;
const at=(s,x,y,k=1,deg=0)=>g(s,`translate(${x} ${y}) rotate(${deg}) scale(${k}) translate(-50 -50)`);
const spin=(s,n)=>Array.from({length:n},(_,i)=>g(s,'rotate('+i*360/n+' 50 50)')).join('');
const pair=s=>s+g(s,'translate(100 0) scale(-1 1)');
const glint=(x,y,k=1,c=a)=>at(p('M50 30Q52 48 70 50Q52 52 50 70Q48 52 30 50Q48 48 50 30Z',c),x,y,k);
const star=(x,y,k=1,c=a)=>at(p('M50 4L56 35L83 17L65 44L96 50L65 56L83 83L56 65L50 96L44 65L17 83L35 56L4 50L35 44L17 17L44 35Z',c),x,y,k);
const cross=(x,y,k=1,c=a)=>at(p('M40 20H60V40H80V60H60V80H40V60H20V40H40Z',c),x,y,k);
const bolt=(x,y,k=1,c=a)=>at(p('M49 8H76L55 39H78L29 94L42 57H22Z',c),x,y,k);
const shield=(x,y,k=1,c=w)=>at(p('M50 5L88 18L85 50Q82 77 50 96Q18 77 15 50L12 18ZM50 17L23 26L26 50Q28 68 50 83Q72 68 74 50L77 26Z',c),x,y,k);
const bullet=(x,y,k=1,deg=0,c=w)=>at(p('M34 78V40Q35 22 50 6Q65 22 66 40V78ZM34 83H66V94H34Z',c)+p('M42 42Q41 30 50 19L47 42Z',d),x,y,k,deg);
const arrow=(x,y,k=1,deg=0,c=a)=>at(p('M50 20L84 55V79L50 48L16 79V55Z',c),x,y,k,deg);
const pulse=(x,y,k=1,c=a)=>at(pair(l('M26 33Q13 50 26 67M14 22Q-6 50 14 78',c,6)),x,y,k);
const corner=(x,y,k=1,c=a)=>at(spin(l('M11 30V11H30',c,7),4),x,y,k);
const eye=(x,y,k=1,c=w)=>at(p('M2 50Q50-10 98 50Q50 110 2 50ZM15 50Q50 12 85 50Q50 88 15 50Z',c)+circle(50,50,15,c)+circle(55,45,4,d),x,y,k);
const aim=(x,y,k=1,c=a)=>at(ring(50,50,31,c,6)+spin(p('M46 5H54L52 32H48Z',c),4),x,y,k);
const flame=(x,y,k=1,c=w)=>at(p('M49 2Q74 18 67 41Q78 36 78 24C106 78 66 98 46 95Q2 90 19 37Q23 53 33 55Q26 38 40 27Q52 17 49 2Z',c)+p('M51 47C44 63 25 70 49 90C65 86 73 74 62 58L59 68Q60 56 51 47Z',d),x,y,k);
const ripple=(x,y,k=1,c=a)=>at(pair(l('M29 15Q-12 24 21 41L45 49M19 55Q-13 78 45 87',c,7)),x,y,k);
const reset=(c=w)=>l('M19 41A33 33 0 1 1 21 68',c,8)+p('M6 24L16 55L40 33Z',c);
const foot=p('M35 61C34 46 24 35 31 18C38-1 60 1 68 16Q76 37 58 62ZM36 68L58 69Q61 97 46 96Q32 96 36 68Z');
const person=(x,y,k=1,c=a)=>at(circle(50,33,16,c)+p('M13 83V73Q15 55 50 55Q85 55 87 73V83Z',c),x,y,k);
const trap=p('M11 76L26 57H74L89 76V86H11ZM29 72H71L66 66H34Z');
const crown=(x,y,k=1,c=w)=>at(p('M8 28L34 43L50 14L66 43L92 28L82 72H18ZM20 78H80V87H20ZM50 38L42 50L50 62L58 50Z',c),x,y,k);
const skull=(x,y,k=1,c=w)=>at(p('M18 42Q18 12 50 12Q82 12 82 42L78 65L66 70V85H57V75H53V85H47V75H43V85H34V70L22 65ZM28 40Q24 63 44 54L44 48ZM72 40Q76 63 56 54V48ZM50 55L44 67H56Z',c),x,y,k);
const wave=(x,y,k=1,c=a)=>at(l('M5 54H23L36 29L50 82L65 10L77 54H95',c,7),x,y,k);
const bars=(c=a)=>p('M6 75H94V82H6ZM19 87H81V93H19Z',c);
const focus=spin(p('M46 5H54L51 24H49Z',a),4);
export const icons=[
 // 01–04 Grenades
 star(44,55,.95,w)+circle(44,55,9,d)+circle(44,55,5,a)+star(77,22,.43)+glint(79,80,.47),
 bars()+flame(50,37,.73)+p('M10 69L7 46L26 69ZM90 69L93 46L74 69Z',a),
 spin(p('M44 3H56V15H66L50 33L34 15H44Z'),4)+ring(50,50,12,a,5)+circle(50,50,4,a),
 l('M10 69Q13 17 49 20Q74 20 75 58',a,5)+circle(11,72,7)+at(aim(50,50,.75)+circle(50,50,8),74,70,.74)+arrow(48,21,.35,90,w),
 // 05–08 Movement
 aim(50,50,.94,w)+circle(50,50,6,a)+pair(p('M1 39H18L30 50L18 61H1L13 50Z',a)),
 bullet(35,49,.92)+arrow(69,39,.61)+arrow(69,63,.61)+p('M61 80H77V88H61Z',a),
 ripple(50,69,.91)+p('M43 6H57V33H74L50 62L26 33H43Z')+pair(p('M30 41L9 29L21 51Z',a)),
 shield(60,49,.86)+p('M1 35H34L36 42H8ZM7 50H39L42 57H15ZM17 65H43L48 72H25Z',a)+cross(60,46,.45),
 // 09–12 Disruption
 bullet(36,60,.8,45)+star(75,21,.49)+l('M5 60L24 41M39 94L58 75',a,4),
 at(foot,36,40,.74,-20)+arrow(68,57,.59,180)+arrow(68,79,.59,180)+l('M12 88H43',w,5),
 shield(44,56,.81)+p('M38 67L55 28L48 21L86 10L79 49L70 41Z',a),
 shield(50,49,.91)+wave(50,48,.55)+p('M21 85L79 8L70 38L27 91Z',d)+l('M24 87L80 11',w,4),
 // 13–16 Slows
 ripple(50,71,.85)+arrow(50,19,.65,180,w)+arrow(50,44,.65,180,w)+circle(50,73,5,a),
 circle(50,50,12)+pair(circle(13,50,8,a)+l('M23 50H31',a,4))+arrow(50,14,.39,0,w)+arrow(50,86,.39,180,w)+spin(p('M17 18L31 26L26 31Z',a),4),
 aim(50,50,.94)+bullet(50,49,.44)+pair(p('M7 29L2 13L18 18Z',w)+p('M7 71L2 87L18 82Z',w)),
 p('M50 93L21 45Q9 7 50 4Q91 7 79 45ZM50 70L69 42Q79 14 50 13Q21 14 31 42Z')+circle(50,34,11,a)+pair(l('M27 74L6 86L32 90',a,5)),
 // 17–20 Cover
 l('M17 60C-6 58 3 27 23 33C20 2 67-1 69 25C99 18 104 57 83 59',a,6)+skull(50,62,.87),
 eye(50,48,.87)+pair(p('M10 15H29L32 21H3ZM19 77H40L34 84H10Z',a))+glint(79,16,.57),
 p('M17 89V11H67V34H57V20H27V80H57V66H67V89Z')+p('M39 45H71V30L95 50L71 70V55H39Z',a),
 pair(p('M9 14L18 9V91L9 86ZM23 21L30 16V84L23 79Z',a))+at(foot,50,41,.66,10)+l('M41 79H59M43 88H57',w,5),
 // 21–24 Intelligence
 corner(50,50,.97)+skull(50,54,.83)+glint(50,29,.55,d)+glint(50,29,.31,a),
 l('M50 19L20 72H80ZM50 19V51L20 72M50 51L80 72',a,5)+circle(50,17,10)+circle(17,74,10)+circle(83,74,10)+circle(50,51,7),
 reset()+at(aim(50,50,.74)+circle(50,50,9),50,50,.66)+glint(80,79,.68),
 corner(50,50,.94,w)+eye(50,50,.78,a)+circle(50,50,6,w),
 // 25–28 Devices
 trap+star(50,29,.55)+pair(p('M25 49L9 21L14 53Z',a)),
 p('M12 88V79H88V88ZM23 73L28 43Q30 24 50 24Q70 24 72 43L77 73ZM36 61H43V39H36Z')+pair(l('M7 46H17M16 15L27 25',a,6))+l('M50 7V15',a,6),
 at(reset(a),50,43,.93)+p('M32 75V62H67V75H78V90H22V75Z')+bolt(50,43,.43,w),
 trap+cross(50,28,.74)+pair(l('M27 19Q17 29 27 40M17 10Q-2 29 17 49',w,4)),
 // 29–32 Self
 shield(50,50,.92)+l('M38 32L46 56L54 36L61 56L65 32',a,6),
 bullet(62,39,.77,39)+p('M7 82L36 40L41 51ZM24 92L48 57L56 63ZM47 94L62 69L64 78Z',a)+glint(28,21,.66),
 pair(shield(24,50,.52)+cross(24,48,.23))+glint(50,17,.57)+p('M50 92L38 73H62Z',a),
 reset(a)+cross(50,50,.61,w)+glint(77,79,.61,w),
 // 33–36 Cover line
 p('M4 43L50 8L96 43V58L50 23L4 58ZM16 54L25 47V84H75V47L84 54V93H16Z')+shield(50,57,.49,a),
 p('M6 16H16V87H6ZM84 16H94V87H84ZM19 74H81V84H19Z')+flame(50,37,.63,a)+l('M21 88H79',a,4),
 p('M6 62H94V73H6ZM12 78H30V92H12ZM70 78H88V92H70Z')+aim(50,31,.6,a)+circle(50,31,6),
 p('M14 17H26V83H14ZM74 17H86V83H74Z')+pair(l('M7 30H31M7 70H31',w,5))+arrow(44,38,.43,90)+arrow(62,63,.43,-90)+l('M33 88H67',a,4),
 // 37–40 Beams
 pair(p('M14 10H23V35L14 31ZM14 69L23 65V90H14Z',a))+p('M3 47L63 39V27L98 50L63 73V61L3 53Z')+pair(p('M39 15L45 19V35H39ZM39 65H45V81L39 85Z',a)),
 l('M67 16A37 37 0 1 1 34 16',w,7)+bolt(51,43,.83)+l('M7 17L17 26M93 17L83 26',a,5),
 pulse(50,47,.95,a)+at(ripple(50,50,1,w),50,82,.5)+p('M50 20L67 45L50 70L33 45Z'),
 p('M50 4L86 18L83 49L67 39L74 26L56 20L42 45L55 49L30 84L43 55L28 52L37 19L23 25L26 59L17 53L13 18ZM40 90L63 51L52 46L71 26L66 42L83 54Q71 84 51 95Z')+bolt(49,47,.57,a),
 // 41–44 Lures
 at(foot,37,53,.87,-17)+star(71,33,.52)+glint(76,78,.63),
 pulse(50,50,.97,w)+wave(50,51,.5,a),
 corner(50,50,.95)+person(26,45,.48)+person(74,45,.48)+person(50,50,.7,w),
 pair(p('M17 11L37 27L28 36L52 68L45 76L17 44L6 53Z'))+star(50,71,.5)+glint(50,23,.71),
 // 45–48 Remote
 shield(50,50,.92)+eye(50,46,.49,a),
 p('M90 85C83 59 66 44 39 48V68L5 38L39 8V27Q91 22 90 85Z')+arrow(37,77,.48,-90)+arrow(58,77,.48,-90),
 pulse(50,50,.95,a)+cross(50,50,.61,w),
 wave(50,49,.84,w)+pair(p('M8 23Q17 11 33 10L30 19L16 28ZM8 78L16 72L30 81L33 90Q16 88 8 78Z',a))+glint(76,18,.55),
 // 49–52 Basic abilities
 p('M6 41L28 13H66V2L93 19L66 36V25H34L21 41Z')+at(p('M6 41L28 13H66V2L93 19L66 36V25H34L21 41Z',a),50,50,1,180)+circle(50,50,8),
 cross(37,49,.91,w)+arrow(71,50,.54,90)+arrow(88,50,.43,90),
 bullet(36,54,.87)+bullet(66,44,.7,0,a)+l('M57 83H77M58 92H74',a,5),
 shield(50,49,.96)+person(41,47,.41,w)+person(59,47,.41,a),
 // 53–56 Ultimates
 reset(a)+bullet(40,51,.43)+bullet(60,51,.43),
 crown(50,31,.78,a)+pair(person(25,72,.53,w))+person(50,68,.65,w),
 skull(50,59,.83)+crown(50,18,.56,a)+pair(p('M9 35L19 40L26 75L14 68Z',a))+glint(50,50,.45,d),
 bullet(50,40,.78)+pair(bullet(20,55,.59,-14,a))+arrow(50,87,.39,0,w)
];
export function icon(id,col){
 return icons[id].replaceAll('ACCENT',col);
}
icons.push(
 p('M9 29L51 9L91 25L91 41L10 46Z',a)+p('M6 38H94V88H6ZM15 47V79H85V47Z')+circle(50,63,14,a)+p('M50 53L57 63L50 73L43 63Z',d)+pair(circle(24,63,3)),
 pair(p('M5 37L26 12L47 37V53L26 29L5 53Z',a)+p('M11 57L26 41L41 57V83H11ZM17 62H35V69H17Z'))+pair(l('M14 91H38',w,4)),
 shield(50,50,.98,w)+cross(50,46,.62,a)+pair(glint(9,72,.52))
);

// OUTBREAK companions and permanent traits.
const drone=pair(l('M9 22H34M21 22V35L34 41',w,6)+p('M10 31H29L24 44H15Z',a))+
 p('M26 38L36 29H64L74 38L69 56L60 63H40L31 56Z')+p('M32 42L42 36H58L68 42L63 53H37Z',d);
icons.push(
 drone+circle(50,45,6,a)+pair(p('M22 52L31 60L24 75L17 71ZM27 77L17 92L20 77Z',a))+aim(50,78,.36),
 drone+cross(50,45,.42)+pair(l('M32 66L26 80M20 70Q-7 88 50 89',a,4))+cross(50,78,.34,w),
 at(p('M33 28H67L73 37V78L66 88H34L27 78V37ZM36 40V50H46V40ZM54 40V50H64V40ZM36 68V78H46V68ZM54 68V78H64V68Z')+
 p('M33 23V10H63L80 27V53H73V30L59 18H56V23ZM22 55H78V64H22Z',a)+ring(37,17,10,w,5),42,51,.91,-22)+arrow(80,35,.44)+arrow(80,19,.44),
 p('M14 80L38 56L45 63L21 88L10 90ZM26 49L32 43L58 69L52 75ZM42 46L65 22L93 7L78 37L56 60ZM54 49L73 33L84 18Z')+cross(28,24,.49)+pair(glint(10,48,.32))+p('M60 84Q70 74 73 59Q94 86 77 92Q66 97 60 84Z',a),
 p('M16 50Q16 11 47 11Q77 11 77 49V85L61 75L47 90L33 75L16 85ZM25 37Q25 55 41 51L40 45ZM68 37Q68 55 52 51L53 45Z')+at(bullet(50,50,.68,0,d)+bullet(50,50,.53,0,a),73,61,1,25)+glint(84,19,.64),
 pair(bullet(21,32,.55,-24,a))+bullet(50,28,.6)+l('M50 75C41 66 35 60 26 60A15 15 0 1 0 26 90C42 90 57 60 74 60A15 15 0 1 1 74 90Q63 90 50 75Z',w,8),
 at(reset(),50,50,1.04,-26)+bolt(49,49,.69)+glint(81,21,.78)+glint(16,78,.55,w)
);

// ECHO passives use their own faces and sockets, separate from the OUTBREAK reward pool.
icons.push(
 // 67 · EMP Rounds — cartridge with an electromagnetic pulse.
 pulse(50,48,.98)+p('M36 66V38Q36 20 50 6Q64 20 64 38V66ZM34 71H66V80H34ZM32 84H68V92H32Z')+
 p('M51 26L40 47H49L46 60L60 39H52L56 26Z',d),
 // 68 · Failsafe — cardiac monitor on a reinforced plate.
 p('M50 4L88 19V43Q88 77 50 96Q12 77 12 43V19ZM50 13L20 25V43Q20 71 50 86Q80 71 80 43V25Z')+
 l('M6 49H32L42 31L54 66L65 43L71 49H94',a,6)+cross(50,76,.24),
 // 69 · Overclock — chip, speedometer and needle.
 pair(l('M16 62V34L28 22H40M16 36H7M16 51H4M16 66H8M32 22V12',a,5))+
 l('M27 64A25 25 0 1 1 73 64',w,7)+p('M44 50L70 34L55 59Z',a)+circle(50,55,6,a)+
 p('M18 73H40L35 84H24ZM46 73H58L53 84H41ZM64 73H83L76 84H59Z'),
 // 70 · Armor Piercing — a round passes through a fractured barrier.
 p('M35 13L48 9V31L39 38L48 46H35ZM35 55H48L41 65L48 72V91L35 87ZM55 8L66 13V35L58 41L55 31ZM55 61L66 54V86L55 92V73L50 65Z')+
 p('M7 46H54V54H7ZM58 41H77L95 50L77 59H58Z',a)+l('M72 36L82 26M72 64L82 74',a,4),
 // 71 · Feedback — recovery routed from a disabled drone.
 pair(p('M7 19H36L40 30H16ZM18 35H34L30 45H23Z'))+
 p('M36 33H64L72 41L61 53H39L28 41Z')+circle(50,42,7,d)+circle(50,42,3,a)+
 pair(l('M23 54V66L30 73H35',a,5))+cross(50,73,.92),
 // 72 · Reserve plating — three interlocking armor layers.
 p('M50 7L93 28L50 50L7 28ZM50 18L28 28L50 39L72 28Z')+
 p('M8 42L50 63L92 42V55L50 76L8 55Z',a)+p('M13 64L50 83L87 64V75L50 94L13 75Z')
);
