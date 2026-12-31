import { addSong, readFile } from './song-library.mjs';
import { songShelf } from './song-shelf.mjs';
import { sheetView, staff } from './song-sheet.mjs';
import { alphaView } from './alpha-view.mjs';
import { fingers, names, techniques, hand, expression } from './song-notation.mjs';
import { icon } from './icons.mjs';
import { hardware, fretColumns } from './neck.mjs';
import { basicName } from './music.mjs';
import { silence, sound } from './audio.mjs';
import { importGP } from './gp.mjs';
import {playOrder} from './song-order.mjs';
import { demoTrack } from './song.mjs';
import { playSong, previewNotes } from './song-player.mjs';

const $=name=>document.getElementById('song'+name);
const range=n=>Array.from({length:n},(_,i)=>i);
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const label=n=>n.string+' 弦 '+(n.fret?n.fret+' 品':'空弦');
function action(n,row) {
  if(n.start<row.start) return label(n)+' 延音';
  if(n.dead) return n.string+' 弦 ×';
  if(!n.tech) return label(n);
  const fret=f=>f?f+' 品':'空弦';
  return n.string+' 弦 '+n.tech+' '+techniques[n.tech]+' · '+fret(n.fromFret)+' 到 '+fret(n.fret);
}
function reveal(box,node) {
  if(!node || !box.clientWidth) return;
  const a=node.getBoundingClientRect(),b=box.getBoundingClientRect();
  if(a.left<b.left || a.right>b.right) box.scrollLeft+=a.left-b.left-(b.width-a.width)/2;
}
function press(el,active) { el.setAttribute('aria-pressed',String(active)); }
function segment(name,selected) {
  [...$(name).children].forEach((b,i)=>press(b,i===selected));
}

