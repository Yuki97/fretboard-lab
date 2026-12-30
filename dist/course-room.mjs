import {extensions,prepare,rooms} from './course-links.mjs';
import {pathway as course,chapters,progress,nextLesson,sessionSteps} from './course.mjs';
import {icon} from './icons.mjs';
import {sound,silence} from './audio.mjs';
import {startTransport} from './transport.mjs';
import {heardLabel,matchSequence} from './echo.mjs';

const el=id=>document.getElementById('lesson'+id);
const key='fretboard.course.1';
const locationOf=n=>n.rest?'停一拍 · 轻触琴弦止音':n.string+' 弦 '+(n.fret?n.fret+' 品':'空弦')+' · '+heardLabel(n.midi);
export function initCourse(){
  let saved;
  try {saved=JSON.parse(localStorage.getItem(key));} catch {}
  let {index,done}=progress(saved,course);
  let bpm,stop,check,connected=false,targets;
  const tab=el('Tab'),status=el('Status'),play=el('Play'),verify=el('Verify');
  const launch=document.createElement('button');
  launch.id='lessonLaunch';
  launch.onclick=()=>go(course[index].task || extensions[course[index].id]);
  el('Tip').after(launch);
  const bar=document.createElement('div');
  bar.id='lessonTask';
  bar.hidden=true;
  bar.innerHTML='<div><b></b><p></p></div><div><button>返回本课</button><button>练好了，下一课</button></div>';
  document.querySelector('main').prepend(bar);
  const [back,finish]=bar.querySelectorAll('button');
  const navigate=page=>document.querySelector('nav button[data-page="'+page+'"]').click();
  let pending,active,dispose;
  function go(task){
    pending=task;
    navigate(task.page);
  }
  back.onclick=()=>navigate('course');
  finish.onclick=()=>{navigate('course');el('Finish').click();};
  function page(name,temporary=false){
    if(temporary){
      bar.hidden=active?.page!==name;
      return;
    }
    dispose?.();
    dispose=undefined;
    active=pending;
    pending=null;
    bar.hidden=!active || active.page!==name;
    if(bar.hidden) return;
    const lesson=course[index];
    bar.querySelector('b').textContent='第 '+(index+1)+' 课 · '+lesson.title;
    bar.querySelector('p').textContent=active.tip || lesson.goal;
    finish.hidden=el('Finish').disabled;
    finish.textContent=el('Finish').textContent;
    dispose=prepare(active);
  }
  function directory(){
    let html='';
    for(const [i,name] of chapters.entries()){
      const start=i*3,items=course.slice(start,start+3);
      const count=items.filter(l=>done.includes(l.id)).length;
      html+='<details'+(Math.floor(index/3)===i?' open':'')+'><summary>'+name+'<span>'+count+' / 3</span></summary>';
      html+=items.map((l,k)=>{
        const j=start+k;
        return '<button data-lesson="'+j+'" aria-pressed="'+(j===index)+'"><b>'+String(j+1).padStart(2,'0')+'</b>'+l.title+'<span>'+ (done.includes(l.id)?'已练':'')+'</span></button>';
      }).join('')+'</details>';
    }
    el('List').innerHTML=html;
  }
  function persist(){
    try {localStorage.setItem(key,JSON.stringify({current:course[index].id,done}));}
    catch {el('Storage').hidden=false;}
  }
  function buttons(){
    for(const b of tab.querySelectorAll('button')) b.disabled=!!stop;
    play.innerHTML=stop?icon('pause')+'停止跟练':icon('play')+'开始跟练';
    verify.innerHTML=icon('plug')+(check?'退出验音':'真琴验音');
    verify.setAttribute('aria-pressed',!!check);
    el('Slower').disabled=!!stop || !!check || bpm<=40;
    el('Faster').disabled=!!stop || !!check || bpm>=100;
    el('Bpm').textContent=bpm+' BPM';
  }
  function mark(i,label){
    [...tab.querySelectorAll('button')].forEach((b,j)=>b.classList.toggle('current',i===j));
    status.textContent=label;
    el('Target').textContent=i<0?'准备好，跟着数拍':locationOf(course[index].notes[i]);
  }
  function variation(round){
    if(course[index].id!=='invent') return;
    const slot=tab.querySelectorAll('button')[2];
    const strings=slot.querySelectorAll('span');
    strings[0].innerHTML=round===2?'<b>5</b>':'';
    strings[1].innerHTML=round===2?'':round===3?'<b>?</b>':'<b>8</b>';
    slot.setAttribute('aria-label',round===2?'1 弦 5 品':round===3?'任选一个音':'2 弦 8 品');
  }
  function pause(){
    variation(0);
    stop?.();
    stop=check=null;
    if(course[index].task) return;
    buttons();
    mark(0,'示范一次 · 数四拍 · 跟弹三轮');
  }
  function select(i){
    if(stop || check) pause();
    index=i;
    const lesson=course[index];
    bpm=lesson.bpm;
    silence();
    targets=lesson.notes?.filter(n=>!n.rest);
    el('Chapter').textContent=chapters[Math.floor(index/3)]+'  /  第 '+(index+1)+' 课';
    el('Title').textContent=lesson.title;
    el('Tip').textContent=lesson.tip;
    el('Goal').textContent=lesson.goal;
    el('Count').textContent='已完成 '+done.length+' / '+course.length;
    el('Finish').textContent=done.length===course.length?'已全部完成':done.includes(lesson.id)?'继续未完成的课':'练好了，下一课';
    el('Finish').disabled=done.length===course.length;
    directory();
    const task=lesson.task || extensions[lesson.id];
    launch.hidden=!task;
    if(task){
      launch.className=lesson.task?'primary':'';
      launch.innerHTML=icon('pick')+(lesson.task?'进入':'试试')+rooms[task.page]+(task.bpm?' · '+task.bpm+' BPM':'');
    }
    for(const item of [tab,...document.querySelectorAll('#course .lesson-read,#course .lesson-key,#course .lesson-bar')])
      item.hidden=!!lesson.task;
    if(lesson.task){
      tab.replaceChildren();
      return;
    }
    tab.innerHTML='<div>'+[1,2,3,4,5,6].map(s=>'<span>'+s+'</span>').join('')+'</div>'+lesson.notes.map((n,j)=>
      `<button aria-label="第 ${Math.floor(j/4)+1} 小节，第 ${j%4+1} 拍，${locationOf(n)}"><small>${j%4+1}</small>${[1,2,3,4,5,6].map(s=>'<span>'+(s===n.string?'<b>'+n.fret+'</b>':'')+'</span>').join('')}<small>${n.rest?'停':lesson.id==='alternate' && j%2?'上':'下'}</small></button>`).join('');
    pause();
  }
  el('List').onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    select(Number(b.dataset.lesson));
    persist();
    window.scrollTo(0,0);
  };
  el('Finish').onclick=()=>{
    const id=course[index].id;
    if(!done.includes(id)) done.push(id);
    select(nextLesson(index,done,course));
    persist();
    if(done.length===course.length) status.textContent='全部练完了！选任意一课重练。';
    window.scrollTo(0,0);
  };
  tab.onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    const i=[...tab.querySelectorAll('button')].indexOf(b);
    pause();
    silence();
    const n=course[index].notes[i];
    if(!n.rest) sound([n.midi]);
    mark(i,'第 '+(Math.floor(i/4)+1)+' 小节 · 第 '+(i%4+1)+' 拍');
  };
  el('Slower').onclick=()=>{bpm-=5;buttons();};
  el('Faster').onclick=()=>{bpm+=5;buttons();};
  function toggle(){
    if(stop || check) return pause();
    const steps=sessionSteps(course[index],bpm);
    stop=startTransport(0,i=>steps[i],(i,next,t,changed)=>{
      if(!changed) return;
      const {round,index:j,beat,note}=steps[i];
      if(!j) variation(round);
      mark(round<0?-1:j,round<0?'预备 · '+beat:round===0?'先听示范':'跟弹 · 第 '+round+' / 3 轮');
      if(course[index].id==='invent' && j===2 && round>=2)
        el('Target').textContent=note?locationOf(note):'选一个音 · G 或 A';
    },()=>{pause();status.textContent='播放中断，请再试一次。';},()=>{
      variation(0);
      stop=null;
      buttons();
      status.textContent='练完三轮，看看下方的过关标准。';
    });
    buttons();
    if(stop && el('Target').getBoundingClientRect().top<65)
      el('Target').scrollIntoView({block:'center'});
  }
  play.onclick=()=>{if(check) pause();toggle();};
  verify.onclick=()=>{
    const wasChecking=!!check;
    pause();
    silence();
    if(wasChecking) return;
    if(!connected) return document.getElementById('guitarConfig').click();
    check=matchSequence(targets);
    mark(0,'按原谱弹 · 只核对音高');
    buttons();
  };
  function listen(midi,now){
    if(!check) return;
    const result=check.listen(midi,now,!!document.querySelector('dialog[open],#lvSettings:popover-open'));
    if(!result) return;
    if(result.done){
      check=null;
      buttons();
      status.textContent='全部音高正确！节奏和止音自己听。';
    }else{
      const n=targets[check.index];
      mark(n.index,result.delta?'听到 '+heardLabel(midi)+' · 再试一次':midi===n.midi?'止音后再拨一次':'✓ 继续下一个音');
    }
  }
  select(index);
  return {listen,pause,page,setConnected(value){connected=value;if(!value && check) pause();}};
}
