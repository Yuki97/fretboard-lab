import { patterns, measure, eventFor, nextSlot, cycleOf, startBar, soundingIndex } from './rhythm.mjs';
import { startTransport } from './transport.mjs';
import { basicName, midiOn, pitchName } from './music.mjs';
import { drillClock, silence } from './audio.mjs';
import { icon } from './icons.mjs';

const $=s=>document.querySelector(s);
const label=n=>pitchName(n.midi,basicName(n.midi));
const position=n=>n.string+' 弦'+(n.fret?' '+n.fret+' 品':'空弦');
const instruction=s=>s.rest?'止音':!s.note?'延音':(s.stroke==='↓'?'下拨':'上拨')+(s.accent?' · 重音':'');
const spoken=count=>({e:'衣','&':'和',a:'啊'}[count] || count);

// One-line rhythmic notation. Tied eighths show the offbeat sustain over a beat.
function notation(pattern,slots,width,small=false) {
  const id=pattern.id, div=pattern.division, cell=width/slots.length;
  const x=i=>cell*(i+.5);
  let art=small?'':`<path d="M0 57H${width}" stroke="#ccd1d9" stroke-width="1.6"/>`;
  const beam=(a,b,y)=>`<path d="M${x(a)+6} ${y}H${x(b)+8}" stroke="currentColor" stroke-width="5"/>`;
  slots.forEach((slot,i)=>{
    const cx=x(i),sy=23;
    if (slot.rest) {
      art+=`<path fill="currentColor" d="M${cx+6} 37l-9 32h-3l7-23q-13 4-11-5a4 4 0 1 1 8 1q4 0 8-5Z"/>`;
      return;
    }
    if (!slot.note && id!=='sync') return;
    art+=`<ellipse cx="${cx}" cy="57" rx="8.8" ry="6" transform="rotate(-20 ${cx} 57)" fill="currentColor"/>
      <path d="M${cx+7} 56V${sy}" stroke="currentColor" stroke-width="2.3"/>`;
    if (slot.accent) art+=`<path d="M${cx-5} 5l16 5-16 5" stroke="currentColor" stroke-width="2.4" fill="none"/>`;
    if (id==='rest') art+=`<path d="M${cx+6} 22q20 14 9 24q4-10-9-14Z" fill="currentColor"/>`;
    if (id==='sync' && !slot.note) art+=`<path d="M${x(i-1)} 66q${cell/2} 19 ${cell} 0" fill="none" stroke="currentColor" stroke-width="2.2"/>`;
    if (i%div || div===1 || id==='rest') return;
    const end=i+div-1;
    art+=beam(i,end,sy+2);
    if (id==='sixteenth') art+=beam(i,end,sy+10);
    if (id==='dotted') art+=`<circle cx="${cx+15}" cy="52" r="2.8" fill="currentColor"/>`+beam(end-.55,end,sy+10);
    if (id==='triplet') art+=`<text x="${x(i+1)}" y="17" text-anchor="middle" fill="currentColor" font-size="18" font-weight="bold">3</text>`;
  });
  return `<svg viewBox="0 0 ${width} 80" aria-hidden="true">${art}</svg>`;
}

