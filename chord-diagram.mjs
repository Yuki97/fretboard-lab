import { stringsFor } from './changes.mjs';

export function chordDiagram(chord,name,kept=new Set()) {
  const strings=stringsFor(chord);
  const start=Math.max(1,Math.min(...chord.frets.filter(f=>f>0)));
  const first=start<=3?1:start;
  const horizontal=Array.from({length:6},(_,i)=>`
    <path d="M45 ${50+i*42}h210" stroke="#565758" stroke-width="${i===0 && first===1?7:1.5}"/>
    ${i<5?`<text x="20" y="${77+i*42}">${first+i}</text>`:''}`).join('');
  const vertical=strings.map(({string,fret,finger},i)=>{
    const x=45+i*42, y=71+(fret-first)*42;
    return `<path d="M${x} 50v210" stroke="#565758" stroke-width="${3-i*.35}"/>
      <text x="${x}" y="29">${fret<0?'×':fret===0?'○':''}</text>
      <text x="${x}" y="289">${string}</text>
      ${fret>0?`<circle cx="${x}" cy="${y}" r="17" fill="${kept.has(finger)?'var(--keep)':'var(--accent)'}"/><text x="${x}" y="${y+6}" fill="white" font-weight="bold">${finger}</text>`:''}`;
  }).join('');
  return `<svg viewBox="0 0 300 306" text-anchor="middle" font-size="17" role="img" aria-label="${name} 指法图，左侧为六弦">${horizontal+vertical}</svg>`;
}
