import {midiOn,basicName,pitchName} from './music.mjs';
import {attackGate} from './practice.mjs';

export const echoNotes=[[6,5],[6,8],[5,5],[5,7],[4,5],[4,7]].map(([string,fret])=>{
  const midi=midiOn(string,fret);
  return {string,fret,midi,label:pitchName(midi,basicName(midi))};
});

export function exercise(length,last,random=Math.random){
  const notes=[];
  while(notes.length<length){
    const previous=notes.at(-1)??last;
    const pool=echoNotes.filter(n=>n!==previous);
    notes.push(pool[Math.floor(random()*pool.length)]);
  }
  return notes;
}

// Physical notes must settle and release. A tap is already a discrete event.
export function matchSequence(notes){
  const gate=attackGate();
  let index=0;
  function answer(midi){
    if(index===notes.length) return;
    const delta=midi-notes[index].midi;
    if(!delta) index++;
    return {delta,done:index===notes.length};
  }
  return {
    get index(){return index;},
    get done(){return index===notes.length;},
    answer,
    listen(midi,now,muted=false){
      if(gate(midi,now) && !muted) return answer(midi);
    }
  };
}
export const heardLabel=m=>pitchName(m,basicName(m));
