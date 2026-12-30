import {activities} from './course-links.mjs';
import {midiOn} from './music.mjs';

// Eight quarter-note slots. A dash is one beat of silence.
export const chapters=['拨响一根弦','左右手配合','五声音阶','弹出小乐句',
  '掌握节奏','和弦转换','摇滚节奏','左手连奏','从乐句到演奏'];
function lesson(id,title,pattern,tip,goal,bpm=60){
  const notes=pattern.split(' ').map((token,index)=>{
    if(token==='-') return {rest:true,index};
    const [string,fret]=[...token].map(Number);
    return {index,string,fret,midi:midiOn(string,fret)};
  });
  return {id,title,notes,tip,goal,bpm};
}
export const course=[
  lesson('open','让第一声干净地响起来','10 - 10 - 10 - 10 -',
    '拇指和食指轻夹拨片，朝地面轻拨最细的 1 弦。下一拍用右手轻碰琴弦，让它停下来。',
    '每次只响一根弦，停下时听不到余音。'),
  lesson('pulse','每拍拨一下','10 10 10 10 10 10 10 10',
    '左手先休息。跟着鼓点数一二三四，每拍向下拨一次。拨完离开弦，回到上方。',
    '八下声音差不多大，最后两拍也没有抢。'),
  lesson('fret','按出第一个 A','10 15 10 15 10 15 15 -',
    '从琴头数到第 5 根品丝，左手食指按在它靠琴头的一侧，贴近金属丝。弹空弦时松开。',
    '空弦和按弦一样清楚，没有嗡嗡的杂音。',50),
  lesson('fingers','两根手指换班','15 17 15 - 15 17 15 -',
    '食指按 5 品不动，无名指按下 7 品再抬起。每个数字都用右手拨一下。',
    '无名指抬起来时，食指还稳稳留在 5 品。',50),
  lesson('alternate','让拨片有来有回','15 15 17 17 15 15 17 17',
    '同一个音弹两次。第一下向下拨，第二下向上拨。手腕放松，拨片只露出一点。',
    '闭眼听，上拨和下拨的音量接近。'),
  lesson('cross','换弦时让上一根安静','25 25 15 15 25 15 25 -',
    '从 2 弦（第二细）开始。食指换弦时先卸力，指尖轻触旧弦止音，再去按下一根。',
    '两根弦轮流响，没有叠在一起。',50),
  lesson('home','用三个音回到 A','45 47 35 - 35 47 45 47',
    '4 弦 5、7 品用食指和无名指，3 弦 5 品用食指。跟着念 G、A、C，听最后一个 A。',
    '能找到 4 弦 7 品的 A，听见乐句落稳。',50),
  lesson('pent','走完五声音阶','65 68 55 57 45 47 - -',
    '从最粗的 6 弦开始。5 品用食指，7 品用无名指，8 品用小指。跟着念 A、C、D、E、G、A。',
    '能从低音 A 走到高八度的 A，换弦不慌。',50),
  lesson('return','沿原路走回来','47 45 57 55 68 65 - -',
    '从 4 弦往粗弦走。每根弦先弹靠近琴桥的音，再弹 5 品。最后两个空拍用来准备下一轮。',
    '下行时能保持均匀，最后落到 6 弦 5 品。',50),
  lesson('space','给旋律留一点空白','37 - 25 37 - 35 37 -',
    '用食指和无名指轮流按。空拍时右手轻触琴弦，嘴里继续数拍，第二小节从第 2 拍进来。',
    '能停够一拍再进来，不会越弹越快。'),
  lesson('answer','让后半句回答前半句','25 28 15 - 25 37 35 47',
    '前四拍像提问，后四拍像回答。2 弦 8 品用小指。听听两句结尾的 A 相差多远。',
    '能分清高低两个 A，后半句回到低音 A。',55),
  lesson('invent','改一个音，变成你的乐句','37 25 28 - 37 35 47 -',
    '第一轮照谱弹。第二轮把 2 弦 8 品换成 1 弦 5 品。第三轮自己选，最后仍落在 4 弦 7 品。',
    '能弹出两个版本，听出自己更喜欢哪一个。')
];

export const pathway=[...course,...activities];

export function sessionSteps(lesson,bpm){
  const seconds=60/bpm;
  const steps=[];
  function add(round,index,note){
    const beat=index%4+1;
    const variation=lesson.id==='invent' && index===2 && round>=2;
    if(variation) note=round===2?{index,string:1,fret:5,midi:midiOn(1,5)}:null;
    steps.push({round,index,beat,note:note?.rest?null:note,seconds,
      level:round===0 ? .85 : .45,next:steps.length+1});
  }
  lesson.notes.forEach((n,i)=>add(0,i,n));
  for(let i=0;i<4;i++) add(-1,i,null);
  for(let r=1;r<=3;r++) lesson.notes.forEach((n,i)=>add(r,i,n));
  steps.at(-1).next=null;
  return steps;
}

export function progress(data,path=course){
  const completed=path.filter(l=>Array.isArray(data?.done) && data.done.includes(l.id)).map(l=>l.id);
  const current=path.findIndex(l=>l.id===data?.current);
  return {done:completed,index:Math.max(0,current)};
}
export function nextLesson(index,done,path=course){
  for(let i=1;i<=path.length;i++){
    const next=(index+i)%path.length;
    if(!done.includes(path[next].id)) return next;
  }
  return index;
}
