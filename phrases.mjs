import { midiOn } from './music.mjs';

// Each slot is an eighth note. A pair of digits is string + fret (15 = string 1, fret 5).
// "-" holds the preceding note, "." is a rest. Each measure stands alone for looping.
export const lessons=[
  {name:'单弦两音',pieces:[
    {name:'一问一答',bars:['15 - 15 - 18 - - -','18 - 15 - 15 - - -'],tip:'先看最上面一根线。食指按 5 品，小指按 8 品，每小节最后一音让它响两拍。'},
    {name:'晚点出发',bars:['. 15 18 - 15 - . 15','18 15 18 - 15 - - -'],tip:'先听第一拍，数到「和」再上拨。最后让 5 品的 A 多响一会儿。'}
  ]},
  {name:'相邻换弦',pieces:[
    {name:'隔空回应',bars:['25 - 28 - 15 - 28 -','25 - 28 15 15 - - -'],tip:'2 弦 8 品弹完，换到 1 弦 5 品。拨片只移动一根弦的距离。'},
    {name:'走走停停',bars:['35 37 25 - . 37 35 -','25 - 37 35 . 35 37 -'],tip:'在 3 弦和 2 弦之间换弦。每小节第 3 拍要止音，留出半拍空白。'}
  ]},
  {name:'五声摇滚',pieces:[
    {name:'低弦引擎',bars:['65 65 68 - 55 57 65 -','65 65 55 68 65 - . .'],tip:'用第 1 型的低音区，重复的两个 A 要短而均匀。最后一拍停干净。'},
    {name:'回到主音',bars:['47 35 37 - 25 37 35 -','28 - 25 37 35 - 47 -'],tip:'从 4 弦 7 品的 A 出发，走到高音区，再回到同一个 A。听听结尾的稳定感。'}
  ]},
  {name:'击勾与滑音',pieces:[
    {name:'连起来弹',bars:['35 H37 25 - 37 P35 47 -','25 - 37 P35 35 H37 47 -'],tip:'H 用无名指击到 7 品。P 先按住 5 品，再让无名指轻勾离弦。两种动作的第二音都不用右手拨。'},
    {name:'沿弦滑行',bars:['35 /37 25 - 28 - 25 -','45 /47 35 H37 35 - 47 -'],tip:'看到 / 时让按着 5 品的食指贴弦滑到 7 品。下一次按 5 品前把手移回来。'}
  ]},
  {name:'推弦与揉弦',pieces:[
    {name:'追上目标音',bars:['25 - 37 - B37 - - -','25 - 37 P35 ~47 - - -'],tip:'先听 2 弦 5 品的 E，再把 3 弦 7 品的 D 推高全音到 E。末尾的 A 轻轻揉弦。'},
    {name:'余音',bars:['28 25 37 - B37 - 25 -','35 /37 25 37 35 - ~47 -'],tip:'推弦到 E 后先止音再松开，接着弹 2 弦 5 品对照。最后让 A 的音高轻微起伏。'}
  ]}
];

export const actions={H:'击弦',P:'勾弦','/':'滑音',B:'推全音','~':'揉弦'};
export function compile(piece) {
  return piece.bars.flatMap((text,bar)=>{
    const tokens=text.split(' ');
    if (tokens.length!==8) throw Error('Expected eight subdivisions per bar');
    const notes=[];
    for (const [i,token] of tokens.entries()) {
      if (token==='.') {notes.push({attack:false,rest:true});continue}
      if (token==='-') {
        const previous=notes[i-1];
        notes.push({...previous,attack:false,stroke:''});
        continue;
      }
      const tech=token.slice(0,-2);
      const [string,fret]=[...token.slice(-2)].map(Number);
      const connected=['H','P','/'].includes(tech);
      let length=1;
      while(tokens[i+length]==='-') length++;
      const finger=tech==='/'?notes[i-1].finger:fret-4;
      const midi=midiOn(string,fret);
      const from=connected?notes[i-1].midi:midi;
      notes.push({attack:true,string,fret,midi,tech,from,finger,length,
        stroke:connected?'':i%2?'↑':'↓',index:bar*8+i});
    }
    return notes;
  });
}

export function nextAttack(index,dir,{bar,start,end}) {
  do {index=start+(index-start+dir+end-start)%(end-start)} while (!bar[index].attack);
  return index;
}
export function advancePhrase({count,index,round},{start,end}) {
  if (count) return {count:count-1,index,round};
  const repeat=index+1>=end;
  return {count:0,index:repeat?start:index+1,round:round+Number(repeat)};
}
export function phraseEvent({count,index,round},{bar,bpm,cap,ramp,click,demo}) {
  const tempo=ramp?Math.min(cap,bpm+5*Math.floor((round-1)/2)):bpm;
  const s=bar[index], seconds=30/tempo;
  const beat=count?5-count:index%2===0?1+index%8/2:0;
  return {tempo,seconds:count?2*seconds:seconds,beat:count || click?beat:0,
    duration:(s.length||1)*seconds,note:!count && demo && s.attack?s:null};
}
