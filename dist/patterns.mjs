import { connection, midiOn } from './music.mjs';

// Compact maps use even spacing so the outline stays readable on narrow screens.
function thumbnail(shape) {
  const gap=40/Math.max(4,shape.last-shape.first);
  const rows=shape.rows.toReversed().map((row,i)=>{
    const y=4+i*7;
    const x=row.map(f=>6+gap*(f-shape.first));
    return `<path d="M2 ${y}H50" stroke="currentColor" opacity=".25"/>
      <path d="M${x[0]} ${y}H${x.at(-1)}" stroke="currentColor" stroke-width="1.5"/>
      ${x.map(cx=>`<circle cx="${cx}" cy="${y}" r="2.7" fill="currentColor"/>`).join('')}`;
  });
  return `<svg viewBox="0 0 52 43" aria-hidden="true">${rows.join('')}</svg>`;
}

export function drawBoxes(shapes,index,joined,tones) {
  const {count,perString}=shapes;
  const next=(index+1)%count;
  const shape=connection(shapes,index,joined);
  const nps=perString===3;
  const name=i=>`第 ${i+1} 型`;
  // Major pentatonic shapes start on the relative minor, not the tonic.
  const starts=shapes.rows[0].slice(0,count).map(fret=>{
    const pitch=midiOn(6,fret)%12;
    return tones.find(tone=>tone.pc===pitch).name;
  });
  const grid=document.querySelector('#boxes');
  grid.classList.toggle('nps',nps);
  grid.innerHTML=Array.from({length:count},(_,i)=>{
    const single=connection(shapes,i,false);
    const active=i===index;
    const second=joined && i===next;
    const frets=active || second ? shape.rows.flatMap(row=>second?row.slice(1):row.slice(0,perString)) : single.rows.flat();
    const range=`${Math.min(...frets)}–${Math.max(...frets)} 品`;
    const label=`${i+1} · ${starts[i]}`;
    const description=`${name(i)}，从 6 弦的 ${starts[i]} 开始，${range}`;
    return `<button data-box="${i}" aria-label="${description}" aria-pressed="${active}" class="${second?'second':''}">
      ${thumbnail(single)}
      <span>${label}<small>${range}</small></span>
    </button>`;
  }).join('');
  const singleLabel=`${name(index)} · 每弦${nps?'三':'两'}音`;
  document.querySelector('#keyline').innerHTML=joined ?
    `<span>${name(index)}</span><span>${nps?'每弦共用两音':'每弦共用一音'}</span><span>${name(next)}</span>` :
    `<span>${singleLabel}</span>`;
  const info=document.querySelector('#octaveCue');
  const moved=shape.shift>connection(shapes,index,false).shift;
  info.textContent=moved?'为放进 24 品内，两型一起降低了一个八度。':
    joined && !next && !shape.shift?'接回第 1 型，位置比原来高一个八度。':'';
  info.hidden=!info.textContent;
  const selected=grid.children[index];
  grid.scrollLeft=selected.offsetLeft-(grid.clientWidth-selected.offsetWidth)/2;
  return shape;
}

// Place the endpoints at actual fret centres. A 3NPS pair overlaps on the
// middle segment as well as the two notes at its ends.
export function bands(shape,frets) {
  const weights=frets.map((_,i)=>2**(-i/12));
  const sum=values=>values.reduce((a,b)=>a+b,0);
  const centres=weights.map((w,i)=>100*(sum(weights.slice(0,i))+w/2)/sum(weights));
  const x=f=>centres[f-frets[0]];
  return shape.rows.map((row,i)=>row.slice(1).map((f,j)=>{
    const part=!shape.joined || j===0 ? 'part0' : j===row.length-2 ? 'part1' : 'overlap';
    return `<i aria-hidden="true" class="band ${part}" style="top:${(5.5-i)*100/6}%;left:${x(row[j])}%;width:${x(f)-x(row[j])}%"></i>`;
  }).join('')).join('');
}
