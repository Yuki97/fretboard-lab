import { basicName, intervals, midiOn, pitchName, transpose } from './music.mjs';

export const names=['同音异位',...intervals.slice(1),'纯八度'];
// Spell six semitones as an augmented fourth.
const letterSteps=[0,1,1,2,2,3,3,4,5,5,6,6,7];

export function locations(limit,strings) {
  return Array.from({length:6*(limit+1)},(_,id)=>{
    const string=Math.floor(id/(limit+1))+1;
    const fret=id%(limit+1);
    const midi=midiOn(string,fret,strings);
    return {string,fret,midi,name:basicName(midi),id:string+'-'+fret};
  });
}

export function targetsFor(points,anchor,size) {
  // Do not fold by pitch class: a unison and an octave have different geometry.
  return points.filter(n=>n.id!==anchor.id && Math.abs(n.midi-anchor.midi)===size);
}

export function pitch(note,anchor=note) {
  const distance=note.midi-anchor.midi;
  const steps=letterSteps[Math.abs(distance)]*Math.sign(distance);
  return pitchName(note.midi,transpose(anchor.name,steps,distance).name);
}

export function position(note) {
  return note.string+' 弦'+(note.fret?' '+note.fret+' 品':'空弦');
}

export function movement(a,b) {
  const strings=a.string-b.string, frets=b.fret-a.fret;
  const across=strings ? `向${strings>0?'细':'粗'}弦移 ${Math.abs(strings)} 根` : '同一根弦';
  const along=frets ? `向${frets>0?'右':'左'}移 ${Math.abs(frets)} 品` : '品位不变';
  return across+'，'+along;
}
