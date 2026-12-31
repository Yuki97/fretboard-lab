import { fingers, names, techniques, expression, hand, rhythms, rhythmMark } from './song-notation.mjs';

// Leave enough space for both parentheses and the ends of the arcs.
function columnWidth(row) {
  if(!row) return 29;
  const held=row.notes.some(n=>n.start<row.start);
  const harmonic=row.notes.some(n=>n.harmonic);
  const wide=row.notes.some(n=>n.fret>=10);
  return Math.max(29+(held?10:0)+(wide?6:0)+(harmonic?12:0)+(row.roll?17:0),expression(row).mark.length*7+6);
}

// Fit complete measures to a line. Wide, dense measures scroll on their own.
export function arrange(bars,width) {
  const lines=[];
  let used=0;
  for(const [i,bar] of bars.entries()) {
    const size=Math.max(155,Array.from(bar.events,columnWidth).reduce((a,b)=>a+b,2));
    if(!lines.length || used+size>width || lines.at(-1).length===4) {
      lines.push([]);
      used=0;
    }
    lines.at(-1).push({i,size});
    used+=size;
  }
  return lines;
}

const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

function connection(n,next) {
  const target=next?.notes.find(t=>t.string===n.string);
  if(!target) return '';
  if(target.start<next.start && target.start===n.start && target.midi===n.midi) return 'tie';
  return target.start===next.start && target.tech?'link':'';
}

function fretCell(n,row,previous,next) {
  const held=n.start<row.start, tech=held?'':n.tech;
  const incoming=held?'tie':tech?'link':'';
  const outgoing=connection(n,next);
  const label=n.dead?'×':(n.harmonic?'◇':'')+n.fret;
  const arc=(side,type)=>type?`<svg class="slur ${side} ${type}" viewBox="0 0 20 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 9 Q6 1 20 1" vector-effect="non-scaling-stroke"/></svg>`:'';
  const tag=tech?`<u class="legato ${previous?'':'across'}" aria-hidden="true">${tech}</u>`:'';
  return `<i style="grid-row:${n.string}">${arc('in',incoming)}${arc('out',outgoing)}<strong class="${held?'held':''}">${held?'('+label+')':label}</strong>${tag}</i>`;
}

function rollMark(row) {
  if(!row.roll) return '';
  const strings=row.notes.filter(n=>n.start===row.start).map(n=>n.string);
  if(strings.length<2) return '';
  const top=Math.min(...strings),bottom=Math.max(...strings);
  // TAB places thin strings on top, so a downstroke travels up the page.
  const height=(bottom-top)*12+6;
  const offset=row.notes.some(n=>n.harmonic)?30:22;
  const path=row.brush?'V'+height:'q-5 3 0 6t0 6'.repeat(bottom-top);
  return `<svg class="roll ${row.roll==='Up'?'reverse':''}" style="grid-row:${top}/${bottom+1};--roll-offset:${offset}px" viewBox="0 0 10 ${height}" preserveAspectRatio="none" aria-hidden="true"><path d="M5 5${path}" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M1 7 5 0 9 7Z" fill="currentColor"/></svg>`;
}

export function staff(bar,index,nextBar) {
  const rhythm=rhythms(bar);
  return bar.events.map((e,i)=>{
    const before=bar.events[i-1],after=bar.events[i+1],r=rhythm[i];
    // Read across a barline for ties and legato only. Written rhythm, column
    // widths and click targets remain local to the original measure.
    const next=after??nextBar?.events[0];
    const cells=e.notes.map(n=>fretCell(n,e,before,next)).join('');
    const info=e.notes.map(n=>{
      const action=n.start<e.start?'延音':techniques[n.tech]||'';
      const continuation=!after && connection(n,next)==='tie'?'延至下一小节':'';
      return n.string+' 弦 '+(n.fret?n.fret+' 品':'空弦')+action+(names[n.finger]||'')+continuation;
    }).join('、')||'休止';
    const {left,right,text}=hand(e),{mark,cue}=expression(e);
    const sustain=e.notes.length && e.notes.every(n=>n.start<e.start);
    const hint=escape(text.slice(0,5));
    const hands=left.map(f=>fingers[f]).join('')+(right.length?' '+right.join(''):'');
    const fromPrevious=!before && e.notes.some(n=>n.start<e.start);
    const toNext=!after && e.notes.some(n=>connection(n,next)==='tie');
    const guide=[left.map(f=>names[f]).join('、'),right.length?'右手 '+right.join(' '):'',cue,
      fromPrevious?'接上一小节':'',sustain?'延音，保持不再拨弦':'',toNext?'延至下一小节':''].filter(Boolean).join(' · ');
    const count=Number.isInteger(e.beat)?'downbeat':'';
    const effect=mark?`<u class="expression">${mark}</u>`:'';
    const note=hint||(sustain?'延音':r.rest?'休':'');
    return `<button data-event="${i}"${e.grace?' class="grace-note"':''} aria-label="第 ${index+1} 小节，第 ${i+1} 列，${info} ${cue}" title="${guide}" style="--column:${columnWidth(e)}px;flex-grow:${((after?.start??bar.end)-e.start)/bar.beat}">
      <b class="${count}">${r.count}</b><span>${cells}${rollMark(e)}</span>${rhythmMark(r)}
      <small><u class="fingering">${hands}</u>${note}</small>${effect}</button>`;
  }).join('');
}

