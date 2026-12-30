import { matchSequence,heardLabel } from './echo.mjs';
import { locations, targetsFor, names, movement, pitch, position } from './intervals.mjs';
import { frequency } from './music.mjs';
import { mapWidths, hardware } from './neck.mjs';
import { drillClock, silence, sound } from './audio.mjs';
import { icon } from './icons.mjs';

const $=selector=>document.querySelector(selector);
const common=[0,12,3,4,5,7];
const colors=['lower','same','higher'];
const hz=n=>frequency(n.midi).toFixed(1)+' Hz';
const intervalButton=i=>`<button data-size="${i}">${names[i]}</button>`;

export function initIntervalMap(tuner) {
  const stage=$('#mapStage'), viewport=$('#mapScroll'), routes=$('#routes');
  const offset=$('#mapOffset');
  viewport.onscroll=()=>offset.value=viewport.scrollLeft;
  offset.oninput=()=>viewport.scrollLeft=Number(offset.value);
  const extra=$('#moreDistances'), landings=$('#landings');
  let limit=12, size=0, anchor, selected, points, matches;
  const cells=new Map();
  const attempt=$('#mapTry'),message=$('#mapTask');
  let connected=false,round=null,original='',demoTimer;
  function resetTry(){
    if(demoTimer) silence();
    clearTimeout(demoTimer);
    demoTimer=undefined;
    round=null;
    attempt.setAttribute('aria-pressed','false');
    attempt.querySelector('span').textContent='真琴跟弹';
    message.className='';
    message.textContent=original;
    stage.querySelector('.trying')?.classList.remove('trying');
  }
  function prompt(){
    const n=round.index?selected:anchor;
    stage.querySelector('.trying')?.classList.remove('trying');
    cells.get(n.id).classList.add('trying');
    message.className=round.index?'ok':'';
    const label=round.index?size?'✓ 接着弹':'✓ 止音后再弹一次':'先弹基准音';
    message.textContent=label+' '+pitch(n,anchor)+' · '+position(n);
    showPair(!round.index);
  }
  attempt.onclick=()=>{
    if(!connected) return $('#guitarConfig').click();
    if(round) return resetTry();
    silence();
    round=matchSequence([anchor,selected]);
    attempt.setAttribute('aria-pressed','true');
    attempt.querySelector('span').textContent='退出跟弹';
    prompt();
  };
  function listen(midi,now){
    if(!round || !connected) return;
    const result=round.listen(midi,now,!!demoTimer || !!document.querySelector('dialog[open],#lvSettings:popover-open'));
    if(!result) return;
    if(result.delta){
      const n=round.index?selected:anchor;
      message.className='miss';
      message.textContent='听到 '+heardLabel(midi)+'，试试'+position(n)+' 的 '+pitch(n,anchor)+'。';
    }else if(result.done){
      resetTry();
      message.className='ok';
      message.textContent='✓ '+pitch(anchor)+' 和 '+pitch(selected,anchor)+' 都弹对了。'+(size?'再换个音程试试。':'同音异位只核对音高。');
      attempt.querySelector('span').textContent='再弹一次';
    }else prompt();
  }
  const color=n=>colors[1+Math.sign(n.midi-anchor.midi)];
  const relation=n=>n.midi===anchor.midi?'同音':(n.midi>anchor.midi?'高':'低')+names[size];
  const get=id=>points.find(n=>n.id===id);

  $('#distances').innerHTML=common.map(intervalButton).join('')+
    `<button id="moreSizes" aria-controls="moreDistances" aria-expanded="false"><span>更多</span>${icon('down')}</button>`;
  extra.innerHTML=names.map((_,i)=>common.includes(i)?'':intervalButton(i)).join('');

  function expand(open) {
    extra.hidden=!open;
    $('#moreSizes').setAttribute('aria-expanded',open);
  }
  $('#moreSizes').onclick=()=>expand(extra.hidden);
  for (const b of document.querySelectorAll('[data-size]')) {
    b.onclick=()=>{
      size=Number(b.dataset.size);
      if (!extra.hidden) {
        expand(false);
        if (extra.contains(b)) $('#moreSizes').focus({preventScroll:true});
      }
      update();
      hear();
    };
  }
  const noteSwitch=$('#mapNames');
  noteSwitch.checked=!matchMedia('(max-width:650px)').matches;
  noteSwitch.onchange=()=>stage.classList.toggle('hide-names',!noteSwitch.checked);
  noteSwitch.onchange();
  for (const b of document.querySelectorAll('[data-frets]')) b.onclick=()=>{
    const next=Number(b.dataset.frets);
    if (next===limit) return;
    limit=next;
    // Keep the same pitch if possible, otherwise use its lower octave on this string.
    const previous=anchor, target=selected?.id;
    const scroll=viewport.scrollLeft;
    build();
    anchor=get(previous.id) ?? points.find(n=>n.midi===previous.midi) ?? get(previous.string+'-'+(previous.fret-12));
    silence();
    viewport.scrollLeft=scroll;
    update(target,true);
  };

  function build() {
    points=locations(limit,tuner.strings());
    const frets=Array.from({length:limit},(_,i)=>i+1);
    const button=n=>`<button data-point="${n.id}"><span></span></button>`;
    $('#mapOpen').innerHTML=points.filter(n=>!n.fret).map(button).join('');
    $('#mapNeck').innerHTML=hardware(frets)+points.filter(n=>n.fret).map(button).join('');
    $('#mapNumbers').innerHTML=frets.map(f=>`<span>${f}</span>`).join('');
    cells.clear();
    for (const b of stage.querySelectorAll('[data-point]')) cells.set(b.dataset.point,b);
    for (const b of document.querySelectorAll('[data-frets]')) b.setAttribute('aria-pressed',Number(b.dataset.frets)===limit);
    resize();
  }

  function resize() {
    if (!viewport.clientWidth) return;
    const lead=$('#mapOpen').offsetWidth+stage.querySelector('.strings').offsetWidth;
    const dot=stage.querySelector('button span').offsetWidth;
    const widths=mapWidths(limit,viewport.clientWidth-lead,dot);
    stage.style.width=lead+widths.reduce((sum,w)=>sum+w,0)+'px';
    stage.style.setProperty('--columns',widths.map(w=>w+'px').join(' '));
    offset.max=viewport.scrollWidth-viewport.clientWidth;
    offset.style.setProperty('--handle',100*viewport.clientWidth/viewport.scrollWidth+'%');
    offset.value=viewport.scrollLeft;
    $('#mapPan').hidden=Number(offset.max)<2;
    $('#mapPan span').textContent=limit+' 品';
  }

  function update(target,keepAnchor=false) {
    matches=targetsFor(points,anchor,size);
    // Prefer a nearby playable shape on another string and an ascending example.
    const rank=n=>Number(n.midi<anchor.midi)*50+Number(n.string===anchor.string)*20+
      Math.abs(n.fret-anchor.fret)+Math.abs(n.string-anchor.string)*2;
    selected=matches.find(n=>n.id===target) ?? [...matches].sort((a,b)=>rank(a)-rank(b))[0];
    for (const b of document.querySelectorAll('[data-size]')) b.setAttribute('aria-pressed',size===Number(b.dataset.size));
    $('#moreSizes span').textContent=common.includes(size)?'更多':names[size];
    $('#moreSizes').classList.toggle('active',!common.includes(size));
    $('#mapLegend').innerHTML='<span class="origin">基准音</span>'+(size===0?
      '<span class="same">同音异位</span>':
      `<span class="higher">高 ${size} 个半音</span><span class="lower">低 ${size} 个半音</span>`);
    $('#matches').textContent=`目标音位 · ${matches.length} 处`;
    landings.innerHTML=matches.map(n=>`<button data-destination="${n.id}" class="${color(n)}">
      <b>${pitch(n,anchor)}</b><span>${position(n)}</span>${icon('sound')}</button>`).join('');
    paint(keepAnchor);
  }

  function paint(keepAnchor=false) {
    resetTry();
    attempt.disabled=!selected;
    for (const n of points) {
      const b=cells.get(n.id);
      const target=matches.includes(n);
      const label=target?pitch(n,anchor):pitch(n);
      b.className=n===anchor?'origin':target?color(n):'plain';
      b.classList.toggle('chosen',n===selected);
      b.firstChild.textContent=n===anchor || target?label:n.name;
      b.classList.toggle('accidental',b.firstChild.textContent.length===3);
      b.classList.toggle('double-sign',b.firstChild.textContent.length>3);
      const detail=n===anchor?'基准音':target?relation(n):'设为基准音';
      b.title=`${position(n)} · ${label} · ${detail}`;
      b.setAttribute('aria-label',b.title);
    }
    for (const b of landings.children) b.setAttribute('aria-pressed',b.dataset.destination===selected?.id);
    $('#promote').hidden=!selected;
    $('#sequential').disabled=$('#simultaneous').disabled=!selected;
    const info=(n,kind)=>`<div class="pair-note ${kind}"><b>${pitch(n,anchor)}</b><div>${position(n)}<small>${hz(n)}</small></div></div>`;
    const delta=selected && selected.midi-anchor.midi;
    const caption=size===0?'同度':(delta>0?'上行':'下行')+names[size];
    $('#pairInfo').innerHTML=info(anchor,'origin')+(selected?
      `<div class="pair-step"><strong>${caption} · ${size} 半音</strong><small>${movement(anchor,selected)}</small></div>`+
      info(selected,color(selected)):'<span>当前范围没有其他同音位置</span>');
    $('#mapTask').textContent=!selected?'换个基准音，找一找同音异位。':size===0?
      '先后听两个 '+pitch(anchor)+'，再选八度，听听音高怎么变。':
      size===12?'先后听同名的两个音，哪一个更高？':'先后听两个音，再同时听，留意它们叠在一起的感觉。';
    original=message.textContent;
    $('#mapTip').textContent=tip();
    drawLines();
    showPair(keepAnchor);
  }

  function tip() {
    if (!selected) return limit===12?'试试切到 1–24 品，或点别的基准音。':'换一个基准音，试试指板中间的位置。';
    if (!size) return '这些位置的音高完全相同。试着在真琴上轮流弹，听听不同琴弦的音色。';
    if (selected.string===anchor.string) return '同弦每移动一品，音高就变一个半音。这里可以合成两个音一起听，真琴上同一根弦只能依次弹。';
    const delta=selected.midi-anchor.midi;
    const along=selected.fret-anchor.fret;
    const gap=delta-along;
    const signed=n=>n>0?'+'+n:String(n);
    return '从 '+anchor.string+' 弦到 '+selected.string+' 弦，空弦音高变化 '+signed(gap)+' 半音，品位变化 '+signed(along)+' 半音，合计 '+signed(delta)+' 半音。';

  }

  // Measure the real cells so the overlay follows fret taper, open strings and resizing.
  function drawLines() {
    if (!stage.offsetWidth || !anchor) return;
    const box=stage.getBoundingClientRect();
    function centre(n) {
      const r=cells.get(n.id).getBoundingClientRect();
      return [r.left-box.left+r.width/2,r.top-box.top+r.height/2];
    }
    const [x,y]=centre(anchor);
    const radius=cells.get(anchor.id).firstChild.offsetWidth/2;
    routes.innerHTML=matches.map(n=>{
      const [u,v]=centre(n);
      const t=Math.min(.5,radius/Math.hypot(u-x,v-y));
      return `<line x1="${x+(u-x)*t}" y1="${y+(v-y)*t}" x2="${u-(u-x)*t}" y2="${v-(v-y)*t}" class="${color(n)} ${n===selected?'solid':''}"/>`;
    }).join('');
  }

  function showPair(keepAnchor=false) {
    if (!viewport.clientWidth) return;
    const origin=stage.getBoundingClientRect().left;
    const centre=n=>{
      const r=cells.get(n.id).getBoundingClientRect();
      return r.left-origin+r.width/2;
    };
    const a=centre(anchor), b=selected?centre(selected):a;
    const pad=cells.get(anchor.id).firstChild.offsetWidth/2+5;
    const width=viewport.clientWidth;
    let left=Math.min(a,b)-pad, right=Math.max(a,b)+pad;
    if (keepAnchor || right-left>width) {
      const focus=keepAnchor?a:b;
      left=focus-pad;
      right=focus+pad;
    }
    viewport.scrollLeft=Math.max(right-width,Math.min(left,viewport.scrollLeft));
  }

  function hear(together=false) {
    if(round){
      silence();
      const clock=drillClock();
      if(!clock) return;
      const start=clock.now()+.02, gap=together?0:.68;
      clock.schedule(start,anchor,0,.56);
      clock.schedule(start+gap,selected,0,.56);
      message.textContent='试听结束后继续跟弹。';
      clearTimeout(demoTimer);
      demoTimer=setTimeout(()=>{
        demoTimer=undefined;
        prompt();
      },790+gap*1000);
      return;
    }
    if (!selected) return sound([anchor.midi]);
    sound([anchor.midi,selected.midi],together?0:.68);
  }
  function choose(n) {
    selected=n;
    paint();
    hear();
  }
  function setAnchor(n) {
    anchor=n;
    update();
    sound([n.midi]);
  }
  stage.onclick=e=>{
    const cell=e.target.closest('[data-point]');
    if (!cell) return;
    const n=get(cell.dataset.point);
    if (n===anchor) {resetTry();sound([n.midi]);}
    else if (matches.includes(n)) choose(n);
    else setAnchor(n);
  };
  landings.onclick=e=>{
    const b=e.target.closest('[data-destination]');
    if (b) choose(get(b.dataset.destination));
  };
  $('#mapReset').onclick=()=>{
    size=0;
    expand(false);
    setAnchor(get('4-7'));
  };
  $('#promote').onclick=()=>setAnchor(selected);
  function playPair(together) {
    hear(together);
    const top=$('.map-inspector').getBoundingClientRect().top;
    const bottom=viewport.getBoundingClientRect().bottom;
    if(top>0 && bottom>innerHeight) window.scrollBy(0,Math.min(top,bottom-innerHeight+8));
  }
  $('#sequential').onclick=()=>playPair(false);
  $('#simultaneous').onclick=()=>playPair(true);
  const refresh=()=>{resize();drawLines();showPair();};
  new ResizeObserver(refresh).observe(viewport);
  build();
  anchor=get('4-7');
  update();
  return {retune(){
    const id=anchor.id;
    build();
    anchor=get(id);
    update();
  },reveal:refresh,pause:resetTry,listen,setConnected(value){
    connected=value;
    if(!connected) resetTry();
  }};
}
