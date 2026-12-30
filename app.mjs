import {initAmp} from './amp-room.mjs';
import {initCourse} from './course-room.mjs';
import { initEcho } from './echo-room.mjs';
import { initCaged } from './caged-room.mjs';
import { toPitch } from './pitch.mjs';
import {standard,shapeTones,uniformShift} from './tuning.mjs';
import { initTuner } from './tuner.mjs';
import { initLive } from './live.mjs';
import { initTechniques } from './technique-room.mjs';
import { fretColumns, hardware } from './neck.mjs';
import { initIntervalMap } from './interval-map.mjs';
import { initTrainer } from './trainer.mjs';
import { initRhythm } from './rhythm-room.mjs';
import { initPhrases } from './phrase-room.mjs';
import { initJam } from './jam-room.mjs';
import { initNavigation } from './navigation.mjs';
import { initChanges } from './change-room.mjs';
import { initRiffs } from './riff-room.mjs';
import { initTheory } from './theory-room.mjs';
import { initSongs } from './song-room.mjs';
import { attackGate, matchesPitch, pitchPool, findRound, manualStep, nextStep, suggestedFinger } from './practice.mjs';
import { drawBoxes, bands } from './patterns.mjs';
import { basicName, keys, modes, scale, board, inside, route, pitchName, frequency, makeRound, positionFor, boxes, threeNPS, openStrings } from './music.mjs';
import { sound, silence, setVolume } from './audio.mjs';
import { icon } from './icons.mjs';
import { initExtras } from './extras.mjs';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const click = (s,fn) => $(s).addEventListener('click',fn);
const pressed = (el,value) => el.setAttribute('aria-pressed',value);
let page='course', key='A', mode='minorPent', start=5, label='name', quiz=false;
let view='boxes', boxIndex=0, shape, tuning, practice, demo;
let previousView;
let tones, notes, line, current, cursor, timer, loop=false, bpm=60;
let upstroke=false,round,previewNext,finished=false;
let guitar=false,exact=false,heard=null,autoNext,ignoreUntil=0;
let attack=attackGate();
const rounds=new Map();
const guitarMode=()=>guitar?(exact?'exact':'name'):null;
const neck=$('#neck');
const range=$('#range');
const scroll=$('#scroll');
const compact=matchMedia('(max-width: 810px)');

// Align enharmonic spellings vertically while keeping all choices one tap away.
$('#key').innerHTML=['','♯','♭'].map(sign=>{
  const names=keys.filter(k=>k.slice(1)===sign);
  return `<div>${names.map(name=>
    `<label><input type="radio" name="tonic" value="${name}"><span>${name}</span></label>`
  ).join('')}</div>`;
}).join('');
const priorities=[
  ['入门',['minorPent','minor','major','majorPent']],
  ['基础',['dorian','mixolydian']],
  ['进阶',['lydian','phrygian','locrian']]
];
$('#modeList').innerHTML=priorities.map(([title,ids])=>`
  <section><h3>${title}</h3><div>${ids.map(id=>
    `<button data-mode="${id}">${modes[id][0]}<small>${modes[id][1]}</small></button>`
  ).join('')}</div></section>`).join('');

