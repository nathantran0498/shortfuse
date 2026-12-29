// Five instances share the metal, lighting and insignia. Lid and lock
// move independently so the opening animation also works without WebGL.
export const giftDefs=`<svg aria-hidden="true" width="0" height="0" class="giftDefs" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="sfSteel" x2="0.3" y2="1"><stop stop-color="#aeb8be"/><stop offset=".07" stop-color="#5a6879"/><stop offset=".28" stop-color="#293647"/><stop offset=".8" stop-color="#162231"/><stop offset="1" stop-color="#415162"/></linearGradient>
<linearGradient id="sfInner" x2=".85" y2=".25"><stop stop-color="#151e2c"/><stop offset=".65" stop-color="#303e4b"/><stop offset="1" stop-color="#131925"/></linearGradient>
<linearGradient id="sfTop" x2=".2" y2=".9"><stop stop-color="#a4a8a5"/><stop offset=".15" stop-color="#4b6275"/><stop offset=".8" stop-color="#213245"/><stop offset="1" stop-color="#586978"/></linearGradient>
<linearGradient id="sfEdge" x2=".15" y2="1"><stop stop-color="#fff8bd"/><stop offset=".16" stop-color="#f5ad52"/><stop offset=".42" stop-color="#b1652c"/><stop offset=".83" stop-color="#64351a"/><stop offset="1" stop-color="#e3973b"/></linearGradient>
<radialGradient id="sfLamp"><stop stop-color="#ffefa3"/><stop offset=".3" stop-color="#ffa62b" stop-opacity=".83"/><stop offset="1" stop-color="#fa5805" stop-opacity="0"/></radialGradient>
<pattern id="sfCells" width="21" height="12" patternUnits="userSpaceOnUse"><path d="M0 0H3.5L7 6 3.5 12H0M21 0H17.5L14 6 17.5 12H21M7 6H14" fill="none" stroke="#8c9aa6" opacity=".28"/></pattern>
<pattern id="sfCaution" width="11" height="8" patternUnits="userSpaceOnUse"><path d="M-4 8L1 0H6L1 8H-4M7 8L12 0H17L12 8H7" fill="#c6833c"/></pattern>
<g id="sfBolt"><circle r="3.6" fill="#141926" stroke="#546272"/><path d="M-2 0L-1-1.7H1L2 0 1 1.7H-1Z" fill="#9099a1"/><path d="M-1 0H1" stroke="#313441"/></g>
<g id="sfRail">
 <path d="M14 109H41L50 119V161L41 173H19L14 166Z" fill="url(#sfSteel)" stroke="#090e18" stroke-width="2"/>
 <path d="M16 111H39L47 119V129L40 122H16Z" fill="url(#sfEdge)"/>
 <path d="M16 111H39L47 119" fill="none" stroke="#ffdb90"/>
 <path d="M17 128H37L42 133V145L37 150H17Z" fill="#111b2b"/>
 <path d="M17 132H37M17 137H37M17 142H37" stroke="#46505a" stroke-width="2"/>
 <use href="#sfBolt" x="29" y="161"/>
</g>
<g id="sfClasp">
 <path d="M46 65L54 62H74L81 70V119L76 127H48L41 120V74Z" stroke="#0c121f" stroke-width="2.6" fill="url(#sfSteel)"/>
 <path d="M48 74H74V116L70 120H51L48 117Z" fill="#101621" stroke="#667381"/>
 <path d="M51 78H71V107L68 111H54L51 107Z" fill="url(#sfEdge)"/>
 <path d="M52 80H70V88H52Z" fill="#ffbf62"/><path d="M52 88H70M55 94H67M55 98H67" stroke="#5f341f" stroke-width="2"/>
 <rect x="55" y="103" width="12" height="3.7" fill="#fff7a6"/>
</g>
<g id="sfWasp" fill="currentColor"><path d="M-3 0L-24-12 -20-2 -7 4 -20 3 -14 9 -5 7ZM3 0L24-12 20-2 7 4 20 3 14 9 5 7Z"/>
<path d="M-5-5L-12-16 -4-10H4L12-16 5-5 3-2H-3ZM0-1L5 3 3 8H-3L-5 3ZM-3 10H3L0 19Z"/></g>
</defs></svg>`;

