import { basicName, chords, midiOn } from './music.mjs';
import { stringsFor } from './changes.mjs';
import { phraseEvent } from './phrases.mjs';

// Eight eighth-note slots per bar. 63 = string 6, fret 3. A chord name
// uses the library shape. Prefix m for palm mute, "-" sustains, "." stops.
export const riffs=[
  {name:'单弦节奏',pieces:[
    {name:'第一脚油门',bars:['60 - 60 - 63 - 60 -','60 - 63 - 65 - 63 -'],
      tip:'只弹最粗的 6 弦。0 是空弦，食指按 3 品，无名指按 5 品。每拍下拨一次，听第二小节怎样改变结尾。'},
    {name:'双击起步',bars:['60 60 63 - 60 60 65 -','60 60 63 - 65 - 63 -'],
      tip:'连续两个 0 要各拨一下。数「一、和、二」，前两下短，第三下留足一拍。'}]},
  {name:'停顿切分',pieces:[
    {name:'急刹车',bars:['60 60 . . 63 - 60 .','60 60 . 63 65 - . .'],
      tip:'看到「休」就用右手掌侧碰住琴弦，让声音彻底停下。鼓还在走，数着拍子等下一次出手。'},
    {name:'错半拍',bars:['60 . . 63 - 60 65 .','60 . . 65 - 63 60 -'],
      tip:'第 2 拍先等半拍，数到「和」再上拨。让这个音跨过第 3 拍，听听它跟鼓点怎么错开。'}]},
  {name:'低弦交替',pieces:[
    {name:'两根弦',bars:['60 60 52 - 60 60 53 -','60 60 55 - 53 - 52 -'],
      tip:'先认准 6 弦空弦和 5 弦 2 品。每次换弦前，顺手让上一根弦停下来。'},
    {name:'下行回环',bars:['55 - 53 52 60 . 60 .','53 - 52 50 63 - 60 -'],
      tip:'5 弦从 5 品往回走，接到低音 E。先把速度降到 50 BPM，尽量让每次落指和拨弦同时发生。'}]},
  {name:'强力和弦',pieces:[
    {name:'三弦齐响',bars:['E5 - - - G5 - E5 -','A5 - - - G5 - E5 -'],
      tip:'竖着对齐的三个数字要一起扫。E5 和 G5 扫 6、5、4 弦，A5 扫 5、4、3 弦。先试着只扫准这三根弦。'},
    {name:'低音穿插',bars:['60 60 G5 - 60 60 A5 -','60 60 G5 . A5 - E5 -'],
      tip:'两个空弦 E 只拨一根弦，遇到和弦时再加大拨片的移动幅度。先练第 1 小节。'}]},
  {name:'掌根闷音',pieces:[
    {name:'松紧交替',bars:['m60 m60 E5 - m60 m60 G5 -','m60 m60 A5 - G5 . E5 -'],
      tip:'PM 时右手掌侧轻贴琴桥附近的弦，仍要听得出音高。扫和弦时松开掌根，让和弦响起来。'},
    {name:'夜间疾行',bars:['mE5 mE5 G5 . m60 m60 A5 -','m60 m60 G5 - . A5 E5 -'],
      tip:'前两下把三根弦一起闷住。第二小节第 3 拍停半拍，数到「和」时上扫 A5，最后下扫回 E5。'}]}
];

function parse(token,index,length) {
  const muted=token.startsWith('m');
  const name=muted?token.slice(1):token;
  let notes;
  if (/^[A-G]5$/.test(name) && chords[name]) {
    notes=stringsFor(chords[name]).filter(n=>n.fret>=0);
  } else {
    if (!/^[56][0-5]$/.test(name)) throw Error('Unknown riff token: '+token);
    const [string,fret]=[...name].map(Number);
    notes=[{string,fret,midi:midiOn(string,fret)}];
  }
  if (muted && length!==1) throw Error('A palm mute cannot be tied');
  const label=notes.length>1?name:basicName(notes[0].midi);
  return {index,length,notes,label,muted,attack:true,stroke:muted || index%2===0?'↓':'↑'};
}

export function compileRiff(piece) {
  if (piece.bars.length!==2) throw Error('Expected two bars');
  return piece.bars.flatMap((text,m)=>{
    const slots=text.split(' '),bar=[];
    if (slots.length!==8) throw Error('Expected eight subdivisions');
    slots.forEach((token,i)=>{
      if (token==='.') bar.push({rest:true,attack:false,notes:[]});
      else if (token==='-') {
        const last=bar.at(-1);
        if (!last || last.rest) throw Error('Nothing to sustain');
        bar.push({...last,attack:false});
      } else {
        let length=1;
        while(slots[i+length]==='-') length++;
        bar.push(parse(token,m*8+i,length));
      }
    });
    if (!bar.some(s=>s.attack)) throw Error('Each bar needs a playable stroke');
    return bar;
  });
}

export function strokeFor(slot,seconds) {
  const pitches=slot.notes.map(n=>n.midi);
  if (slot.stroke==='↑') pitches.reverse();
  return {pitches,muted:slot.muted,duration:seconds*slot.length};
}

export function drumsFor(index,slot) {
  const parts=['hat'];
  if (index%4===0 || (index%8===5 && slot.attack)) parts.push('kick');
  if (index%4===2) parts.push('snare');
  return parts;
}

export function riffEvent(cursor,opts) {
  const {index,count,round}=cursor;
  const demo=opts.mode==='follow' || (opts.mode==='trade' && round%2===1);
  const {seconds,tempo,note,beat}=phraseEvent(cursor,{...opts,click:!!count,demo});
  const drums=!count && opts.drums?drumsFor(index,opts.bar[index]):[];
  return {seconds,tempo,beat,drums,demo,guitar:note?strokeFor(note,seconds):null};
}
