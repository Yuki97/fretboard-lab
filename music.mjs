// Strings are numbered as on TAB. Chord shapes read left-to-right from 6 to 1.
const open = [64, 59, 55, 50, 45, 40];
export const midiOn = (string,fret,strings) => (strings ? strings[6-string] : open[string-1])+fret;
export const frequency = midi => 440 * 2 ** ((midi - 69) / 12);
const letters = 'CDEFGAB';
const syllables = ['Do','Re','Mi','Fa','Sol','La','Si'];
const naturals = [0,2,4,5,7,9,11];
const sharps = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
const flats = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ');
export const keys = 'C C♯ D♭ D D♯ E♭ E F F♯ G♭ G G♯ A♭ A A♯ B♭ B'.split(' ');
export const intervals = ['根音','小二度','大二度','小三度','大三度','纯四度','三全音','纯五度','小六度','大六度','小七度','大七度'];
export const modes = {
  minorPent: ['小调五声音阶','Minor Pentatonic','1 ♭3 4 5 ♭7'],
  majorPent: ['大调五声音阶','Major Pentatonic','1 2 3 5 6'],
  major: ['大调','Ionian','1 2 3 4 5 6 7'],
  minor: ['自然小调','Aeolian','1 2 ♭3 4 5 ♭6 ♭7'],
  dorian: ['多利亚','Dorian','1 2 ♭3 4 5 6 ♭7'],
  phrygian: ['弗里吉亚','Phrygian','1 ♭2 ♭3 4 5 ♭6 ♭7'],
  lydian: ['利底亚','Lydian','1 2 3 ♯4 5 6 7'],
  mixolydian: ['混合利底亚','Mixolydian','1 2 3 4 5 6 ♭7'],
  locrian: ['洛克里亚','Locrian','1 ♭2 ♭3 4 ♭5 ♭6 ♭7']
};
const alteration = text => [...text].reduce((v,c) => v + (c==='♯' ? 1 : c==='♭' ? -1 : 0), 0);
const natural = name => naturals[letters.indexOf(name[0])] + alteration(name);
const fixedDo = name => syllables[letters.indexOf(name[0])] + name.slice(1);
export const pitchName = (midi,name) => name + ((midi-natural(name))/12-1);
// The open low E repeats at fret 12. Use the fretted copy for movable shapes.
export const lowEFret=pc=>(pc-open[5]%12+12)%12 || 12;
export function positionFor(key) {
  // Keep the low E root at the start when the entire shape fits in 1–12.
  return Math.min(lowEFret(natural(key)),9);
}
// A spelled interval moves by letter names as well as semitones.
export function transpose(key,steps,offset) {
  const pc=(natural(key)+offset+12)%12;
  const index=(letters.indexOf(key[0])+steps+7)%7;
  const diff=(pc-naturals[index]+18)%12-6;
  const name=letters[index]+(diff<0?'♭':'♯').repeat(Math.abs(diff));
  return {pc,name};
}
export function scale(key, mode) {
  return modes[mode][2].split(' ').map(degree => {
    const steps = Number(degree.at(-1))-1;
    const offset = naturals[steps]+alteration(degree);
    const {pc,name}=transpose(key,steps,offset);
    const interval = degree==='♯4'?'增四度':degree==='♭5'?'减五度':intervals[offset];
    return { pc, degree, offset, name, syllable:fixedDo(name), interval };
  });
}
function notesFor(tones,frets,first,strings) {
  const names = tones.some(n=>n.name.includes('♭')) ? flats : sharps;
  return Array.from({length:frets*6},(_,id)=>{
    const string = Math.floor(id/frets)+1;
    const fret = id%frets+first;
    const midi = midiOn(string,fret,strings);
    const pc = midi%12;
    const tone = tones.find(n=>n.pc===pc);
    const name = names[pc];
    const offset = (pc-tones[0].pc+12)%12;
    return {id,string,fret,midi,pc,name,syllable:fixedDo(name),offset,interval:intervals[offset],...tone};
  });
}
export const board=(tones,frets=12,strings)=>notesFor(tones,frets,1,strings);
// Keep tuning labels stable even if the scale spells an open pitch enharmonically.
export const openStrings=(tones,strings)=>notesFor(tones,1,0,strings).map(n=>{
  const name=basicName(n.midi);
  return {...n,name,syllable:fixedDo(name)};
});
export const inside = (n,start) => !start || (n.fret>=start && n.fret<start+4);
export function route(notes,start,direction) {
  const line = notes.filter(n=>n.degree && inside(n,start)).sort((a,b)=>a.midi-b.midi || b.string-a.string);
  if (direction==='up') return line;
  const down = [...line].reverse();
  return direction==='down' ? down : line.concat(down.slice(1));
}

