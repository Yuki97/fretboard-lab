// alphaTab only engraves the original score. No second transport or synth.
const font=new URL('./vendor/alphatab/Bravura.woff2',import.meta.url).href;
const $=id=>document.getElementById('alpha'+id);

function settings(at) {
  const s=new at.Settings();
  Object.assign(s.core,{engine:'html5',useWorkers:false,enableLazyLoading:false,includeNoteBounds:true,
    smuflFontSources:new Map([[at.FontFileFormat.Woff2,font]])});
  Object.assign(s.player,{playerMode:at.PlayerMode.Disabled,enableUserInteraction:false});
  Object.assign(s.display,{staveProfile:at.StaveProfile.Tab,padding:[8,8],systemPaddingTop:9,systemPaddingBottom:9});
  s.notation.rhythmMode=at.TabRhythmMode.ShowWithBars;
  for(const element of ['ScoreTitle','ScoreSubTitle','ScoreArtist','ScoreAlbum','ScoreWords','ScoreMusic',
    'ScoreWordsAndMusic','GuitarTuning','TrackNames','ChordDiagrams','ScoreCopyright']) {
    s.notation.elements.set(at.NotationElement[element],false);
  }
  return s;
}

// GP scores use 960 ticks per quarter. Match starts, not beat-array indices:
// a rest, a grace note, or a second voice can change those indices.
export function matchBeats(bar,voices) {
  const byTick=new Map(),graces=new Map();
  for(const voice of voices) for(const beat of voice.beats) {
    if(beat.isEmpty) continue;
    const tick=Math.round(beat.displayStart);
    if(beat.graceType) {
      if(!graces.has(tick)) graces.set(tick,[]);
      graces.get(tick).push(beat);
      continue;
    }
    if(!byTick.has(tick) || byTick.get(tick).isRest) byTick.set(tick,beat);
  }
  return bar.events.map(e=>{
    const tick=Math.round(e.beat*3840/bar.den);
    if(e.grace) return graces.get(tick)?.[e.graceIndex];
    return byTick.get(tick)??byTick.get(tick-1)??byTick.get(tick+1);
  });
}

function demoTex(track) {
  return track.bars.map(bar=>':8 '+bar.events.map(e=>{
    const n=e.notes[0];
    return n.fret+'.'+n.string;
  }).join(' ')).join(' | ');
}

// Use the full printed measure for following and hit testing. Limit the tint
// to the note column even when the clickable area spans a long rest.
export function columnBounds(xs,j,area) {
  const x=xs[j],prev=xs[j-1],next=xs[j+1];
  const left=Number.isFinite(prev)?(prev+x)/2:Math.max(area.x,x-16);
  const right=Number.isFinite(next)?(x+next)/2:Math.min(area.x+area.w,x+22);
  const width=Math.max(1,right-left);
  return {left:left-area.x,width,center:x-left,lane:Math.max(1,Math.min(22,2*(x-left),2*(right-x)))};
}

function makeColumn(i,j,geometry,beat,area) {
  const {left,width,center,lane}=geometry;
  const b=document.createElement('button');
  b.setAttribute('aria-label',`第 ${i+1} 小节，第 ${j+1} 列`);
  b.dataset.position=i+'-'+j;
  b.style.left=left+'px';
  b.style.width=width+'px';
  b.style.setProperty('--center',center+'px');
  b.style.setProperty('--lane',lane+'px');
  for(const {noteHeadBounds:head} of beat.notes??[]) {
    const mark=document.createElement('i');
    Object.assign(mark.style,{left:(head.x+head.w/2-area.x-left)+'px',
      top:(head.y+head.h/2-area.y+1)+'px',width:Math.min(head.w+8,lane)+'px',height:(head.h+1)+'px'});
    b.append(mark);
  }
  return b;
}

