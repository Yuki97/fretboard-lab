import { followMeasures } from './tab-view.mjs';
import { lessons, actions, compile, nextAttack, phraseEvent, advancePhrase } from './phrases.mjs';
import { phraseStart, phraseJudge, targetPitch } from './phrase-live.mjs';
import { icon } from './icons.mjs';
import { basicName, pitchName } from './music.mjs';
import { fretColumns, hardware } from './neck.mjs';
import { drillClock, silence } from './audio.mjs';
import { passagePlayer } from './passage-player.mjs';

const $=s=>document.querySelector(s);
const fingers=['','食指','中指','无名指','小指'];
const tuning=['E','B','G','D','A','E'];
const spot=n=>n.string+' 弦 '+n.fret+' 品';
const key=n=>n.string+'-'+n.fret;
const hit=n=>[n.stroke==='↓'?'下拨':n.stroke?'上拨':'',actions[n.tech]].filter(Boolean).join(' · ');
function instruction(n) {
  if (n.rest) return '轻触琴弦';
  if (n.attack) return hit(n);
  if (n.tech==='B') return '保持推弦到 '+basicName(n.midi+2);
  if (n.tech==='~') return '保持揉弦';
  return '延音 · 不再拨弦';
}
const pressed=(list,selected)=>list.forEach((b,i)=>b.setAttribute('aria-pressed',i===selected));

