import { defaultKey, jamKey, lessonTip, levels, styles, positions, landing, progression, advance, arrange } from './jam.mjs';
import { jamNote, describeNote, matchingFrets, suggestLanding } from './jam-live.mjs';
import { keys,basicName } from './music.mjs';
import { mix, playBeat } from './jam-audio.mjs';
import { fretColumns, hardware } from './neck.mjs';
import { icon } from './icons.mjs';
import { sound, silence } from './audio.mjs';
import { startTransport } from './transport.mjs';

const $=s=>document.querySelector(s);
const fresh=(bar=0)=>({bar,beat:0,round:1,count:0});

function mixer() {
  for (const [id,name,volume] of [['drums','鼓组',80],['bass','贝斯',80],['keys','键盘',70]]) {
    const strip=document.createElement('div');
    strip.innerHTML=`<button aria-pressed="true">${icon(id)}${name}</button>
      <input type="range" min="0" max="100" value="${volume}" aria-label="${name}音量"><output></output>`;
    const [button,slider,value]=strip.children;
    function update(on) {
      button.setAttribute('aria-pressed',on);
      button.title=(on?'关闭':'开启')+name;
      strip.classList.toggle('off',!on);
      slider.style.setProperty('--volume',slider.value+'%');
      value.textContent=on?slider.value:'静音';
      mix(id,on?Number(slider.value)/100:0);
    }
    button.onclick=()=>update(button.getAttribute('aria-pressed')!=='true');
    slider.oninput=()=>update(true);
    update(true);
    $('#jamMix').append(strip);
  }
}