const joinedBySize={5:false,7:false};
function switchScale(root,id) {
  if (key===root && mode===id) return;
  if (key!==root) start=positionFor(root);
  key=root;
  mode=id;
  boxIndex=0;
  reset();
}
$$('#quick [data-mode], #modeList [data-mode]').forEach(b=>b.onclick=()=>{
  const root=b.dataset.key ?? key;
  $('#settings').close();
  switchScale(root,b.dataset.mode);
});
$$('[data-view]').forEach(b=>b.onclick=()=>{
  if (view===b.dataset.view) return;
  previousView=null;
  view=b.dataset.view;
  reset();
  keepBoardVisible();
});
$('#boxes').onclick=e=>{
  const b=e.target.closest('[data-box]');
  if (!b || boxIndex===Number(b.dataset.box)) return;
  boxIndex=Number(b.dataset.box);
  reset();
  $('#boxes').children[boxIndex].focus({preventScroll:true});
  keepBoardVisible();
};
$('#join').onchange=e=>{
  joinedBySize[tones.length]=e.target.checked;
  reset();
  keepBoardVisible();
};
$('#tuning').onclick=e=>{
  const b=e.target.closest('button');
  if (b && !quiz) select(tuning[b.dataset.string-1]);
};
click('#bridge',()=>{
  if (demo) return pause();
  finished=false;
  const string=current.string;
  const row=shape.rows[6-string];
  const pitches=row.map(f=>practice.find(n=>n.string===string && n.fret===f));
  pause();
  let i=0;
  function playNext() {
    if (i===pitches.length) {
      demo=previewNext=null;
      paint();
      return;
    }
    current=pitches[i++];
    previewNext=pitches[i];
    demo=setTimeout(playNext,60000/bpm);
    cursor=line.indexOf(current);
    sound([current.midi]);
    paint();
    revealCell(current);
  }
  playNext();
  keepBoardVisible();
});
for (let i=1;i<=9;i++) range.add(new Option(`第 ${i} 把位 · ${i}–${i+3} 品`,i));
click('#picker',()=>{
  pause();
  $('#settings').showModal();
});
$('#key').onchange=e=>switchScale(e.target.value,mode);
range.onchange=()=>{start=Number(range.value);reset();};
$('#direction').onchange=reset;
$('#outside').onchange=()=>{
  if (current.fret && !current.degree && !$('#outside').checked) {
    cursor=0;
    current=line[0];
    silence();
    revealCell(current);
  }
  paint();
};
$$('[data-label]').forEach(b=>b.onclick=()=>{
  label=b.dataset.label;
  $$('[data-label]').forEach(el=>pressed(el,el===b));
  paint();
});
$$('[data-activity]').forEach(b=>b.onclick=()=>{
  const find=b.dataset.activity==='find';
  if (quiz===find) return;
  quiz=find;
  $$('[data-activity]').forEach(el=>pressed(el,el===b));
  reset();
  keepBoardVisible();
});

function reset() {
  clearTimeout(autoNext);
  pause();
  rounds.clear();
  $('#answerType').hidden=!quiz || !guitar;
  finished=false;
  range.value=start;
  $('#title').textContent=key+' '+modes[mode][0];
  tones=scale(key,mode);
  reportPitch();
  $(`#key input[value="${key}"]`).checked=true;
  const strings=tuner.strings();
  const adjusted=shapeTones(tones,strings);
  const fret=(tones[0].pc-strings[0]%12+12)%12 || 12;
  $('#neck').setAttribute('aria-label',tuner.name()+'，最上方为一弦');
  $('#jamScale').hidden=quiz || !['major','minor','majorPent','minorPent'].includes(mode);
  $('#jamScale span').textContent='用 '+key+(['major','majorPent'].includes(mode)?' 大调':' 小调')+' 即兴';
  $('[data-view=boxes]').hidden=!adjusted;
  if(!adjusted && view==='boxes'){
    previousView=view;
    view='full';
  }else if(adjusted && previousView){
    view=previousView;
    previousView=null;
  }
  $('#tonicPosition').textContent=`${key} · 6 弦 ${fret===12?'空弦或 ':''}${fret} 品`;
  const pentatonic=tones.length===5;
  $$('#quick [data-mode], #modeList [data-mode]').forEach(b=>pressed(b,b.dataset.mode===mode && (!b.dataset.key || b.dataset.key===key)));
  $('[data-view=boxes]').textContent=pentatonic?'2NPS 指型':'3NPS 指型';
  $('#join').checked=joinedBySize[tones.length];
  $$('[data-view]').forEach(b=>pressed(b,b.dataset.view===view));
  $('#position').hidden=view!=='position';
  $('#patterns').hidden=view!=='boxes';
  shape=null;
  if (view==='boxes') {
    const patterns=pentatonic ? boxes(adjusted) : threeNPS(adjusted);
    shape=drawBoxes(patterns,boxIndex,$('#join').checked,adjusted);
  }
  $('#bridge').hidden=quiz;
  tuning=openStrings(tones,strings);
  $('#tuning').innerHTML=tuning.map(n=>`<button data-string="${n.string}" aria-label="${n.string} 弦空弦 ${n.name}" ${quiz?'disabled':''}>${n.name}</button>`).join('');
  notes=board(tones,Math.max(12,shape?.last??0),strings);
  practice=notes.filter(n=>n.degree && inPractice(n));
  line=route(practice,0,$('#direction').value);
  cursor=0;
  current=line[0];
  $('#transport').hidden=$('#noteGuide').hidden=quiz;
  $('#rootKey').textContent='主音 '+key;
  $('#question').hidden=$('.quiz-bar').hidden=!quiz;
  $('#reference').hidden=quiz;
  $('#outside').parentElement.hidden=quiz;
  $('#tones').innerHTML=tones.map(n=>`
    <button class="tone ${n.offset?'':'root'}" data-pc="${n.pc}">
      <b>${n.name}</b><span>${n.syllable}</span><span class="degree">${n.degree}</span>
      <small>${n.offset?n.interval:'主音'}</small>
    </button>`).join('');
  if (quiz) startRound();
  layout();
}

