export const rolePaths={
  Initiator:'M2 12 9 5v5h6V5l7 7-7 7v-5H9v5z',
  Controller:'M2 17 12 3l10 14-10-6zm3 3 7-6 7 6-7-2z',
  Vanguard:'M4 13 11 3h6l-7 10zm3 8 7-10h6l-7 10z',
  Defender:'M3 4h18v8l-9 9-9-9zm4 4v3l5 5 5-5V8z',
};

// Original monochrome silhouettes. All cutouts are transparent, including
// those inside the lenses, so the same asset works directly over the scene.
const solid=d=>`<path fill="#fff" fill-rule="evenodd" d="${d}"/>`;
const line=(d,w=3)=>`<path fill="none" stroke="#fff" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`;
const eye=(x,y,r,w=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="${w}"/>`;
const symbols={
  Vitra:{
    Q:solid('M24 2 43 9 39 29 24 46 9 29 5 9ZM24 7 10 12 14 27 24 39 34 27 38 12Z M24 10 28 20 35 22 28 25 24 35 20 25 13 22 20 20Z'),
    C:solid('M4 26 42 6 26 44 21 27ZM17 23 26 24 27 32 35 14Z M5 40 17 28 19 33ZM3 34 10 28 13 29ZM15 44 21 35 22 39Z')+line('M10 5v10M5 10h10',2.8),
    E:solid('M24 2 36 16 24 34 12 16ZM24 9 18 16 24 26 30 16Z')+line('M12 26 3 33 24 45 45 33 36 26 M14 34l10 5 10-5'),
    X:solid('M24 9 33 24 24 39 15 24Z M24 18 21 24 24 30 27 24Z')+line('M11 15Q3 24 11 33 M37 15Q45 24 37 33 M8 8Q-4 24 8 40 M40 8Q52 24 40 40')
  },
  Coda:{
    Q:`<path fill="#fff" d="M7 24c-1-4-4-9-1-14 2-5 10-5 12 0 3 5-1 9-1 13zm1 3 9-1 1 4c0 6-9 7-10 1zm19 5c0-8-3-12 3-17 4-3 10 0 10 5 1 4-3 9-4 14zm-1 3 9 2-1 3c-2 6-10 4-9-1z"/><path d="M24 6v6m6-9v7m6-5v4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
    C:`<path stroke="#fff" stroke-linecap="round" stroke-width="3.5" fill="none" d="M8 24A16 16 0 0 1 32 10M40 24A16 16 0 0 1 16 38M8 40 40 8M17 25v-5m7-4v2m7 5v5m-7 2v2"/>`,
    E:`<g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"><path d="M41 16A19 19 0 1 1 27 5M35 22A11 11 0 1 1 22 13"/></g><path fill="#fff" d="M21 21 42 4 27 27z"/><circle cx="24" cy="24" r="4.6" fill="#fff"/>`,
    X:`<path fill="#fff" d="m24 2 4 22-4 22-4-22zM14 11l4 13-4 13-3-13zm20 0 3 13-3 13-4-13zM2 13l6 11-6 11zm44 0v22l-6-11z"/>`
  },
  Amore:{
    Q:line('M9 28Q9 21 16 21H24Q31 21 31 28V39L26 44H14L9 39Z M16 21V12H24V21 M15 7H25 M31 8L40 4 M32 13H44 M31 18L40 22')+solid('M20 24L26 32 20 40 14 32Z'),
    C:eye(16,26,10)+eye(16,26,4)+line('M5 11V6H23L29 12 M5 39V43H23L29 37 M28 20L41 10 M31 26H45 M28 32L41 41'),
    E:solid('M9 39L18 32H30L39 39V43H9Z M24 29Q2 28 4 14Q18 15 24 29 M24 29Q46 28 44 14Q30 15 24 29 M24 23Q14 12 24 3Q34 12 24 23')+line('M4 32L12 34M44 32L36 34'),
    X:line('M4 24Q24 0 44 24Q24 48 4 24Z M9 12L15 5 24 10 33 5 39 12 M9 36L15 43 24 38 33 43 39 36')+solid('M24 13L32 24 24 35 16 24Z M24 18L21 24 24 30 27 24Z')
  },
  Speare:{
    Q:eye(24,24,12)+solid('M25 3l3 8h-8zM25 45l-5-8h8zM3 24l8-4v8zM45 24l-8 4v-8zM26 14l-9 12h6l-2 8 10-13h-6z')+line('M8 8l5 5m22 22 5 5M8 40l5-5m22-22 5-5'),
    C:line('M6 15V9Q24 0 42 9V15M6 32v7q18 9 36 0v-7M3 24h7l4-7 5 14 6-21 5 27 5-18 3 5h7'),
    E:solid('M3 10h17l12 14-12 14H3l14-14zM24 6h7l15 18-15 18h-7l15-18z')+line('M3 20h5M3 28h5'),
    X:solid('M24 3l8 19-6-3v23h-4V19l-6 3zM13 11L3 40l7-4 6-20zM35 11l10 29-7-4-6-20z')+line('M13 39l3-10m19 10-3-10')
  },
  Bruma:{
    Q:line('M4 17H26Q40 17 36 9Q31 4 26 10M8 24H39M4 31H24Q36 31 31 39Q26 44 22 38',4),
    C:line('M5 8L17 20M7 20H17V10M43 8L31 20H41M31 10V20M4 32Q24 23 44 32Q24 46 4 32',3)+solid('M19 32L24 28 29 32 24 36Z'),
    E:line('M4 27Q-1 18 10 16Q15 2 27 12Q41 8 40 21Q47 23 43 28M7 31H41M12 38H36',4),
    X:line('M40 6C8 2 0 38 24 35C39 34 39 14 23 15C7 16 9 44 42 41',4)+eye(24,25,4)
  },
  Dune:{
    Q:solid('M4 39V15Q10 5 16 12V35Z M19 34V10Q24 15 30 10V34Z M33 35V10L44 6V39Z')+line('M5 44Q23 37 43 44',2),
    C:line('M4 31C-1 20 46 19 44 31S9 42 11 32Q13 26 33 30T20 35')+solid('M20 4H28V15H35L24 25 13 15H20Z'),
    E:eye(24,24,18)+solid('M3 28Q15 8 29 19T44 16Q38 32 24 24T3 28 M9 33Q19 24 29 30T41 27Q32 40 24 34T9 33'),
    X:line('M3 18C9 4 42 4 45 17Q44 25 21 24T6 16Q13 10 35 15 M7 26Q15 32 37 26L29 33 15 34 25 42',4)+solid('M35 34L44 30 38 38 29 42Z')
  },
  Suture:{
    Q:eye(19,27,11)+solid('M11 34 18 24 46 3 25 31z M4 17 9 7 15 6 10 15z M30 39l10-9-1 7-9 6z'),
    C:solid('M4 10 21 4 15 21 21 25 14 42 4 38z M44 10 28 4 24 19 31 23 21 44 44 38z')+line('M24 8l-5 12 7 4-6 11',2),
    E:line('M6 29c0 16 26 20 26 2S14 22 14 12 29 2 34 9',4)+solid('M6 19l7 7-7 7-6-7z M35 3l10 10-10 10-10-10z M35 9l4 4-4 4-4-4z'),
    X:solid('M8 33l8-5 2-4-4-5V9l5-5h10l5 5v10l-4 5 2 4 8 5-16 10z M17 13v4l7 3 7-3v-4l-7 3z')+line('M9 9l-4 5v10l3 3M39 9l4 5v10l-3 3')
  },
  Scout:{
    Q:solid('M9 16h30v22l-4 4H13l-4-4z M13 20v4h7l4 4 4-4h7v-4H27l-3 3-3-3z M21 32h6v5h-6z')+
      line('M17 12l-4-5m11 4V3m7 9 4-5M5 20v11m38-11v11'),
    C:solid('M9 17h30l3 6v10H6V23z M15 25a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M20 25a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M4 36h11v5H4z M33 36h11v5H33z')+
      line('M13 14 8 7m27 7 5-7m-20 5h8M2 24v8m44-8v8'),
    E:solid('M2 22Q24-3 46 22 24 47 2 22Z M14 22a10 10 0 1 0 20 0 10 10 0 1 0-20 0 M24 15l6 7-6 7-6-7z')+
      line('M9 35l15 8 15-8M24 4v3'),
    X:solid('M2 27 10 14h20l-8 8h-8l-5 8z M11 34 18 25h13l-5 5h-6l-2 11h-7l3-7z M25 22 44 3l-9 17z')+
      line('M31 11l1-7m8 20 5-1m-14 8 4 4')
  },
  Bastion:{
    Q:solid('M3 11 14 5l10 5 10-5 11 6-5 20-16 13L8 31z M9 14l4 14 9 7V15l-8-5z M26 15v20l9-7 4-14-5-4z M15 17l4 2v8l-3-2z M33 17l-4 2v8l3-2z'),
    C:solid('M2 15l11-5v29L2 34z M16 9l8-4 8 4v31l-8 3-8-3z M35 10l11 5v19l-11 5z M6 19l4-2v4l-4 2z M20 15l4-2 4 2v4l-4-2-4 2z M38 17l4 2v4l-4-2z M22 30h4v7h-4z'),
    E:solid('M3 34c-1-7 4-11 9-11 0-9 11-15 18-8 7-2 13 4 12 10 6 3 5 12 0 14H8z M8 30q10-8 20 0-11-3-20 3z M20 35q11-9 21-4-12 0-17 5z')+
      line('M6 17q1-10 12-11m7 0q6 0 10 4'),
    X:solid('M23 3h6l-6 23h-4zM36 7h5l-9 16h-4zM11 7h6l-3 14h-4z M7 21l10 10 7-3 6 3 12-10-7 14-11 4-11-4z')+
      line('M8 31C-7 43 17 44 24 44s31-1 16-13')
  },
  Myth:{
    Q:solid('M18 6h16l-6 15 7 6 8 2 3 6H24l-11-9z M20 23l5 4 3-2-5-4z M2 10h13l-1 4H6z M4 18h9l-1 4H8z M10 29l12 9h23l-3 4H20L7 33z'),
    C:solid('M24 1l5 14 12-8-7 13 13 4-14 5 8 12-13-7-4 13-5-14-12 8 7-13-13-4 14-5L7 7l13 7z M24 13l-8 11 8 11 8-11z M24 19l3 5-3 5-3-5z'),
    E:solid('M24 3 4 21l16-5v15l4 10 4-10V16l16 5z M4 25l12-4v6L7 30z M44 25l-12-4v6l9 3z M10 34l6-2 2 7-5 2z M38 34l-6-2-2 7 5 2z'),
    X:solid('M5 16l5-7 4 2 3-6 5 2 3-4 6 3 2 4 5-1 5 9-4 11-6 5H14L6 26z M13 14l2 8h3l-2-9z M21 10l1 11h3V10z M30 13l-2 9h3l3-9z M15 37h18v7H15z M21 39v3h6v-3z')
  },
  Miro:{
    Q:solid('M9 21l6-7h18l6 7v12l-6 5H15l-6-5z M14 22v8h20v-8z M17 24h4v4h-4z M27 24h4v4h-4z M15 41h6v4h-6z M27 41h6v4h-6z')+
      line('M17 14 13 6m18 8 4-8M6 13q-6 8-2 15m38-15q6 8 2 15'),
    C:solid('M17 11h11v6h-11z M12 19h20l6 8v11l-6 6H12l-5-6V27z M20 21v8H10v4h10v8h4v-8h10v-4H24v-8z')+
      line('M16 7h15l10 13m-13-9 5 6')+eye(11,8,5,2.5),
    E:solid('M3 11l6-4h30l6 4-6 9H9z M8 23h32l-4 9-12 10-12-10z M17 29a7 7 0 1 0 14 0 7 7 0 1 0-14 0 M21 29a3 3 0 1 0 6 0 3 3 0 1 0-6 0')+
      line('M6 33l-2 8h8m30-8 2 8h-8',2.5),
    X:solid('M17 10l7-7 7 7v24l-7 6-7-6z M22 13v15h4V13z M9 14l5 3v15l-5-4z M39 14l-5 3v15l5-4z')+
      line('M7 31Q-7 41 19 43m10 0q26-2 12-12M5 9l-2 7m40-7 2 7')
  }
};

export function skillIcon(hero,key) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">${symbols[hero][key]}</svg>`;
}
