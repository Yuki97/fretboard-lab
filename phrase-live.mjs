import {attackGate} from './practice.mjs';
import {nextAttack} from './phrases.mjs';

// Full bends are judged at the destination, other techniques at the written pitch.
export const targetPitch=note=>note.midi+(note.tech==='B'?2:0);

export function phraseStart(index,opts){
  return opts.bar[index].attack?index:nextAttack(index,1,opts);
}

export function phraseJudge(){
  const attack=attackGate();
  return (midi,now,cursor,opts)=>{
    if(!attack(midi,now)) return null;
    const note=opts.bar[cursor.index],target=targetPitch(note);
    const error=midi-target;
    if(error){
      // A slide or bend can rest briefly on an intermediate pitch.
      if((note.tech==='B' || note.tech==='/') && midi>=note.from && midi<target) return null;
      return {heard:midi,error};
    }
    const index=nextAttack(cursor.index,1,opts);
    return {heard:midi,error:0,next:{index,count:0,round:cursor.round+Number(index<=cursor.index)}};
  };
}