function shape(type, frets, fingers, pitches) {
  return { type, frets:[...frets].map(f=>f==='x'?-1:Number(f)), fingers:[...fingers].map(Number), pitches };
}
export const chords = {
  Em:shape('小三和弦','022000','023000',[4,7,11]),
  G:shape('大三和弦','320003','210004',[7,11,2]),
  C:shape('大三和弦','x32010','032010',[0,4,7]),
  D:shape('大三和弦','xx0232','000132',[2,6,9]),
  Am:shape('小三和弦','x02210','002310',[9,0,4]),
  A:shape('大三和弦','x02220','001230',[9,1,4]),
  E:shape('大三和弦','022100','023100',[4,8,11]),
  Dm:shape('小三和弦','xx0231','000231',[2,5,9]),
  E5:shape('强力和弦','022xxx','013000',[4,11]),
  A5:shape('强力和弦','x022xx','001300',[9,4]),
  G5:shape('强力和弦','355xxx','134000',[7,2]),
  D5:shape('强力和弦','x577xx','013400',[2,9])
};
export const basicName = midi => sharps[midi%12];

export function makeRound(notes,start,count) {
  const candidates=route(notes,start,'up');
  if (candidates.length<2) throw new RangeError('Need at least two playable positions');
  const questions=[];
  const pool=[];
  while (questions.length<count) {
    if (!pool.length) pool.push(...candidates.filter(n=>n!==questions.at(-1)));
    questions.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  }
  return questions;
}

// Box numbers follow the relative minor shape, including for major pentatonic.
// Each boundary contains one fret on each string, from low E to high E.
export function boxes(tones) {
  if (tones.length!==5) throw new RangeError('Pentatonic scale required');
  const anchor=tones.find(n=>n.degree==='6') ?? tones[0];
  const base=lowEFret(anchor.pc);
  const rows=Array.from({length:6},(_,j)=>{
    const row=[];
    for (let fret=base;row.length<7;fret++) {
      const pc=midiOn(6-j,fret)%12;
      if (tones.some(n=>n.pc===pc)) row.push(fret);
    }
    return row;
  });
  return {rows, count:5, perString:2};
}

// The next string begins three scale steps later. Subtracting its actual
// tuning interval accounts for the major third between G and B.
export function threeNPS(tones) {
  if (tones.length!==7) throw new RangeError('Seven-note scale required');
  const base=lowEFret(tones[0].pc);
  const rows=Array.from({length:6},(_,s)=>{
    const tuningInterval=open[5-s]-open[5];
    return Array.from({length:10},(_,col)=>{
      const step=3*s+col;
      return base+tones[step%7].offset+12*Math.floor(step/7)-tuningInterval;
    });
  });
  return {rows, count:7, perString:3};
}

export function connection(shapes,index,joined) {
  const width=shapes.perString+Number(joined);
  const spans=shapes.rows.map(row=>row.slice(index,index+width));
  // Move both shapes together if the transition would exceed fret 24.
  const shift=Math.max(...spans.flat())>24?12:0;
  const rows=spans.map(row=>row.map(f=>f-shift));
  const role=n=>{
    const col=rows[6-n.string].indexOf(n.fret);
    if (col<0) return null;
    if (!joined || col===0) return 'left';
    return col===width-1 ? 'right' : 'shared';
  };
  return {
    rows,role,shift,joined,
    includes:n=>Boolean(role(n)),
    first:Math.min(...rows.flat()),last:Math.max(...rows.flat())
  };
}
