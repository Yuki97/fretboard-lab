import {board,scale} from './music.mjs';
import {standard,uniformShift} from './tuning.mjs';

// Bass root and close keyboard voicings. The fretboard listens to the same harmony.
export const harmony={
  Am:[33,57,60,64], Am7:[33,55,60,64,69], Dm:[38,57,62,65],
  Dm7:[38,57,60,62,65], Em7:[40,55,59,62,64], Fmaj7:[29,53,57,60,64],
  F:[29,57,60,65], C:[36,55,60,64], G:[31,55,59,62]
};
const majorHarmony={
  C:harmony.C, Cmaj7:[36,55,59,60,64], F:harmony.F, Fmaj7:harmony.Fmaj7,
  G:harmony.G, G7:[31,55,59,62,65], Am:harmony.Am, Dm7:harmony.Dm7
};
export const levels=['单音节奏','两音对答','三音短句','五声即兴','和弦落音'];

// Transpose the A minor or C major arrangement, including the spelling of
// chord roots. Keep the bass in a playable register on the lowest changes.
export function jamKey(root,major=false,strings=standard){
  const scaleNotes=scale(root,major?'major':'minor');
  const model=scale(major?'C':'A',major?'major':'minor');
  const shift=(scaleNotes[0].pc-model[0].pc+18)%12-6;
  const chords={},labels={};
  for(const [symbol,notes] of Object.entries(major?majorHarmony:harmony)){
    const degree=model.findIndex(n=>n.name===symbol[0]);
    const name=scaleNotes[degree].name+symbol.slice(1);
    labels[symbol]=name;
    chords[name]=notes.map((n,i)=>n+shift+(i===0 && n+shift<28?12:0));
  }
  const tones=scale(root,major?'majorPent':'minorPent');
  // Same first shape as the practice page, anchored on the relative minor.
  const first=(tones[major?4:0].pc-strings[5]%12+12)%12 || 12;
  const altered=uniformShift(strings)===null;
  // Anchor on string 1 for the first two exercises. Alternate tunings
  // sometimes need a wider window to contain all five degrees.
  const notes=board(tones,first+(altered?11:3),strings).filter(n=>n.degree && n.fret>=first);
  let width=4;
  while(width<12 && new Set(notes.filter(n=>n.fret<first+width).map(n=>n.pc)).size<5) width++;
  const box=notes.filter(n=>n.fret<first+width);
  return {root,major,first,width,strings,altered,scaleNotes,box,chords,labels,name:root+(major?' 大调':' 小调')};
}
export const defaultKey=jamKey('A');
export function positions(level,key=defaultKey) {
  const {box,major,first}=key;
  if(key.altered && level<3){
    const degrees=major?['1','6','5']:['1','♭3','4'];
    return degrees.slice(0,level+1).map(degree=>box.find(n=>n.degree===degree));
  }
  if (level<2) return box.filter(n=>n.string===1 && (level || n.degree==='1'));
  if (level===2) return box.filter(n=>n.string===3 ||
    (major?n.string===2 && n.fret===first:n.string===4 && n.fret===first+2));
  return box;
}
export function landing(note,level,chord,key=defaultKey) {
  return level===4?key.chords[chord].some(m=>m%12===note.pc):note.degree==='1';
}

export function lessonTip(level,key){
  const notes=positions(level,key).sort((a,b)=>a.midi-b.midi);
  const spot=n=>n.string+' 弦 '+n.fret+' 品的 '+n.name;
  if(level===0) return '只弹 '+spot(notes[0])+'。跟着底鼓弹第 1、3 拍，第 2、4 拍留给军鼓。';
  if(level===1) return '用 '+spot(notes.find(n=>n.degree!=='1'))+' 提问，在下一小节用 '+spot(notes.find(n=>n.degree==='1'))+' 回答。';
  if(level===2) return '依次弹 '+notes.map(spot).join('、')+'，停一拍。';
  if(level===3) return '用 '+key.name+'五声'+(key.altered?'':'第 1 型')+'自由组合。弹一小节，留一小节空白，再回到橙色的 '+key.root+'。';
  return '换和弦时，试着停在任意一个橙色音上。它既在五声音阶里，也在当前和弦里。';
}