export function initSongs() {
  const room=document.getElementById('songs'),tab=$('Tab'),wood=$('Wood'),status=$('Status');
  const volume=document.getElementById('volume');
  const demo={title:'Am 分解和弦练习',tracks:[demoTrack()],demo:true};
  let score=demo,view=0,experimental=false;
  const alpha=alphaView(jump,preview,keepVisible);
  const player=$('Play').closest('.phrase-player');
  const shelf=songShelf({pause,open,reset:()=>{++loading; install(demo); warn('');}});
  const follow=sheetView($('Sheet'),jump,preview);
  let track,index=0,event=0,mode=0,rate=1,loop=false,stop,media,url,loading=0,finished=false;
  let first=0,last=0,order,cursor=0;
  function locate() {
    if(order.visits[cursor]?.index===index) return;
    const pass=order.visits[cursor]?.pass;
    const same=order.visits.findIndex(v=>v.index===index && v.pass===pass);
    cursor=same>=0?same:order.visits.findIndex(v=>v.index===index);
    if(cursor<0) {
      order=playOrder(track.bars,first,last,false);
      cursor=index-first;
    }
  }
  const row=()=>track.bars[index].events[event];
  const warn=message=>{status.textContent=message;};
  const gain=()=>{ if(media) media.volume=Number(volume.value)/100; };

  // Keep the whole printed system above the sticky controls, not just the
  // six strings. Measure after the score and the player have both reflowed.
  let pending;
  function keepVisible() {
    if(room.hidden || pending) return;
    pending=requestAnimationFrame(()=>{
      pending=null;
      if(room.hidden || document.querySelector('dialog[open]')) return;
      const line=experimental?document.querySelector('#alphaTargets .current'):
        view===2?tab:$('Sheet').querySelector('.current');
      if(!line) return;
      const sheet=$('Sheet');
      // Keep both lines readable when they and the neck fit on one screen.
      const fitSheet=stop && !experimental && view===0 &&
        sheet.offsetHeight+room.querySelector('.song-board').offsetHeight+
        room.querySelector('.song-views').offsetHeight+player.offsetHeight+64<=innerHeight;
      const a=(fitSheet?sheet:line).getBoundingClientRect();
      const bottom=Math.min(innerHeight,player.getBoundingClientRect().top);
      if(a.bottom>bottom && a.top>0) window.scrollBy(0,Math.min(a.top,a.bottom-bottom+8));
      else if(a.top<0) window.scrollBy(0,a.top-8);
    });
  }
  function barButtons() {
    $('Prev').disabled=mode===0?cursor===0:index<=(mode===2?first:0);
    $('NextBar').disabled=mode===0?cursor===order.visits.length-1:index>=(mode===2?last:track.bars.length-1);
  }
  function bounds() {
    if(mode===0) { first=0; last=track.bars.length-1; }
    if(mode===1) first=last=index;
    if(mode===0) {
      if(order!==track.order) cursor=0;
      order=track.order;
    } else {
      order=playOrder(track.bars,first,last,false);
      cursor=index-first;
    }
    locate();
    $('From').value=first;
    $('To').value=last;
    $('Bounds').hidden=mode!==2;
    segment('Mode',mode);
    press($('Loop'),loop);
    for(const [i,b] of [...$('Bars').children].entries()) {
      b.classList.toggle('inside',mode!==0 && i>=first && i<=last);
    }
  }
  function board() {
    const max=Math.max(12,...track.bars.map(b=>Math.max(0,...b.events.flatMap(e=>e.notes.map(n=>n.fret)))));
    const frets=range(max).map(f=>track.capo+f+1);
    $('Frets').style.setProperty('--columns',fretColumns(frets));
    $('Frets').style.minWidth=max*53+'px';
    $('Frets').querySelector('.fret-index').innerHTML=frets.map(f=>'<span>'+f+'</span>').join('');
    wood.innerHTML=hardware(frets);
    wood.classList.toggle('clamped',track.capo>0);
    $('Open').innerHTML=range(6).map(i=>`<div>${i+1}<button aria-label="${i+1} 弦空弦">${basicName(track.tuning[5-i]+track.capo)}</button></div>`).join('')+
      '<small>'+(track.capo?'夹 '+track.capo:'空弦')+'</small>';
    $('Scroll').scrollLeft=0;
  }
  function drawBoard(notes,next) {
    wood.querySelectorAll('button').forEach(b=>b.remove());
    for(const b of $('Open').querySelectorAll('button')) b.className='';
    const seen=new Set();
    for(const [group,cls] of [[notes,'now'],[next,'soon']]) for(const n of group) {
      const key=n.string+'-'+n.fret;
      if(seen.has(key)) continue;
      seen.add(key);
      const marker=cls==='now' && n.start<row().start?'now held':cls;
      if(!n.fret) {
        $('Open').children[n.string-1].querySelector('button').className=marker;
        continue;
      }
      const b=document.createElement('button');
      b.style.gridArea=n.string+' / '+n.fret;
      b.className=marker;
      b.title=label(n)+' · 实际 '+(n.fret+track.capo)+' 品 · '+basicName(n.midi)+(n.finger?' · '+names[n.finger]:'');
      const finger=n.finger && $('Fingering').checked && !room.classList.contains('standard');
      b.textContent=n.dead?'×':finger?fingers[n.finger]:basicName(n.midi);
      b.classList.toggle('finger',!!finger);
      b.onclick=()=>{ pause(); previewNotes({notes:[n]}); };
      wood.append(b);
    }
    reveal($('Scroll'),wood.querySelector('.now')||wood.querySelector('.soon'));
  }
  function drawTab() {
    barButtons();
    if(view===2 && !experimental) tab.innerHTML=staff(track.bars[index],index,track.bars[index+1]);
    shelf.remember(index,score.tracks.indexOf(track),rate,mode===0?cursor:undefined);
    $('Bars').querySelector('[aria-current]')?.removeAttribute('aria-current');
    const b=$('Bars').children[index];
    b.setAttribute('aria-current','true');
    $('Jump').value=index;
    reveal($('Bars'),b);
  }
  function elapsed(t) { $('Elapsed').textContent=stamp(Math.max(0,t))+' / '+stamp(order.duration); }
  function showLessons(current){
    const options=new Map();
    for(const n of current.notes){
      if(n.start!==current.start) continue;
      if(n.tech==='H' || n.tech==='P') options.set(n.tech,techniques[n.tech]);
      if(n.slide) options.set('/','滑音');
      if(n.bend) options.set('B','推弦');
      if(n.palm) options.set('PM','掌根闷音');
      if(n.vibrato) options.set('~','揉弦');
      if(n.tap) options.set('T','点弦');
    }
    const learn=$('Learn'),key=[...options.keys()].join(',');
    if(learn.dataset.marks===key) return;
    learn.dataset.marks=key;
    learn.hidden=!options.size;
    learn.innerHTML=[...options].map(([mark,name])=>`<button data-teach="${mark}">学${name}</button>`).join('');
  }
  function show() {
    const bar=track.bars[index],current=row();
    const visit=order.visits[cursor];
    const destination=order.visits[cursor+1]??(loop?order.visits[0]:null);
    const next=bar.events[event+1] || track.bars[destination?.index]?.events[0];
    const turn=destination && destination.index!==index+1;
    $('Route').textContent=[
      visit.pass>1 || (mode===0 && bar.repeatStart)?'第 '+visit.pass+' 遍':'',
      bar.endings?.length?bar.endings.join('、')+' 号房':'',
      turn && mode===0?'接第 '+(destination.index+1)+' 小节':''
    ].filter(Boolean).join(' · ');
    const future=next?.notes.filter(n=>n.start===next.start)||[];
    $('Now').textContent='第 '+(index+1)+' / '+track.bars.length+' 小节';
    showLessons(current);
    const {left,right,text}=hand(current);
    const guidance=room.classList.contains('standard')?'':[
      left.map(f=>fingers[f]+names[f]).join(' '),right.length?'右手 '+right.join(' '):''].filter(Boolean).join(' ');
    const held=current.notes.filter(n=>n.start<current.start);
    const holding=held.length && held.length===current.notes.length;
    const cue=holding?(event?'延音':'接上小节延音')+' · '+held.map(label).join('、')+'，保持不再拨弦':
      current.notes.map(n=>action(n,current)).join(' · ')||'休止';
    $('Hint').textContent=[cue,guidance,text,expression(current).cue].filter(Boolean).join('　');
    $('Next').textContent=future.length?'接下来　'+future.map(n=>action(n,next)).join(' · '):
      next?.notes.length?'接下来　保持延音':'';
    $('Bpm').textContent=bar.num+'/'+bar.den+'　'+Number((bar.bpm*rate).toFixed(2))+' BPM';
    elapsed(visit.time+current.start-bar.start);
    if(experimental) alpha.follow(score,track,index,event,view===2);
    else if(view===2) {
      tab.querySelector('.now')?.classList.remove('now');
      tab.children[event].classList.add('now');
      reveal(tab,tab.children[event]);
    } else follow(track,index,event);
    drawBoard(current.notes,future);
  }
  function pause() {
    stop?.();
    stop=null;
    if(!room.hidden) silence();
    $('Play').innerHTML=icon('play');
    $('Play').setAttribute('aria-label','播放');
    if(track) show();
  }
  function play() {
    if(stop) return;
    if(finished) { cursor=0; index=order.visits[0].index; event=0; drawTab(); show(); }
    finished=false;
    if(experimental) alpha.follow(score,track,index,event,view===2,true);
    else follow(track,index,event,true);
    const backing=media && $('Backing').checked?media:null;
    stop=playSong({track,order,cursor,index,event,rate,loop,lead:$('Lead').checked,media:backing,
      click:$('Click').checked,count:$('Count').checked,
      display(f,pos,changed) {
        if(f.count) { $('Learn').replaceChildren(); $('Learn').dataset.marks=''; $('Learn').hidden=true; $('Hint').textContent='准备　'+f.count; return; }
        if(changed) {
          const changedBar=cursor!==f.cursor || index!==f.index;
          cursor=f.cursor;
          index=f.index; event=f.event;
          if(changedBar) drawTab();
          show();
          keepVisible();
        }
        elapsed(pos);
      },
      warning:()=>warn('浏览器无法播放伴奏，可继续使用吉他示范。'),
      end(stalled) {
        pause();
        finished=!stalled;
        if(stalled) warn('音频已中断，请重新播放。');
        else elapsed(order.duration);
      }
    });
    if(stop) {
      $('Play').innerHTML=icon('pause');
      $('Play').setAttribute('aria-label','暂停');
    }
  }
  function toggle() { if(stop) pause(); else play(); }
  function update(change,resume=true) {
    const playing=!!stop;
    pause();
    finished=false;
    change();
    bounds(); drawTab(); show();
    keepVisible();
    if(playing && resume) play();
  }
  function jump(i,at=0,resume=true) {
    update(()=>{
      index=Math.max(0,Math.min(track.bars.length-1,i)); event=at;
      if(mode===2 && (index<first || index>last)) {
        mode=0;
        loop=false;
      }
    },resume);
  }
  function preview() {
    previewNotes(row());
  }
  function step(dir) {
    const at=event+dir;
    if(track.bars[index].events[at]) jump(index,at,false);
    else if(order.visits[cursor+dir]) update(()=>{
      cursor+=dir;
      index=order.visits[cursor].index;
      event=dir>0?0:track.bars[index].events.length-1;
    },false);
    else pause();
    preview();
  }
  function setup(i,entry) {
    alpha.clear();
    track=score.tracks[i];
    index=event=mode=0; loop=finished=false;
    if(entry) index=Math.min(entry.index,track.bars.length-1);
    order=track.order;
    cursor=Number.isInteger(entry?.cursor) && track.order.visits[entry.cursor]?.index===index?entry.cursor:0;
    rate=entry?.rate??(score.demo?1:.5);
    segment('Speed',rate*4-1);
    $('Title').textContent=score.title;
    $('Info').textContent=[score.demo?'示例':'原速 '+track.bars[0].bpm+' BPM',
      track.capo?'变调夹 '+track.capo+' 品':'无变调夹',track.tuning.map(basicName).join(' '),track.bars.length+' 小节'].join('　');
    $('Tip').textContent=score.demo?'试试这四小节 Am 分解和弦，或导入 .gp3、.gp4、.gp5、.gpx 或 .gp 谱。下次打开会回到上次练习的小节。':
      (track.capo?'六线谱上的 0 是夹住后的空弦，其余数字加 '+track.capo+' 就是指板上的实际品位。':'六线谱最上方是 1 弦，竖排数字一起弹。')+
      ' 点谱上的一列试听，选「单小节」反复练。';
    $('Bars').innerHTML=range(track.bars.length).map(j=>`<button aria-label="第 ${j+1} 小节">${j+1}</button>`).join('');
    for(const name of ['From','To','Jump']) $(name).replaceChildren(...track.bars.map((_,j)=>new Option(j+1,j)));
    board(); bounds(); drawTab(); show();
    keepVisible();
  }
  async function open(file,entry,automatic=false) {
    if(automatic && loading) return;
    if(!file && !entry) return;
    const key=++loading;
    pause();
    warn('正在读取本机曲谱…');
    try {
      if(entry) file=await readFile(entry.id);
      if(!file) throw Error('曲谱已不在本地曲库，请重新导入。');
      const parsed=await importGP(file);
      if(key!==loading) return;
      if(!entry) {
        try { entry=await addSong(file,parsed.title,parsed.tracks[0].bars.length); }
        catch { parsed.warnings.push('本机保存失败，本次仍可练习。请检查浏览器的存储权限和可用空间。'); }
      }
      if(key!==loading) return;
      install(parsed,entry);
      if(!entry) $('Saved').textContent='仅本次使用';
      warn(parsed.warnings.join(' · '));
    } catch(err) {
      if(key===loading) warn(err.constructor===Error?err.message:'无法读取该谱，请检查文件是否完整，或尝试重新导出 Guitar Pro 文件。');
    }
  }

  function install(parsed,entry) {
    pause();
    if(url) URL.revokeObjectURL(url);
    media=url=null;
    score=parsed;
    shelf.select(entry);
    $('TrackBox').hidden=score.tracks.length<2;
    $('Track').replaceChildren(...score.tracks.map((t,i)=>new Option(t.name,i)));
    $('Track').value=entry?.track??0;
    $('BackingBox').hidden=!score.audio;
    $('Lead').checked=$('Backing').checked=true;
    if(score.audio) {
      url=URL.createObjectURL(score.audio);
      media=new Audio(url);
      gain();
      media.onerror=()=>{
        if(score!==parsed) return;
        $('BackingBox').hidden=true;
        $('Backing').checked=false;
        warn('浏览器不支持这条伴奏，可继续使用吉他示范。');
      };
    }
    setup(Number($('Track').value),entry);
  }
  function changeView(i) {
    view=i;
    $('Layout').value=String(i);
    segment('View',view);
    room.classList.toggle('reading',view===1);
    room.classList.toggle('zoomed',view===2);
    $('Sheet').hidden=experimental || view===2;
    tab.parentElement.hidden=experimental || view!==2;
    document.getElementById('alphaPanel').hidden=!experimental;
    if(track) {
      drawTab();show();
      if(experimental) alpha.follow(score,track,index,event,view===2,true);
      else follow(track,index,event,true);
      keepVisible();
    }
  }
  [...$('View').children].forEach((b,i)=>{
    $('Layout').add(new Option(b.textContent,i));
    b.onclick=()=>changeView(i);
  });
  $('Layout').onchange=()=>changeView(Number($('Layout').value));
  $('Symbols').onclick=()=>{
    const open=$('Symbols').getAttribute('aria-expanded')!=='true';
    $('Symbols').setAttribute('aria-expanded',String(open));
    $('Key').classList.toggle('expanded',open);
  };

  $('Import').onclick=()=>$('File').click();
  $('File').onchange=e=>{open(e.target.files[0]);e.target.value='';};
  room.ondragover=e=>{ e.preventDefault(); room.classList.add('dragging'); };
  room.ondragleave=e=>{ if(!room.contains(e.relatedTarget)) room.classList.remove('dragging'); };
  room.ondrop=e=>{ e.preventDefault(); room.classList.remove('dragging'); open(e.dataTransfer.files[0]); };
  $('Track').onchange=e=>{pause();setup(Number(e.target.value));};
  $('Jump').onchange=e=>jump(Number(e.target.value));
  $('Play').onclick=toggle;
  function adjacent(dir) {
    if(mode!==0) return jump(index+dir);
    if(order.visits[cursor+dir]) update(()=>{
      cursor+=dir;
      index=order.visits[cursor].index;
      event=0;
    });
  }
  $('Prev').onclick=()=>adjacent(-1);
  $('NextBar').onclick=()=>adjacent(1);
  $('Loop').onclick=()=>update(()=>loop=!loop);
  $('Bars').onclick=e=>{const b=e.target.closest('button'); if(b) jump(+b.textContent-1);};
  tab.onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    jump(index,[...tab.children].indexOf(b),false);
    preview();
  };
  $('Open').onclick=e=>{
    const b=e.target.closest('button');
    if(b) {pause(); sound([track.tuning[5-[...$('Open').children].indexOf(b.parentElement)]+track.capo]);}
  };
  [...$('Mode').children].forEach((b,i)=>b.onclick=()=>{
    if(i===mode) return;
    update(()=>{
      mode=i; loop=i!==0; event=0;
      if(i===2) { first=index; last=Math.min(first+3,track.bars.length-1); }
    });
  });
  $('From').onchange=()=>update(()=>{first=index=+$('From').value; last=Math.max(first,last); event=0;});
  $('To').onchange=()=>update(()=>{last=+$('To').value; first=index=Math.min(first,last); event=0;});
  [...$('Speed').children].forEach((b,i)=>b.onclick=()=>update(()=>{rate=(i+1)/4;segment('Speed',i);}));
  for(const name of ['Lead','Backing','Click','Count']) $(name).onchange=()=>update(()=>{});
  function notation(style) {
    experimental=style===2;
    segment('Style',style);
    room.classList.toggle('standard',style!==0);
    room.classList.toggle('no-count',style!==0 || !$('CountGrid').checked);
    changeView(view);
  }
  [...$('Style').children].forEach((button,i)=>button.onclick=()=>notation(i));
  $('CountGrid').onchange=()=>notation(0);
  $('Fingering').onchange=()=>notation(0);
  notation(0);
  setup(0);
  new ResizeObserver(()=>{
    if(!room.hidden) {
      reveal($('Bars'),$('Bars').children[index]);
      if(experimental) alpha.follow(score,track,index,event,view===2);
      else if(view===2) reveal(tab,tab.children[event]);
      else follow(track,index,event,true);
      reveal($('Scroll'),wood.querySelector('.now')||wood.querySelector('.soon'));
      keepVisible();
    }
  }).observe(room.querySelector('.studio'));
  return {pause,toggle,step,syncVolume:gain,reveal:()=>{drawTab();show();if(!loading) shelf.restore();}};
}