function inPractice(n) {
  if (shape) return shape.includes(n);
  return view==='full' || inside(n,start);
}

function layout() {
  const narrow=compact.matches && view!=='full';
  const first=narrow ? shape?.first ?? start : Math.max(1,(shape?.last??12)-11);
  const length=narrow ? (shape ? shape.last-first+1 : 4) : 12;
  const active=f=>shape ? f>=shape.first && f<=shape.last : view==='position' && inside({fret:f},start);
  const frets=Array.from({length},(_,i)=>first+i);
  scroll.style.setProperty('--columns',fretColumns(frets));
  scroll.classList.toggle('wide',!narrow);
  scroll.scrollLeft=0;
  scroll.style.setProperty('--fret-count',length);
  scroll.classList.toggle('dense',narrow && length>5);
  neck.classList.toggle('nut',first===1);
  neck.innerHTML=hardware(frets,f=>view==='full'||active(f))+
    (shape && !quiz ? bands(shape,frets) : '')+
    notes.filter(n=>frets.includes(n.fret)).map(n=>`<button data-id="${n.id}"><span></span></button>`).join('');
  $('#numbers').innerHTML=frets.map(f=>`<span class="${active(f)?'range':''}">${f}</span>`).join('');
  paint();
  if (!quiz) revealCell(current);
  else if (round.hinted || round.answered) revealCell(round.target);
  updateOverflow();
}
compact.addEventListener('change',layout);

function updateOverflow() {
  const overflow=scroll.scrollWidth>scroll.clientWidth+1;
  $('#scrollTip').hidden=!overflow;
  scroll.classList.toggle('more-left',overflow && scroll.scrollLeft>1);
  scroll.classList.toggle('more-right',overflow && scroll.scrollLeft+scroll.clientWidth<scroll.scrollWidth-1);
}
scroll.addEventListener('scroll',updateOverflow);
new ResizeObserver(updateOverflow).observe(scroll);

function keepBoardVisible() {
  if (page!=='practice') return;
  updateOverflow();
  requestAnimationFrame(()=>{
    if (page!=='practice' || $('dialog[open]')) return;
    const top=$(quiz?'#question':'#noteGuide').getBoundingClientRect().top;
    const bottom=$(quiz?'.quiz-bar':'#transport').getBoundingClientRect().bottom;
    if (bottom>innerHeight && top>8) window.scrollBy(0,Math.min(top-8,bottom-innerHeight+8));
    else if (top<0) window.scrollBy(0,top-8);
  });
}

