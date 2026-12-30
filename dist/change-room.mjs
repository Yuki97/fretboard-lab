import { lessons, movements, patterns, fingerNames, stringsFor, event, advance } from './changes.mjs';
import { chordDiagram } from './chord-diagram.mjs';
import { strumAt, sound, silence } from './audio.mjs';
import { passagePlayer } from './passage-player.mjs';

const $=s=>document.querySelector(s);
const pressed=(group,i)=>[...group.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
const fresh=index=>({index,tick:0,round:1,count:0});
const position=n=>n.string+' 弦 '+n.fret+' 品';

function drawPair(current,next) {
  const moves=movements(current,next);
  const keep=new Set(moves.filter(m=>m.keep).map(m=>m.finger));
  for(const [id,chord] of [['current',current],['next',next]]) {
    const button=$('#'+id+'Grip');
    button.querySelector('b').textContent=chord.name;
    button.title='试听 '+chord.name;
    $('#'+id+'Chart').innerHTML=chordDiagram(chord,chord.name,keep);
  }
  $('#fingerMoves').innerHTML=moves.map(({finger,from,to,keep})=>{
    const action=keep?'保留':!from?'按下':!to?'抬起':'移到';
    return `<div class="${keep?'held':''}"><b>${finger}</b><strong>${fingerNames[finger]}</strong>
      <span>${action} ${position(to||from)}</span></div>`;
  }).join('');
}

export function initChanges() {
  const levels=$('#changeLevels'),rhythms=$('#changePattern'),sequence=$('#changeSequence');
  const beats=$('#changeBeats'),play=$('#changePlay'),tempo=$('#changeTempo');
  const ramp=$('#changeRamp'),cap=$('#changeMax');
  const opts={bpm:60,cap:90,ramp:false};
  let cursor=fresh(0),shown;
  function paint() {
    const {index,tick,count,round}=cursor;
    const current=opts.sequence[index];
    if (shown!==index) {
      shown=index;
      drawPair(current,opts.sequence[(index+1)%opts.sequence.length]);
      pressed(sequence,index);
    }
    const {stroke,tempo:live}=event(cursor,opts);
    const action={'↓':'下扫','↑':'上扫',PM:'闷音下扫','':'延音'}[stroke];
    const strings=stringsFor(current).filter(n=>n.fret>=0);
    const sweep=stroke?' '+(stroke==='↑'?strings.at(-1):strings[0]).string+' 弦起':'';
    const cue=tick>=6 && !stroke?'准备换 '+opts.sequence[(index+1)%opts.sequence.length].name:
      current.name+' · '+action+sweep;
    $('#changeCue').textContent=count?'预备 '+(5-count)+' / 4':cue;
    $('#changeRound').textContent=player.auditioning?'试听':'第 '+round+' 轮'+(opts.ramp?' · '+live+' BPM':'');
    [...beats.children].forEach((b,i)=>b.classList.toggle('now',count?i===2*(4-count):i===tick));
  }
  const player=passagePlayer({
    play,paint,count:$('#changeCount'),warning:$('#changeWarning'),label:'和弦训练',
    read:()=>cursor,write:s=>{cursor=s;},first:()=>fresh(0),
    event:(s,once)=>{
      const e=event(s,{...opts,click:$('#changeClick').checked,demo:once || $('#changeDemo').checked});
      const accompany=e.pitches.length?at=>strumAt(at,e):null;
      return {...e,hold:!s.count && !e.stroke,accompany,next:advance(s,opts.sequence.length)};
    }
  });
  const {pause,toggle,resetButton}=player;
  function preview(index) {
    const chord=opts.sequence[index%opts.sequence.length];
    sound(stringsFor(chord).filter(n=>n.fret>=0).map(n=>n.midi),.026,player.running);
  }
  function reset(index=0,audition=false) {
    pause();
    silence();
    cursor=fresh(index);
    $('#changeWarning').hidden=true;
    paint();
    resetButton();
    if (audition) preview(index);
  }
  function step(dir) {
    const n=opts.sequence.length;
    reset((cursor.index+dir+n)%n,true);
  }
  function rhythm(i) {
    opts.pattern=patterns[i];
    pressed(rhythms,i);
    beats.innerHTML=opts.pattern.map((stroke,j)=>`<div><small>${j%2?'&':1+j/2}</small><b>${stroke||'–'}</b></div>`).join('');
    reset();
  }
  function select(i) {
    pause();
    pressed(levels,i);
    const lesson=lessons[i];
    $('#changeTip').textContent=lesson.tip;
    opts.sequence=lesson.sequence;
    sequence.innerHTML=opts.sequence.map((c,j)=>`<button aria-label="第 ${j+1} 小节 ${c.name}"><small>${j+1}</small>${c.name}</button>`).join('');
    [...sequence.children].forEach((b,j)=>b.onclick=()=>reset(j,true));
    shown=null;
    rhythm(i===5?2:i>=3?1:0);
  }
  function speed(value) {
    opts.bpm=Math.min(150,Math.max(30,Math.round(value)||60));
    tempo.value=opts.bpm;
    cap.min=Math.min(150,opts.bpm+5);
    opts.cap=Math.min(150,Math.max(Number(cap.min),Math.round(Number(cap.value))||90));
    cap.value=opts.cap;
    ramp.disabled=opts.bpm===150;
    if(ramp.disabled) ramp.checked=false;
    opts.ramp=ramp.checked;
    $('#changeCap').hidden=!opts.ramp;
    paint();
  }
  levels.innerHTML=lessons.map((l,i)=>`<button><b>Lv.${i+1}</b>${l.name}</button>`).join('');
  [...levels.children].forEach((b,i)=>b.onclick=()=>{if(b.getAttribute("aria-pressed")!=="true") select(i);});
  [...rhythms.children].forEach((b,i)=>b.onclick=()=>{if(opts.pattern!==patterns[i]) rhythm(i);});
  $('#currentGrip').onclick=()=>preview(cursor.index);
  $('#nextGrip').onclick=()=>preview(cursor.index+1);
  $('#changeBack').onclick=()=>step(-1);
  $('#changeStep').onclick=()=>step(1);
  $('#changeReset').onclick=()=>reset();
  $('#changeSlower').onclick=()=>speed(opts.bpm-5);
  $('#changeFaster').onclick=()=>speed(opts.bpm+5);
  tempo.onchange=cap.onchange=ramp.onchange=()=>speed(Number(tempo.value));
  play.onclick=toggle;
  select(0);
  return {toggle,pause,step};
}
