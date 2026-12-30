import { groups, techniques, voices } from './techniques.mjs';
import { hardware, fretColumns } from './neck.mjs';
import { icon } from './icons.mjs';
import { startTransport } from './transport.mjs';
import { silence } from './audio.mjs';

const $=id=>document.getElementById('tech'+id);
const select=(row,i)=>[...row.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
const at=([string,fret])=>string+' 弦'+(fret?' '+fret+' 品':'空弦');
const markup=(step,fret)=>step.effect==='dead'?'×':step.effect==='NH'?'〈12〉':fret;

export function initTechniques() {
  const list=$('List'),tab=$('Tab'),neck=$('Neck'),play=$('Play'),compare=$('Compare');
  let lesson,index=0,bpm=60,stop,mode;
  const chosen=groups.map(()=>0);
  const rows=groups.map((_,i)=>techniques.filter(t=>t.group===i));

  function draw() {
    const points=lesson.beats.flatMap(s=>s.positions);
    const numbers=points.map(p=>p[1]).filter(Boolean);
    const first=Math.max(1,Math.min(...numbers)-2,Math.max(...numbers)-7);
    const frets=Array.from({length:8},(_,i)=>first+i);
    $('Neck').parentElement.style.setProperty('--columns',fretColumns(frets));
    $('Frets').innerHTML=frets.map(f=>'<span>'+f+'</span>').join('');
    $('Strings').innerHTML=[...'EBGDAE'].map((name,i)=>'<div>'+(i+1)+' <b>'+name+'</b></div>').join('');
    neck.innerHTML=hardware(frets);
    for(const [string,fret] of points) {
      const cell=fret?neck:$('Strings').children[string-1];
      const id=string+'-'+fret;
      if(cell.querySelector('[data-spot="'+id+'"]')) continue;
      const dot=fret?document.createElement('b'):cell.querySelector('b');
      dot.dataset.spot=id;
      dot.textContent=fret;
      if(fret){
        dot.style.gridArea=string+' / '+(frets.indexOf(fret)+1);
        cell.append(dot);
      }
    }
    tab.replaceChildren();
    lesson.beats.forEach((s,i)=>{
      const button=document.createElement('button');
      button.innerHTML='<b>'+(i+1)+'</b><span>'+s.positions.map(([string,fret])=>
        '<i style="--lane:'+string+'">'+markup(s,fret)+'</i>').join('')+'</span><small>'+s.mark+'</small>';
      button.setAttribute('aria-label','第 '+(i+1)+' 拍，'+s.positions.map(at).join('，')+'，'+s.action);
      button.onclick=()=>start('single',i);
      tab.append(button);
    });
  }
  function cue(i,stage,plain=false) {
    index=i;
    const s=lesson.beats[i];
    $('Stage').textContent=stage;
    $('Action').textContent=(s.positions.length===1?at(s.positions[0])+' · ':'')+(plain?'普通拨弦':s.action);
    [...tab.children].forEach((b,k)=>{
      b.classList.toggle('now',k===i);
      b.classList.toggle('sounding',k===i);
      const beat=lesson.beats[k];
      b.querySelector('small').textContent=plain?'↓':beat.mark;
      b.querySelectorAll('i').forEach((note,j)=>{
        const fret=beat.positions[j][1];
        note.textContent=plain?fret:markup(beat,fret);
      });
    });
    for(const dot of document.querySelectorAll('#techniques [data-spot]'))
      dot.classList.toggle('lit',s.positions.some(p=>p.join('-')===dot.dataset.spot));
  }
  function buttons() {
    play.innerHTML=stop && mode==='follow'?icon('pause')+'停止':icon('play')+'跟练';
    compare.innerHTML=stop && mode==='compare'?icon('pause')+'停止对比':icon('sound')+'听对比';
  }
  function pause() {
    stop?.();
    stop=null;
    buttons();
    cue(index,'第 '+(index+1)+' 拍');
  }
  function start(kind,position=0) {
    const cancel=stop && kind===mode && kind!=='single';
    pause();
    if(cancel) return;
    mode=kind;
    $('Warning').hidden=true;
    const follow=kind==='follow',pair=kind==='compare',single=kind==='single';
    const seconds=60/(follow?bpm:60);
    stop=startTransport(follow?-4:position,n=>{
      const last=n===(pair?7:3);
      const repeat=follow && $('Loop').checked;
      const next=single || (last && !repeat)?null:last?0:n+1;
      const parts=n<0?[]:voices(lesson,n%4,pair && n<4);
      return {seconds,next,beat:follow?(n<0?n+5:n+1):0,accompany:(time,_,clock)=>{
        for(const v of parts) clock.schedule(time+v.delay,v.note,0,seconds*v.length-v.delay,v.level);
      }};
    },(n,next,progress,changed)=>{
      if(!changed) return;
      const i=n<0?0:n%4;
      const stage=n<0?'预备 '+(n+5)+' / 4':pair?(n<4?'普通拨弦':lesson.name):'第 '+(i+1)+' 拍';
      cue(i,stage,pair && n<4);
    },()=>{pause();$('Warning').hidden=false;},()=>{
      pause();
      if(!single) cue(0,pair?'对比结束':'再试一次');
    });
    if(!stop) $('Warning').hidden=false;
    if(!single) {
      const top=$('Title').getBoundingClientRect().top-12;
      const bottom=tab.getBoundingClientRect().bottom+12;
      if(top>0 && bottom>innerHeight) window.scrollBy(0,Math.min(top,bottom-innerHeight));
    }
    buttons();
  }
  function choose(group,k) {
    if(lesson) pause();
    chosen[group]=k;
    lesson=rows[group][k];
    $('Title').innerHTML=lesson.name+' <small>'+lesson.english+'</small>';
    $('Move').textContent=lesson.move;
    $('Fix').textContent=lesson.fix;
    $('Info').textContent='合成示范 · 先听普通拨弦，再听'+lesson.name+'。'+(lesson.compare||'点谱逐拍试听。');
    select(list,k);
    draw();
    buttons();
    cue(0,'第 1 拍');
  }
  function groupAt(g) {
    select($('Groups'),g);
    list.innerHTML=rows[g].map(t=>'<button><b>'+t.mark+'</b>'+t.name+'</button>').join('');
    [...list.children].forEach((b,i)=>b.onclick=()=>{if(lesson!==rows[g][i]) choose(g,i);});
    choose(g,chosen[g]);
  }
  $('Groups').innerHTML=groups.map(g=>'<button>'+g+'</button>').join('');
  [...$('Groups').children].forEach((b,g)=>b.onclick=()=>{if(g!==lesson.group) groupAt(g);});
  [...$('Speed').children].forEach((b,i)=>b.onclick=()=>{
    if(bpm===Number(b.textContent)) return;
    pause();
    bpm=Number(b.textContent);
    select($('Speed'),i);
  });
  select($('Speed'),1);
  groupAt(0);
  const toggle=()=>start('follow');
  play.onclick=toggle;
  compare.onclick=()=>start('compare');
  function teach(mark){
    const target=techniques.find(t=>t.mark===mark);
    if(!target) return;
    chosen[target.group]=rows[target.group].indexOf(target);
    groupAt(target.group);
  }
  return {pause,toggle,teach,step:d=>start('single',(index+d+4)%4)};
}
