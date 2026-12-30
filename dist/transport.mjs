import { drillClock, silence } from './audio.mjs';

// Schedule sound ahead, but only reveal the cue when the audio clock reaches it.
// Each step supplies its duration and the state for the next step.
export function startTransport(initial,step,render,onStall,onEnd) {
  const clock=drillClock();
  if (!clock) return;
  silence();
  let cursor=initial, at=clock.now()+.05, frame;
  let lastTime=clock.now(), lastProgress=performance.now(), retried=false;
  const queue=[];
  let current, stopped=false;
  const exhausted=()=>cursor===null && !!onEnd;
  function display(now) {
    let changed=false;
    while (queue.length && queue[0].at<=now) {
      current=queue.shift();
      changed=true;
    }
    if (current) render(current.state,current.next,Math.min(1,(now-current.at)/current.seconds),changed);
    // A finite exercise ends at the trailing edge of its last sounding note.
    if (!stopped && exhausted() && now>=at) {
      stop();
      onEnd();
    }
  }
  function schedule() {
    const now=clock.now();
    if (now!==lastTime) {
      lastTime=now;
      lastProgress=performance.now();
      retried=false;
    } else if (performance.now()-lastProgress>2500) {
      onStall();
      return;
    } else if (!retried && performance.now()-lastProgress>600) {
      retried=true;
      clock.resume();
    }
    // Animation frames can be throttled independently of the audio timer.
    if (exhausted() || (queue.length && queue[0].at<=now)) display(now);
    if (stopped || exhausted()) return;
    if (at<now) at=now+.02;
    while (at<now+.12 && !exhausted()) {
      const {note,beat,seconds,duration,level,next,accompany}=step(cursor);
      clock.schedule(at,note,beat,duration??seconds,level);
      accompany?.(at,seconds,clock);
      queue.push({at,seconds,state:cursor,next});
      cursor=next;
      at+=seconds;
    }
  }
  function draw() {
    display(clock.now());
    if (!stopped) frame=requestAnimationFrame(draw);
  }
  schedule();
  const timer=setInterval(schedule,25);
  frame=requestAnimationFrame(draw);
  function stop() {
    stopped=true;
    clearInterval(timer);
    cancelAnimationFrame(frame);
    silence();
  }
  return stop;
}