export function chest(number){
  return `<svg class="giftCrate" viewBox="0 0 280 200" aria-hidden="true" stroke-linejoin="round">
  <path d="M16 86L35 59H246L264 86V161L252 173H26L16 163Z" fill="#060d16" stroke="#070c14" stroke-width="3"/>
  <path d="M18 104H262V166H18Z" fill="url(#sfInner)" stroke="#596677"/>
  <path d="M42 110H238V162H42Z" fill="url(#sfCells)"/>
  <path d="M47 131H230M55 154H226" stroke="#090f19" stroke-width="3"/>
  <path d="M54 135H92V148H54Z" fill="#0b141c"/><path d="M57 138H89M57 143H89" stroke="url(#sfCaution)" stroke-width="4"/>
  <path d="M187 135H226V148H187Z" fill="#101722"/>
  <text x="206" y="145" fill="#c9d3d9" text-anchor="middle" font-family="monospace" font-weight="bold" font-size="9">OB-0${number}</text>
  <path d="M31 159H249L256 170 250 178H213L208 174H72L66 178H29L24 170Z" fill="url(#sfSteel)" stroke="#0b1019" stroke-width="2"/>
  <path d="M85 164H195L190 170H90Z" fill="#080e17"/>
  <path d="M97 165H184" stroke="#a2a6a3" opacity=".58"/>
  <use href="#sfRail"/><use href="#sfRail" transform="translate(280 0) scale(-1 1)"/>
  <path d="M17 102H262" stroke="#eb7517" stroke-width="8"/><path d="M17 100H262" stroke="#fff6ad" stroke-width="3"/>
  <ellipse cx="140" cy="103" rx="135" ry="24" fill="url(#sfLamp)" opacity=".46"/>
  <g class="giftLid">
    <path d="M12 75L34 43 45 39H235L246 43 268 75V96L261 101H19L12 96Z" fill="url(#sfSteel)" stroke="#0b1119" stroke-width="3"/>
    <path d="M13 75L36 43 46 39H234L245 43 267 75Z" fill="url(#sfTop)" stroke="#98aab2"/>
    <path d="M38 70L56 46H220L241 70Z" fill="#142232" stroke="#8293a1"/>
    <path d="M56 67L71 48H209L224 67Z" fill="#3e4b5b"/>
    <path d="M82 67L92 47H188L198 67Z" fill="url(#sfInner)" stroke="#8999a1"/>
    <path d="M101 51H179L183 57H97Z" fill="#090e18"/>
    <path d="M110 52H170" stroke="#fbac49" stroke-width="2.5"/>
    <path d="M35 44L47 39H64L42 73H15ZM245 44L233 39H216L238 73H265Z" fill="url(#sfEdge)"/>
    <path d="M15 76H43V98H16ZM265 76H237V98H264Z" fill="url(#sfEdge)"/>
    <path d="M36 45L18 72M244 45L262 72M16 76H42M238 76H264" stroke="#ffdf96" stroke-width="2"/>
    <path d="M16 84H42M238 84H264" stroke="#754023" stroke-width="3"/>
    <use href="#sfBolt" x="30" y="91"/><use href="#sfBolt" x="250" y="91"/>
    <path d="M44 79H236V97H44Z" fill="#101b28"/><path d="M47 83H232V91H47Z" fill="url(#sfCaution)"/>
    <use href="#sfClasp"/><use href="#sfClasp" transform="translate(280 0) scale(-1 1)"/>
    <g transform="translate(140 112)">
      <path d="M0-44L39-22V22L0 44 -39 22V-22Z" fill="#0c121e" stroke="url(#sfEdge)" stroke-width="5"/>
      <path d="M0-37L32-18V18L0 37 -32 18V-18Z" fill="url(#sfInner)" stroke="#f1993c" stroke-width="1.6"/>
      <circle r="32" fill="url(#sfLamp)" opacity=".35"/>
      <use href="#sfWasp" color="#ffcd72" transform="scale(1.18)"/>
    </g>
  </g>
  <ellipse class="giftBloom" cx="140" cy="101" rx="149" ry="88" fill="url(#sfLamp)"/>
  </svg>`;
}