const coord=n=>n.string+' 弦 '+(n.fret?n.fret+' 品':'空弦');
const nextIndex=()=>nextStep(cursor,line.length,$('#direction').value,loop);
function showQuestion() {
  const target=round.target;
  $('#question strong').textContent=guitar?'弹出 '+(exact?pitchName(target.midi,target.name):target.name):'在 '+target.string+' 弦找 '+target[label]+(label==='degree'?' 级':'');
  $('#progress').textContent=round.progress;
  $('#feedback').textContent=guitar && performance.now()<ignoreUntil?'正在播放目标音，结束后再拨弦。':round.feedback;
  $('#advance').textContent=!round.answered?'跳过':round.end?'再练一轮':'下一题';
  $('#hint').disabled=round.answered || round.hinted;
  const retry=round.answered && round.end && round.retry.length;
  $('#retry').hidden=!retry;
  if (retry) $('#retry').textContent='复练 '+retry+' 处';
  $('#listen').hidden=$('#hint').hidden=!!retry;
}
function cue(n,next) {
  if (finished) return '本轮完成 · 播放可再练一次';
  if (cursor<0) return '单音试听 · 播放从 '+coord(line[0])+' 开始';
  const upcoming=next?'下一音 '+next[label]+' · '+coord(next):'最后一音';
  if (timer) return (cursor+1)+' / '+line.length+' · '+(upstroke?'上拨':'下拨')+'　'+upcoming;
  if (!demo && cursor===0 && next) {
    const string=n.string===6?'最粗的 6 弦':n.string===1?'最细的 1 弦':n.string+' 弦';
    if (n.string===next.string) return string+' · 先弹 '+n.fret+' 品，再弹 '+next.fret+' 品';
    return '先弹 '+coord(n)+'，再弹 '+coord(next);
  }
  return upcoming;
}
function paint() {
  const target=quiz && round.target;
  const reveal=quiz && round.answered;
  const listening=!quiz && guitar && heard!==null && !timer && !demo;
  const next=listening || quiz || finished?null:demo?previewNext:line[nextIndex()];
  if (quiz) showQuestion();
  const activeString=listening || (quiz && guitar)?0:(target||current).string;
  $$('#practice .strings span').forEach((s,i)=>s.classList.toggle('active',i+1===activeString));
  const spots=[];
  for (const cell of neck.querySelectorAll('button')) {
    const n=notes[cell.dataset.id];
    const inRange=inPractice(n);
    const match=guitar && n.midi===heard;
    if(listening && match) spots.push(coord(n));
    const solved=quiz && (guitar?inRange && matchesPitch(n.midi,target,exact):n===target);
    const shown=quiz ? reveal && solved : match || n.degree || $('#outside').checked;
    const text=shown ? n[label] || n.name : '';
    cell.firstChild.textContent=text;
    cell.disabled=quiz ? guitar || !inRange || reveal || n.string!==target.string : !shown;
    const role=shape && !quiz && shape.role(n);
    const classes=[
      role,
      !inRange && 'dim', shown && 'visible', shown && !n.offset && 'root',
      shown && !n.degree && 'extra', text.length>2 && 'long', text.length>4 && 'very-long',
      !quiz && !listening && n===current && 'selected',
      !quiz && match && 'heard', !quiz && match && !n.degree && 'foreign',
      quiz && !reveal && inRange && (guitar?round.hinted && n===target:n.string===target.string) && 'candidate',
      !quiz && n===next && 'upcoming',
      quiz && !reveal && round.wrong.has(n) && 'wrong',
      quiz && !reveal && round.hinted && n===target && 'hint',
      reveal && solved && 'correct'
    ];
    cell.className=classes.filter(Boolean).join(' ');
    cell.setAttribute('aria-label',coord(n)+(shown?' '+text:'')+(n===next?'，下一音':''));
    if (!quiz && !listening && n===current) cell.setAttribute('aria-current','true');
    else cell.removeAttribute('aria-current');
    if (role==='shared') cell.setAttribute('aria-description','两个指型共用');
    else cell.removeAttribute('aria-description');
  }
  if (quiz) return;
  const n=current;
  $('#legend').hidden=guitar && heard!==null;
  $$('#tuning button').forEach((b,i)=>{
    pressed(b,!listening && !n.fret && Number(b.dataset.string)===n.string);
    if(listening && tuning[i].midi===heard) spots.push(coord(tuning[i]));
    b.classList.toggle('heard',guitar && tuning[i].midi===heard);
    b.classList.toggle('foreign',!tuning[i].degree);
  });
  if (shape) {
    const row=shape.rows[6-n.string];
    $('#bridge span').textContent=demo?'停止试听':'试听 '+n.string+' 弦';
    $('#bridge .row-frets').textContent='· '+row.join('、')+' 品';
    $('#bridge').title=n.string+' 弦 · '+row.join('、')+' 品';
    pressed($('#bridge'),!!demo);
  }
  if(listening){
    const tone=tones.find(t=>t.pc===heard%12);
    $('#note').textContent=pitchName(heard,tone?.name||basicName(heard));
    $('#note').title=frequency(heard).toFixed(1)+' Hz';
    $('#noteInfo').textContent=tone?tone.syllable+' · '+tone.degree+' 级 · '+(tone.offset?tone.interval:'主音'):'调外音';
    $('#coords').textContent=spots.length===1?spots[0]:spots.length?'同音位置 · '+spots.length+' 处':'当前窗口外';
    $('#noteHz').textContent='';
    $('#routeCue').textContent=spots.length?'可能位置 · '+spots.join(' / '):'当前指板窗口没有这个音';
    $('#routeCue').style.color=tone?'':'#ba3242';
    $$('.tone').forEach(b=>pressed(b,Number(b.dataset.pc)===heard%12));
    return;
  }
  $('#note').textContent=pitchName(n.midi,n.name);
  $('#noteInfo').textContent=n.syllable+' · '+(n.degree?n.degree+' 级 · '+(n.offset?n.interval:'主音'):'调外音');
  const finger=suggestedFinger(n,shape?.first??(view==='position'?start:null),shape?.last??start+3);
  $('#coords').textContent=coord(n)+(finger?' · '+finger:'');
  $('#note').title=frequency(n.midi).toFixed(1)+' Hz';
  $('#noteHz').textContent=' · '+$('#note').title;
  $('#routeCue').style.color='';
  $('#routeCue').textContent=cue(n,next);
  $$('.tone').forEach(b=>pressed(b,Number(b.dataset.pc)===n.pc));
}
function revealCell(n) {
  if (!n.fret) return;
  const el=neck.querySelector(`[data-id="${n.id}"]`);
  if (!el) return;
  const rect=el.getBoundingClientRect(), box=scroll.getBoundingClientRect();
  if (rect.left<box.left || rect.right>box.right) scroll.scrollLeft+=rect.left-box.left-box.width/2+rect.width/2;
}
function select(n,at=line.indexOf(n)) {
  pause();
  finished=false;
  current=n;
  cursor=at;
  sound([n.midi]);
  paint();
  revealCell(n);
}
neck.onclick=e=>{
  const cell=e.target.closest('button');
  if (!cell || cell.disabled) return;
  const n=notes[cell.dataset.id];
  if (quiz) answer(n);
  else select(n);
};
$('#tones').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  const pc=Number(b.dataset.pc);
  select(line.find(n=>n.pc===pc) ?? notes.find(n=>n.pc===pc));
};