export function initJam(tuner) {
  const genres=$('#jamStyles'),steps=$('#jamLevels'),bars=$('#jamBars');
  const play=$('#jamPlay'),tempo=$('#jamTempo'),repeat=$('#jamRepeat');
  let key=jamKey(defaultKey.root,false,tuner.strings());
  const heading=$('#jam .room-name');
  heading.insertAdjacentHTML('beforeend','<label class="select"><select id="jamKey" aria-label="伴奏调性"></select>'+icon('down')+'</label>');
  const picker=$('#jamKey');
  for(const mode of ['小调','大调']){
    const group=document.createElement('optgroup');
    group.label=mode;
    for(const root of keys) group.append(new Option(root+' '+mode));
    picker.append(group);
  }
  picker.onchange=()=>{
    const [root,mode]=picker.value.split(' ');
    setKey(root,mode==='大调');
  };
  function setKey(root,major=false){
    select(genre,level,jamKey(root,major,tuner.strings()));
  }
  const quick=document.createElement('button');
  quick.className='quick-start primary';
  quick.onclick=toggle;
  heading.append(quick);
  const neck=$('#jamNeck'),compact=matchMedia('(max-width:650px)');
  let level=0,genre=0,bpm=Number(tempo.value),cursor=fresh(),stop,sequence,score;
  let dots=[];
  let connected=false,heard=null,recent=null,lastSignal=0,frets;
  const feedback=document.createElement('div');
  feedback.id='jamLive';
  feedback.hidden=true;
  feedback.innerHTML='<strong></strong><span></span>';
  $('#jamBoard').before(feedback);
  const [reading,suggestion]=feedback.children;
  mixer();
  genres.innerHTML=styles.map(s=>`<button>${s.name}</button>`).join('');
  steps.innerHTML=levels.map((name,i)=>`<button><b>Lv.${i+1}</b>${name}</button>`).join('');
  [...genres.children].forEach((b,i)=>b.onclick=()=>{if(i!==genre) select(i,level);});
  [...steps.children].forEach((b,i)=>b.onclick=()=>{if(i!==level) select(genre,i);});


  function drawBoard() {
    $('#jamStrings').innerHTML=key.strings.toReversed().map((m,i)=>`<div>${i+1}<b>${basicName(m)}</b></div>`).join('');
    const width=compact.matches?key.width:Math.max(key.width,8);
    const start=Math.max(1,key.first-Math.floor((width-key.width)/2));
    frets=Array.from({length:width},(_,i)=>start+i);
    neck.classList.toggle('wide-jam',width>5);
    $('#jamBoard').style.setProperty('--columns',fretColumns(frets));
    $('#jamFrets').innerHTML=frets.map(f=>`<span>${f}</span>`).join('');
    neck.innerHTML=hardware(frets,f=>f>=key.first && f<key.first+key.width);
    const available=positions(level,key);
    dots=positions(4,key).map(note=>{
      const enabled=available.includes(note);
      const el=document.createElement(enabled?'button':'span');
      el.style.gridArea=note.string+' / '+(frets.indexOf(note.fret)+1);
      el.innerHTML='<b>'+note.name+'</b>';
      if (enabled) {
        el.title=note.string+' 弦 '+note.fret+' 品 · '+note.name;
        el.setAttribute('aria-label',el.title);
        el.onclick=()=>{
          sound([note.midi],0,!!stop);
          el.firstChild.animate([{transform:'scale(.85)'},{transform:'scale(1.12)'},{transform:'none'}],220);
        };
      } else el.setAttribute('aria-hidden','true');
      neck.append(el);
      return {el,note,enabled};
    });
    [...$('#jamStrings').children].forEach((el,i)=>el.classList.toggle('active',available.some(n=>n.string===i+1)));
  }

  function paintLive(){
    neck.querySelectorAll('.jam-heard').forEach(marker=>marker.remove());
    if(!connected) return;
    const {bar,count}=cursor;
    const chord=sequence[bar];
    if(heard===null) reading.textContent='拨一个音，看看它和 '+chord+' 的关系';
    else {
      const {name,role}=describeNote(heard,chord,key);
      const spots=matchingFrets(heard,frets[0],frets.at(-1),key.strings);
      reading.textContent=name+' · '+chord+' '+role+(spots.length?'':' · 当前把位外');
      for(const {string,fret} of spots){
        const marker=document.createElement('span');
        marker.className='jam-heard';
        if(dots.some(({el,note})=>note.string===string && note.fret===fret && el.classList.contains('target'))) marker.classList.add('on-target');
        marker.setAttribute('aria-hidden','true');
        marker.style.gridArea=string+' / '+(frets.indexOf(fret)+1);
        marker.innerHTML='<b>'+jamNote(heard,key)+'</b>';
        neck.append(marker);
      }
    }
    const target=suggestLanding(recent,level,sequence,cursor,repeat.checked,key);
    const {string,fret,name}=target.note;
    suggestion.textContent=(count?'开头 ':repeat.checked?'循环 ':'下小节 ')+target.chord+' · 试试 '+name+'（'+string+' 弦 '+fret+' 品）';
  }

  function clearLive(){
    heard=recent=null;
    lastSignal=0;
    paintLive();
  }
  function setConnected(value){
    connected=value;
    feedback.hidden=!connected;
    clearLive();
  }
  function listen(midi,now){
    if(!connected) return;
    if(midi!==null) {lastSignal=now;recent=midi;}
    else if(now-lastSignal<160) return;
    if(midi===heard) return;
    heard=midi;
    paintLive();
  }

  function paint() {
    const {bar,beat,round,count}=cursor;
    const chord=sequence[bar];
    const names=new Set();
    for(const {el,note,enabled} of dots) {
      const target=enabled && landing(note,level,chord,key);
      el.classList.toggle('target',target);
      if (target) names.add(note.name);
    }
    if(level===0){
      const tonic=positions(0,key)[0];
      $('#jamTarget').textContent=!count && beat%2?'留空 · 听鼓':(count?'准备':'拨')+' 1 弦 '+tonic.fret+' 品';
    }else $('#jamTarget').textContent=(level===4?'建议落音':'主音')+'  '+[...names].join(' · ');
    $('#jamBeat').textContent=count?'预备 '+(5-count)+' / 4':'第 '+round+' 轮 · 第 '+(beat+1)+' 拍';
    [...bars.children].forEach((b,i)=>{
      b.setAttribute('aria-pressed',bar===i);
      b.classList.toggle('skip',repeat.checked && bar!==i);
      [...b.lastElementChild.children].forEach((tick,j)=>{
        tick.classList.toggle('live',bar===i && j===(count?4-count:beat));
      });
    });
    play.innerHTML=icon(stop?'pause':'play');
    quick.innerHTML=play.innerHTML+(stop?'暂停':'跟练');
    play.title=stop?'暂停伴奏':'播放伴奏';
    play.setAttribute('aria-label',play.title);
    if(connected) paintLive();
  }

  function pause() {
    if (!stop) return;
    stop();
    stop=null;
    cursor={...cursor,count:0,beat:0};
    paint();
  }
  function start(count) {
    $('#jamWarning').hidden=true;
    const initial={...cursor,beat:0,count};
    stop=startTransport(initial,s=>{
      const next=advance(s,repeat.checked);
      const events=score[s.bar][s.beat];
      return {seconds:60/bpm,beat:s.count?5-s.count:0,next,
        accompany:s.count?null:(at,seconds)=>playBeat(events,at,seconds)};
    },(s,next,progress,changed)=>{
      if (changed) {cursor=s;paint();}
    },()=>{
      pause();
      $('#jamWarning').hidden=false;
    });
    paint();
  }
  function toggle() {
    if (stop) pause();
    else {
      start($('#jamCount').checked?4:0);
      const bottom=$('.jam-player').getBoundingClientRect().bottom;
      if(bottom>innerHeight-10) window.scrollBy(0,bottom-innerHeight+10);
    }
  }
  function jump(bar,playing=!!stop) {
    pause();
    silence();
    cursor=fresh(bar);
    if (playing) start(0);
    else paint();
  }
  function step(dir) {jump((cursor.bar+dir+4)%4);}
  function select(g,l,nextKey=key) {
    const playing=!!stop;
    pause();
    key=nextKey;
    genre=g;
    level=l;
    [...genres.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===genre));
    [...steps.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===level));
    picker.value=key.name;
    $('.jam-status strong').textContent=key.name+' · 4/4';
    $('#jamTip').textContent=lessonTip(level,key);
    sequence=progression(styles[genre],level,key);
    score=sequence.map((chord,i)=>arrange(styles[genre],chord,i===3,key));
    bars.innerHTML=sequence.map((chord,i)=>`<button aria-label="第 ${i+1} 小节 ${chord}">
      <small>${i+1}</small><b>${chord}</b><span><i></i><i></i><i></i><i></i></span></button>`).join('');
    [...bars.children].forEach((b,i)=>b.onclick=()=>jump(i));
    drawBoard();
    jump(0,playing);
  }
  function speed(value) {
    bpm=Math.min(160,Math.max(40,Math.round(value)||70));
    tempo.value=bpm;
  }
  tempo.onchange=()=>speed(Number(tempo.value));
  $('#jamSlower').onclick=()=>speed(bpm-5);
  $('#jamFaster').onclick=()=>speed(bpm+5);
  $('#jamPrev').onclick=()=>step(-1);
  $('#jamNext').onclick=()=>step(1);
  $('#jamReset').onclick=()=>jump(0,false);
  repeat.onchange=paint;
  play.onclick=toggle;
  compact.addEventListener('change',()=>{drawBoard();paint();});
  select(0,0);
  return {pause,toggle,step,setKey,retune:()=>setKey(key.root,key.major),setConnected,listen,reveal:clearLive};
}
