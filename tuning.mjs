import {frequency,basicName,pitchName} from './music.mjs';

export const standard=[40,45,50,55,59,64];
const lower=n=>standard.map(m=>m-n);
export const presets=[
  ['标准调弦',standard],['Drop D',[38,45,50,55,59,64]],
  ['降半音 · E♭',lower(1)],['降全音 · D',lower(2)],
  ['Drop C♯',[37,44,49,54,58,63]],['Drop C',[36,43,48,53,57,62]],
  ['Drop B',[35,42,47,52,56,61]],['Drop A',[33,40,45,50,54,59]],
  ['Double Drop D',[38,45,50,55,59,62]],['DADGAD',[38,45,50,55,57,62]],
  ['Open D',[38,45,50,54,57,62]],['Open G',[38,43,50,55,59,62]],
  ['Open C',[36,43,48,55,60,64]],['Open E',[40,47,52,56,59,64]]
];
export const note=m=>pitchName(m,basicName(m));
export const validTuning=a=>Array.isArray(a) && a.length===6 &&
  a.every((m,i)=>Number.isInteger(m) && m>=standard[i]-8 && m<=standard[i]+2);
// A uniform transposition preserves the standard shapes. Uneven tunings
// need a fresh note map, not a translated standard fingering.
export const uniformShift=strings=>{
  const offset=strings[0]-standard[0];
  return strings.every((m,i)=>m-standard[i]===offset)?offset:null;
};
export function shapeTones(tones,strings){
  const offset=uniformShift(strings);
  if(offset===null) return null;
  return tones.map(n=>({...n,pc:(n.pc-offset+12)%12}));
}
export const cents=(hz,m)=>1200*Math.log2(hz/frequency(m));
export function nearest(hz,strings){
  const distances=strings.map(m=>Math.abs(cents(hz,m)));
  return distances.indexOf(Math.min(...distances));
}
