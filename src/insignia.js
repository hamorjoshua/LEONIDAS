import {glyphs} from './glyphs.js';

// Line drawings use the same 24-unit grid as the original toolbar.
const emblems={
  zoomIn:'M17 17l5 5M10 2a8 8 0 1 0 .01 0M6 10h8M10 6v8',
  zoomOut:'M17 17l5 5M10 2a8 8 0 1 0 .01 0M6 10h8',
  book:'M6 3h13v18H6A2 2 0 0 1 4 19V5a2 2 0 0 1 2-2M4 19a2 2 0 0 1 2-2h13M9 7h6M9 11h4',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
  people:'M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M1 20v-1q0-5 7-5t7 5v1M16 4a4 4 0 0 1 0 8M17 14q6 0 6 6',
  road:'M4 21 9 3M20 21 15 3M12 4v3M12 11v2M12 17v4',
  sun:'M12 6a6 6 0 1 0 .1 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5M18.5 5.5 20 4',
  rain:'M6 15a4 4 0 0 1 0-8 6 6 0 0 1 12 1 4 4 0 0 1 0 7M9 14l-2 6M13 16l-2 6M17 14l-2 6',
  fog:'M4 5h16M2 10h14M8 15h14M3 20h16',
  ridge:'M2 19 9 5l5 9 3-6 5 11ZM6 12l3 1 3-2',
  camp:'M3 20 14 3M21 20 10 3M3 20h18M9 20l3-6 3 6',
  plus:'M5 12h14M12 5v14',
  minus:'M5 12h14',
  route:'M3 18a3 3 0 1 0 6 0 3 3 0 0 0-6 0M15 6a3 3 0 1 0 6 0 3 3 0 0 0-6 0M9 18h8q6 0 4-4-1-2-4-2H7q-6 0-4-4 1-2 4-2h4',
  quill:'M3 21l12-12M7 17q-1-8 5-11l9-3q0 6-3 10l-5 1 2 2q-2 2-8 1',
  medal:'M12 3a7 7 0 1 0 .01 0M8 16l-1 6 5-3 5 3-1-6M9 10l2 2 4-4',
};
// Shared metal, lacquer and leather for the order keys. Define each
// gradient once even when a key also appears in an open order book.
export const finishes=`<svg aria-hidden="true" width="0" height="0" style="position:absolute">
  <defs>
    <linearGradient id="gilt" x2="1" y2=".35">
      <stop stop-color="#9b4908"/><stop offset=".23" stop-color="#fff09d"/><stop offset=".4" stop-color="#f0a41b"/>
      <stop offset=".6" stop-color="#a85006"/><stop offset=".81" stop-color="#ffda54"/><stop offset="1" stop-color="#fff4b8"/>
    </linearGradient>
    <linearGradient id="steel" x2=".85" y2="1">
      <stop stop-color="#fff0cf"/><stop offset=".31" stop-color="#9a9b99"/><stop offset=".49" stop-color="#eee6d2"/>
      <stop offset=".52" stop-color="#514d48"/><stop offset="1" stop-color="#1b1d1f"/>
    </linearGradient>
    <linearGradient id="hide">
      <stop stop-color="#4b2510"/><stop offset=".42" stop-color="#aa6832"/><stop offset=".6" stop-color="#5c2e16"/>
      <stop offset="1" stop-color="#241207"/>
    </linearGradient>
  </defs>
</svg>`;

const sword=`<path fill="url(#steel)" d="M3 2L7 4L18 15L15 18L4 7Z"/>
  <path fill="url(#gilt)" d="M12 19L19 12L20 14L18 16L22 20L20 22L16 18L14 20Z"/>`;
