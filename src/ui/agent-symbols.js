export const rolePaths={
  Initiator:'M2 12 9 5v5h6V5l7 7-7 7v-5H9v5z',
  Controller:'M2 17 12 3l10 14-10-6zm3 3 7-6 7 6-7-2z',
  Vanguard:'M4 13 11 3h6l-7 10zm3 8 7-10h6l-7 10z',
  Defender:'M3 4h18v8l-9 9-9-9zm4 4v3l5 5 5-5V8z',
};

// A common 48-unit grid keeps the negative spaces legible at HUD size.
// Each glyph is built once. No IDs, masks or opaque backing plates are
// shared between copies in the shop, combat report and ability bar.
const ink=d=>`<path fill="#fff" stroke="none" fill-rule="evenodd" d="${d}"/>`;
const pen=(d,w=3)=>`<path fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const transform=(t,g)=>`<g transform="${t}">${g}</g>`;
const mirrored=g=>g+transform('translate(48 0) scale(-1 1)',g);
const spin=(n,g)=>Array.from({length:n},(_,i)=>transform('rotate('+360*i/n+' 24 24)',g)).join('');
const disk=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const ring=(x,y,r,w)=>ink(disk(x,y,r)+disk(x,y,r-w));
const gem=(x,y,r,h=r)=>`M${x} ${y-h}l${r} ${h}-${r} ${h}-${r}-${h}Z`;
const flare=(x,y,r)=>transform(`translate(${x} ${y}) scale(${r/12})`,
  ink('M0-12Q1-1 12 0Q1 1 0 12Q-1 1-12 0Q-1-1 0-12Z'));

const symbols={
  // Warden — split magnetic poles, a captive core and a radial pulse.
  Warden:{
    Q:mirrored(ink('M3 12 11 16 17 27H22V34H13ZM7 37H22V42H3ZM5 3 14 6 17 12Z'))+
      flare(24,14,12),
    C:ink('M12 12H36L40 18H8ZM18 4H30V9H18ZM13 21H19V28A5 5 0 0 0 29 28V21H35V28A11 11 0 0 1 13 28Z'+gem(24,25,3,5))+
      mirrored(ink('M2 22 9 27V32L12 36 6 34ZM9 39 18 41 22 46 13 44Z')),
    E:mirrored(ink('M2 11 9 5V43L2 37ZM12 11 17 16V32L12 37Z'))+
      ink('M24 8 30 24 24 40 18 24Z'+gem(24,24,2.4,6)),
    X:spin(4,ink('M14 5Q24 0 34 5L31 10Q24 7 17 10ZM11 9 14 14 9 11Z'))+
      ink('M24 10 28 20 38 24 28 28 24 38 20 28 10 24 20 20Z'+gem(24,24,4))
  },
  // Scout — chamfered casings, a single lens and split targeting marks.
  Scout:{
    Q:transform('rotate(-25 24 26)',
      ink('M10 15H36L40 20V35L35 40H12L7 35V20ZM11 22V32H36V22ZM16 17H29V20H16Z')+
      ink('M14 25H22L18 29H14ZM26 25H33V29H22Z'))+
      ink('M14 10 8 2 9 12ZM6 15 1 13 4 20ZM24 6 26 1 19 7Z'),
    C:mirrored(ink('M5 17H9V36H5L2 33V20ZM9 11 14 6H21V10H16L13 13ZM9 39H17L20 43H13Z'))+
      ink('M12 18 16 14H32L36 18V32L32 36H16L12 32Z'+disk(24,25,8))+
      ink(disk(24,25,4)),
    E:mirrored(ink('M2 32 10 26 12 29 7 33 22 39V44ZM5 18 20 6 10 21Z'))+
      ink('M9 25Q24 6 39 25Q24 41 9 25Z'+disk(24,24,6))+ink(gem(24,24,3,4)),
    X:transform('rotate(38 24 24)',
      ink('M21 3H27L26 25 37 19 30 28 45 30 31 33 37 43 26 36 24 47 22 36 11 43 17 33 3 30 18 28 11 19 22 25Z'+disk(24,30,3))+
      mirrored(ink('M15 5H18V18L15 15ZM10 9 12 8V14L10 13Z')))
  },
  // Bastion — broad plates and interlocking seams.
  Bastion:{
    Q:mirrored(ink('M13 4 20 8 23 8V19L11 15 10 8ZM5 9 8 20 18 24H23V40L16 43 6 36 10 30 2 24ZM10 24 12 28 19 31V28ZM12 33 14 36 19 38V35Z')),
    C:mirrored(ink('M2 14 13 9V37L2 41ZM5 20 10 18V15L5 17ZM16 8 23 5V37L16 35ZM18 14 21 13V10L18 11Z'))+
      ink('M15 39 24 42 33 39 24 46Z'),
    E:ink('M5 35A19 19 0 0 1 43 35H39A15 15 0 0 0 9 35ZM12 35Q10 27 19 26Q25 14 32 27Q39 28 36 35ZM2 38H46L40 42H8Z')+
      ink('M21 2H27V10L24 14 21 10Z')+mirrored(ink('M10 6 15 8 17 15 12 12Z')),
    X:mirrored(ink('M8 11H14V23L11 28 8 23ZM7 5H15L14 8H8Z'))+
      ink('M21 2H27V25L24 31 21 25ZM10 26 20 36 24 39 29 36 38 26 35 35 46 32 37 42H11L2 32 13 35Z')
  },
  // Myth — speed stripes, sharp rays and the powered glove.
  Myth:{
    Q:ink('M21 7H36L30 20 35 26 43 29Q46 30 46 35H25L12 25ZM23 15 17 24H23L21 31 30 20H24L28 15ZM8 29 23 39H46L42 43H22L5 32ZM3 9H16L14 13H7ZM1 17H12L10 21H5Z'),
    C:spin(4,ink('M24 1 28 14 38 8 33 19 26 16 24 12 22 16 18 17Z'))+
      ink(gem(24,24,9,10)+gem(24,24,4,5)),
    E:ink('M24 2 35 16 27 13 27 30 24 39 21 30 21 13 13 16Z')+
      mirrored(ink('M1 13 18 19V26L6 21ZM7 26 18 30 20 37 12 33ZM14 38 21 41 22 46Z')),
    X:ink('M6 12 11 8 14 10 18 5 22 6 26 3 31 5 33 9 37 8 42 13 38 21 33 20 36 13 33 12 29 20 25 19 28 9 25 9 21 18 17 18 19 11 16 12 13 19 9 19ZM7 22H23L28 25 23 29H14L20 33 29 30 33 23 41 24 34 36H15ZM15 39H34L31 45H18Z')
  },
  Miro:{
    Q:ink('M13 14H35L40 21V33L34 38H14L8 33V21ZM13 22V28L17 32H31L35 28V22Z'+disk(19,27,2.5)+disk(29,27,2.5))+
      mirrored(ink('M13 41H21V45H11ZM12 4 20 10V12H15L10 7Z')+pen('M6 15Q2 20 3 26',2.8)),
    C:transform('rotate(18 24 24)',
      ring(13,11,5.5,3)+ink('M19 6H32L41 17V26L37 22V18L30 11H19ZM18 13H30V16H18ZM16 19H32L38 26V38L31 44H17L10 38V26ZM16 28H22V32H16ZM26 28H32V32H26ZM16 35H22V39H16ZM26 35H32V39H26Z')),
    E:ink('M4 10 10 5H38L44 10 41 15H7ZM8 18H40L37 29 29 37H19L11 29Z'+disk(24,26,7))+
      ink(disk(24,26,3.5))+mirrored(ink('M4 27 8 34 18 42 9 40 4 35Z')),
    X:ink('M24 3 31 9 29 31 24 37 19 31 17 9ZM22 12V25H26V12Z')+
      mirrored(ink('M7 12 14 16 15 28 10 25Z')+pen('M8 30Q-6 39 21 42M10 6 5 4',3.3))
  },
  // Suture — discontinuities and portals threaded on a common axis.
  Suture:{
    Q:transform('rotate(-34 24 24)',
      ink('M2 22H31L28 16 46 24 28 32 31 26H2ZM16 19C16 1 30-2 30 13L26 11Q21 4 20 19ZM32 31C30 48 15 50 15 29H20Q21 50 28 33Z')),
    C:ink('M6 12 24 3 14 20 21 22 11 37 6 35ZM42 13 34 9 24 21 30 24 19 43 42 34Z')+
      ink('M33 2 17 22 23 24 10 46 28 23 22 20Z'),
    E:transform('rotate(-38 24 24)',
      mirrored(ink('M22 18C17 7 1 11 1 24S17 41 22 30H16C6 36 3 18 12 18Z'))+
      pen('M12 24H36',4)+ink(gem(24,24,6,8))),
    X:ink('M10 15 24 4 38 15 35 31 27 39V28L32 23 31 17 25 23H19L14 19 15 27 22 32V43L9 32ZM2 16 8 12 6 25 2 22ZM41 21 46 18 44 31 37 34ZM4 34 15 40 17 46 7 41Z')
  },
  Speare:{
    Q:transform('rotate(-28 24 24)',
      ink(disk(28,21,15)+'M29 8 18 23H26L23 34 38 17H29L33 8Z')+
      ink('M4 27 13 32 9 34Q15 41 30 39 16 48 4 36L1 38Z')),
    C:ink('M4 20Q11 2 25 5Q36 5 42 17L33 14Q22 7 12 20ZM6 29Q13 43 27 43Q38 42 43 31L34 33Q20 41 13 29Z')+
      ink('M1 23H14L18 15 23 28 28 13 33 23H47L43 27H30L28 23 23 37 17 24 16 27H5Z'),
    E:ink('M4 8H25L16 14H9ZM1 20H12L8 25H4ZM4 32H13L17 38H9ZM33 6 47 23 27 42 33 28H18L24 22H13L31 14 27 20H38Z'),
    X:mirrored(ink('M5 6Q13 11 15 18L11 20Q8 13 2 11ZM4 17 12 23 3 32 7 24ZM6 33 13 27 16 30 9 40Z'))+
      ink('M25 1 14 22 21 23 17 46 34 20 27 19 33 9 24 15Z')
  },
  // Bruma — continuous ribbons of air. The eye of the storm stays clear.
  Bruma:{
    Q:ink('M1 18H28C40 18 34 2 27 10 27-1 46 4 40 17Q38 23 29 23H8ZM9 26H35C49 26 48 44 36 41Q31 40 33 34C37 40 45 31 35 31H4ZM5 14 12 10H22L18 14ZM14 35H29L25 39H8Z'),
    C:spin(3,ink('M4 14Q9 2 22 3Q13 6 11 14L17 11 13 23 2 16 8 16Z'))+ring(24,24,7,4),
    E:ink('M4 29Q-1 18 10 15Q16 2 29 8Q36 10 37 17Q49 18 44 30L39 30Q45 20 33 21Q29 5 16 15L13 19Q5 19 9 29Z')+
      transform('translate(0 4)',spin(3,ink('M22 9 26 9V15L31 12 31 16 26 20V26H22V20L17 16V12L22 15Z')))+ink(disk(24,28,4)),
    X:spin(2,ink('M3 27C2 16 8 12 18 9Q32 6 37 1 33 10 25 13C37 15 39 25 31 31 36 16 19 14 13 23Q8 31 17 37 6 34 9 21Z'))+ink(disk(24,24,4.8))
  },
  // Dune — sculpted dunes, drifting grains and the desert sun.
  Dune:{
    Q:ink('M3 38V16L13 10V29Q8 31 3 38ZM16 27V8L25 3V27ZM28 28V12L37 7V26L33 31ZM2 44Q13 23 32 34Q40 37 46 28Q43 44 28 39Q14 34 2 44Z'),
    C:ink('M1 23Q8 14 16 17L13 21Q6 22 19 25L31 27Q46 29 39 34L30 38Q34 33 18 31Q4 30 1 23ZM25 38Q11 36 8 32Q12 40 22 42ZM34 17Q49 20 33 23L42 26Q54 19 34 17Z')+
      ink('M17 11 21 6H35L28 14 26 22 20 20 24 13ZM12 7H15V11H12ZM6 13H10V16H6Z'),
    E:ink('M3 28C0 8 26-4 40 14Q17 6 3 28ZM7 28Q22 10 44 20L45 27Q28 19 7 28ZM4 34Q23 24 42 32Q27 29 10 40ZM16 43 42 35Q32 48 16 43Z'),
    X:ink('M6 28 14 18 18 23 25 13 40 29 27 23 23 29 15 25ZM2 34Q18 26 32 33Q40 36 46 31Q42 42 25 37Q16 34 2 38ZM10 43Q17 38 28 42L35 43Q27 48 10 43Z')+
      pen('M9 17A16 16 0 0 1 39 19',3.6)
  },
  // Amoré — cut glass, scent trails and thorns.
  Amore:{
    Q:ink('M9 6 13 2H25L29 6 24 11H14ZM13 14H25V18H13ZM11 21H27L36 31 29 43H9L2 31ZM19 39Q5 30 13 27Q17 25 19 29Q22 25 25 27Q33 30 19 39Z')+
      ink('M29 14 42 7 44 11 29 16ZM30 18 46 17 45 21 30 20Z'),
    C:ink('M3 10H8V39H3ZM11 15H16V34H11ZM19 13Q31 11 35 22V27Q29 38 19 36Z'+disk(25,24,4))+
      ink('M35 16 41 6 45 10ZM37 24 43 21 47 24 43 27ZM35 32 45 38 41 42Z'),
    E:mirrored(ink('M23 43C15 34 3 32 3 21 3 10 17 7 21 17 23 23 16 28 12 22 18 23 17 15 11 18 2 24 21 31 23 34ZM7 34 18 42 9 40Z'))+
      ink('M24 3C31 11 31 12 24 18 17 12 17 11 24 3Z'),
    X:mirrored(ink('M22 44C11 37 5 33 6 25L1 16 13 20 11 7 20 15 18 23 9 21 14 28 13 32 20 33ZM2 7 8 10 6 4Z'))+
      ink(gem(24,10,4,8)+'M24 37 15 24 21 26 24 18 27 26 33 24Z')
  },
  Vitra:{
    Q:ink('M24 2 43 10 39 29 24 46 9 29 5 10ZM24 7 11 13 14 27 24 38 34 27 37 13Z')+
      ink('M24 10 27 19 35 22 27 25 24 35 21 25 13 22 21 19Z'),
    C:ink('M4 27 44 5 25 44 20 28ZM17 23 25 24 26 31 35 14ZM3 41 16 30 18 35ZM3 33 8 30 11 31ZM15 44 20 37 22 41Z')+flare(12,11,10),
    E:ink(gem(24,17,11,15)+gem(24,17,5,8))+
      mirrored(ink('M12 17 3 27 21 37 21 32 11 26 15 22ZM4 33 22 41V46L9 40Z')),
    X:ink('M1 25 14 13 24 10 34 13 47 25 34 36 24 39 14 36ZM7 25 17 32 12 22ZM41 25 36 22 31 32Z'+disk(24,24,10))+
      ink(gem(24,24,4,8)+'M13 9 24 2 35 9 24 6ZM13 40 24 46 35 40 24 42Z')
  },
  // Coda — broken signal bars and expanding wave fronts.
  Coda:{
    Q:transform('rotate(-16 24 24)',ink('M5 22Q4 9 13 9Q21 10 19 24L16 33H7ZM7 36H16L15 42Q11 46 7 42ZM25 15Q26 3 34 4Q42 5 39 18L36 25H27ZM27 28H36L35 34Q31 38 27 34Z'))+
      ink('M39 29Q46 33 43 43L40 40ZM34 32 37 34 37 39 34 37Z'),
    C:ink('M27 1 12 27H22L19 47 37 19H26Z')+
      mirrored(ink('M8 7 12 10Q2 23 10 34L6 38Q-4 22 8 7ZM12 14 15 17Q10 23 13 30L10 31Q6 23 12 14Z')),
    E:mirrored(pen('M9 9Q-3 24 9 39M14 15Q7 24 14 33',3.6))+
      ink('M18 15 24 10 30 15V33L24 38 18 33Z'+disk(24,24,3.6)),
    X:ink('M2 12 19 4 13 11 24 6 35 11 29 4 46 12 41 19 24 12 7 19ZM9 22 19 18 24 24 29 18 39 22 35 28 29 24 24 31 19 24 13 28ZM15 31 24 36 33 31 24 46Z')
  }
};

export function skillIcon(hero,key) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">${symbols[hero][key]}</svg>`;
}