// Sixteenth-note grids. Bass entries are [slot, semitones above root, length].
// Keyboard stabs are [slot, length]. Swing moves the offbeat to the last triplet.
export const styles=[
  {name:'慢摇滚',easy:['Am','Am','Dm7','Am'],changes:['Am','G','Dm','Am'],
    major:{easy:['C','C','F','C'],changes:['C','G','F','C']},
    kick:[0,8,10],snare:[4,12],hat:[0,2,4,6,8,10,12,14],
    bass:[[0,0,7],[8,0,2],[10,7,2],[12,12,3]],keys:[[0,7.6],[8,5],[14,1.7]]},
  {name:'布鲁斯',easy:['Am7','Dm7','Am7','Am7'],changes:['Am7','Dm7','Em7','Am7'],swing:true,
    major:{easy:['Cmaj7','Fmaj7','Cmaj7','Cmaj7'],changes:['Cmaj7','Fmaj7','G7','Cmaj7']},
    kick:[0,8,14],snare:[4,12],hat:[0,2,4,6,8,10,12,14],
    bass:[[0,0,3.8],[4,3,3.8],[8,7,3.8],[12,10,3.7]],keys:[[0,3],[6,1.7],[10,1.7],[12,3]]},
  {name:'流行',easy:['Am','Fmaj7','Dm7','Am'],changes:['Am','F','C','G'],
    major:{easy:['C','Am','F','C'],changes:['C','G','Am','F']},
    kick:[0,6,8,14],snare:[4,12],hat:[0,2,4,6,8,10,12,14],
    bass:[[0,0,5.5],[6,7,1.8],[8,12,5.5],[14,7,1.8]],keys:[[0,5],[6,4],[12,3.8]]},
  {name:'放克',easy:['Am7','Am7','Dm7','Am7'],changes:['Am7','Dm7','Em7','Dm7'],
    major:{easy:['Cmaj7','Cmaj7','Fmaj7','Cmaj7'],changes:['Cmaj7','Dm7','G7','Cmaj7']},
    kick:[0,3,8,11],snare:[4,12],hat:[0,2,3,4,6,7,8,9,10,12,14,15],
    bass:[[0,0,2.5],[3,12,.9],[6,7,1.4],[8,0,2],[11,10,.85],[14,12,1.4]],
    keys:[[0,1.6],[3,.9],[6,1.4],[9,1.3],[12,1.4],[15,.9]]}
];

export function progression(style,level,key=defaultKey) {
  const pattern=key.major?style.major:style;
  return (level<3?pattern.easy:pattern.changes).map(symbol=>key.labels[symbol]);
}

export function arrange(style,chord,last,key=defaultKey) {
  const [root,...voicing]=key.chords[chord];
  const beats=[[],[],[],[]];
  function add(slot,part,velocity,midi,length=1) {
    const beat=Math.floor(slot/4);
    const offset=style.swing && slot%4===2?2/3:slot%4/4;
    const duration=Math.min(length/4,4-beat-offset);
    beats[beat].push({part,offset,velocity,midi,duration});
  }
  for (const s of style.kick) add(s,'kick',s%8 ? .78 : 1);
  for (const s of style.snare) add(s,'snare',s===4 ? .9 : 1);
  for (const s of style.hat) add(s,'hat',s%4===0?1:s%2===0 ? .66 : .4);
  if (last) {
    add(14,'snare',.34);
    if (!style.swing) add(15,'snare',.57);
  }
  // Minor grooves use a minor third and minor seventh. Raise either when
  // required by the chord, keeping the rhythm and octave unchanged.
  for (const [s,interval,len] of style.bass) {
    const raised=(interval===3 || interval===10) && voicing.some(m=>(m-root)%12===interval+1);
    add(s,'bass',s%8 ? .83 : 1,root+interval+Number(raised),len);
  }
  for (const [s,len] of style.keys) {
    voicing.forEach((m,i)=>add(s,'keys',(s===0?1:.84)*(i===0?1:.86),m,len));
  }
  return beats;
}

export function advance({bar,beat,count,round},repeat) {
  if (count) return {bar,beat,count:count-1,round};
  if (beat<3) return {bar,beat:beat+1,count,round};
  return {bar:repeat?bar:(bar+1)%4,beat:0,count,round:round+Number(repeat||bar===3)};
}
