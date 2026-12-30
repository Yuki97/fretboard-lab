import { initExplore } from './explore-room.mjs';
import { icon } from './icons.mjs';
import { drillClock, silence, sound } from './audio.mjs';
import { fretColumns, hardware } from './neck.mjs';
import { basicName } from './music.mjs';
import { experiments, triadRoots, endings, chordBank, buildPair, timeline, chordVoices, voicing } from './theory.mjs';

const $=s=>document.querySelector(s);
const frets=[3,4,5,6,7,8,9];
const locationOf=n=>n.name+' · '+n.string+' 弦 '+n.fret+' 品';
const initial=()=>({root:'A',ending:72,sequence:['C','F','G','Am'],slot:3,layer:'mix'});

function chart({notes,chords,id}) {
  if(id==='progression') return '<div class="lab-progression">'+chords.map((name,i)=>
    `<button data-chord="${i}"><small>第 ${i+1} 格 · ${chordBank[name].degree}</small><b>${name}</b>
      <span>${voicing(name).map(n=>n.name).join(' ')}</span></button>`).join('')+'</div>';
  if(id==='third') return '<div class="lab-triad">'+notes.map((n,i)=>{
    const gap=i?`<span>${n.midi-notes[i-1].midi} 个半音</span>`:'';
    return gap+`<button data-point="${i}"><b>${n.name}</b>${['根音','三音','五音'][i]}</button>`;
  }).join('')+'</div>';

  const [low,high]={home:[59,69],resolve:[60,72],blue:[57,67]}[id];
  const points=notes.map((n,i)=>({x:100*(i+.5)/8,y:82-64*(n.midi-low)/(high-low)}));
  const path=points.map(p=>p.x+','+p.y).join(' ');
  return `<div class="lab-line"><span>旋律</span><div class="lab-curve">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="${path}" vector-effect="non-scaling-stroke" fill="none" stroke="#ff916c" stroke-width="2.5"/>
    </svg>
    ${points.map(({x,y},i)=>`<button data-point="${i}" aria-label="第 ${i+1} 音，${locationOf(notes[i])}"
      style="left:${x}%;top:${y}%">${notes[i].name}</button>`).join('')}
    </div><span>伴奏</span><div class="lab-backing">
    ${chords.map((c,i)=>`<button data-chord="${i}" aria-label="第 ${i+1} 个和弦 ${c}">${c}</button>`).join('')}
    </div></div>`;
}

// A comparison is short and finite. Schedule both takes on one clock,
// including a breath between them, then follow that clock for the cursor.
function listen(sides,layer,mark,finish) {
  const clock=drillClock();
  if(!clock) return;
  const frames=[];
  let at=clock.now()+.09;
  for(const take of sides) {
    if(frames.length) at+=.36;
    for(const frame of timeline(take,layer)) {
      frames.push({at,take,frame});
      for(const v of frame.voices) clock.schedule(at,{midi:v.midi,length:2},0,v.duration,v.level);
      at+=frame.seconds;
    }
  }
  let raf,index=-1,last=clock.now(),progress=performance.now();
  function draw() {
    const now=clock.now();
    if(now!==last) { last=now; progress=performance.now(); }
    if(performance.now()-progress>2500) return finish(true);
    const prev=index;
    while(frames[index+1]?.at<=now) index++;
    if(index!==prev) mark(frames[index].take,frames[index].frame);
    if(now>=at) return finish(false);
    raf=requestAnimationFrame(draw);
  }
  raf=requestAnimationFrame(draw);
  return ()=>cancelAnimationFrame(raf);
}

