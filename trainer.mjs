import { drillJudge, library, drills, sequence, pulse, advance, startAt, nearestStep } from './drills.mjs';
import { fretColumns, hardware } from './neck.mjs';
import { silence, sound } from './audio.mjs';
import { startTransport } from './transport.mjs';
import { basicName, pitchName } from './music.mjs';
import { icon } from './icons.mjs';

const $=s=>document.querySelector(s);
const fingerNames=['空弦','食指','中指','无名指','小指'];
const tuning=['E','B','G','D','A','E'];
const arrow=n=>n.down?'↓':'↑';
const pick=n=>n.down?'下拨':'上拨';
const position=n=>n.string+' 弦'+(n.finger?' '+n.fret+' 品':'空弦');
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const speed=$('#drillBpm'), cap=$('#cap'), ramp=$('#ramp');
const strings=$('#drillStrings'), frets=$('#drillFrets');
const board=$('#drillBoard'), metre=$('#metre'), play=$('#drillPlay');

// Small contour diagrams let the learner compare patterns before playing.
function contour(values) {
  const coords=values.map((v,i)=>[6+i*44/(values.length-1),31-v*6]);
  return `<svg viewBox="0 0 56 36" aria-hidden="true">
    <path d="M2 7H54M2 13H54M2 19H54M2 25H54" stroke="currentColor" opacity=".19"/>
    <polyline points="${coords.join(' ')}" fill="none" stroke="currentColor" stroke-width="2"/>
    ${coords.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2" fill="currentColor"/>`).join('')}
  </svg>`;
}
function card(drill) {
  const {id,digits,offsets,title}=drill;
  const values=digits ? [...digits] : offsets ? offsets.map(i=>1+i) :
    {relay:[1,2,3,4],zigzag:[1,2,3,4,4,3,2,1],pairs:[1,4,1,3]}[id];
  const detail=drill.detail || (digits?[...digits].join('  '):'↓  ↑  ↓  ↑');
  return `<button data-drill="${id}">${contour(values)}<span>${title}<small>${detail}</small></span></button>`;
}

export function initTrainer() {
  const compact=matchMedia('(max-width:650px)');
  let hand='left', drill, notes, opts, state, points, stop, resume;
  let bpm=50, finished=false;
  const mode=$('#drillMode'),feedback=$('#drillFeedback');
  const pitch=m=>pitchName(m,basicName(m));
  let connected=false,waitMode=false,listening=false,judge=drillJudge(),result=null;
  const waiting=()=>waitMode && hand!=='right';
  const selected={left:'forward',right:'single',both:'relay'};
  const stringChoice={left:6,right:6};
  let fretChoice='5';
  const running=()=>listening || stop!==undefined;
  const current=()=>notes[state.index];
  const following=()=>notes[(state.index+1)%notes.length];
  const lastNote=()=>!state.count && state.round===opts.limit && (state.index+1)%notes.length===state.start;

  function chooseHand(next) {
    pause();
    hand=next;
    for (const b of document.querySelectorAll('[data-hand]')) b.setAttribute('aria-pressed',b.dataset.hand===hand);
    $('#drillList').innerHTML=library[hand].map(card).join('');
    chooseDrill(selected[hand]);
  }

  function chooseDrill(id) {
    drill=drills.find(d=>d.id===id);
    for (const b of $('#drillList').children) b.setAttribute('aria-pressed',b.dataset.drill===id);
    selected[hand]=id;
    const last=stringChoice[hand];
    strings.replaceChildren();
    if (hand==='right') {
      const gap=Math.max(...drill.offsets);
      for (let s=6;s>gap;s--) strings.add(new Option(gap?s+' 弦 ⇄ '+(s-gap)+' 弦':s+' 弦空弦',s));
      if (last>gap) strings.value=last;
    } else if (hand==='left') {
      strings.add(new Option('6 弦 → 1 弦',0));
      for (let s=6;s>0;s--) strings.add(new Option('只练 '+s+' 弦',s));
      strings.value=last;
    } else strings.add(new Option('6 弦 → 1 弦',0));
    strings.disabled=hand==='both';
    frets.parentElement.hidden=hand==='right';
    frets.disabled=id==='pairs';
    frets.value=id==='pairs'?'5':fretChoice;
    $('#drillOpen').hidden=hand!=='right';
    $('#drillDigits').hidden=hand==='right';
    reset();
  }

  function layout() {
    if (!notes) return;
    const open=hand==='right', start=Number(frets.value);
    const first=open?1:compact.matches?start:Math.max(1,start-2);
    const positions=range(first,first+(compact.matches?3:7));
    board.style.setProperty('--columns',fretColumns(positions));
    board.classList.toggle('open',open);
    $('#drillNumbers').hidden=open;
    $('#drillNumbers').innerHTML=positions.map(f=>`<span>${f}</span>`).join('');
    $('#drillTuning').innerHTML=tuning.map((t,i)=>`<div><span>${i+1}</span><b>${t}</b></div>`).join('');
    const neck=$('#drillNeck');
    neck.classList.toggle('nut',first===1);
    neck.innerHTML=hardware(positions,f=>open || (f>=start && f<start+4));
    points=new Map();
    notes.forEach(n=>{
      const key=n.string+'-'+n.fret;
      if (points.has(key)) return;
      const b=document.createElement('button');
      b.style.gridRow=n.string;
      b.style.gridColumn=open?'1/-1':n.fret-first+1;
      b.innerHTML='<span>'+(open?'空弦':n.finger)+'</span>';
      b.setAttribute('aria-label',position(n)+(open?'':' '+fingerNames[n.finger]));
      b.onclick=()=>seek(nearestStep(notes,state.index,n));
      neck.append(b);
      points.set(key,b);
    });
    paint();
  }

  function showFeedback(){
    const target=pitch(current().midi);
    const wrong=listening && result?.error;
    let title='目标 '+target, detail='点播放，弹对再前进';
    if(finished){
      title='全部弹对';
      detail='共 '+(notes.length*opts.limit)+' 个音';
    } else if(!connected){
      detail='点下方插头连接吉他';
    } else if(wrong){
      const distance=Math.abs(wrong);
      const amount=distance===12?'一个八度':distance+' 个半音';
      title='听到 '+pitch(result.heard)+' · '+(wrong>0?'高':'低')+amount;
      detail='目标 '+target+' · 再试一次';
    } else if(listening){
      title='请弹 '+target;
      detail=result?'✓ '+pitch(result.heard)+' 正确':'按自己的速度弹';
    } else if(resume) detail='已暂停 · 点播放继续';
    feedback.classList.toggle('miss',!!wrong);
    feedback.querySelector('strong').textContent=title;
    feedback.querySelector('small').textContent=detail;
  }

  function listen(midi,now){
    if(!waiting()) return;
    const heard=judge(midi,now,state,notes,opts);
    if(!listening || !heard || $('dialog[open]') || $('#lvSettings').matches(':popover-open')) return;
    result=heard;
    if(heard.error) return showFeedback();
    if(!heard.next) return finish();
    state=heard.next;
    paint();
  }

  function setConnected(value){
    connected=value;
    if(!value) {
      judge=drillJudge();
      if(listening) pause();
    }
    if(waiting()){paint();transport();}
  }

  function paint() {
    const n=current(), next=following(), info=pulse(state,opts);
    const active=n.string+'-'+n.fret, upcoming=next.string+'-'+next.fret;
    const progress=(state.index-state.start+notes.length)%notes.length+1;
    const last=lastNote();
    if(waiting()) showFeedback();
    const showNext=!last && !state.count && !finished;
    $('.drill-key').hidden=!!state.count || finished;
    $('.drill-key span+span').hidden=!showNext || active===upcoming;
    board.classList.toggle('preparing',!!state.count);
    board.classList.toggle('complete',finished);
    for (const [key,b] of points) {
      const row=Number(b.style.gridRowStart)===n.string;
      b.className=key===active?(state.count?'ready':'now'):showNext && key===upcoming?'upcoming':row?'row':'';
      if (hand==='right') {
        const stroke=key===active?n:next;
        b.firstChild.textContent=key===active || showNext?arrow(stroke)+' '+pick(stroke):'空弦';
      }
    }
    for (const [i,row] of [...$('#drillTuning').children].entries()) row.classList.toggle('hot',i+1===n.string);
    for (const [i,item] of [...$('#drillDigits').children].entries()) {
      item.className=state.count||finished?'':i+1===n.finger?'now':showNext && i+1===next.finger?'upcoming':'';
    }
    let status='第 '+state.round+' 轮 · '+progress+'/'+notes.length+' 音';
    if(finished) status='已完成 '+opts.limit+' 轮';
    else if(state.count) status='预备 '+info.beat+' / 4 拍';
    else if(!running() && !resume) status=state.start?'从第 '+(state.start+1)+' 音起':'每轮 '+notes.length+' 音';
    $('#drillRound').textContent=status;
    const now=$('#drillNow'), later=$('#drillNext');
    if(finished) {
      now.innerHTML='<b>✓</b><div>练完 '+opts.limit+' 轮<small>每个音都清楚吗？</small></div>';
      later.innerHTML='<small>再练一组</small><strong>按播放重新开始</strong>';
    } else {
      now.innerHTML=state.count?
        `<b>${info.beat}</b><div>预备拍<small>数完 4 拍再弹</small></div>`:
        `<b>${arrow(n)}</b><div>${fingerNames[n.finger]} · ${pick(n)}<small>${position(n)}</small></div>`;
      const after=state.count?n:next;
      const cue=state.count?'准备':n.string===next.string?'下一音':'换弦';
      later.innerHTML=last?'<small>最后一音</small><strong>弹完停下</strong>':
        `<small>${cue} · ${position(after)}</small><strong>${fingerNames[after.finger]}　${arrow(after)} ${pick(after)}</strong>`;
    }
    for (const [i,b] of [...metre.children].entries()) {
      b.classList.toggle('on',!finished && i===info.beat-1);
      b.querySelectorAll('i').forEach((s,j)=>s.classList.toggle('lit',!finished && i===info.beat-1 && (state.count || state.tick%opts.division===j)));
    }
    if (document.activeElement!==speed) speed.value=info.tempo;
  }

  function transport() {
    const label=waiting() && !connected?'连接吉他':running()?'暂停训练':finished?'再练一组':resume?'继续训练':'开始训练';
    play.innerHTML=icon(waiting() && !connected?'plug':running()?'pause':'play');
    play.setAttribute('aria-label',label);
    play.title=label+'（空格）';
  }

  function pause() {
    if (!running()) return;
    if(listening){
      listening=false;
      resume=state;
      result=null;
      paint();
      transport();
      return;
    }
    stop();
    if (lastNote()) return finish();
    stop=undefined;
    if (state.count) state={...state,count:0};
    paint();
    transport();
  }

  function reset() {
    pause();
    silence();
    listening=false;
    result=null;
    judge=drillJudge();
    mode.hidden=hand==='right';
    const live=waiting();
    [...mode.children].forEach((b,i)=>b.setAttribute('aria-pressed',live===(i===1)));
    $('#drills').classList.toggle('wait-mode',live);
    metre.hidden=live;
    feedback.hidden=!live;
    $('#drillTip').textContent=live?'标准调弦 · 只判断音高。橙色是当前音，青色是下一音。'+drill.tip:drill.tip;
    resume=null;
    speed.value=bpm;
    $('#rampGoal').hidden=!ramp.checked;
    const division=Number($('#division').value);
    notes=sequence(drill.id,Number(frets.value),Number(strings.value));
    opts={division,length:notes.length,limit:Number($('#drillLimit').value),bpm,ramp:ramp.checked,cap:Number(cap.value)};
    state=startAt();
    finished=false;
    $('#drillWarning').hidden=true;
    metre.innerHTML=range(1,4).map(i=>`<div><span>${i}</span>${'<i></i>'.repeat(division)}</div>`).join('');
    transport();
    layout();
  }

  function seek(index) {
    pause();
    resume=null;
    finished=false;
    result=null;
    state=startAt(index);
    opts.rampFrom=1;
    transport();
    paint();
    if(!waiting()) sound([current().midi]);
  }
  const step=dir=>seek((state.index+dir+notes.length)%notes.length);

  function finish() {
    listening=false;
    stop=undefined;
    finished=true;
    resume=null;
    paint();
    transport();
  }

  function toggle() {
    if (running()) return pause();
    if(waiting() && !connected){
      $('#guitarConfig').click();
      return;
    }
    $('#drillWarning').hidden=true;
    if(finished) {
      state=startAt(state.start);
      finished=false;
      opts.rampFrom=1;
    }
    if(waiting()){
      silence();
      listening=true;
      result=null;
      resume=null;
      paint();
      transport();
      return;
    }
    const initial=resume || {...state,count:$('#countIn').checked?4:0};
    resume=null;
    stop=startTransport(initial,cursor=>{
      const p=pulse(cursor,opts);
      const beat=p.click && $('#drillClick').checked?p.beat:0;
      const note=p.play && $('#drillNotes').checked?notes[cursor.index]:null;
      return {beat,note,seconds:p.seconds,next:advance(cursor,opts)};
    },(cursor,next,progress,changed)=>{
      if (!changed) return;
      state=cursor;
      resume=state.count?null:next;
      paint();
    },()=>{
      resume=null;
      pause();
      $('#drillWarning').hidden=false;
    },finish);
    if(!running()) $('#drillWarning').hidden=false;
    transport();
  }

  function setSpeed(value) {
    bpm=Math.max(30,Math.min(180,Math.round(value)||50));
    const goal=Number(cap.value)||80;
    cap.replaceChildren();
    for (let i=bpm+5;i<180;i+=5) cap.add(new Option(i+' BPM',i));
    cap.add(new Option('180 BPM',180));
    cap.value=[...cap.options].find(o=>Number(o.value)>=Math.max(goal,bpm+5))?.value || '180';
    ramp.disabled=bpm===180;
    if (ramp.disabled) ramp.checked=false;
    speed.value=bpm;
    updateTempo();
  }
  function updateTempo() {
    $('#rampGoal').hidden=!ramp.checked;
    if(!opts) return;
    Object.assign(opts,{bpm,cap:Number(cap.value),ramp:ramp.checked,rampFrom:state.round});
    paint();
  }
  for(const f of range(1,9)) frets.add(new Option(f+'–'+(f+3)+' 品',f));
  frets.value='5';
  speed.onchange=()=>setSpeed(Number(speed.value));
  $('#drillSlower').onclick=()=>setSpeed(Number(speed.value)-5);
  $('#drillFaster').onclick=()=>setSpeed(Number(speed.value)+5);
  $('#hands').onclick=e=>{
    const b=e.target.closest('[data-hand]');
    if (b && b.dataset.hand!==hand) chooseHand(b.dataset.hand);
  };
  $('#drillList').onclick=e=>{
    const b=e.target.closest('[data-drill]');
    if (b && b.dataset.drill!==drill.id) chooseDrill(b.dataset.drill);
  };
  strings.onchange=()=>{stringChoice[hand]=Number(strings.value); reset();};
  frets.onchange=()=>{fretChoice=frets.value; reset();};
  for (const el of [$('#division'),$('#drillLimit')]) el.onchange=reset;
  for (const el of [cap,ramp]) el.onchange=updateTempo;
  [...mode.children].forEach((b,i)=>b.onclick=()=>{
    if(waitMode===(i===1)) return;
    pause();
    waitMode=i===1;
    reset();
  });
  play.onclick=toggle;
  $('#drillPrev').onclick=()=>step(-1);
  $('#drillStep').onclick=()=>step(1);
  $('#drillReset').onclick=reset;
  compact.addEventListener('change',layout);
  setSpeed(bpm);
  chooseHand('left');
  return {pause,toggle,step,setConnected,listen};
}