function playbackIcon(playing) {
  const button=$('#play');
  button.innerHTML=icon(playing?'pause':'play');
  button.title=(playing?'暂停':'开始跟弹')+'（空格）';
  button.setAttribute('aria-label',playing?'暂停':'开始跟弹');
}
function pause() {
  clearTimeout(timer);
  clearTimeout(demo);
  timer=demo=previewNext=null;
  silence();
  playbackIcon(false);
  if (current && !quiz) paint();
}
function step(delta) {
  const i=manualStep(cursor,delta,line.length,$('#direction').value);
  select(line[i],i);
  keepBoardVisible();
}
function tick(beatTime=performance.now(),stroke=0) {
  current=line[cursor];
  upstroke=stroke%2===1;
  const nextBeat=beatTime+60000/bpm;
  sound([current.midi]);
  timer=setTimeout(()=>{
    const next=nextIndex();
    if (next===null) { finished=true; cursor=-1; pause(); return; }
    cursor=next;
    tick(Math.max(nextBeat,performance.now()-40),stroke+1);
  },Math.max(0,nextBeat-performance.now()));
  paint();
  revealCell(current);
}
function toggle() {
  if (timer) return pause();
  clearTimeout(demo);
  demo=previewNext=null;
  finished=false;
  if (cursor<0) cursor=0;
  playbackIcon(true);
  tick(performance.now(),cursor);
  keepBoardVisible();
}
click('#play',toggle);
click('#next',()=>step(1));
click('#prev',()=>step(-1));
click('#loop',()=>{loop=!loop;pressed($('#loop'),loop);paint();});
function tempo(n) {
  bpm=Math.min(200,Math.max(30,Math.round(n)||60));
  $('#bpm').value=bpm;
}
$('#bpm').onchange=e=>tempo(Number(e.target.value));
click('#slower',()=>tempo(bpm-5));
click('#faster',()=>tempo(bpm+5));

