import {cycle,region,inversions,combine,address,tiers,layerOf} from './caged.mjs';
import {scale,pitchName} from './music.mjs';
import {hardware,fretColumns} from './neck.mjs';
import {silence,sound} from './audio.mjs';
import {icon} from './icons.mjs';

const el=id=>document.getElementById('cg'+id);
const colors=['cg-triad','cg-pent','cg-major'];
const color=n=>n.degree==='1'?'cg-root':colors[layerOf(n.degree)];
const names=['大三和弦','大调五声','大调七声'];
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on));
const diagram=({base,frets})=>`<svg viewBox="0 0 52 46" aria-hidden="true">
  ${frets.map((f,i)=>{
    const y=43-i*8;
    return `<path d="M1 ${y}h50" stroke="currentColor" opacity=".3"/>`+
      (f<0?'':`<circle cx="${7+(f-base)*12}" cy="${y}" r="3.4" fill="currentColor"/>`);
  }).join('')}</svg>`;

export function initCaged(){
  const key=el('Key'),scroll=el('Scroll'),board=el('Board'),join=el('Join');
  let regions,tones,index=0,level=0,degrees=false,task='',timer,hit;
  let inverted=false,triads,voicing=0;
  key.parentElement.insertAdjacentHTML('beforebegin',`
    <div id="cgMode" class="segment" role="group" aria-label="探索方式">
      <button aria-pressed="true">五种指型</button><button aria-pressed="false">三和弦转位</button>
    </div>`);
  el('Forms').insertAdjacentHTML('afterend',`
    <div id="cgTriads" hidden role="group" aria-label="选择转位">
      <button></button><button></button><button></button>
    </div>`);
  join.parentElement.insertAdjacentHTML('beforebegin',`
    <label class="select" hidden><select id="cgGroup" aria-label="连续弦组">
      ${[3,4,5,6].map(n=>`<option value="${n}">${n}、${n-1}、${n-2} 弦</option>`).join('')}
    </select>${icon('down')}</label>`);
  el('Common').insertAdjacentHTML('afterend','<span id="cgBass" hidden>最低音</span>');
  const dots=new Map();
  const current=()=>regions[index],next=()=>regions[index+1];
  const group=()=>join.checked?[current(),next()]:[current()];
  const setInfo=(title,text)=>{
    el('Info').firstElementChild.textContent=title;
    el('Info').lastElementChild.textContent=text;
  };
  function describe(form=inverted?triads[voicing]:current().form){
    if(inverted){
      const {name,symbol,grip}=form;
      setInfo(symbol+' · '+name,grip[0].string+' 到 '+grip[2].string+' 弦　'+grip.map(n=>n.fret).join('  ')+' 品');
      return;
    }
    const {name,frets}=form;
    setInfo(key.value+' 大三和弦 · '+name+' 型','6 → 1 弦　'+frets.map(f=>f<0?'×':f).join('  '));
  }
  function buttons(){
    el('Play').innerHTML=task?icon('pause')+'停止':icon('play')+(inverted?'听和弦':level?'听音阶':join.checked?'对比两型':'听和弦');
    el('Tour').innerHTML=task==='tour'?icon('pause')+'停止连听':icon('sound')+(inverted?'连听三种':'连听五型');
  }
  function pause(){
    clearTimeout(timer);
    if(task || hit) silence();
    task='';
    hit=false;
    dots.forEach(b=>b.classList.remove('sounding'));
    buttons();
  }
  function light(notes){
    const ids=new Set(notes.map(address));
    dots.forEach((b,id)=>b.classList.toggle('sounding',ids.has(id)));
    const positions=notes.map(n=>dots.get(address(n)));
    const start=Math.min(...positions.map(b=>b.offsetLeft));
    const end=Math.max(...positions.map(b=>b.offsetLeft+b.offsetWidth));
    if(start<scroll.scrollLeft || end>scroll.scrollLeft+scroll.clientWidth)
      scroll.scrollLeft=(start+end-scroll.clientWidth)/2;
    sound(notes.map(n=>n.midi),notes.length===1?0:.027);
    hit=true;
  }
  function inspect(n){
    pause();
    light([n]);
    setInfo(pitchName(n.midi,n.name)+' · '+n.degree+' 级 · '+n.interval,n.string+' 弦 '+(n.fret?n.fret+' 品':'空弦')+(n.side==='shared'?' · 两型共用':''));
  }

  function center(){
    // Trace the actual grips only. The extra scale tones are outside the lines.
    const traced=inverted?[triads[voicing]]:group().map(r=>r.form);
    el('Paths').innerHTML=traced.map(form=>{
      const coords=form.grip.map(n=>{
        const dot=dots.get(address(n));
        return [dot.offsetLeft+dot.offsetWidth/2,dot.offsetTop+dot.offsetHeight/2].join(',');
      });
      return `<polyline points="${coords.join(' ')}"/>`;
    }).join('');
    const selected=[...dots.values()].filter(b=>!b.classList.contains('context'));
    if(!selected.length || !scroll.clientWidth) return;
    const left=Math.min(...selected.map(b=>b.offsetLeft));
    const right=Math.max(...selected.map(b=>b.offsetLeft+b.offsetWidth));
    scroll.scrollLeft=right<=scroll.clientWidth?0:Math.max(0,Math.min(left-3,(left+right-scroll.clientWidth)/2));
  }
  function paint(){
    if(inverted) return paintTriads();
    const a=current().form,b=next().form;
    const visible=combine(group(),level);
    const forms=el('Forms');
    [...forms.children].forEach((button,i)=>{
      pressed(button,index===i);
      button.classList.toggle('linked',join.checked && i===(index+1)%5);
      const f=regions[i].form;
      button.querySelector('small').textContent=f.base+'–'+f.last+' 品';
    });
    const layerButtons=el('Layers').children;
    for(const [i,button] of [...layerButtons].entries()){
      pressed(button,i===level);
      const shown=tones.filter(t=>tiers[i].includes(t.degree));
      button.lastElementChild.innerHTML=shown.map(t=>`<b class="${color(t)}">${degrees?t.degree:t.name}</b>`).join('');
    }
    const shared=visible.filter(n=>n.side==='shared');
    el('Link').textContent=join.checked?a.name+' 型 → '+b.name+' 型'+(index===4?'（高八度）':'')+' · 共用 '+shared.length+' 处':a.name+' 型 · '+a.base+'–'+a.last+' 品';
    el('Common').hidden=!join.checked;
    el('Legend').querySelector('.cg-pent').hidden=level<1;
    el('Legend').querySelector('.cg-major').hidden=level<2;
    const background=combine(regions,level);
    const limit=Math.max(...regions.flatMap(r=>r.cells.map(n=>n.fret)));
    const bands=regions.map(({form:f},i)=>{
      const role=i===index?'current':join.checked && i===index+1?'linked':'';
      return `<span class="${role}" style="grid-column:${f.base+1}/${f.last+2};grid-row:${i%2+1}">${f.name} 型${i===5?' +12':''}</span>`;
    }).join('');
    draw(visible,background,limit,bands);
    const extra=tones.filter(t=>layerOf(t.degree)===level).map(t=>t.name).join('、');
    const example=shared[0];
    el('Tip').textContent=level?
      '这一层加入 '+extra+'。点「听音阶」，从 '+a.name+' 型的根音出发，听到高八度。':
      join.checked?'两个手型弹的都是 '+key.value+' 大三和弦。找到 '+example.string+' 弦 '+example.fret+' 品的 '+example.name+'，看看其他音移到了哪里。':
      a.name+' 型是手型名称。这个和弦由 '+extra+' 组成。点亮「连接下一型」，找找能留在原处的音。';
  }

  function paintTriads(){
    const form=triads[voicing];
    const all=triads.flatMap(t=>t.grip);
    const limit=Math.max(12,...all.map(n=>n.fret+1));
    const bands=triads.map(({name,symbol,grip},i)=>{
      const card=el('Triads').children[i];
      pressed(card,i===voicing);
      card.innerHTML=`<strong>${symbol}</strong><span>${name}<small>${grip.map(n=>degrees?n.degree:n.name).join(' · ')}</small></span>`;
      const left=Math.max(0,grip[0].fret-1);
      return `<span class="${i===voicing?'current':''}" style="grid-column:${left+1}/span 3;grid-row:1">${name}</span>`;
    }).join('');
    el('Link').textContent='从低到高　'+form.grip.map(n=>pitchName(n.midi,n.name)).join(' · ');
    el('Common').hidden=true;
    el('Legend').querySelector('.cg-pent').hidden=true;
    el('Legend').querySelector('.cg-major').hidden=true;
    const bassNotes=triads.map(t=>t.grip[0].name);
    el('Tip').textContent='三个按法都是 '+key.value+' 大三和弦。点「连听三种」，听最低音从 '+bassNotes[0]+' 到 '+bassNotes[1]+'，再到 '+bassNotes[2]+'。斜线后面是最低音。';
    draw(form.grip,all,limit,bands);
  }

  function draw(visible,background,limit,bands){
    const cols=Array.from({length:limit+1},(_,i)=>i);
    const first=Math.min(...visible.map(n=>n.fret)),last=Math.max(...visible.map(n=>n.fret));
    el('Grid').style.setProperty('--columns','44px '+fretColumns(cols.slice(1)));
    el('Grid').style.setProperty('--count',limit+1);
    board.innerHTML=hardware(cols,f=>f>=first && f<=last)+
      '<svg id="cgPaths" aria-hidden="true"></svg>';
    el('Numbers').innerHTML=cols.map(f=>`<span>${f||'空弦'}</span>`).join('');
    el('Bands').innerHTML=bands;
    dots.clear();
    const active=new Set(visible.map(address));
    const rest=background.filter(n=>!active.has(address(n))).map(n=>({...n,side:'context'}));
    for(const n of [...visible,...rest]){
      const dot=document.createElement('button');
      dot.style.gridArea=n.string+' / '+(n.fret+1);
      dot.className=[color(n),n.side,n.chord?'grip':'',n.bass?'bass':''].join(' ');
      dot.innerHTML='<span>'+(degrees?n.degree:n.name)+'</span>';
      dot.setAttribute('aria-label',n.string+' 弦 '+n.fret+' 品 '+pitchName(n.midi,n.name)+(n.side==='shared'?'，两型共用':n.bass && !n.side?'，最低音':''));
      dot.onclick=()=>inspect(n);
      board.append(dot);
      dots.set(address(n),dot);
    }
    describe();
    buttons();
    center();
  }

  function changeKey(){
    pause();
    triads=inversions(key.value,Number(el('Group').value));
    tones=scale(key.value,'major');
    regions=cycle(key.value).map(f=>region(key.value,f));
    index=0;
    el('Forms').innerHTML=regions.slice(0,5).map(({form:f})=>
      `<button>${diagram(f)}<span>${f.name} 型<small></small></span></button>`).join('');
    [...el('Forms').children].forEach((b,i)=>b.onclick=()=>select(i));
    paint();
  }
  function select(i){
    pause();
    if(inverted) voicing=(i+3)%3;
    else index=(i+5)%5;
    paint();
  }
  function play(tour=false){
    pause();
    task=tour?'tour':'layer';
    const frames=inverted?(tour?triads:[triads[voicing]]).map(form=>({form})):
      tour?regions.slice(0,5):level?current().octave.filter(n=>n.layer<=level):group();
    let i=0;
    function tick(){
      if(i===frames.length){pause();describe();return;}
      const frame=frames[i];
      if(tour){
        if(inverted) voicing=i;
        else index=i;
        paint();
      }
      if(frame.form){
        light(frame.form.grip);
        describe(frame.form);
      }else{
        light([frame]);
        setInfo(pitchName(frame.midi,frame.name)+' · '+frame.degree+' 级',frame.string+' 弦 '+(frame.fret?frame.fret+' 品':'空弦'));
      }
      i++;
      timer=setTimeout(tick,frame.form?1550:i===frames.length?920:510);
    }
    tick();
  }
  const toggle=()=>task?pause():play();
  const step=delta=>select((inverted?voicing:index)+delta);
  [...el('Mode').children].forEach((b,i)=>b.onclick=()=>{
    if(inverted===!!i) return;
    pause();
    inverted=!!i;
    for(const item of el('Mode').children) pressed(item,item===b);
    el('Forms').hidden=el('Layers').hidden=join.parentElement.hidden=inverted;
    el('Group').parentElement.hidden=el('Triads').hidden=el('Bass').hidden=!inverted;
    el('Prev').setAttribute('aria-label',inverted?'上一种转位':'上一型');
    el('Next').setAttribute('aria-label',inverted?'下一种转位':'下一型');
    document.getElementById('caged').classList.toggle('cg-inverted',inverted);
    paint();
  });
  [...el('Triads').children].forEach((b,i)=>b.onclick=()=>select(i));
  el('Group').onchange=()=>{
    pause();
    triads=inversions(key.value,Number(el('Group').value));
    paint();
  };
  for(const name of 'C D♭ D E♭ E F F♯ G A♭ A B♭ B'.split(' ')) key.add(new Option(name+' 大调',name));
  key.onchange=changeKey;
  el('Layers').innerHTML=names.map(name=>'<button><span>'+name+'</span><span></span></button>').join('');
  [...el('Layers').children].forEach((b,i)=>b.onclick=()=>{pause();level=i;paint();});
  [...el('Labels').children].forEach((b,i)=>b.onclick=()=>{
    degrees=!!i;
    for(const btn of el('Labels').children) pressed(btn,b===btn);
    pause();paint();
  });
  join.onchange=()=>{pause();paint();};
  el('Play').onclick=toggle;
  el('Tour').onclick=()=>task==='tour'?pause():play(true);
  el('Prev').onclick=()=>step(-1);
  el('Next').onclick=()=>step(1);
  changeKey();
  const observer=new ResizeObserver(center);
  observer.observe(board);
  observer.observe(scroll);
  return {pause,toggle,step,reveal:center};
}