export function initPhrases() {
  const levels=$('#levels'),list=$('#pieceList'),scope=$('#phraseLoop');
  const neck=$('#phraseNeck'),tabs=$('#tablature'),view=$('#tabWindow');
  const play=$('#phPlay'),tempo=$('#phTempo'),ramp=$('#phRamp'),cap=$('#phCap');
  const narrow=matchMedia('(max-width:650px)');
  const room=$('#phrases'),tipRow=$('#phraseTip').parentElement;
  const intro=document.createElement('div');
  intro.className='ph-intro';
  tipRow.before(intro);
  intro.append(tipRow);
  intro.insertAdjacentHTML('beforeend','<div class="segment" id="phMode" role="group" aria-label="练习方式"><button aria-pressed="true">跟节拍</button><button aria-pressed="false">等我弹</button></div>');
  play.insertAdjacentHTML('afterend','<button id="phLivePlay" class="primary circle" hidden></button>');
  $('#phrases .phrase-audio').insertAdjacentHTML('afterend','<div id="phFeedback" role="status" hidden><strong></strong><small></small></div>');
  const livePlay=$('#phLivePlay'), feedback=$('#phFeedback');
  const points=new Map();
  let waiting=false,connected=false,listening=false,result=null,judge=phraseJudge();
  const pitch=m=>pitchName(m,basicName(m));
  let level=0, piece=0, range=0, state;
  const opts={bpm:60,cap:90,ramp:false,start:0,end:16,bar:[]};
  const fresh=()=>({index:opts.start,round:1,count:0});
  levels.innerHTML=lessons.map((l,i)=>`<button><b>Lv.${i+1}</b>${l.name}</button>`).join('');
  [...levels.children].forEach((b,i)=>b.onclick=()=>{if(level!==i) choose(i,0);});
  [...scope.children].forEach((b,i)=>b.onclick=()=>{if(range!==i){setRange(i);reset();}});

  function setRange(i) {
    range=i;
    opts.start=i===2?8:0;
    opts.end=i===1?8:16;
    pressed([...scope.children],i);
    for (const [j,m] of [...tabs.children].entries()) m.classList.toggle('excluded',!!i && j+1!==i);
  }

  function choose(i,j) {
    pause();
    if (level!==i || !list.children.length) {
      list.innerHTML=lessons[i].pieces.map(p=>`<button>${p.name}</button>`).join('');
      [...list.children].forEach((b,k)=>b.onclick=()=>{if(piece!==k) choose(i,k);});
    }
    level=i;
    piece=j;
    pressed([...levels.children],level);
    pressed([...list.children],piece);
    const exercise=lessons[level].pieces[piece];
    opts.bar=compile(exercise);
    const symbols=[...new Set(opts.bar.map(n=>n.tech).filter(Boolean))];
    $('#tabLegend').textContent='↓ 下拨　↑ 上拨　'+(symbols.length?symbols.map(t=>t+' '+actions[t]).join('　'):'数字是品号，最上面是 1 弦');
    drawTab();
    setRange(0);
    drawBoard();
    reset();
  }

  function drawBoard() {
    const frets=narrow.matches?[5,6,7,8]:[3,4,5,6,7,8,9,10];
    $('#phraseBoard').style.setProperty('--columns',fretColumns(frets));
    $('#phraseNumbers').innerHTML=frets.map(f=>`<span>${f}</span>`).join('');
    $('#phraseStrings').innerHTML=tuning.map((t,i)=>`<div>${i+1}<b>${t}</b></div>`).join('');
    neck.innerHTML=hardware(frets,f=>f>=5 && f<=8);
    points.clear();
    for (const n of opts.bar) {
      if (!n.attack || points.has(key(n))) continue;
      const b=document.createElement('button');
      b.style.gridRow=n.string;
      b.style.gridColumn=frets.indexOf(n.fret)+1;
      b.innerHTML='<span>'+basicName(n.midi)+'</span>';
      b.setAttribute('aria-label',spot(n)+' '+basicName(n.midi));
      b.onclick=()=>{
        const matching=opts.bar.filter(s=>s.attack && key(s)===key(n));
        const inRange=matching.filter(s=>s.index>=opts.start && s.index<opts.end);
        const note=inRange.find(s=>s.index>=state.index) || inRange[0] || n;
        seek(note.index);
      };
      neck.append(b);
      points.set(key(n),b);
    }
  }

  function drawTab() {
    tabs.replaceChildren();
    for (let m=0;m<2;m++) {
      const measure=document.createElement('div');
      measure.className='tab-bar';
      measure.setAttribute('role','group');
      measure.setAttribute('aria-label',`第 ${m+1} 小节`);
      opts.bar.slice(m*8,m*8+8).forEach((n,i)=>{
        const button=document.createElement('button');
        const count=i%2?'&':1+i/2;
        const action=n.attack?n.tech || n.stroke:n.rest?'休':'延';
        const mark=n.attack?n.fret:n.rest?'休':'–';
        button.style.setProperty('--lane',n.string||3);
        button.className=n.attack?'attack':n.rest?'rest':'hold';
        button.innerHTML=`<b>${count}</b><span><i>${mark}</i></span><small>${action}</small>`;
        const description=n.attack?spot(n)+' '+hit(n):n.rest?'休止':'延音';
        button.setAttribute('aria-label',`第 ${m+1} 小节第 ${i+1} 格 · ${description}`);
        button.title=description;
        button.onclick=()=>seek(n.index??m*8+i);
        button.style.setProperty('--beats', n.attack?n.length:1);
        measure.append(button);
      });
      tabs.append(measure);
    }
  }

  const reveal=followMeasures(view,()=>state.index);

  function showLive(){
    const active=waiting && !player.auditioning;
    feedback.hidden=livePlay.hidden=!active;
    play.hidden=active;
    room.classList.toggle('ph-wait',active);
    quickLive.hidden=!active;
    if(!active) return;
    quickLive.innerHTML=icon(!connected?'plug':listening?'pause':'play')+(!connected?'连接':listening?'暂停':'逐音跟练');
    const action=!connected?'连接吉他':listening?'暂停训练':'开始逐音训练';
    livePlay.title=action+'（空格）';
    livePlay.setAttribute('aria-label',action);
    livePlay.innerHTML=icon(!connected?'plug':listening?'pause':'play');
    const target=targetPitch(opts.bar[state.index]);
    const wrong=result?.error;
    let title='目标 '+pitch(target);
    let hint=connected?'点播放，弹对再前进':'点插头连接吉他';
    if(listening){
      hint='按自己的速度弹';
      if(wrong){
        const distance=Math.abs(wrong);
        title='听到 '+pitch(result.heard)+' · '+(wrong>0?'高':'低')+(distance===12?'一个八度':' '+distance+' 个半音');
        hint='目标 '+pitch(target)+' · 再试一次';
      }else if(result){
        hint=result.heard===target?'同音先止音，再拨一次':'✓ '+pitch(result.heard)+' 正确';
      }
    }
    feedback.classList.toggle('miss',!!wrong);
    feedback.querySelector('strong').textContent=title;
    feedback.querySelector('small').textContent=hint;
  }

  function paint() {
    const {index,round,count}=state;
    const n=opts.bar[index],next=opts.bar[nextAttack(index,1,opts)];
    const active=n.rest?null:key(n);
    for (const [id,b] of points) b.className=id===active?'now':id===key(next)?'soon':'';
    [...$('#phraseStrings').children].forEach((el,i)=>el.classList.toggle('active',n.string===i+1));
    tabs.querySelectorAll('button').forEach((b,i)=>{
      b.classList.toggle('now',i===index && !count);
      b.classList.toggle('sounding',!count && !n.rest && i===n.index);
    });
    const symbol=count?5-count:n.rest?'休':basicName(n.midi);
    const title=count?'预备拍':n.rest?'止音':spot(n)+' · '+fingers[n.finger];
    const detail=count?'数完四拍再弹':n.attack && n.tech==='B'?'推全音到 '+pitch(targetPitch(n)):instruction(n);
    $('#phraseCue').innerHTML=`<b>${symbol}</b><div>${title}<small>${detail}</small></div>`;
    const after=count&&!n.rest?n:next;
    $('#phraseNext').textContent=(count?'准备':'下一音')+'　'+spot(after)+' '+(after.tech||after.stroke);
    const {tempo:live}=phraseEvent(state,opts);
    $('#phRound').textContent=player.auditioning?'试听':'第 '+round+' 轮'+(opts.ramp && !waiting?' · '+live+' BPM':'');
    showLive();
    reveal();
  }

  const player=passagePlayer({
    play,paint,count:$('#phCount'),warning:$('#phWarning'),label:'跟弹',
    read:()=>state,write:s=>{state=s;},first:fresh,
    event:(cursor,once)=>{
      const e=phraseEvent(cursor,{...opts,click:$('#phClick').checked,demo:once || $('#phDemo').checked});
      const slot=opts.bar[cursor.index];
      const hold=!cursor.count && !slot.attack && !slot.rest;
      return {...e,hold,next:advancePhrase(cursor,opts)};
    }
  });
  const quickLive=document.createElement('button');
  quickLive.className='quick-start primary ph-quick';
  quickLive.onclick=()=>{
    toggle();
    if(listening && feedback.getBoundingClientRect().bottom>innerHeight)
      feedback.scrollIntoView({block:'center'});
  };
  room.querySelector('.audition').after(quickLive);
  const {resetButton}=player;
  function pause(){
    player.pause();
    if(listening){
      listening=false;
      result=null;
      showLive();
    }
  }
  function toggle(){
    if(!waiting || player.auditioning) return player.toggle();
    if(listening) return pause();
    if(!connected) return $('#guitarConfig').click();
    silence();
    listening=true;
    showLive();
  }
  function setConnected(value){
    connected=value;
    if(!connected){
      judge=phraseJudge();
      if(listening) pause();
    }
    if(waiting) showLive();
  }
  function listen(midi,now){
    if(!waiting || player.auditioning) return;
    const heard=judge(midi,now,state,opts);
    if(!listening || !heard || $('dialog[open]') || $('#lvSettings').matches(':popover-open')) return;
    result=heard;
    if(heard.error) return showLive();
    state=heard.next;
    paint();
  }
  $('#phrases .audition').addEventListener('click',()=>{if(listening) pause();},true);
  livePlay.onclick=toggle;
  const modes=[...$('#phMode').children];
  modes.forEach((b,i)=>b.onclick=()=>{
    if(waiting===!!i) return;
    pause();
    waiting=!!i;
    pressed(modes,i);
    reset();
  });
  function reset() {
    pause();
    silence();
    state=fresh();
    judge=phraseJudge();
    result=null;
    if(waiting) state.index=phraseStart(state.index,opts);
    const tip=opts.bar.some(n=>n.tech==='B')?'推弦只认推到的目标音，揉弦只认原音。':'同音先止音再拨，休止和延音会跳过。';
    $('#phraseTip').textContent=waiting?'只核对音高，弹对后自动前进。'+tip:lessons[level].pieces[piece].tip;
    $('#phWarning').hidden=true;
    paint();
    resetButton();
  }
  function seek(index) {
    pause();
    silence();
    if (index<opts.start || index>=opts.end) setRange(index<8?1:2);
    if(waiting) index=phraseStart(index,opts);
    state={index,count:0,round:1};
    paint();
    resetButton();
    const n=opts.bar[index];
    if (n.attack && !waiting) {
      const clock=drillClock();
      if (clock) clock.schedule(clock.now()+.02,n,0,n.length*30/opts.bpm);
    }
  }
  function step(dir) {
    seek(nextAttack(state.index,dir,opts));
  }
  function speed(value) {
    opts.bpm=Math.max(30,Math.min(180,Math.round(value)||60));
    tempo.value=opts.bpm;
    ramp.disabled=opts.bpm===180;
    if (ramp.disabled) ramp.checked=false;
    cap.replaceChildren();
    for(let i=opts.bpm+5;i<180;i+=5) cap.add(new Option(i+' BPM',i));
    cap.add(new Option('180 BPM',180));
    cap.value=[...cap.options].find(o=>Number(o.value)>=opts.cap).value;
    configure();
  }
  function configure() {
    opts.ramp=ramp.checked;
    opts.cap=Number(cap.value);
    $('#phLimit').hidden=!opts.ramp;
    paint();
  }
  tempo.onchange=()=>speed(Number(tempo.value));
  $('#phSlower').onclick=()=>speed(opts.bpm-5);
  $('#phFaster').onclick=()=>speed(opts.bpm+5);
  $('#phReset').onclick=reset;
  $('#phBack').onclick=()=>step(-1);
  $('#phStep').onclick=()=>step(1);
  play.onclick=toggle;
  cap.onchange=ramp.onchange=configure;
  narrow.addEventListener('change',()=>{drawBoard();paint()});
  choose(0,0);
  speed(60);
  return {pause,toggle,step,reveal,setConnected,listen};
}
