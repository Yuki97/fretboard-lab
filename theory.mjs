import { basicName, midiOn, scale } from './music.mjs';

export const experiments=[
  {id:'home',label:'同曲换伴奏',icon:'music',question:'同一段旋律，为什么听起来像两个调？',
    prompt:'两版首尾都是 E。先连听两版，再选「只听旋律」。'},
  {id:'third',label:'大小三和弦',icon:'chord',question:'只移动一品，和弦会怎么变？',
    prompt:'先听三个音依次响起，再听它们合在一起。留意中间那个音，另外两个音保持不动。'},
  {id:'resolve',label:'紧张与解决',icon:'target',question:'最后一个音，听起来像句号吗？',
    prompt:'跟着音阶唱到 B。试试再唱一个 B，或向上唱到 C。哪个结尾让你还想往下唱？'},
  {id:'progression',label:'和弦进行',icon:'changes',question:'同样的开头，换个和弦会走向哪里？',
    prompt:'先听 G 后面接 C 和接 Am 的差别。再点任意一格，给 B 版重新配和弦。'},
  {id:'blue',label:'蓝调音阶',icon:'neck',question:'五声音阶里，哪一品藏着蓝调味？',
    prompt:'跟着第 3 弦走。A 版在 7 品弹两次，B 版第二次改弹 8 品，然后都到 9 品。'}
];

export const triadRoots=['A','C','D','E','G'];
export const endings=[62,64,65,67,69,71,72];
// A separate bass establishes the root. The three upper notes are playable
// together on strings 3, 2 and 1 and need not be in root position.
export const chordBank={
  C: {bass:36,upper:[60,64,67],degree:'I'},
  Dm:{bass:38,upper:[62,65,69],degree:'ii'},
  Em:{bass:40,upper:[59,64,67],degree:'iii'},
  F: {bass:41,upper:[60,65,69],degree:'IV'},
  G: {bass:43,upper:[59,62,67],degree:'V'},
  Am:{bass:45,upper:[60,64,69],degree:'vi'}
};
const lead=[64,67,69,65,62,59,60,64];
const opening=[60,62,64,65,67,69,71];
const roots={A:[57,4],C:[60,3],D:[62,3],E:[64,3],G:[55,4]};
export function position(midi,string=midi<59?4:midi<64?3:midi<67?2:1,name=basicName(midi)){
  return {name,midi,string,fret:midi-midiOn(string,0)};
}
export const voicing=name=>chordBank[name].upper.map((m,i)=>position(m,3-i));
const line=midis=>midis.map(m=>position(m));
export function triad(root,minor) {
  const [base,string]=roots[root];
  const tones=scale(root,minor?'minor':'major');
  return [0,2,4].map((index,i)=>{
    const t=tones[index];
    return position(base+t.offset,string-i,t.name);
  });
}

const resolution={
  62:'D 离下面的 C 还有两品。试着再补上一个 C，听紧张感有没有减弱。',
  64:'E 是 C 大和弦的三音。它和伴奏融在一起，和停在主音 C 上的感觉略有不同。',
  65:'F 比伴奏里的 E 高一个半音。试试唱回 E，听听两个音靠得很近时的张力。',
  67:'G 是 C 大和弦的五音。它可以停得很稳，也给继续唱下去留了空间。',
  69:'A 在 C 大和弦上方添了一点色彩。试试往下唱到 G，再和停在 A 对比。',
  71:'这时两个版本完全相同。B 距离上方的 C 只差一品，试试把结尾换回 C。',
  72:'在 C 大调里，B 常常让人期待上方的 C。它们只差一个半音，在 1 弦上就是从 7 品到 8 品。'
};
export function buildPair(id,{root='A',ending=72,sequence=['C','F','G','Am']}={}) {
  return [0,1].map(side=>{
    const variant={id,side,notes:[],chords:[]};
    if(id==='home') {
      const chords=side?['Am','Dm','Em','Am']:['C','F','G','C'];
      return {...variant,title:side?'A 小调伴奏':'C 大调伴奏',notes:line(lead),chords,
        insight:'C 大调和 A 自然小调共用七个音。低音和和弦走向能让 C 或 A 听起来像主音。每版听完，试着哼一个你觉得最稳的音。'};
    }
    if(id==='third') {
      const notes=triad(root,side);
      const symbol=root+(side?'m':'');
      return {...variant,title:symbol+(side?' 小三和弦':' 大三和弦'),notes,
        insight:`根音 ${root} 和五音 ${notes[2].name} 保持不动。把三音从 ${triad(root,false)[1].name} 降到 ${triad(root,true)[1].name}，根音到三音的距离从 4 个半音变成 3 个。试试自己给两种声音各找一个形容词。`};
    }
    if(id==='resolve') {
      const last=side?ending:71;
      return {...variant,title:'停在 '+basicName(last),notes:line([...opening,last]),chords:Array(4).fill('C'),
        insight:resolution[ending]};
    }
    if(id==='progression') {
      const chords=side?[...sequence]:['C','F','G','C'];
      const close=sequence.slice(2).join(' ');
      const insight=close==='G Am'?'G 后面接 C，常有回家的感觉。换成 Am，低音走向了 A，耳朵等着的 C 大和弦没有出现。在 C 大调的结尾，这种走法常叫「阻碍终止」。':
        close==='G C'?'末尾的 G 接回 C。听 G 和弦里的 B 怎么走到 C，两个音只隔一品。':
        '和弦一个接一个出现，这个顺序就叫和弦进行。保持前三格不变，只换最后一格，听听低音落在哪里。';
      return {...variant,title:side?'你的进行':'原始进行',chords,insight};
    }
    if(id==='blue') {
      const notes=[57,60,62,side?63:62,64,67,64,57].map(m=>position(m,m===57?4:m===67?2:3,m===63?'E♭':basicName(m)));
      return {...variant,title:side?'加一个 E♭':'A 小调五声',notes,chords:Array(4).fill('Am'),
        insight:'A 小调五声有 A、C、D、E、G。加上降五级 E♭，就得到常用的六声小调蓝调音阶。先让 E♭ 短暂经过，再落到 E，听一听这一品带来的摩擦感。'};
    }
    throw Error('Unknown theory experiment');
  });
}

const voice=(midi,duration,level)=>({midi,duration,level});
export function chordVoices(name,duration,backing=false) {
  const {bass,upper}=chordBank[name];
  const gain=backing ? .19 : .36;
  return [voice(bass,duration,gain*1.55),...upper.map(m=>voice(m-(backing?12:0),duration,gain))];
}

// The sounding pitches, fretboard highlights and timeline all share the same frames.
export function timeline(variant,layer='mix') {
  const {id,notes,chords}=variant;
  if(id==='third') {
    return [...notes.map((n,i)=>({index:i,seconds:.48,marked:[n],voices:[voice(n.midi,.45,.74)]})),
      {index:3,seconds:1.6,marked:notes,voices:notes.map(n=>voice(n.midi,1.48,.45))}];
  }
  if(id==='progression') return chords.map((chord,index)=>({
    index,seconds:1.05,marked:voicing(chord),voices:chordVoices(chord,1)
  }));
  return notes.map((n,index)=>{
    const seconds=index===7 ? .98 : .43;
    const voices=layer==='backing'?[]:[voice(n.midi,seconds-.025,.79)];
    if(index%2===0 && layer!=='lead') {
      voices.push(...chordVoices(chords[index/2],index===6?1.33:.83,true));
    }
    return {index,seconds,marked:layer==='backing'?[]:[n],voices};
  });
}
