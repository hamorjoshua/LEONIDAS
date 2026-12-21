import {glyphs} from './glyphs.js';

// Line drawings use the same 24-unit grid as the original toolbar.
const emblems={
  flag:'M5 22V3 M5 4Q9 1 13 4T21 4L19 9L21 14Q17 16 13 14T5 14',
  book:'M6 3h13v18H6A2 2 0 0 1 4 19V5a2 2 0 0 1 2-2M4 19a2 2 0 0 1 2-2h13M9 7h6M9 11h4',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
  people:'M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M1 20v-1q0-5 7-5t7 5v1M16 4a4 4 0 0 1 0 8M17 14q6 0 6 6',
  stand:'M12 2Q16 5 21 5V11Q21 18 12 22Q3 18 3 11V5Q8 5 12 2ZM12 3v18',
  delay:'M5 3h14M5 21h14M7 3v3q0 3 5 6-5 3-5 6v3M17 3v3q0 3-5 6 5 3 5 6v3M8 7h8M8 18h8',
  yield:'M3 8l9-5 9 5M3 13l9-5 9 5M3 18l9-5 9 5M7 20l5-2 5 2',
  march:'M16 2l-1 8 5 4q3 3 1 5H4v-3l1-3V3ZM5 11h10M4 21h17M11 3v7M18 13l-3 2',
  reserve:'M3 4h12v5a6 6 0 0 0 6 0v5q0 4-6 7-6-3-6-7V9q3 2 6 0M3 4v6q0 4 4 6',
  volley:'M5 12l15-8 2 5-12 4M4 13l-2-3 3-1M6 19l-4 2M11 11a5 5 0 1 0 .01 0M11 14v4M9 16h4M16 18l5 3',
  counter:'M4 4l2.8.7L18 16l-2 2L4.7 6.8ZM14 20l6-6M17 17l4 4M20 4l-2.8.7L14 8M20 4l-.7 2.8L16 10M8 14l-2 2 2 2 2-2M4 14l6 6M7 17l-4 4',
  sortie:'M14 2L4 14h7l-1 8L20 9h-7Z',
  works:'M3 20V8h4v4h3V8h4v4h3V8h4v12ZM9 20v-2a3 3 0 0 1 6 0v2M12 8V2l6 2-6 2',
  pontoon:'M2 13h20M3 6v11M21 6v11M3 7q9 8 18 0M8 11v2M16 11v2M2 20q2-2 5 0t5 0 5 0 5 0',
  equip:'M4 4l15 17 2-2L6 3ZM15 5l4 4 3-3-4-4zM17 7l-4 4M10 14l-6 7-2-2 6-7M9 4l-5 6',
  scout:'M4 17l3-11h3l1 10M13 16l1-10h3l3 11M4 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M13 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M11 10h2M8 6V4M16 6V4',
  raid:'M4 21l14-15M14 4l7-1-1 7-3-3ZM4 16v5h5M7 13v5h5',
  cross:'M2 10h20l-4 6H6zM12 2v8M12 2l7 5h-7M2 20q2-2 5 0t5 0 5 0 5 0',
  keep:'M8 5v14M16 5v14',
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
const alias={light:'flame',burn:'flame',rally:'flag',last:'flame',dry:'sun'};
export function ico(key) {
  const id=alias[key]??key;
  return `<svg aria-hidden="true" class="ic" viewBox="0 0 24 24">${glyphs[id]??'<path d="'+emblems[id]+'"/>'}</svg>`;
}
export const crest=`<svg viewBox="0 0 64 64" class="crest" aria-hidden="true" fill="currentColor">
<path d="M12 47 31 6h3l18 41H39v-2h3L31 19 20 45h4v2Z"/>
${[0,1].map(k=>`<g transform="${k?'translate(64 0) scale(-1 1)':''}"><path d="M32 56C15 55 4 39 7 22" fill="none" stroke="currentColor" stroke-width="1.6"/>
<path d="M7 27Q4 19 12 13Q13 19 7 27M7 35Q1 32 1 23Q7 26 7 35M10 42Q3 40 1 34Q9 35 10 42M16 49Q7 48 4 43Q12 42 16 49M24 54Q17 59 10 51Q17 50 24 54M33 56Q25 63 18 60Q25 55 33 56M9 37Q7 29 14 26Q14 31 9 37M15 48Q12 44 15 39Q19 43 15 48M24 53Q18 52 18 46Q23 47 24 53"/></g>`).join('')}</svg>`;