export function measureHead(bar,index,previous,carry='') {
  const metre=previous?.num!==bar.num || previous?.den!==bar.den?bar.num+'/'+bar.den:'';
  const tempo=previous?.bpm!==bar.bpm?'♩ = '+bar.bpm:'';
  const section=escape(bar.section||'');
  const signs=[bar.repeatStart?'|:':'',bar.endings?.length?bar.endings.join('、')+' 号房':'',
    bar.repeatEnd?':|'+(bar.repeatEnd>2?' ×'+bar.repeatEnd:''):''].filter(Boolean).join(' ');
  const repeat=signs?'<strong class="repeat-sign">'+signs+'</strong>':'';
  return `<div class="measure-head"><button class="measure-id" aria-label="跳到第 ${index+1} 小节">${index+1}</button>${metre} ${tempo}${repeat}<span>${section}</span><small>${carry}</small></div>`;
}

function wrapCue(bars,line,i) {
  const held=e=>e?.notes.some(n=>n.start<e.start);
  const from=i===line[0].i && held(bars[i].events[0]);
  const to=i===line.at(-1).i && held(bars[i+1]?.events[0]);
  return [from?'← 接上行':'',to?'延至下行 →':''].filter(Boolean).join('　');
}

export function sheetView(box,jump,preview) {
  let track,width,selected,lit;
  box.onclick=e=>{
    const button=e.target.closest('button');
    if(!button) return;
    const index=Number(button.closest('[data-bar]').dataset.bar);
    if(button.hasAttribute('data-event')) {
      jump(index,Number(button.dataset.event),false);
      preview();
    } else jump(index);
  };
  function render(source) {
    if(!box.clientWidth || (track===source && width===box.clientWidth)) return;
    width=box.clientWidth;
    track=source;
    box.innerHTML=arrange(track.bars,width).map(line=>
      '<div class="song-line">'+line.map(({i,size})=>
        `<div data-bar="${i}" style="flex:${size} 1 0">
          ${measureHead(track.bars[i],i,track.bars[i-1],wrapCue(track.bars,line,i))}
          <div class="song-staff">${staff(track.bars[i],i,track.bars[i+1])}</div>
        </div>`).join('')+'</div>').join('');
    selected=lit=null;
  }
  function follow(source,index,event,force=false) {
    if(box.hidden || !box.clientWidth) return;
    render(source);
    if(selected?.dataset.bar!==String(index)) {
      selected?.classList.remove('current');
      selected=box.querySelector('[data-bar="'+index+'"]');
      selected.classList.add('current');
      force=true;
    }
    if(force) {
      const y=selected.getBoundingClientRect().top-box.getBoundingClientRect().top;
      if(y<0 || y+selected.offsetHeight>box.clientHeight+1) box.scrollTop+=y;
    }
    const strip=selected.lastElementChild;
    const next=strip.children[event];
    if(next===lit && !force) return;
    lit?.classList.remove('now');
    lit=next;
    lit.classList.add('now');
    const x=lit.getBoundingClientRect().left-strip.getBoundingClientRect().left;
    if(x<0 || x+lit.offsetWidth>strip.clientWidth+1) strip.scrollLeft+=x-strip.clientWidth/2;
  }
  return follow;
}
