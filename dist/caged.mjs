import {chords,midiOn,scale} from './music.mjs';

export const families='CAGED';
export const tiers=[['1','3','5'],['1','2','3','5','6'],['1','2','3','4','5','6','7']];
export const layerOf=degree=>tiers.findIndex(group=>group.includes(degree));

// The lowest complete shape depends on the key. Retain a sixth shape to
// show the transition across the octave without jumping back to the nut.
export function cycle(key){
  const root=scale(key,'major')[0].pc;
  const forms=[...families].map(name=>{
    const base=(root-chords[name].pitches[0]+12)%12;
    return {name,base};
  }).sort((a,b)=>a.base-b.base);
  forms.push({...forms[0],base:forms[0].base+12});
  return forms.map(({name,base})=>{
    const frets=chords[name].frets.map(f=>f===-1?-1:f+base);
    const grip=frets.flatMap((fret,i)=>fret<0?[]:[{string:6-i,fret,midi:midiOn(6-i,fret)}]);
    return {name,base,frets,grip,last:Math.max(...frets)};
  });
}

export function region(key,form){
  const tones=scale(key,'major');
  const {base,last,grip}=form;
  const cells=[];
  const distance=f=>Math.max(0,base-f,f-last);
  for(let string=6;string>=1;string--){
    for(let fret=Math.max(0,base-2);fret<=last+2;fret++){
      const midi=midiOn(string,fret);
      const tone=tones.find(t=>t.pc===midi%12);
      if(!tone) continue;
      const chord=grip.some(n=>n.string===string && n.fret===fret);
      cells.push({...tone,string,fret,midi,chord,layer:layerOf(tone.degree)});
    }
  }
  // Use the lowest root of this voicing. Extend the window only as far as
  // necessary to play a continuous octave, preferring the actual grip.
  const root=grip[0].midi;
  const octave=[...tones.map(t=>t.offset),12].map(offset=>
    cells.filter(n=>n.midi===root+offset).sort((a,b)=>
      Number(b.chord)-Number(a.chord) || distance(a.fret)-distance(b.fret))[0]);
  const first=Math.min(base,...octave.map(n=>n.fret));
  const end=Math.max(last,...octave.map(n=>n.fret));
  return {form,octave,cells:cells.filter(n=>n.fret>=first && n.fret<=end)};
}

export const address=n=>n.string+'-'+n.fret;
export function combine(regions,layer){
  const result=new Map();
  regions.forEach(({cells},i)=>{
    for(const n of cells){
      if(layer===0?!n.chord:n.layer>layer) continue;
      const id=address(n),old=result.get(id);
      result.set(id,{...n,chord:n.chord || !!old?.chord,side:old?'shared':i?'next':'current'});
    }
  });
  return [...result.values()];
}

// Start at the lowest complete root-position grip on these strings. Each
// inversion moves the bass up an octave, preserving both upper pitches.
export function inversions(key,bass){
  const triad=scale(key,'major').filter(n=>tiers[0].includes(n.degree));
  let root=triad[0].pc;
  while(triad.some((n,i)=>root+n.offset<midiOn(bass-i,0))) root+=12;
  return ['原位','第一转位','第二转位'].map((name,i)=>{
    const grip=triad.map((_,j)=>{
      const tone=triad[(i+j)%3],string=bass-j;
      const midi=root+tone.offset+(i+j>=3?12:0);
      return {...tone,string,midi,fret:midi-midiOn(string,0),chord:true,bass:j===0};
    });
    return {name,symbol:i?key+'/'+grip[0].name:key,grip};
  });
}
