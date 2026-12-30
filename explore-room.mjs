import { basicName, midiOn, scale, modes } from './music.mjs';
import { identify, shapes, pitches, colors, pentatonic, signature, wheel } from './explore.mjs';
import { sound, silence } from './audio.mjs';
import { startTransport } from './transport.mjs';
import { hardware, fretColumns } from './neck.mjs';
import { icon } from './icons.mjs';

const $=id=>document.getElementById('ex'+id);
const frets=[1,2,3,4,5,6,7,8];
const questions=['哪些音合起来是一个和弦？','把省去的两个音加回来，会怎样？','主音都是 A，为什么听感不同？','沿五度圈走一步，哪些音变了？'];
const press=(buttons,i)=>[...buttons].forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
const line=(tones,base=57)=>[...tones.map(t=>base+t.offset),base+12];
const frames=notes=>notes.map(midi=>[midi]);

export function initExplore() {
  let topic=0,shape=[...shapes.C],extras=[],color=3,key=0,notes=[],stop,position=-1;
  const spots=[];
  const roles=['','根音','二音','三音','四音','五音','六音','七音','','九音'];
  const board=$('Board'),neck=$('Neck'),choices=$('Choices'),ring=$('Wheel');
  board.style.setProperty('--columns',fretColumns(frets));
  $('Frets').innerHTML=frets.map(f=>'<span>'+f+'</span>').join('');
  neck.innerHTML=hardware(frets);
  for(let string=1;string<=6;string++){
    const row=document.createElement('div');
    row.textContent=string;
    $('Strings').append(row);
    for(const fret of [0,...frets]){
      const midi=midiOn(string,fret);
      const b=document.createElement('button');
      b.innerHTML='<span></span>';
      if(fret) b.style.gridArea=string+' / '+fret;
      (fret?neck:row).append(b);
      spots.push({b,midi,string,fret});
      b.onclick=()=>{
        pause();
        if(topic!==0) return preview(midi);
        const remove=shape[6-string]===fret;
        shape[6-string]=remove?-1:fret;
        paint();
        if(!remove) sound([midi]);
      };
    }
  }

  wheel.forEach((name,i)=>{
    const b=document.createElement('button'),angle=i*Math.PI/6;
    b.style.left=50+41*Math.sin(angle)+'%';
    b.style.top=50-41*Math.cos(angle)+'%';
    b.textContent=name;
    b.setAttribute('aria-label',name+' 大调');
    b.onclick=()=>{pause();key=i;paint();play(false);};
    ring.append(b);
  });
  const center=document.createElement('div');
  ring.append(center);

  function buttons() {
    const names=[['合起来听','逐音听'],['听当前音阶','与五声对比'],['听当前调式','与大调对比'],['听主和弦','听大调音阶']][topic];
    $('Play').innerHTML=icon(stop?'pause':'play')+(stop?'停止':names[0]);
    $('Alt').textContent=names[1];
    $('Play').disabled=!notes.length;
    $('Alt').disabled=notes.length<2 || (topic===1 && !extras.length) || (topic===2 && color===1);
  }
  function highlight(midis) {
    for(const {b,midi} of spots) b.classList.toggle('playing',midis.includes(midi) && (topic!==0||b.getAttribute('aria-pressed')==='true'));
    [...$('Notes').children].forEach((b,i)=>b.classList.toggle('playing',midis.includes(notes[i])));
  }
  function pause() {
    stop?.();
    stop=null;
    if(!document.getElementById('theory').hidden) silence();
    $('Status').textContent='';
    highlight([]);
    buttons();
  }
  function preview(midi) {
    pause();
    sound([midi]);
    highlight([midi]);
    position=notes.indexOf(midi);
  }
  function play(alt) {
    pause();
    if(!notes.length) return;
    const reference=alt && (topic===1 || topic===2);
    const current=topic===0 && !alt?[notes]:topic===3 && !alt?[[notes[0],notes[2],notes[4]]]:frames(notes);
    const before=reference?frames(line(topic===1?pentatonic([]):scale('A','major'))):[];
    const sequence=[...before,...current];
    const names=topic===2?scale('A',colors[color][0]):[];
    const duration=topic===0||topic===3 ? .45 : .38;
    stop=startTransport(0,i=>{
      const chord=sequence[i],last=i===sequence.length-1;
      const seconds=chord.length>1 ? 1.9 : i===before.length-1 ? .95 : last ? .78 : duration;
      return {seconds,next:last?null:i+1,accompany:(at,_,clock)=>{
        for(const midi of chord) clock.schedule(at,{midi,length:2},0,seconds*.95,.8/Math.sqrt(chord.length));
        if(topic===2 && (i===0 || i===before.length)) clock.schedule(at,{midi:45,length:2},0,3.3,.42);
      }};
    },(i,next,elapsed,changed)=>{
      if(!changed) return;
      const ref=i<before.length;
      $('Status').textContent=ref?(topic===1?'原版 · A 小调五声':'原版 · A 大调'):
        topic===2?'A '+colors[color][1]:topic===1?'当前 · '+(notes.length-1)+' 个音':topic===3?wheel[key]+' 大调':'正在试听';
      if(topic===2){
        const midi=sequence[i][0];
        $('Status').textContent+=' · '+(ref?basicName(midi):names.find(t=>t.pc===midi%12).name);
      }
      highlight(sequence[i]);
    },()=>{pause();document.getElementById('labWarning').hidden=false;},pause);
    if(!stop) document.getElementById('labWarning').hidden=false;
    buttons();
  }

  function choose(labels,active,fn) {
    choices.replaceChildren();
    labels.forEach((label,i)=>{
      const b=document.createElement('button');
      b.textContent=label;
      if(label!=='清空') b.setAttribute('aria-pressed',active(i));
      b.onclick=()=>{pause();fn(i);paint();choices.children[i]?.focus({preventScroll:true});};
      choices.append(b);
    });
  }
  function paint() {
    position=-1;
    document.getElementById('labWarning').hidden=true;
    press($('Topics').children,topic);
    $('Question').textContent=questions[topic];
    ring.hidden=topic!==3;
    $('Body').classList.toggle('circle-view',topic===3);
    let title,detail,prompt,tip,tones=[],root;
    if(topic===0){
      const presets=Object.keys(shapes);
      choose([...presets,'清空'],i=>shapes[presets[i]]?.every((f,k)=>shape[k]===f)??false,
        i=>{shape=i===presets.length?Array(6).fill(-1):[...shapes[presets[i]]];});
      notes=pitches(shape);
      const matches=identify(notes),first=matches[0];
      root=first?.root;
      tones=first?.tones??[];
      title=first?.symbol || (!notes.length?'选一个音':new Set(notes.map(n=>n%12)).size===1?basicName(notes[0]):'自由组合');
      detail=first?first.name+' · 根音 '+basicName(root)+(matches.length>1?' · 也可记作 '+matches.slice(1).map(m=>m.symbol).join('、'):''):
        notes.length?'试着加一个音，或移动一品':'点左边的音名可以选空弦';
      prompt=title==='C' && notes.length===3 && shape[2]===2?'试把 4 弦的 E 从 2 品移到 1 品，听大三和弦如何变成小三和弦。':
        title==='Cm' && notes.length===3 && shape[2]===1?'E 降到 E♭，另外两个音没动。再点 4 弦 2 品，听它回到大三和弦。':
        '每根弦选一个音，再点取消。左边是空弦。';
      tip='橙色是根音，青色是其他选中音。按实际最低音判断转位，斜线后是低音。只匹配构成音齐全的常见和弦。';
    } else if(topic===1){
      const extra=['B','F'];
      choose(extra.map(n=>(extras.includes(n)?'移除 ':'加入 ')+n),i=>extras.includes(extra[i]),i=>{
        const n=extra[i];
        extras=extras.includes(n)?extras.filter(x=>x!==n):[...extras,n];
      });
      tones=pentatonic(extras);
      notes=line(tones);
      title=['A 小调五声','六个音','A 自然小调'][extras.length];
      detail=extras.length?['B–C','E–F'].filter((_,i)=>extras.includes(extra[i])).join('、')+' 相邻半音':'相邻音之间没有半音';
      prompt='先听五声音阶，再加 B 或 F，点「与五声对比」。';
      tip='B 靠近 C，F 靠近 E。试着在指板上来回点这两对音，听听哪里更想往下走。';
    } else if(topic===2){
      choose(colors.map(c=>c[1]),i=>i===color,i=>{color=i;});
      const [id,name,hint]=colors[color];
      tones=scale('A',id);
      notes=line(tones);
      title='A '+name;
      detail=modes[id][1];
      prompt='低音保持 A。选一个调式，跟 A 大调对比，找出变动的音。';
      tip=hint;
    } else {
      choices.replaceChildren();
      const current=signature(key);
      tones=current.tones;
      notes=line(tones,48+tones[0].pc);
      press(ring.querySelectorAll('button'),key);
      center.innerHTML='<strong>'+wheel[key]+'</strong><small>关系小调 '+current.minor+'</small>';
      title=wheel[key]+' 大调';
      detail=current.sign;
      prompt='从 C 顺时针点到 G，再点 D。每一步都上行一个纯五度，点调名试听主和弦。';
      const previous=signature((key+11)%12).tones;
      const diff=(a,b)=>a.find(t=>!b.some(x=>x.pc===t.pc)).name;
      tip='和逆时针相邻的 '+wheel[(key+11)%12]+' 大调相比，有六个音相同，'+diff(previous,tones)+' 变成 '+diff(tones,previous)+'。';
    }
    $('Prompt').textContent=prompt;
    $('Result').innerHTML='<strong>'+title+'</strong><span>'+detail+'</span>';
    $('Tip').textContent=tip;
    $('Notes').replaceChildren();
    notes.forEach((midi,i)=>{
      const b=document.createElement('button');
      const tone=tones.find(t=>t.pc===midi%12);
      const role=topic===0?(roles[tone?.degree]||'单音'):(i===tones.length?'8':tone.degree);
      b.innerHTML=(tone?.name||basicName(midi))+'<small>'+role+'</small>';
      b.classList.toggle('different',topic===1 && extras.includes(tone.name) || topic===2 && tone.degree.length>1);
      b.onclick=()=>preview(midi);
      $('Notes').append(b);
    });
    for(const {b,midi,string,fret} of spots){
      const tone=tones.find(t=>t.pc===midi%12);
      const selected=topic===0?shape[6-string]===fret:!!tone;
      const name=tone?.name||basicName(midi);
      b.firstChild.textContent=name;
      b.classList.toggle('selected',selected);
      b.classList.toggle('root',selected && midi%12===(root??tones[0]?.pc));
      b.setAttribute('aria-label',string+' 弦 '+(fret?fret+' 品':'空弦')+' '+name);
      if(topic===0) b.setAttribute('aria-pressed',selected);
      else b.removeAttribute('aria-pressed');
    }
    buttons();
  }
  function toggle(){if(stop) pause();else play(false);}
  $('Play').onclick=toggle;
  $('Alt').onclick=()=>play(true);
  [...$('Topics').children].forEach((b,i)=>b.onclick=()=>{if(i!==topic){pause();topic=i;paint();}});
  paint();
  return {pause,toggle,step(d){
    if(notes.length) preview(notes[(position<0?(d>0?0:notes.length-1):(position+d+notes.length)%notes.length)]);
  },reset(){
    pause();
    if(topic===0) shape=[...shapes.C];
    if(topic===1) extras=[];
    if(topic===2) color=3;
    if(topic===3) key=0;
    paint();
  }};
}
