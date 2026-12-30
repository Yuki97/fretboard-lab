// Successive fret widths shrink by 2^(-1/12) in equal temperament.
export function fretColumns(frets) {
  return frets.map((_,i)=>2**(-i/12)+'fr').join(' ');
}

export function hardware(frets,lit=()=>true) {
  const marker=f=>[0,3,5,7,9].includes(f%12)?`<i class="inlay ${f%12===0?'double':''}"></i>`:'';
  return `<div class="frets">${frets.map(f=>
    `<div class="${lit(f)?'':'shade'}">${marker(f)}</div>`).join('')}</div>`+
    Array.from({length:6},(_,i)=>`<div class="wire w${i+1}"></div>`).join('');
}

// Use a single scale for both ranges. Reserve room for the note and its ring
// even when the proportional high frets would be too narrow to tap.
export function mapWidths(limit,available,dot) {
  const minimum=dot+6;
  const octave=Math.max(available,minimum*13);
  const ratio=2**(-1/12);
  const first=2*octave*(1-ratio);
  return Array.from({length:limit},(_,i)=>Math.max(minimum,first*ratio**i));
}