export function initRhythm() {
  const room=$('#rhythm'),score=$('#rhScore'),play=$('#rhPlay'),listen=$('#rhListen');
  const tempo=$('#rhTempo'),source=$('#rhString'),limit=$('#rhLimit'),countIn=$('#rhCount');
  const click=$('#rhClick'),demo=$('#rhDemo'),subdivide=$('#rhSub');
  const progress=$('#rhProgress'),phase=$('#rhPhase'),action=$('#rhAction'),roundLabel=$('#rhRound');
  let pattern=patterns[0],bar,state=startBar(),stop,preview,alternate=false,pent=false,bpm=60;
  let status='ready';
  const cells=[];
  const pressed=(buttons,active)=>buttons.forEach(b=>b.setAttribute('aria-pressed',active(b)));
  const thumbnail=p=>{
    const length=p.id==='sync'||p.id==='accent'?4:p.division;
    const art=notation(p,measure(p,'6').slice(0,length),Math.max(62,length*32),true);
    return `<button data-rhythm="${p.id}">${art}<span>${p.name}</span></button>`;
  };
  $('#rhPatterns').innerHTML=patterns.map(thumbnail).join('');
  for (let s=6;s>=1;s--) source.add(new Option(s+' 弦空弦 · '+basicName(midiOn(s,0)),s));

  function drawScore() {
    const div=pattern.division;
    score.style.setProperty('--division',div);
    score.classList.toggle('dense',div>=3);
    score.classList.toggle('pent',pent);
    score.replaceChildren();
    cells.length=0;
    for (let beat=0;beat<4;beat++) {
      const block=document.createElement('div');
      block.className='rh-beat';
      for (const s of bar.slice(beat*div,beat*div+div)) {
        const b=document.createElement('button'),i=cells.length;
        const symbol=s.stroke || (s.rest?'休':'延');
        b.className=s.rest?'rest':!s.note?'hold':s.accent?'accent':'';
        const detail=!s.note?(s.rest?'止音':'保持'):pent?
          `<span>${s.note.string}弦</span><span>${s.note.fret}品</span>`:s.accent?'重音':instruction(s);
        const rail=s.note?`<i class="rh-length" style="--length:${s.length}"></i>`:'';
        b.innerHTML=`<b>${s.count}</b>${rail}<strong>${symbol}</strong><small>${detail}</small>`;
        b.setAttribute('aria-label',`第 ${beat+1} 拍第 ${i%div+1} 格，数「${spoken(s.count)}」，${instruction(s)} ${s.note?position(s.note):''}`);
        b.onclick=()=>seek(i);
        cells.push(b);
        block.append(b);
      }
      score.append(block);
    }
    engrave();
  }
  function engrave() {
    if (!score.clientWidth) return;
    const scale=parseFloat(getComputedStyle(score).getPropertyValue('--symbol'))/80;
    // Two beats per SVG keep syncopated ties continuous even on narrow screens.
    const half=bar.length/2;
    for (const row of [0,1]) {
      const beat=score.children[2*row];
      beat.querySelector('svg')?.remove();
      const slots=bar.slice(row*half,(row+1)*half);
      beat.insertAdjacentHTML('beforeend',notation(pattern,slots,beat.getBoundingClientRect().width*2/scale));
    }
  }
  new ResizeObserver(engrave).observe(score);

  function mark(elapsed=0) {
    const {count,index}=state;
    const beats=count?4-count+elapsed:(index+elapsed)/pattern.division;
    progress.style.setProperty('--elapsed',(status==='done'?100:beats*25)+'%');
    if(count || status!=='playing') return;
    const start=soundingIndex(bar,index);
    if(start>=0) cells[start].style.setProperty('--fill',(index-start+elapsed)/bar[start].length*100+'%');
  }

  function paint() {
    const {count,index,round}=state,slot=bar[index],done=status==='done',paused=status==='paused';
    const beat=count?5-count:Math.floor(index/pattern.division)+1;
    const example=!!preview || (alternate && round%2===1);
    const cycle=cycleOf(round,alternate);
    const outOf=limit.value==='0'?'':' / '+limit.value;
    const listening=!count && !done && example;
    room.classList.toggle('rh-listening',listening);
    room.classList.toggle('preparing',!!count);
    room.classList.toggle('finished',done);
    const start=count || done?-1:soundingIndex(bar,index);
    cells.forEach((el,i)=>{
      const active=!count && !done && i===index;
      el.classList.toggle('current',active);
      el.classList.toggle('in-beat',!count && !done && Math.floor(i/pattern.division)+1===beat);
      el.classList.toggle('sounding',i===start);
      if(active) el.setAttribute('aria-current','step');
      else el.removeAttribute('aria-current');
      if(i!==start) el.style.removeProperty('--fill');
    });
    for(const [i,el] of [...progress.children].entries()) el.classList.toggle('on',!done && i+1===beat);
    progress.setAttribute('aria-label',done?'本组完成':(count?'预备':'')+'第 '+beat+' 拍');
    const role=preview?'试听':example?'听示范':alternate?'轮到你':'跟着弹';
    const stage=done?'完成':paused?'已暂停':count?'预备拍':status==='inspect'?'看动作':role;
    if(phase.textContent!==stage) phase.textContent=stage;
    const symbol=done?'✓':count?beat:slot.stroke || (slot.rest?'休':'延');
    const what=done?'练完 '+cycle+' 轮':count?'先数 4 拍':instruction(slot)+' · 数「'+spoken(slot.count)+'」';
    const detail=done?'每一拍都稳吗？':count?(example?'数完先听示范':'数完再开始弹'):
      slot.note?position(slot.note)+' · '+label(slot.note):slot.rest?'轻触琴弦止音':'保持上一音，不再拨';
    action.innerHTML=`<b>${symbol}</b><div>${what}<small>${detail}</small></div>`;
    const title=done?'再练一组':preview?'只听一小节':count?'预备 '+beat+' / 4':'第 '+cycle+outOf+' 轮';
    let hint=alternate?(example?'下小节你弹':'下小节听示范'):'第 '+beat+' 拍';
    if(done) hint='按播放重新开始';
    else if(preview) hint='听完自动停';
    else if(paused) hint=role+' · 从第 1 拍继续';
    else if(count) hint=role;
    else if(status==='ready') hint=alternate?'一听一弹算一轮':'一小节算一轮';
    else if(status==='inspect') hint='播放从第 1 拍开始';
    else if(!example && cycle===Number(limit.value)) hint='本小节结束后停';
    else if(alternate && beat===4) hint=example?'下一拍你弹':'下一拍听示范';
    roundLabel.innerHTML=`<strong>${title}</strong><small>${hint}</small>`;
    mark();
  }

  function updatePlay() {
    const running=!!stop && !preview;
    const text=running?'暂停节奏练习':status==='paused'?'继续节奏练习':status==='done'?'再练一组':'开始节奏练习';
    play.innerHTML=icon(running?'pause':'play');
    play.title=text+'（空格）';
    play.setAttribute('aria-label',text);
    listen.setAttribute('aria-pressed',!!preview);
    listen.querySelector('span').textContent=preview?'停止试听':'听一小节';
  }
  function settle(next) {
    stop=undefined;
    if(preview) {
      ({state,status}=preview);
      preview=null;
    } else {
      status=next;
      if(state.count) state=startBar(state.round);
    }
    paint();
    updatePlay();
  }
  function pause() {
    if (!stop) return;
    stop();
    settle('paused');
  }
  function reset() {
    pause();
    silence();
    state=startBar();
    status='ready';
    $('#rhWarning').hidden=true;
    updatePlay();
    paint();
  }
  function seek(index) {
    pause();
    silence();
    state={...startBar(status==='done'?1:state.round),index};
    status='inspect';
    updatePlay();
    paint();
    const origin=soundingIndex(bar,index);
    if(origin<0) return;
    const {note,duration,level}=eventFor({...state,index:origin},{bar,bpm,demo:true});
    const clock=drillClock();
    if(clock) clock.schedule(clock.now()+.02,note,0,duration,level);
  }
  function step(delta) {
    seek((state.index+bar.length+delta)%bar.length);
  }

  function keepVisible() {
    const top=$('.rh-coach').getBoundingClientRect().top-8;
    const bottom=play.getBoundingClientRect().bottom+12;
    if(top<0) window.scrollBy(0,top);
    else if(bottom>innerHeight) window.scrollBy(0,Math.min(top,bottom-innerHeight));
  }

  function start(once) {
    $('#rhWarning').hidden=true;
    if(once) preview={state,status};
    state=startBar(once || status==='done'?1:state.round,!once && countIn.checked);
    status='playing';
    const plan={alternate:!once && alternate,limit:once?1:Number(limit.value)};
    let tempoNow=bpm;
    stop=startTransport(state,cursor=>{
      // Apply a new tempo at a beat boundary, never in the middle of a
      // sustained note that is already scheduled on the audio clock.
      const s=bar[cursor.index];
      if(cursor.count || (s.beat && s.note)) tempoNow=bpm;
      const event=eventFor(cursor,{bar,bpm:tempoNow,...plan,click:click.checked,
        subdivide:subdivide.checked,demo:once || demo.checked});
      return {...event,next:nextSlot(cursor,bar,plan)};
    },(cursor,next,elapsed,changed)=>{
      if (changed) {
        state=cursor;
        paint();
      }
      mark(elapsed);
    },()=>{
      pause();
      $('#rhWarning').hidden=false;
    },()=>settle('done'));
    if(!stop) {
      settle('paused');
      $('#rhWarning').hidden=false;
      return;
    }
    updatePlay();
    paint();
    keepVisible();
  }
  function toggle() {
    if (stop && !preview) return pause();
    if (preview) pause();
    start(false);
  }
  listen.onclick=()=>{
    if(preview) return pause();
    pause();
    start(true);
  };

  function rebuild() {
    pause();
    bar=measure(pattern,pent?'pent':source.value);
    $('#rhName').textContent=pattern.name;
    $('#rhSummary').textContent=pattern.summary;
    $('#rhTip').textContent=pattern.tip;
    $('#rhKey').textContent=bar.some(s=>s.rest)?'实线响，虚线停':bar.some(s=>!s.note)?
      '一条实线只拨一次，延音时让弦继续响':'↓ 向地面下拨　↑ 向上拨';
    source.parentElement.hidden=pent;
    demo.parentElement.hidden=alternate;
    $('#rhSubLabel').textContent='细分拍 · 每拍 '+pattern.division+' 声';
    showSubdivision();
    pressed(document.querySelectorAll('[data-rhythm]'),b=>b.dataset.rhythm===pattern.id);
    pressed(document.querySelectorAll('[data-source]'),b=>b.dataset.source===(pent?'pent':'open'));
    pressed(document.querySelectorAll('[data-alternate]'),b=>b.dataset.alternate===String(alternate));
    drawScore();
    reset();
  }
  $('#rhPatterns').onclick=e=>{
    const b=e.target.closest('[data-rhythm]');
    if(!b || b.dataset.rhythm===pattern.id) return;
    pattern=patterns.find(p=>p.id===b.dataset.rhythm);
    rebuild();
  };
  for (const b of document.querySelectorAll('[data-source]')) b.onclick=()=>{
    const next=b.dataset.source==='pent';
    if(next===pent) return;
    pent=next;
    rebuild();
  };
  for (const b of document.querySelectorAll('[data-alternate]')) b.onclick=()=>{
    const next=b.dataset.alternate==='true';
    if(next===alternate) return;
    alternate=next;
    rebuild();
  };
  function setTempo(value) {
    bpm=Math.max(30,Math.min(180,Math.round(value)||60));
    tempo.value=bpm;
  }
  tempo.onchange=()=>setTempo(Number(tempo.value));
  $('#rhSlower').onclick=()=>setTempo(bpm-5);
  $('#rhFaster').onclick=()=>setTempo(bpm+5);
  function showSubdivision() {
    subdivide.parentElement.hidden=pattern.division===1 || !click.checked;
  }
  click.onchange=showSubdivision;
  source.onchange=rebuild;
  limit.onchange=reset;
  play.onclick=toggle;
  $('#rhForward').onclick=()=>step(1);
  $('#rhBack').onclick=()=>step(-1);
  $('#rhReset').onclick=reset;
  rebuild();
  return {pause,toggle,step,engrave};
}
