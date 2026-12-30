import { riffs, compileRiff, drumsFor, riffEvent, strokeFor } from './riffs.mjs';
import { nextAttack, advancePhrase } from './phrases.mjs';
import { followMeasures } from './tab-view.mjs';
import { basicName, midiOn } from './music.mjs';
import { fretColumns, hardware } from './neck.mjs';
import { drillClock, strumAt, silence } from './audio.mjs';
import { playDrums } from './jam-audio.mjs';
import { passagePlayer } from './passage-player.mjs';

const $=s=>document.querySelector(s);
const key=n=>n.string+'-'+n.fret;
const spot=n=>n.string+' 弦 '+(n.fret?n.fret+' 品':'空弦');
const shape=s=>s.notes.length===1?spot(s.notes[0]):
  s.notes[0].string+'–'+s.notes.at(-1).string+' 弦 · '+s.notes.map(n=>n.fret).join(' ');
const action=s=>s.rest?'止音':!s.attack?'延音':(s.muted?'掌根闷音 · ':'')+
  (s.stroke==='↓'?'下':'上')+(s.notes.length>1?'扫':'拨');
const press=(group,index)=>[...group.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
const bind=(group,fn)=>[...group.children].forEach((b,i)=>b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true') fn(i);});

export function initRiffs() {
  const levels=$('#riffLevels'),pieces=$('#riffPieces'),loop=$('#riffLoop'),mode=$('#riffMode');
  const open=$('#riffOpen'),neck=$('#riffNeck'),tabs=$('#riffTab'),play=$('#riffPlay');
  const tempo=$('#riffTempo'),ramp=$('#riffRamp'),cap=$('#riffCap'),drive=$('#riffDrive'),drums=$('#riffDrums');
  const opts={bpm:60,cap:90,start:0,end:16,mode:'follow',drums:true,ramp:false};
  const fresh=()=>({index:opts.start,count:0,round:1});
  let state=fresh(),points=[];
  const reveal=followMeasures($('#riffWindow'),()=>state.index);

  function setRange(i) {
    opts.start=i===2?8:0;
    opts.end=i===1?8:16;
    press(loop,i);
    [...tabs.children].forEach((m,j)=>m.classList.toggle('excluded',i!==0 && j+1!==i));
  }

  function drawBoard() {
    const frets=[1,2,3,4,5];
    $('#riffBoard').style.setProperty('--columns',fretColumns(frets));
    $('#riffFrets').innerHTML=frets.map(f=>`<span>${f}</span>`).join('');
    open.innerHTML=Array.from({length:6},(_,i)=>
      `<div>${i+1}<span>${basicName(midiOn(i+1,0))}</span></div>`).join('')+'<small>空弦</small>';
    neck.innerHTML=hardware(frets);
    const notes=new Map(opts.bar.flatMap(s=>s.notes.map(n=>[key(n),n])));
    points=[...notes].map(([id,n])=>{
      const b=document.createElement('button');
      b.innerHTML='<span>'+basicName(n.midi)+'</span>';
      b.title=spot(n)+' · '+basicName(n.midi);
      b.setAttribute('aria-label',b.title);
      if (n.fret) {
        b.style.gridArea=n.string+' / '+n.fret;
        neck.append(b);
      } else open.children[n.string-1].lastElementChild.replaceWith(b);
      b.onclick=()=>{
        const hits=opts.bar.filter(s=>s.attack && s.notes.some(p=>key(p)===id));
        const matching=hits.filter(s=>s.index>=opts.start && s.index<opts.end);
        seek((matching.find(s=>s.index>=state.index) || matching[0] || hits[0]).index);
      };
      return {id,b};
    });
  }

  function drawTab() {
    tabs.replaceChildren();
    for (let m=0;m<2;m++) {
      const measure=document.createElement('div');
      measure.className='tab-bar';
      measure.setAttribute('role','group');
      measure.setAttribute('aria-label','第 '+(m+1)+' 小节');
      opts.bar.slice(m*8,m*8+8).forEach((s,i)=>{
        const b=document.createElement('button'),index=m*8+i;
        const marks=s.rest?'<i style="--lane:6">休</i>':s.notes.map(n=>
          `<i style="--lane:${n.string}">${s.attack?n.fret:'–'}</i>`).join('');
        const stroke=s.attack?s.muted?'PM':s.stroke:s.rest?'休':'延';
        const parts=drumsFor(index,s);
        b.className=s.attack?'attack':s.rest?'rest':'hold';
        b.innerHTML=`<b>${i%2?'&':1+i/2}</b><span>${marks}</span><small>${stroke}</small><em class="${parts.at(-1)}"></em>`;
        b.title=s.rest?'休止':s.label+' · '+shape(s)+' · '+action(s);
        b.setAttribute('aria-label',`第 ${m+1} 小节第 ${i+1} 格 · ${b.title}`);
        b.onclick=()=>seek(s.index??index);
        b.style.setProperty('--beats', s.attack?s.length:1);
        measure.append(b);
      });
      tabs.append(measure);
    }
  }

  function paint() {
    const {index,count,round}=state,s=opts.bar[index];
    const next=opts.bar[nextAttack(index,1,opts)];
    for (const {id,b} of points) {
      const current=s.notes.some(n=>key(n)===id);
      b.className=current?'now':next.notes.some(n=>key(n)===id)?'soon':'';
    }
    [...open.querySelectorAll('div')].forEach((row,i)=>row.classList.toggle('active',s.notes.some(n=>n.string===i+1)));
    tabs.querySelectorAll('button').forEach((b,i)=>{
      b.classList.toggle('now',!count && i===index);
      b.classList.toggle('sounding',!count && i===s.index);
    });
    const live=riffEvent(state,player.auditioning?{...opts,mode:'follow'}:opts);
    const symbol=count?5-count:s.rest?'休':s.label;
    const title=count?'预备拍':s.rest?'止音':shape(s);
    const detail=count?(opts.mode==='trade' && live.demo?'数完先听示范':'数完四拍再弹'):s.rest?'碰弦让声音停下':s.attack?action(s):'延音 · 不再拨弦';
    $('#riffCue').innerHTML=`<b>${symbol}</b><div>${title}<small>${detail}</small></div>`;
    const after=count && !s.rest?s:next;
    const hint=after.muted?'PM ↓':after.notes.length===1?spot(after.notes[0]):action(after);
    $('#riffNext').textContent=(count?'准备':'下一次')+'　'+after.label+' · '+hint;
    const turn=player.auditioning?'试听':opts.mode==='trade'?(live.demo?'听示范':'轮到你'):'第 '+round+' 轮';
    $('#riffRound').textContent=turn+(opts.ramp?' · '+live.tempo+' BPM':'');
    $('#riffRound').classList.toggle('your-turn',!live.demo);
    $('#riffs').classList.toggle('trading',opts.mode==='trade' && !live.demo);
    reveal();
  }

  const player=passagePlayer({
    play,paint,count:$('#riffCount'),warning:$('#riffWarning'),label:' Riff',
    read:()=>state,write:s=>{state=s;},first:fresh,begin:()=>opts.mode==='trade'?fresh():state,
    event:(cursor,once)=>{
      const e=riffEvent(cursor,once?{...opts,mode:'follow'}:opts);
      const slot=opts.bar[cursor.index];
      const hold=!cursor.count && !slot.attack && !slot.rest;
      return {...e,hold,next:advancePhrase(cursor,opts),accompany:at=>{
        if (e.drums.length) playDrums(e.drums,at,cursor.index%2);
        if (e.guitar) strumAt(at,e.guitar,drive.checked);
      }};
    }
  });
  const {pause,toggle,resetButton}=player;
  function reset() {
    pause();
    silence();
    state=fresh();
    $('#riffWarning').hidden=true;
    paint();
    resetButton();
  }
  function seek(index) {
    pause();
    silence();
    if (index<opts.start || index>=opts.end) setRange(index<8?1:2);
    state={...fresh(),index};
    paint();
    resetButton();
    const s=opts.bar[index];
    if (!s.attack) return;
    const clock=drillClock();
    if (clock) strumAt(clock.now()+.03,strokeFor(s,30/opts.bpm),drive.checked);
  }
  function step(dir) { seek(nextAttack(state.index,dir,opts)); }
  function choose(level,piece) {
    pause();
    const song=riffs[level].pieces[piece];
    opts.bar=compileRiff(song);
    press(pieces,piece);
    $('#riffTip').textContent=song.tip;
    $('#riffLegend').textContent='0 空弦　↓ 下拨　↑ 上拨　– 延音'+(level===4?'　PM 闷音下拨':'');
    drawBoard();
    drawTab();
    setRange(0);
    reset();
  }
  function speed(value) {
    opts.bpm=Math.min(160,Math.max(30,Math.round(value)||60));
    tempo.value=opts.bpm;
    cap.min=Math.min(160,opts.bpm+5);
    opts.cap=Math.min(160,Math.max(Number(cap.min),Math.round(Number(cap.value))||90));
    cap.value=opts.cap;
    ramp.disabled=opts.bpm===160;
    if (ramp.disabled) ramp.checked=false;
    opts.ramp=ramp.checked;
    $('#riffLimit').hidden=!opts.ramp;
    paint();
  }
  levels.innerHTML=riffs.map((l,i)=>`<button><b>Lv.${i+1}</b>${l.name}</button>`).join('');
  function chooseLevel(i) {
    press(levels,i);
    pieces.innerHTML=riffs[i].pieces.map(p=>`<button>${p.name}</button>`).join('');
    bind(pieces,j=>choose(i,j));
    choose(i,0);
  }
  bind(levels,chooseLevel);
  bind(loop,i=>{setRange(i);reset();});
  bind(mode,i=>{opts.mode=['follow','trade','solo'][i];press(mode,i);reset();});
  press(mode,0);
  drums.onchange=()=>{
    opts.drums=drums.checked;
    tabs.classList.toggle('no-drums',!opts.drums);
  };
  $('#riffSlower').onclick=()=>speed(opts.bpm-5);
  $('#riffFaster').onclick=()=>speed(opts.bpm+5);
  $('#riffReset').onclick=reset;
  $('#riffBack').onclick=()=>step(-1);
  $('#riffStep').onclick=()=>step(1);
  tempo.onchange=ramp.onchange=cap.onchange=()=>speed(Number(tempo.value));
  play.onclick=toggle;
  chooseLevel(0);
  return {toggle,pause,step,reveal};
}
