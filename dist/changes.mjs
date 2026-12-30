import { chords, midiOn, basicName } from './music.mjs';

export const fingerNames=['','食指','中指','无名指','小指'];
export function stringsFor(chord) {
  return chord.frets.map((fret,i)=>({
    string:6-i,fret,finger:chord.fingers[i],midi:fret<0?null:midiOn(6-i,fret)
  }));
}

export function movements(current,next) {
  const a=stringsFor(current), b=stringsFor(next);
  return [1,2,3,4].map(finger=>{
    const from=a.find(n=>n.finger===finger), to=b.find(n=>n.finger===finger);
    const keep=!!from && from.string===to?.string && from.fret===to.fret;
    return {finger,from,to,keep};
  }).filter(m=>m.from || m.to);
}

const open=name=>({name,...chords[name]});
function power(fret) {
  const root=midiOn(6,fret);
  return {...chords.G5,name:basicName(root)+'5',frets:[fret,fret+2,fret+2,-1,-1,-1],
    pitches:[root%12,(root+7)%12]};
}

export const lessons=[
  {name:'加减一指',sequence:['Em','E'].map(open),tip:'按住 Em，听六根弦能不能分别响清楚。只加一根食指，听听 E 的色彩怎样变了。'},
  {name:'保留手指',sequence:['Am','C'].map(open),tip:'保留食指和中指，只有无名指换位置。两个和弦都从 5 弦开始扫。'},
  {name:'连续转换',sequence:['G','C','D','Em'].map(open),tip:'每小节换一次。G 和 Em 从 6 弦扫，C 从 5 弦扫，D 从 4 弦扫。'},
  {name:'强力和弦',sequence:['E5','A5','G5','A5'].map(open),tip:'只扫图中标出的三根弦。先留意最低音在哪根弦，再把拨片放到那根弦上。'},
  {name:'移动指型',sequence:[3,5,8,5].map(power),tip:'保持食指、无名指、小指的形状。手指稍微放松，整组沿 6、5、4 弦移动。注意看左边的品号。'},
  {name:'扫弦闷音',sequence:['E5','G5','A5','G5'].map(open),tip:'选「闷音节奏」，看到 PM 时用右手掌侧靠近琴桥轻贴琴弦。下扫时让音短促有音高，普通箭头处放开。'}
];
// Eight eighth-note slots. Empty slots sustain the previous stroke.
export const patterns=[
  ['↓','','','','','','',''],
  ['↓','','↓','','↓','','↓',''],
  ['PM','PM','↓','','PM','PM','↓','↑']
];
export function event({index,tick,round,count},opts) {
  const {bpm,ramp,cap,pattern,sequence,click,demo}=opts;
  const tempo=ramp?Math.min(cap,bpm+5*Math.floor((round-1)/2)):bpm;
  const seconds=30/tempo;
  const stroke=count?'':pattern[tick];
  const beat=count?5-count:tick%2?0:1+tick/2;
  const pitches=stroke && demo?stringsFor(sequence[index]).filter(n=>n.fret>=0).map(n=>n.midi):[];
  if (stroke==='↑') pitches.reverse();
  let length=1;
  while (pattern[tick+length]==='') length++;
  return {tempo,seconds:count?seconds*2:seconds,beat:count || click?beat:0,stroke,pitches,
    muted:stroke==='PM',duration:seconds*length};
}
export function advance(s,size) {
  if (s.count) return {...s,count:s.count-1};
  if (s.tick<7) return {...s,tick:s.tick+1};
  const index=(s.index+1)%size;
  return {index,tick:0,round:s.round+Number(index===0),count:0};
}