export function initTheory() {
  const room=$('#theory'),score=$('#labScore'),neck=$('#labNeck'),options=$('#labOptions');
  const play=$('#labPlay');
  const settings=new Map(experiments.map(t=>[t.id,initial()]));
  let topic=experiments[0],state,pair,take,cursor=0,cancel;
  $('#labTopics').innerHTML=experiments.map(t=>
    `<button data-topic="${t.id}">${icon(t.icon)}${t.label}</button>`).join('');
  $('#labBoard').style.setProperty('--columns',fretColumns(frets));
  $('#labBoard .lesson-strings').innerHTML=[...'EBGDAE'].map((n,i)=>`<div>${i+1}<b>${n}</b></div>`).join('');
  $('#labBoard .fret-index').innerHTML=frets.map(f=>`<span>${f}</span>`).join('');

  function choices(label,values,selected,format=String) {
    options.hidden=false;
    options.setAttribute('aria-label',label);
    options.innerHTML=`<span>${label}</span>`+values.map(v=>
      `<button data-option="${v}" aria-pressed="${selected===v}">${format(v)}</button>`).join('');
  }
  function controls() {
    const {id}=topic;
    $('#labLayers').hidden=id!=='home';
    for(const b of room.querySelectorAll('[data-layer]')) b.setAttribute('aria-pressed',b.dataset.layer===state.layer);
    if(id==='third') choices('选择根音',triadRoots,state.root);
    else if(id==='resolve') choices('B 版尾音',endings,state.ending,basicName);
    else if(id==='progression') choices(`B 版第 ${state.slot+1} 格`,Object.keys(chordBank),state.sequence[state.slot]);
    else options.hidden=true;
  }
  function drawNeck(notes) {
    const unique=[...new Map(notes.map(n=>[n.midi,n])).values()];
    neck.innerHTML=hardware(frets)+unique.map(n=>
      `<button data-midi="${n.midi}" aria-label="${locationOf(n)}" style="grid-area:${n.string}/${frets.indexOf(n.fret)+1}"><span>${n.name}</span></button>`).join('');
  }
  function select(v) {
    take=v;
    for(const b of room.querySelectorAll('[data-side]')) {
      const i=Number(b.dataset.side);
      b.setAttribute('aria-pressed',i===v.side);
      b.querySelector('span').textContent=pair[i].title;
    }
    score.innerHTML=chart(v);
    score.dataset.layer=state.layer;
    $('#labInstrument').textContent=v.id==='progression'?'和弦指板 · 1–3 弦':v.id==='third'?'三和弦指板':'旋律指板';
    $('#labInsight').textContent=v.insight;
    if(v.notes.length) drawNeck(v.notes);
  }
  function highlight(marked) {
    for(const b of neck.querySelectorAll('button')) {
      b.classList.toggle('lit',marked.some(n=>n.midi===Number(b.dataset.midi)));
    }
  }
  function mark(v,{index,marked},mode=state.layer) {
    if(take!==v) select(v);
    cursor=index;
    const progression=v.id==='progression';
    const chord=progression?index:Math.floor(index/2);
    for(const b of score.querySelectorAll('[data-point]')) {
      b.classList.toggle('lit',mode!=='backing' && (Number(b.dataset.point)===index || (v.id==='third' && index===3)));
    }
    for(const b of score.querySelectorAll('[data-chord]')) {
      b.classList.toggle('lit',mode!=='lead' && Number(b.dataset.chord)===chord);
    }
    if(progression) drawNeck(marked);
    highlight(marked);
    const label=progression||!marked.length?v.chords[chord]+' 和弦':'同时弹';
    $('#labCue').textContent=marked.length===1?locationOf(marked[0]):
      [label,...marked.map(n=>n.name)].join('　');
  }
  function load(side=0) {
    pair=buildPair(topic.id,state);
    controls();
    const v=pair[side];
    mark(v,timeline(v,state.layer)[topic.id==='progression'?state.slot:0]);
  }
  const progress=$('#labProgress');
  function pause() {
    progress.textContent='点 A 或 B 单听，也可以连听两版。';
    cancel?.();
    cancel=null;
    if(!room.hidden) silence();
    play.innerHTML=icon('band')+'连听两版';
  }
  function run(versions) {
    pause();
    $('#labWarning').hidden=true;
    mark(versions[0],timeline(versions[0],state.layer)[0]);
    const follow=(version,frame)=>{
      if(frame.index===0) progress.textContent='正在听 '+(version.side?'B':'A')+' · '+version.title;
      mark(version,frame);
    };
    cancel=listen(versions,state.layer,follow,stalled=>{
      pause();
      if(!stalled) progress.textContent=versions.length===2?'听完了。再单听 A 或 B，确认你听到的区别。':'试试另一版，再对比两次的听感。';
      $('#labWarning').hidden=!stalled;
    });
    if(cancel) play.innerHTML=icon('pause')+'停止';
  }
  function toggle() { if(cancel) pause(); else run(pair); }
  function point(i) {
    pause();
    const n=take.notes[i];
    mark(take,{index:i,marked:[n]},'lead');
    sound([n.midi]);
  }
  function chord(i) {
    pause();
    if(topic.id==='progression') {
      state.slot=i;
      controls();
      mark(take,timeline(take)[i]);
      sound(chordVoices(take.chords[i],1).map(v=>v.midi));
    } else {
      mark(take,{index:i*2,marked:[]},'backing');
      sound(chordVoices(take.chords[i],1,true).map(v=>v.midi));
    }
  }
  function step(direction) {
    if(state.layer==='backing') return chord((Math.floor(cursor/2)+direction+4)%4);
    const size=take.notes.length||take.chords.length;
    const i=(cursor+direction+size)%size;
    if(take.notes.length) point(i); else chord(i);
  }
  function openTopic() {
    pause();
    state=settings.get(topic.id);
    $('#labWarning').hidden=true;
    $('#labQuestion').textContent=topic.question;
    $('#labPrompt').textContent=topic.prompt;
    for(const b of room.querySelectorAll('[data-topic]')) b.setAttribute('aria-pressed',topic.id===b.dataset.topic);
    load();
  }
  const explorer=initExplore();
  let exploring=true;
  [...$('#labMode').children].forEach((b,i)=>b.onclick=()=>{
    if(exploring===(i===0)) return;
    explorer.pause();
    pause();
    exploring=i===0;
    $('#explore').hidden=!exploring;
    $('#listenLab').hidden=exploring;
    $('#labWarning').hidden=true;
    for(const item of $('#labMode').children) item.setAttribute('aria-pressed',item===b);
  });
  $('#labReset').onclick=()=>{
    if(exploring) return explorer.reset();
    settings.set(topic.id,initial());
    openTopic();
  };
  play.onclick=toggle;
  for(const b of room.querySelectorAll('[data-topic]')) b.onclick=()=>{
    topic=experiments.find(t=>t.id===b.dataset.topic);
    openTopic();
  };
  for(const b of room.querySelectorAll('[data-side]')) b.onclick=()=>run([pair[Number(b.dataset.side)]]);
  for(const b of room.querySelectorAll('[data-layer]')) b.onclick=()=>{
    state.layer=b.dataset.layer;
    controls();
    score.dataset.layer=state.layer;
    run(pair);
  };
  options.onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    const value=b.dataset.option;
    if(topic.id==='progression') {
      state.sequence[state.slot]=value;
      load(1);
      chord(state.slot);
    } else {
      if(topic.id==='third') state.root=value;
      else state.ending=Number(value);
      load(topic.id==='third'?0:1);
      run(topic.id==='third'?pair:[take]);
    }
    options.querySelector(`[data-option="${value}"]`).focus({preventScroll:true});
  };
  score.onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    if(b.hasAttribute('data-point')) point(Number(b.dataset.point));
    else chord(Number(b.dataset.chord));
  };
  neck.onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    const midi=Number(b.dataset.midi);
    if(take.notes.length) point(take.notes[cursor]?.midi===midi?cursor:take.notes.findIndex(n=>n.midi===midi));
    else {
      pause();
      const note=voicing(take.chords[cursor]).find(n=>n.midi===midi);
      highlight([note]);
      $('#labCue').textContent=locationOf(note);
      sound([midi]);
    }
  };
  openTopic();
  return {pause(){explorer.pause();pause();},toggle(){if(exploring) explorer.toggle();else toggle();},
    step(d){if(exploring) explorer.step(d);else step(d);}};
}