function startRound() {
  let pool=guitar?pitchPool(practice,exact):practice;
  // Several strings may share the same pitch class in a custom tuning.
  if(pool.length===1) pool=practice;
  round=findRound(makeRound(pool,0,10),false,guitarMode());
}
function answer(n) {
  if (round.answered) return;
  round.choose(n);
  if(!guitar) sound([(n||round.target).midi]);
  paint();
  if (round.answered) revealCell(round.target);
  keepBoardVisible();
}
click('#listen',()=>{
  if(guitar){
    ignoreUntil=performance.now()+2150;
    showQuestion();
  }
  sound([round.target.midi]);
});
click('#hint',()=>{
  round.hint();
  paint();
  revealCell(round.target);
  keepBoardVisible();
});
click('#retry',()=>{
  round=findRound(round.retry,true,guitarMode());
  paint();
  keepBoardVisible();
});
click('#advance',()=>{
  clearTimeout(autoNext);
  if (!round.answered) return answer(null);
  if (round.end) startRound();
  else round.advance();
  paint();
  keepBoardVisible();
});

function focusMode(on) {
  document.body.classList.toggle('focus',on);
  navigation.placeAudio();
  pressed($('#focus'),on);
  $('#focus').innerHTML=icon(on?'shrink':'expand');
  if (on && page==='practice') {
    window.scrollTo(0,0);
    keepBoardVisible();
  }
}
click('#focus',()=>focusMode(!document.body.classList.contains('focus')));
const navigation=initNavigation(focusMode);
const tuner=initTuner(()=>{
  reset();
  intervalMap.retune();
  jam.retune();
  showTuning();
});
const intervalMap=initIntervalMap(tuner);
const ear=initEcho();
const trainer=initTrainer();
const rhythm=initRhythm();
const phrases=initPhrases();
const jam=initJam(tuner);
const players={caged:initCaged(),techniques:initTechniques(),drills:trainer,rhythm,phrases,jam,changes:initChanges(),riffs:initRiffs(),theory:initTheory(),songs:initSongs()};

