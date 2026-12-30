import { basicName, midiOn, pitchName } from './music.mjs';
import { defaultKey, positions } from './jam.mjs';

const inChord=(pc,chord,key)=>key.chords[chord].some(m=>m%12===pc);
export const jamNote=(midi,key)=>key.scaleNotes.find(n=>n.pc===midi%12)?.name??basicName(midi);

export function describeNote(midi,chord,key=defaultKey){
  const pc=midi%12;
  const role=pc===key.chords[chord][0]%12?'根音':inChord(pc,chord,key)?'和弦音':key.box.some(n=>n.pc===pc)?'色彩音':'五声外';
  return {name:pitchName(midi,jamNote(midi,key)),role};
}

// Audio tells us the pitch, but not which physical string was struck.
export function matchingFrets(midi,first,last,strings){
  const matches=[];
  for(let string=1;string<=6;string++){
    const fret=midi-midiOn(string,0,strings);
    if(fret>=first && fret<=last) matches.push({string,fret});
  }
  return matches;
}

export function suggestLanding(midi,level,sequence,{bar,count},repeat,key=defaultKey){
  const chord=sequence[count || repeat ? bar:(bar+1)%sequence.length];
  const notes=positions(level,key).filter(n=>inChord(n.pc,chord,key));
  // Every beginner chord contains the tonic. Later progressions share
  // at least one chord tone with the pentatonic box.
  const distance=n=>Math.abs(n.midi-(midi??57));
  const note=notes.reduce((best,n)=>distance(n)<distance(best)?n:best);
  return {note,chord};
}
