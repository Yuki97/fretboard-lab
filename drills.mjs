import { attackGate } from './practice.mjs';
import { midiOn } from './music.mjs';

export const library={
  left:[
    {id:'forward',title:'顺序爬格',digits:'1234',tip:'6 弦最粗，在图的最下方。一指管一品，按在品丝旁，听清每一个音。'},
    {id:'reverse',title:'逆序爬格',digits:'4321',tip:'先把四根手指放好。从小指开始，弹完一音再抬起一指。'},
    {id:'cross',title:'交叉爬格',digits:'1324',tip:'食指之后跳到无名指，换到中指前先松开无名指。'},
    {id:'weak',title:'弱指练习',digits:'3434',tip:'让无名指留在原位，小指轻轻按下再抬起。先在一根弦上练。'}
  ],
  right:[
    {id:'single',title:'单弦交替',offsets:[0,0,0,0],tip:'左手放松，右手只拨一根空弦。让下拨和上拨的音量尽量一致。'},
    {id:'adjacent',title:'相邻换弦',offsets:[0,1,0,1],tip:'粗弦下拨，换到相邻的细弦上拨。换弦时保持拍子。'},
    {id:'skip',title:'隔弦跳拨',offsets:[0,2,0,2],tip:'越过中间那根弦，听听有没有碰响它。先慢练，再加速。'}
  ],
  both:[
    {id:'relay',title:'两音换弦',detail:'1 2 · 3 4',tip:'第一根弦用食指和中指，下一根用无名指和小指。按弦和拨弦同时落下。'},
    {id:'zigzag',title:'往返爬格',detail:'1 2 3 4 · 4 3 2 1',tip:'换到下一根弦时反过来走。小指连续弹两根弦，右手保持交替。'},
    {id:'pairs',title:'A 小调五声',detail:'第 1 型 · 每弦两音',tip:'复习第 1 型。6、2、1 弦用食指和小指，其余三根弦用食指和无名指。'}
  ]
};
export const drills=Object.values(library).flat();

export function sequence(id,start,string) {
  const drill=drills.find(d=>d.id===id);
  const notes=[];
  const add=(s,finger)=>{
    const fret=finger ? start+finger-1 : 0;
    notes.push({string:s,finger,fret,midi:midiOn(s,fret),down:notes.length%2===0});
  };
  if (drill.offsets) {
    for (const offset of drill.offsets) add(string-offset,0);
  } else {
    const strings=string?[string]:[6,5,4,3,2,1];
    for (const s of strings) {
      let digits=drill.digits;
      if (id==='relay') digits=s%2?'34':'12';
      if (id==='zigzag') digits=s%2?'4321':'1234';
      if (id==='pairs') digits=[1,2,6].includes(s)?'14':'13';
      for (const digit of digits) add(s,Number(digit));
    }
  }
  return notes;
}

// Musical time continues through short loops, independent of the exercise length.
export function pulse({round,tick,count},{division,bpm,ramp,cap,rampFrom=1}) {
  const tempo=ramp?Math.min(cap,bpm+5*Math.floor(Math.max(0,round-rampFrom)/2)):bpm;
  const beat=count ? 5-count : 1+Math.floor(tick/division)%4;
  return {beat,tempo,click:!!count || tick%division===0,play:!count,seconds:60/tempo/(count?1:division)};
}
// A manually chosen starting note is beat one. Loop back to that note
// after a full traversal, even when starting halfway through a pattern.
export function startAt(index=0) {
  return {count:0,round:1,index,tick:0,start:index};
}
export function nearestStep(notes,index,note) {
  for(let offset=0;offset<notes.length;offset++) {
    const i=(index+offset)%notes.length;
    if(notes[i].fret===note.fret && notes[i].string===note.string) return i;
  }
  return index;
}
export function advance(state,{length,division,limit}) {
  if (state.count) return {...state,count:state.count-1};
  const index=(state.index+1)%length;
  const end=index===(state.start??0);
  if(end && limit && state.round>=limit) return null;
  return {...state,index,round:state.round+Number(end),tick:(state.tick+1)%(division*4)};
}

// Compare absolute pitches. A single audio channel cannot identify the string.
export function drillJudge(){
  const attack=attackGate();
  return (midi,now,state,notes,opts)=>{
    if(!attack(midi,now)) return null;
    const error=midi-notes[state.index].midi;
    return error?{heard:midi,error}:{heard:midi,error:0,next:advance(state,opts)};
  };
}
