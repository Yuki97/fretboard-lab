import {midiOn} from './music.mjs';

// YIN's cumulative mean normalized difference. Reuse the lag buffer and
// keep the observation window proportional to the actual context rate.
export function detector(rate) {
  const min=Math.floor(rate/1400), max=Math.ceil(rate/46);
  const width=Math.round(.024*rate);
  const diff=new Float64Array(max+2);
  const size=2**Math.ceil(Math.log2(max+width+2));
  function measure(data) {
    let sum=0,peak=0;
    const end=data.length,start=end-width;
    for(let i=start;i<end;i++){
      const x=data[i];
      sum+=x*x;
      peak=Math.max(peak,Math.abs(x));
    }
    const rms=Math.sqrt(sum/width);
    const result={peak,rms,hz:0};
    if(rms<.003) return result;
    let total=0;
    for(let lag=1;lag<=max+1;lag++){
      let delta=0;
      for(let i=start;i<end;i++){
        const d=data[i]-data[i-lag];
        delta+=d*d;
      }
      total+=delta;
      diff[lag]=total?delta*lag/total:1;
      const k=lag-1;
      if(k<min || diff[k]>.15 || diff[k]>=diff[k-1] || diff[k]>diff[lag]) continue;
      const shift=.5*(diff[k-1]-diff[lag])/(diff[k-1]+diff[lag]-2*diff[k]);
      result.hz=rate/(k+shift);
      break;
    }
    return result;
  }
  return {size,measure};
}

export const toPitch=hz=>69+12*Math.log2(hz/440);
export function locations(midi,limit=22,strings) {
  const out=[];
  for(let string=1;string<=6;string++){
    const fret=midi-midiOn(string,0,strings);
    if(fret>=0 && fret<=limit) out.push({string,fret});
  }
  return out.sort((a,b)=>a.fret-b.fret);
}

// Reject isolated transient estimates without averaging a bend into a new note.
export function tracker(){
  let last=0;
  return hz=>{
    const stable=hz && last && Math.abs(toPitch(hz)-toPitch(last))<.65;
    last=hz;
    return stable?hz:0;
  };
}
