import { drillClock, silence } from './audio.mjs';
import { scheduleBar } from './song.mjs';

// Preview and continuous playback use the same stroke order and articulation.
export function voiceColumn(clock,when,{notes,roll,brush}) {
  const gain=.83/Math.sqrt(notes.length);
  const ordered=roll?[...notes].sort((a,b)=>roll==='Up'?a.string-b.string:b.string-a.string):notes;
  ordered.forEach((n,i)=>{
    const duration=n.duration??1.2;
    const delay=roll?Math.min(i*(brush ? .009 : .026),duration*.45):0;
    const length=Math.min(duration-delay,n.dead ? .075 : n.palm ? .18 : Infinity);
    const tech=n.vibrato && !n.dead && !n.palm?'~':n.tech;
    clock.schedule(when+delay,{midi:n.midi,length:2,tech,muted:n.dead || n.palm},0,length,gain);
  });
}

export function previewNotes(row) {
  silence();
  if(!row.notes.length) return;
  const clock=drillClock();
  if(clock) voiceColumn(clock,clock.now()+.005,row);
}

// Guitar and metronome share the site's audio clock. Embedded audio uses
// browser time stretching, with a fresh seek on every loop or large drift.
export function playSong({track,index,event,last,first,rate,loop,count,click,lead,media,display,end,warning}) {
  const clock=drillClock();
  if(!clock) return;
  silence();
  const bars=track.bars,initial=bars[index],beat=initial.beat/rate;
  const begin=clock.now()+.09;
  let at=begin+(count?initial.num*beat:0);
  const origin=at;
  const queue=[],visible=[];
  for(let i=0;count && i<initial.num;i++) {
    queue.push({when:begin+i*beat,click:i+1,notes:[],count:initial.num-i});
  }
  let done=false,restart=true,current,raf,timer,lastTick=clock.now(),progress=performance.now();
  function fill() {
    const bar=bars[index],start=bar.events[event].start;
    for(const frame of scheduleBar(track,index,event,last,rate,restart)) {
      queue.push({...frame,when:at+frame.time,position:start+frame.time*rate});
    }
    at+=(bar.end-start)/rate;
    restart=index===last;
    if(restart && !loop) done=true;
    index=restart?first:index+1;
    event=0;
  }
  function dispatch() {
    const now=clock.now();
    if(now!==lastTick) { progress=performance.now(); lastTick=now; }
    if(performance.now()-progress>2500) { end(true); return; }
    if(!done && at<now+.2) fill();
    while(queue.length && queue[0].when<now+.16) {
      const f=queue.shift();
      if(f.click && (click || f.count)) clock.schedule(f.when,null,f.click,.05);
      if(f.event!=null || f.count) visible.push(f);
      if(lead && f.notes.length) voiceColumn(clock,f.when,f);
    }
  }
  let stopped=false,started=false,previous=-1;
  function draw() {
    const now=clock.now();
    if(done && now>=at) { end(false); return; }
    const old=current;
    while(visible.length && visible[0].when<=now) current=visible.shift();
    if(current) {
      const pos=current.position+(now-current.when)*rate;
      display(current,pos,old!==current);
      if(media && now>=origin && !current.count) {
        if(!started || pos<previous || Math.abs(media.currentTime-pos)>.12) media.currentTime=pos;
        if(!started || (pos<previous && media.paused)) {
          started=true;
          media.preservesPitch=true;
          media.playbackRate=rate;
          media.play().catch(()=>{ if(!stopped) warning(); });
        }
        previous=pos;
      }
    }
    raf=requestAnimationFrame(draw);
  }
  if(media) media.currentTime=initial.events[event].start;
  dispatch();
  timer=setInterval(dispatch,25);
  raf=requestAnimationFrame(draw);
  return ()=>{
    stopped=true;
    cancelAnimationFrame(raf);
    clearInterval(timer);
    media?.pause();
    silence();
  };
}
