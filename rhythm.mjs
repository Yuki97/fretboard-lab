import {midiOn} from './music.mjs';

// One character per subdivision. X accents, - sustains, . mutes.
export const patterns=[
  {id:'quarter',name:'四分音符',unit:'x',summary:'每拍拨 1 次',tip:'先数「1、2、3、4」。每听到一拍就拨一下，下拨、上拨轮流来。'},
  {id:'eighth',name:'八分音符',unit:'xx',summary:'每拍拨 2 次',tip:'数「1 和 2 和」。数字下拨，& 念「和」，在两拍正中间上拨。'},
  {id:'rest',name:'休止符',unit:'x.',summary:'半拍响，半拍停',tip:'数「1 和 2 和」。数字下拨，& 念「和」，轻触琴弦让声音停下。'},
  {id:'accent',name:'重音',unit:'xxXx',division:2,summary:'第 2、4 拍加重',tip:'数「1 和 2 和」。看到 > 就拨重一点，手的速度不变。'},
  {id:'triplet',name:'三连音',unit:'xxx',summary:'每拍拨 3 次',tip:'均匀地念「1 哒 哒，2 哒 哒」。下上交替，第 2、4 拍从上拨开始。'},
  {id:'sixteenth',name:'十六分音符',unit:'xxxx',summary:'每拍拨 4 次',tip:'1 e & a 念「一、衣、和、啊」。一字一下，均匀拨弦。'},
  {id:'dotted',name:'附点节奏',unit:'x--x',summary:'长短 3 比 1',tip:'「一」下拨，「衣、和」保持，到「啊」才上拨。'},
  {id:'sync',name:'切分节奏',unit:'xx-x',division:2,summary:'延音跨过拍头',tip:'数「1 和 2 和」。第一个「和」上拨，2 保持，下个「和」再拨。'}
].map(p=>({...p,division:p.division || p.unit.length}));

// Pattern 1 of A minor pentatonic, from A2 to A3.
const shape=[[6,5],[6,8],[5,5],[5,7],[4,5],[4,7]];
const melodies={4:'0120',6:'012345',8:'01234320',12:'012345432120',16:'0123432101234320'};
const syllables={1:[],2:['&'],3:['哒','哒'],4:['e','&','a']};
export function measure({unit,division},instrument) {
  const slots=unit.repeat(4*division/unit.length);
  const melody=melodies[slots.match(/x/gi).length];
  let attack=0;
  return [...slots].map((ch,i)=>{
    const sub=i%division, beat=sub===0?i/division+1:0;
    const hit=ch==='x' || ch==='X', rest=ch==='.';
    let note=null, length=0;
    if (hit) {
      const [string,fret]=instrument==='pent'?shape[melody[attack]]:[Number(instrument),0];
      note={string,fret,midi:midiOn(string,fret)};
      attack++;
      length=1;
      while (slots[i+length]==='-') length++;
    }
    return {note,beat,rest,length,accent:ch==='X',count:beat || syllables[division][sub-1],
      stroke:hit?(i%2?'↑':'↓'):''};
  });
}

// "round" counts written bars. A listen-and-play cycle takes two bars.
export function cycleOf(round,alternate) {
  return alternate?Math.ceil(round/2):round;
}

export function nextSlot(state,bar,{limit=0,alternate=false}={}) {
  if (state.count) return {...state,count:state.count-1};
  const index=(state.index+1)%bar.length;
  const round=state.round+Number(!index);
  if(limit && cycleOf(round,alternate)>limit) return null;
  return {count:0,index,round};
}

// Restart the current bar on a downbeat, preserving whose turn it is.
// Otherwise a paused tie could resume with no sounding note to sustain.
export function startBar(round=1,countIn=false) {
  return {index:0,round,count:countIn?4:0};
}

export function soundingIndex(bar,index) {
  while(index>0 && !bar[index].note && !bar[index].rest) index--;
  return bar[index].note?index:-1;
}

export function eventFor({count,index,round},{bar,bpm,alternate,click,demo,subdivide}) {
  const slot=bar[index],seconds=(60/bpm)*(count?1:4/bar.length);
  const example=alternate?round%2===1:demo;
  const beat=count?5-count:click?slot.beat || (subdivide?'sub':0):0;
  return {seconds,beat,note:!count && example?slot.note:null,
    duration:slot.length*seconds,level:slot.accent?1.25:.72};
}
