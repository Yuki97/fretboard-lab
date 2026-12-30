import {exercise,echoNotes,heardLabel,matchSequence} from './echo.mjs';
import {drillClock,silence} from './audio.mjs';

const el=id=>document.getElementById('echo'+id);
const pressed=(group,index)=>[...group.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
const spot=n=>n.string+' 弦 '+n.fret+' 品';
export function initEcho(){
  const choices=el('Choices'),slots=el('Slots'),mode=document.getElementById('earMode');
  let length=1,notes=[],round,timer,interrupted=false,playing=false,connected=false,muteUntil=0;
  const message=(text,kind='')=>{
    el('Message').textContent=text;
    el('Message').className=kind;
  };
  function paint(){
    slots.innerHTML=Array.from({length},(_,i)=>{
      const known=round && i<round.index;
      return `<span class="${known?'known':round?.index===i?'current':''}">${known?notes[i].label:'?'}</span>`;
    }).join('');
    el('Start').querySelector('span').textContent=round?'换一题':'出题';
    el('Replay').disabled=!round || playing;
    el('Hint').disabled=!round || playing || interrupted || round.done;
    for(const b of choices.children) b.disabled=playing || interrupted;
  }
  function pause(){
    clearTimeout(timer);
    interrupted=!!round && !round.done && (interrupted || playing);
    playing=false;
    silence();
    muteUntil=0;
    if(interrupted) message('点「重听」继续，或换一题。');
    paint();
  }
  function preview(sequence){
    silence();
    const clock=drillClock();
    if(!clock) return;
    const start=clock.now()+.02;
    sequence.forEach((n,i)=>clock.schedule(start+i*.67,n,0,.56));
    muteUntil=performance.now()+sequence.length*670+120;
  }
  function replay(){
    clearTimeout(timer);
    interrupted=false;
    playing=true;
    paint();
    message('先听，等声音结束再回答。');
    preview(notes);
    timer=setTimeout(()=>{
      playing=false;
      paint();
      message(round.done?'再听一遍，留意音高的变化。':'轮到你了，找第 '+(round.index+1)+' 个音。');
    },Math.max(0,muteUntil-performance.now()));
  }
  function feedback(result,midi){
    if(!result) return;
    paint();
    if(result.delta) message('听到 '+heardLabel(midi)+'，试试更'+(result.delta>0?'低':'高')+'的音。','miss');
    else if(result.done) message('对了！'+notes.map(spot).join(' · '),'ok');
    else message('✓ '+heardLabel(midi)+'，继续第 '+(round.index+1)+' 个音。','ok');
  }
  choices.innerHTML=echoNotes.map(n=>`<button><b>${n.label}</b><span>${spot(n)}</span></button>`).join('');
  [...choices.children].forEach((b,i)=>b.onclick=()=>{
    const n=echoNotes[i];
    if(!connected || !round || round.done) preview([n]);
    if(round && !round.done) feedback(round.answer(n.midi),n.midi);
    else message(n.label+' · '+spot(n));
  });
  function reset(){
    round=null;
    pause();
    message('先点下面的音试听，准备好就出题。');
  }
  [...mode.children].forEach((b,i)=>b.onclick=()=>{
    if(b.getAttribute('aria-pressed')==='true') return;
    pressed(mode,i);
    pause();
    document.getElementById('leave').click();
    document.getElementById('earChords').hidden=!i;
    el('Room').hidden=!!i;
  });
  [...el('Length').children].forEach((b,i)=>b.onclick=()=>{
    if(length===i+1) return;
    length=i+1;
    pressed(el('Length'),i);
    reset();
  });
  el('Start').onclick=()=>{
    notes=exercise(length,notes[0]);
    round=matchSequence(notes);
    replay();
  };
  el('Replay').onclick=replay;
  el('Hint').onclick=()=>{
    const target=notes[round.index];
    message('第 '+(round.index+1)+' 个音在 '+spot(target)+'。');
  };
  function setConnected(value){
    connected=value;
    el('Source').textContent=value?'可用吉他或点按回答':'点音符试听或回答';
  }
  function listen(midi,now){
    if(!connected || el('Room').hidden || !round || round.done) return;
    const blocked=interrupted || playing || now<muteUntil || !!document.querySelector('dialog[open],#lvSettings:popover-open');
    feedback(round.listen(midi,now,blocked),midi);
  }
  reset();
  setConnected(false);
  return {pause,listen,setConnected};
}