const cast={
 reserve:`<path fill="url(#hide)" d="M3 3H15V10Q15 16 9 19Q3 16 3 10Z"/>
   <path fill="#153961" d="M9 7H21V14Q21 19 15 22Q9 19 9 14Z"/>
   <path fill="url(#gilt)" d="M11 10H19V13H11Z"/>`,
 delay:`<path fill="#fff0cf" d="M6 5H18Q18 9 13 12Q18 15 18 19H6Q6 15 11 12Q6 9 6 5Z"/>
   <path fill="url(#gilt)" d="M4 2H20V5H4ZM4 19H20V22H4ZM8 8H16L12 11ZM8 19L12 15L16 19Z"/>`,
 yield:`<path fill="url(#gilt)" d="M2 8L12 2L22 8V12L12 6L2 12ZM2 17L12 11L22 17V21L12 15L2 21Z"/>`,
 counter:sword+`<g transform="translate(24 0) scale(-1 1)">${sword}</g>`,
 raid:`<path fill="url(#hide)" d="M2 20L16 6L18 8L4 22Z"/><path fill="url(#steel)" d="M12 6L22 2L18 12Z"/>
   <path stroke-width="1.5" d="M2 15V22H9M6 11V18H13"/>`,
 volley:`<path fill="url(#hide)" d="M5 9L9 8L10 14L21 20H12L4 13Z"/><path fill="url(#steel)" d="M3 9L20 2L22 8L4 14Z"/>
   <circle fill="url(#gilt)" cx="8" cy="16" r="5.5"/><path d="M8 11V21M3 16H13"/>`,
 equip:`<path fill="url(#hide)" d="M2 19L16 5L19 8L5 22Z"/><path fill="url(#steel)" d="M11 6L15 2L18 3L23 8L19 12Z"/>
   <path fill="url(#gilt)" d="M2 1L7 3L22 18L18 22L3 7Z"/>`,
 scout:`<path fill="url(#hide)" d="M3 16L6 5H10L11 11H13L14 5H18L21 16Z"/>
   <path fill="url(#gilt)" d="M2 16A4.5 4.5 0 1 0 11 16A4.5 4.5 0 1 0 2 16M13 16A4.5 4.5 0 1 0 22 16A4.5 4.5 0 1 0 13 16"/>
   <circle fill="#27486a" cx="6.5" cy="16" r="2.4"/><circle fill="#27486a" cx="17.5" cy="16" r="2.4"/>`,
 pontoon:`<path fill="url(#hide)" d="M2 7H5V17H2ZM19 7H22V17H19ZM5 7Q12 11 19 7V11Q12 15 5 11Z"/>
   <path stroke="#246184" stroke-width="2" d="M2 20Q5 17 8 20T14 20T20 20"/>`,
 cross:`<path fill="url(#hide)" d="M1 13Q12 15 23 13L19 19H5Z"/><path fill="url(#gilt)" d="M11 14V2L21 10H12V14Z"/>
   <path stroke="#246184" stroke-width="1.5" d="M2 21Q5 19 8 21T14 21T20 21"/>`,
 keep:`<path fill="url(#gilt)" d="M6 4H10V20H6ZM14 4H18V20H14Z"/>`,
 flame:`<path fill="#c6450c" d="M12 2Q15 8 14 11L18 7Q26 19 13 22Q0 22 5 10L8 13Q11 10 12 2Z"/>
   <path fill="url(#gilt)" d="M12 12Q20 20 12 21Q6 20 12 12Z"/>`,
 stand:`<path fill="url(#gilt)" d="M12 1Q16 4 22 4V10Q22 19 12 23Q2 19 2 10V4Q8 4 12 1Z"/>
   <path fill="#092d5b" d="M12 3Q16 5.5 20 5.5V10Q20 17 12 21Q4 17 4 10V5.5Q8 5.5 12 3Z"/>
   <path fill="#174782" stroke="none" d="M5 6L12 4V20Q5 16 5 10Z"/>`,
 march:`<path fill="#201006" d="M2 18V20Q9 22 15 19V21H20V18Z"/>
   <path fill="url(#hide)" d="M10 2H21L19 14L20 18H16Q10 21 2 18Q2 15 6 15L11 11Z"/>
   <path fill="url(#gilt)" d="M10 2H21V5H10Z"/>
   <path fill="none" d="M11 11L15 13L18 11M10 13L14 14"/>
   <path stroke="#ffda8f" fill="none" d="M4 17L7 16M13 6L13 10"/>`,
 works:`<path fill="url(#hide)" d="M8 15L18 5L19.5 6.5L9.5 16.5Z"/>
   <path fill="url(#steel)" d="M13 16L8 21Q6 23 2 22Q1 18 3 16L8 11Z"/>
   <path fill="url(#gilt)" fill-rule="evenodd" d="M15 4L18 1L23 6L20 9L17 8L16 7ZM17 4L19.8 6.8L21 5.8L18.2 3Z"/>
   <path fill="none" d="M6.5 17.5L11 13"/>`,
 sortie:`<path fill="url(#gilt)" d="M14 2L3 14L12 13L6 22L21 9L12 10L21 2Z"/>
   <path stroke="#fff5c8" fill="none" d="M15 3L6 12L14 11"/>`,
 flag:`<path fill="url(#gilt)" d="M4 3H6V22H4Z"/><circle cx="5" cy="2.6" r="1.6" fill="url(#gilt)"/>
   <path fill="url(#gilt)" d="M6 4Q9 1 14 4Q18 6 22 4L19 9L22 14Q18 16 14 14Q9 11.5 6 15Z"/>
   <path stroke="#fff9bd" fill="none" d="M7 5Q10 3 14 5Q18 7 20 6"/>`,
};
const alias={light:'flame',burn:'flame',rally:'flag',last:'flame',dry:'sun'};
export function ico(key) {
  const id=alias[key]??key;
  if(cast[id])return `<svg aria-hidden="true" class="ic cast" viewBox="0 0 24 24">${cast[id]}</svg>`;
  return `<svg aria-hidden="true" class="ic" viewBox="0 0 24 24">${glyphs[id]??'<path d="'+emblems[id]+'"/>'}</svg>`;
}
export const crest=`<svg viewBox="0 0 64 64" class="crest" aria-hidden="true" fill="currentColor">
<path d="M12 47 31 6h3l18 41H39v-2h3L31 19 20 45h4v2Z"/>
${[0,1].map(k=>`<g transform="${k?'translate(64 0) scale(-1 1)':''}"><path d="M32 56C15 55 4 39 7 22" fill="none" stroke="currentColor" stroke-width="1.6"/>
<path d="M7 27Q4 19 12 13Q13 19 7 27M7 35Q1 32 1 23Q7 26 7 35M10 42Q3 40 1 34Q9 35 10 42M16 49Q7 48 4 43Q12 42 16 49M24 54Q17 59 10 51Q17 50 24 54M33 56Q25 63 18 60Q25 55 33 56M9 37Q7 29 14 26Q14 31 9 37M15 48Q12 44 15 39Q19 43 15 48M24 53Q18 52 18 46Q23 47 24 53"/></g>`).join('')}</svg>`;