export function alphaView(jump,preview,onLayout) {
  const viewport=$('Viewport'),page=$('Page'),canvas=$('Canvas'),targets=$('Targets'),status=$('Status');
  let source,track,api,parsed,staff,selected,position,zoomed,serial=0;
  function resetCrop() {
    page.classList.remove('cropped');
    page.style.removeProperty('--offset');
    page.style.removeProperty('--height');
  }
  function clear() {
    ++serial;
    api?.destroy();
    api=source=track=parsed=staff=selected=null;
    canvas.replaceChildren();
    targets.replaceChildren();
    resetCrop();
    $('Credit').textContent='';
    viewport.style.removeProperty('--two-lines');
    status.textContent='';
  }
  function fail() {
    clear();
    status.textContent='alphaTab 无法排版这份曲谱，请切回标准谱或教学谱继续练习。';
  }
  function highlight(force) {
    const {index,event}=position;
    const button=targets.querySelector('[data-position="'+index+'-'+event+'"]');
    if(button===selected && !force) return;
    selected?.removeAttribute('aria-current');
    selected?.parentElement?.classList.remove('current');
    selected=button;
    if(!button) return;
    button.setAttribute('aria-current','true');
    button.parentElement.classList.add('current');
    if(zoomed) {
      const measure=button.parentElement;
      page.style.setProperty('--offset',Math.max(0,measure.offsetTop-7)+'px');
      page.style.setProperty('--height',(measure.offsetHeight+14)+'px');
      page.classList.add('cropped');
    }
    const a=button.getBoundingClientRect(),b=viewport.getBoundingClientRect();
    if(a.top<b.top-1 || a.bottom>b.bottom+1) viewport.scrollTop+=a.top-b.top-6;
    if(a.left<b.left || a.right>b.right) viewport.scrollLeft+=a.left-b.left-b.width/2;
  }
  function mapPage() {
    const lookup=api.boundsLookup;
    if(!lookup || !canvas.clientWidth) return;
    const fragment=document.createDocumentFragment();
    let missing=0;
    const rows=new Set();
    for(const [i,bar] of track.bars.entries()) {
      const bounds=lookup.findMasterBarByIndex(i);
      if(!bounds) {missing+=bar.events.length;continue;}
      const area=bounds.visualBounds;
      rows.add(area.y);
      const measure=document.createElement('div');
      measure.dataset.bar=i;
      Object.assign(measure.style,{left:area.x+'px',width:area.w+'px',top:area.y+'px',height:(area.h+3)+'px'});
      measure.style.setProperty('--staff-top',(bounds.lineAlignedBounds.y-area.y)+'px');
      const label=document.createElement('button');
      label.setAttribute('aria-label',`跳到第 ${i+1} 小节`);
      label.className='bar-jump';
      measure.append(label);
      const beats=matchBeats(bar,staff.bars[i].voices);
      const columns=beats.map(beat=>beat && lookup.findBeat(beat));
      const xs=columns.map(c=>c?.onNotesX);
      for(const [j,x] of xs.entries()) {
        if(!Number.isFinite(x)) {missing++;continue;}
        measure.append(makeColumn(i,j,columnBounds(xs,j,area),columns[j],area));
      }
      fragment.append(measure);
    }
    targets.replaceChildren(fragment);
    viewport.style.setProperty('--two-lines',zoomed?'none':([...rows][2]??canvas.clientHeight)+'px');
    status.textContent=missing?'部分节拍无法准确定位，可切回标准谱逐音练习。':'';
    highlight(true);
    onLayout();
  }
  function render() {
    const {zoom}=position;
    zoomed=zoom;
    resetCrop();
    const display=api.settings.display;
    // alphaTab needs the source and destination renderers for a cross-bar tie.
    // Keep its full score context, then crop to a single measured system.
    display.barsPerRow=zoom?1:-1;
    display.scale=zoom?1.2:1;
    display.lastSystemFillThreshold=zoom?0:1;
    api.updateSettings();
    api.renderScore(parsed,[track.trackIndex??0]);
  }
  async function load(score,current) {
    const key=++serial;
    status.textContent='正在用 alphaTab 排版…';
    try {
      const at=await import('./vendor/alphatab/alphaTab.min.mjs');
      if(key!==serial) return;
      const s=settings(at);
      const bytes=score.demo?null:new Uint8Array(await score.file.arrayBuffer());
      if(key!==serial) return;
      const loader=at.importer.ScoreLoader;
      parsed=bytes?loader.loadScoreFromBytes(bytes,s):loader.loadAlphaTex(demoTex(current),s);
      $('Credit').textContent=parsed.copyright||'';
      staff=parsed.tracks[current.trackIndex??0]?.staves[current.staffIndex??0];
      if(staff?.bars.length!==current.bars.length) return fail();
      api=new at.AlphaTabApi(canvas,s);
      api.error.on(()=>{if(key===serial) fail();});
      api.postRenderFinished.on(()=>{if(key===serial) mapPage();});
      render();
    } catch { if(key===serial) fail(); }
  }
  targets.onclick=e=>{
    const label=e.target.closest('.bar-jump');
    if(label) return jump(Number(label.parentElement.dataset.bar));
    const button=e.target.closest('[data-position]');
    if(!button) return;
    const [i,j]=button.dataset.position.split('-').map(Number);
    jump(i,j,false);
    preview();
  };
  function follow(score,current,index,event,zoom,force=false) {
    position={index,event,zoom};
    if(current!==track || source!==score) {
      clear();
      source=score;
      track=current;
      load(score,current);
    } else if(api && zoomed!==zoom) render();
    else highlight(force);
    return selected;
  }
  return {follow,clear};
}