const amp=initAmp(),course=initCourse();
const listeners={course,drills:trainer,phrases,jam,ear,intervalMap};
const live=initLive(inputState,receivePitch,tuner,Object.keys(listeners),amp);
// Keep independent question sets for tap, pitch class and exact pitch.
function changeInput(enabled,octave){
  if(quiz) rounds.set(guitarMode(),round);
  guitar=enabled;
  exact=octave;
  heard=null;
  attack=attackGate();
  ignoreUntil=0;
  reportPitch();
  $('#answerType').hidden=!quiz || !guitar;
  if(quiz){
    clearTimeout(autoNext);
    round=rounds.get(guitarMode());
    if(!round) startRound();
  }
  if(current) paint();
}
$('#answerType').onchange=e=>changeInput(guitar,e.target.selectedIndex===1);
function reportPitch(){
  const out=$('#heardNote');
  out.hidden=!guitar || heard===null;
  if(out.hidden) return;
  const tone=tones.find(t=>t.pc===heard%12);
  out.classList.toggle('outside',!tone);
  out.textContent=pitchName(heard,tone?.name||basicName(heard))+
    (tone?' · '+tone.degree+' 级':' · 调外音');
}
function inputState(state){
  for(const room of Object.values(listeners)) room.setConnected(state==='on');
  if(guitar!==(state==='on')) changeInput(state==='on',exact);
}
function receivePitch(hz,value,now){
  if(listeners[page]){
    const signal=page==='jam'?hz:value;
    listeners[page].listen(signal?Math.round(toPitch(signal)):null,now);
    return;
  }
  if(page!=='practice' || !guitar) return;
  const midi=hz?Math.round(toPitch(hz)):null;
  if(ignoreUntil && now>=ignoreUntil){
    ignoreUntil=0;
    if(quiz) showQuestion();
  }
  const onset=attack(value?Math.round(toPitch(value)):null,now);
  if(heard!==midi){
    heard=midi;
    reportPitch();
    if(!quiz) paint();
  }
  if(!quiz || !onset || midi===null || round.answered || now<ignoreUntil || $('dialog[open]') || $('#lvSettings').matches(':popover-open')) return;
  const goal=round.target;
  if(!matchesPitch(midi,goal,exact)){
    const name=tones.find(t=>t.pc===midi%12)?.name||basicName(midi);
    round.miss('听到 '+pitchName(midi,name)+(exact?(midi<goal.midi?'，试着弹高一点':'，试着弹低一点'):''));
    paint();
    return;
  }
  round.choose(goal);
  paint();
  revealCell(goal);
  if(!round.end){
    const answered=round;
    autoNext=setTimeout(()=>{
      if(page==='practice' && quiz && guitar && round===answered && round.answered){
        round.advance();
        paint();
      }
    },850);
  }
}
const pageLinks={course:"#course",amp:"#amp",caged:'#caged',tuner:'#tuner',live:'#live',techniques:'#techniques',intervalMap:'#intervals',drills:'#drills',rhythm:'#rhythm',phrases:'#phrases',jam:'#jam',
  library:'#library',ear:'#ear',changes:'#changes',practice:'#practice',riffs:'#riffs',theory:'#theory',songs:'#songs'};
const guides={course:"#lessonGuide",amp:"#ampGuide",caged:'#cgGuide',tuner:'#tuGuide',live:'#liveGuide',techniques:'#techGuide',ear:'#earGuide',library:'#libraryGuide',intervalMap:'#mapGuide',drills:'#drillGuide',rhythm:'#rhGuide',phrases:'#phraseGuide',
  jam:'#jamGuide',changes:'#changeGuide',riffs:'#riffGuide',theory:'#theoryGuide',songs:'#songGuide'};
