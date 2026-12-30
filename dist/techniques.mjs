import { midiOn } from './music.mjs';

// Each example has four beats. A beat can contain several strings.
const beat=(string,fret,mark,action,effect='')=>({positions:[[string,fret]],mark,action,effect});
const twice=(first,second)=>[first,second,first,second];
const pick=(s,f)=>beat(s,f,'↓','下拨');
const chord={positions:[[3,5],[2,5],[1,5]],mark:'↓',action:'从 3 弦扫到 1 弦',effect:'strum'};
const up={...chord,mark:'↑',action:'从 1 弦扫回 3 弦',positions:[...chord.positions].reverse()};

export const groups=['连奏','拨弦','表情','制音','特殊奏法'];
export const techniques=[
  {group:0,name:'击弦',english:'Hammer-on',mark:'H',
    move:'食指按住 3 弦 5 品，拨响一次。无名指直接敲到 7 品，右手不再拨。',
    fix:'第二音太轻？让指尖快速落在第 7 品品丝旁，落下后按稳。',
    beats:twice(pick(3,5),beat(3,7,'H','无名指击到 7 品','H'))},
  {group:0,name:'勾弦',english:'Pull-off',mark:'P',
    move:'先用食指按住 5 品、无名指按住 7 品。拨响后，无名指向细弦方向轻勾离弦，留下食指。',
    fix:'听不到低音？试着让离开的手指轻拨一下弦，别直直抬起。',
    beats:twice(pick(3,7),beat(3,5,'P','轻勾，食指留在 5 品','P'))},
  {group:0,name:'滑音',english:'Slide',mark:'/',
    move:'食指按住 5 品，拨响后保持压力，沿同一根弦滑到 7 品。再回到 5 品重来。',
    fix:'中间断音？滑动时别松开琴弦，眼睛提前看向目标品。',
    beats:twice(pick(3,5),beat(3,7,'/','食指滑到 7 品','/'))},
  {group:1,name:'下拨',english:'Downpicking',mark:'↓',
    move:'食指按住 6 弦 5 品，每拍向地面拨一次。回程绕开琴弦。',
    fix:'如果回程也响了，稍微收浅拨片尖端入弦的深度。',compare:'听每拍的重音。拨弦方向主要看箭头。',
    beats:twice(pick(6,5),beat(6,5,'↓','轻一点下拨','light'))},
  {group:1,name:'交替拨弦',english:'Alternate picking',mark:'↓ ↑',
    move:'手腕小幅往返，数字拍依次下、上、下、上，每次只碰 5 弦。',
    fix:'上拨卡住时少露一点拨片尖，保持两次拨弦的音量接近。',compare:'示范突出轻重变化，方向看箭头。',
    beats:twice(pick(5,5),beat(5,5,'↑','上拨','up'))},
  {group:1,name:'扫弦',english:'Strumming',mark:'↓↑',
    move:'用食指横按最细三根弦的 5 品。下扫从 3 弦开始，上扫从 1 弦返回。',
    fix:'听不到某根弦？先把三根弦逐一拨清楚，再连成一个动作。',
    beats:twice(chord,up)},
  {group:1,name:'混合拨弦',english:'Hybrid picking',mark:'↓ m',
    move:'拨片下拨 4 弦 7 品，右手中指向掌心勾响 2 弦 5 品。两手指各管一根弦。',
    fix:'中指弹得太响时，减小勾弦幅度，听两音是否均衡。',
    beats:twice(pick(4,7),beat(2,5,'m','右手中指勾响','finger'))},
  {group:2,name:'推弦',english:'Bend',mark:'B',
    move:'先听 9 品的目标音。无名指按 7 品，中指在后面帮忙，拨响后转动手腕向粗弦侧推高一个全音。',
    fix:'推不准时，先把目标音哼出来再推。推完先止音，再回原位。',
    beats:twice(beat(3,9,'↓','先听目标音'),beat(3,7,'B','推到 9 品的音高','B'))},
  {group:2,name:'释放',english:'Bend release',mark:'R',
    move:'在 7 品预先推高一个全音，保持住再拨响，慢慢放回原来的音高。',
    fix:'回落突然断掉时，检查放回过程中指尖有没有松开。',
    beats:twice(beat(3,9,'↓','先听起始音'),beat(3,7,'R','预推后拨响，放回','R'))},
  {group:2,name:'揉弦',english:'Vibrato',mark:'~',
    move:'先弹一个平稳的长音，再让手腕小幅、均匀地推回琴弦，听音高轻轻起伏。',
    fix:'每次都要回到原来的音高。先慢慢揉匀，再加快。',
    beats:twice(pick(3,7),beat(3,7,'~','轻推再放回','~'))},
  {group:3,name:'掌根闷音',english:'Palm muting',mark:'PM',
    move:'右手掌侧轻贴琴桥旁的 6 弦，保持接触并下拨，听短促、有音高的声音。',
    fix:'如果只剩敲击声，把掌侧往琴桥方向移一点。',
    beats:twice(pick(6,5),beat(6,5,'PM','掌侧贴弦下拨','PM'))},
  {group:3,name:'左手制音',english:'Fret-hand muting',mark:'×',
    move:'先按实拨响。下一拍松开按弦压力，几根手指仍轻贴弦，再拨出短促的哑音。',
    fix:'如果听见清亮的泛音，换成多根手指轻触，避开单一触点。',
    beats:twice(pick(5,5),beat(5,5,'×','松压贴弦，再拨','dead'))},
  {group:3,name:'右手制音',english:'Picking-hand muting',mark:'休',
    move:'下拨后让声音响半拍，在「和」上用右手掌侧轻触琴弦，让后半拍安静。',
    fix:'如果刚拨就没声音，先把手掌抬开，数到「和」再落下。',
    beats:twice(beat(6,5,'↓ 休','下拨，半拍后止音','cut'),beat(6,5,'↓ 休','下拨，半拍后止音','cut'))},
  {group:4,name:'自然泛音',english:'Natural harmonic',mark:'NH',
    move:'左手指尖轻触 3 弦第 12 品金属品丝正上方，拨响后马上移开指尖，听空弦高八度的音。',
    fix:'声音发闷？确认没有按到底，轻触的位置要对准金属丝。',
    beats:twice(beat(3,0,'↓','先听空弦'),beat(3,12,'NH','轻触品丝，拨后松开','NH'))},
  {group:4,name:'人工泛音',english:'Artificial harmonic',mark:'AH',
    move:'左手按住 3 弦 5 品，右手食指轻触第 17 品品丝，右手无名指拨响后食指离开。',
    fix:'先找准比按弦处高 12 品的位置，左手始终按实。',
    beats:twice(pick(3,5),beat(3,5,'AH','右手轻触 17 品','AH'))},
  {group:4,name:'点弦',english:'Tapping',mark:'T',
    move:'左手食指按住 1 弦 5 品。右手中指敲响 12 品，轻勾离开，回到左手按住的音。',
    fix:'其他弦在响？用空闲手指轻贴邻弦，先把这三个动作弹干净。',
    beats:[pick(1,5),beat(1,12,'T','右手中指点弦','T'),beat(1,5,'P','右手勾离','P'),beat(1,12,'T','右手中指点弦','T')]},
  {group:4,name:'扫拨',english:'Sweep picking',mark:'↓ ↓',
    move:'顺着同一个下拨方向逐根经过 4、3、2、1 弦，每根弦只响一拍。拨片落在下一根弦上等待。',
    fix:'如果声音叠成和弦，换弦时松开上一指的压力。',compare:'对比持续发声与逐音收短，拨片方向看箭头。',
    beats:[beat(4,7,'↓','无名指','sweep'),beat(3,5,'↓','食指','sweep'),beat(2,5,'↓','食指滚向 2 弦','sweep'),beat(1,5,'↓','食指滚向 1 弦','sweep')]}
];

export function voices(lesson,index,plain=false) {
  const beat=lesson.beats[index],fx=plain?'':beat.effect;
  return beat.positions.map(([string,fret],i)=>{
    const midi=midiOn(string,fret)+(fx==='AH'?12:0);
    const note={midi,tech:fx,stroke:beat.mark,muted:fx==='PM'||fx==='dead'};
    if(['H','P','T','/','finger'].includes(fx)) note.stroke='';
    if(fx==='/') note.from=midiOn(...lesson.beats[index-1].positions[0]);
    if(['H','P','T','finger','/'].includes(fx)) note.tone='soft';
    if(fx==='dead') note.tone='dead';
    if(fx==='NH'||fx==='AH') note.tone='harmonic';
    const length=({PM:.18,dead:.1,cut:.5,sweep:.7})[fx]??.96;
    const level=({light:.58,up:.6,finger:.62,H:.65,P:.65})[fx]??.84;
    return {note,length,level:level/Math.sqrt(beat.positions.length),delay:fx==='strum'?i*.035:0};
  });
}
