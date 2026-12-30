import {frequency} from './music.mjs';
import {toPitch} from './pitch.mjs';
import {sound} from './audio.mjs';
import {standard,presets,note,nearest,validTuning,cents} from './tuning.mjs';

const el=id=>document.getElementById('tu'+id);
const storageKey='fretboard.tunings.v1';

export function initTuner(onChange){
  let custom=[],selected=0,index=0,auto=false,connected=false,filtered=0,previewUntil=0;
  const menu=el('Preset'),buttons=[],fields=[];
  try {
    const data=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(data?.custom)){
      custom=data.custom.filter(t=>Array.isArray(t) && typeof t[0]==='string' && validTuning(t[1]));
      if(Number.isInteger(data.selected) && data.selected>=0 && data.selected<presets.length+custom.length)
        selected=data.selected;
    }
  } catch { /* Private browsing may block storage. */ }
  const strings=()=> (presets[selected]??custom[selected-presets.length])[1];
  function mark(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
    el('Lock').setAttribute('aria-pressed',!auto);
    el('Auto').setAttribute('aria-pressed',auto);
    const m=strings()[index];
    el('Target').textContent=(6-index)+' 弦目标 · '+frequency(m).toFixed(2)+' Hz';
    el('Note').textContent=note(m);
    el('Play').querySelector('span').textContent='试听 '+note(m);
  }
  function idle(){
    filtered=0;
    el('Read').classList.remove('accurate');
    el('Needle').hidden=true;
    el('Delta').textContent=connected?'等待拨弦':'点「连接吉他」开始调音';
    el('Actual').textContent=connected?'轻拨一根空弦':'可先试听目标音';
  }
  function choose(i,automatic){
    index=i;
    auto=automatic;
    mark();
    idle();
    el('Tip').textContent=auto?'自动匹配最接近的目标音。切换特殊调弦时，点弦号锁定目标，避免匹配到邻弦。':'从左到右为 6 弦到 1 弦。点选要调的弦，拨空弦，让指针回到中间。偏差在 ±3 音分内即为调准。';
  }
  function populate(save=true){
    menu.replaceChildren();
    [...presets,...custom].forEach(([name],i)=>menu.add(new Option(name,String(i))));
    menu.selectedIndex=selected;
    el('Delete').hidden=selected<presets.length;
    buttons.forEach((b,i)=>b.querySelector('strong').textContent=note(strings()[i]));
    choose(0,false);
    if(save){
      onChange();
      try {localStorage.setItem(storageKey,JSON.stringify({custom,selected}));}
      catch {el('Tip').textContent='浏览器无法保存设置，当前更改仅在本次打开期间有效。';}
    }
  }
  standard.forEach((m,i)=>{
    const b=document.createElement('button');
    b.innerHTML='<span>'+(6-i)+' 弦</span><strong></strong>';
    b.onclick=()=>choose(i,false);
    el('Strings').append(b);
    buttons.push(b);
    const label=document.createElement('label'),field=document.createElement('select');
    label.append((6-i)+' 弦',field);
    for(let n=m+2;n>=m-8;n--) field.add(new Option(note(n),String(n)));
    fields.push(field);
    el('Fields').append(label);
  });
  menu.onchange=()=>{ selected=menu.selectedIndex; populate(); };
  el('Lock').onclick=()=>choose(index,false);
  el('Auto').onclick=()=>choose(index,true);
  el('Play').onclick=()=>{
    previewUntil=performance.now()+2150;
    sound([strings()[index]]);
    idle();
    el('Delta').textContent='正在试听';
    setTimeout(()=>{if(performance.now()>=previewUntil) idle();},2160);
  };
  el('New').onclick=()=>{
    fields.forEach((f,i)=>f.value=strings()[i]);
    el('Name').value='';
    el('Editor').showModal();
  };
  el('Form').onsubmit=e=>{
    e.preventDefault();
    const values=fields.map(f=>Number(f.value));
    const name=el('Name').value.trim()||values.map(note).join(' ');
    custom.push([name,values]);
    selected=presets.length+custom.length-1;
    populate();
    el('Editor').close();
  };
  el('Delete').onclick=()=>{
    if(selected<presets.length || !confirm('删除这套自定义调弦？')) return;
    custom.splice(selected-presets.length,1);
    selected=0;
    populate();
  };
  function read(hz,now){
    if(now<previewUntil) return;
    if(!hz){if(filtered) idle(); return;}
    // Smooth small fluctuations without sliding between different strings.
    filtered=filtered && Math.abs(1200*Math.log2(hz/filtered))<45
      ?filtered*.7+hz*.3:hz;
    const i=auto?nearest(filtered,strings()):index;
    if(i!==index){index=i;mark();}
    const d=Math.round(cents(filtered,strings()[index]));
    const accurate=Math.abs(d)<=3;
    const advice=accurate?'已调准':Math.abs(d)>500?'请核对弦号和八度':d>0?'偏高，放松一点':'偏低，收紧一点';
    const delta=(d>0?'+':'')+d+' 音分 · '+advice;
    if(el('Delta').textContent!==delta) el('Delta').textContent=delta;
    el('Read').classList.toggle('accurate',accurate);
    el('Needle').hidden=false;
    el('Needle').style.left=(50+Math.max(-50,Math.min(50,d)))+'%';
    el('Actual').textContent='实测 '+note(Math.round(toPitch(filtered)))+' · '+filtered.toFixed(2)+' Hz';
  }
  populate(false);
  return {read,strings,name:()=>menu.selectedOptions[0].text,reset(active){connected=active;idle();}};
}