function stopPage() {
  clearTimeout(autoNext);
  extras.pause();
  course.pause();
  amp.leave();
  ear.pause();
  intervalMap.pause();
  for (const player of Object.values(players)) player.pause();
  pause();
}
click('#help',()=>{
  navigation.close();
  stopPage();
  $(guides[page] || '#guide').showModal();
});
$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
let temporary=false;
const visit=name=>$('[data-page="'+name+'"]').click();
function showTuning(){
  const strings=tuner.strings();
  const badge=$('#tuningBadge');
  badge.hidden=strings.every((m,i)=>m===standard[i]) || ['amp','tuner','songs'].includes(page);
  if(badge.hidden) return;
  const synced=['practice','intervalMap','live','jam'].includes(page);
  const detail=page==='practice' && uniformShift(strings)===null?' · 弦间音程已变，暂不显示标准指型':'';
  badge.querySelector('span').textContent=synced?tuner.name()+detail:'本页按标准调弦练习 · 调音器已选 '+tuner.name();
}
click('#tuningBadge',()=>visit('tuner'));
click('#jamScale',()=>{
  visit('jam');
  jam.setKey(key,['major','majorPent'].includes(mode));
  $('#jamLevels button:nth-child(4)').click();
});
function songVisit(name){
  temporary=true;
  try {visit(name);} finally {temporary=false;}
}
$('#songs').addEventListener('click',e=>{
  const b=e.target.closest('[data-teach]');
  if(!b) return;
  $('#backToSong span').textContent='回到曲目 · '+$('#songNow').textContent;
  songVisit('techniques');
  players.techniques.teach(b.dataset.teach);
});
click('#backToSong',()=>songVisit('songs'));
$$('[data-page]').forEach(b=>b.onclick=()=>{
  navigation.close();
  stopPage();
  $('#'+page).hidden=true;
  page=b.dataset.page;
  $('#'+page).hidden=false;
  live.page(page);
  if (page==='live') live.show(key,mode);
  if (page==='practice'){
    heard=null;
    reportPitch();
    paint();
  }
  if (page==='intervalMap') intervalMap.reveal();
  if (page==='rhythm') rhythm.engrave();
  players[page]?.reveal?.();
  const hash=pageLinks[page] || '';
  if (hash!==location.hash && (hash || Object.values(pageLinks).includes(location.hash))) {
    history.replaceState(null,'',location.pathname+location.search+hash);
  }
  $$('[data-page]').forEach(el=>el.removeAttribute('aria-current'));
  b.setAttribute('aria-current','page');
  course.page(page,temporary);
  showTuning();
  $('#backToSong').hidden=!(temporary && page==='techniques');
  const nav=b.closest('nav');
  if(nav && nav.clientHeight){
    const box=b.getBoundingClientRect(),frame=nav.getBoundingClientRect();
    if(box.bottom>frame.bottom || box.top<frame.top) nav.scrollTop+=box.top-frame.top-48;
  }
  window.scrollTo(0,0);
});
const volume=$('#volume');
let saved=65;
function changeVolume() {
  const value=Number(volume.value);
  if (value) saved=value;
  $('#mute').innerHTML=icon(value?'sound':'muted');
  $('#mute').setAttribute('aria-label',value?'静音':'取消静音');
  $('#mute').title=value?'静音':'取消静音';
  volume.style.setProperty('--level',value+'%');
  setVolume(value);
  amp.volume(value);
  players.songs.syncVolume();
}
volume.oninput=changeVolume;
click('#mute',()=>{volume.value=Number(volume.value)?0:saved;changeVolume();});
document.addEventListener('keydown',e=>{
  if ($('#lvSettings').matches(':popover-open')) return;
  if (e.metaKey || e.ctrlKey || e.altKey || $('dialog[open]')) return;
  if (e.key==='Escape') focusMode(false);
  if (e.target.matches('input,select')) return;
  const controls=players[page] || (page==='practice' && !quiz?{toggle,step}:null);
  if (!controls) return;
  if (e.code==='Space' && e.target.matches('button:focus-visible')) return;
  if (e.code==='Space' || ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    if (e.code==='Space') {if (!e.repeat) controls.toggle();}
    else controls.step(e.key==='ArrowLeft'?-1:1);
  }
});
document.addEventListener('visibilitychange',()=>{if (document.hidden) {amp.pause();live.stop();stopPage();}});
const extras=initExtras();
changeVolume();
reset();
live.page(page);
showTuning();
function openPageLink() {
  const target=Object.keys(pageLinks).find(p=>pageLinks[p]===location.hash);
  if(target || !location.hash) visit(target || 'course');
}
window.addEventListener('hashchange',openPageLink);
openPageLink();
