import { startTransport } from './transport.mjs';
import { icon } from './icons.mjs';
import { downbeat, passageSteps } from './passage.mjs';

export function passagePlayer({play,count,warning,read,write,paint,first,begin=read,event,label}) {
  const room=play.closest('section');
  const listen=room.querySelector('.audition');
  const quick=document.createElement('button');
  quick.className='quick-start primary';
  quick.onclick=toggle;
  listen.after(quick);
  let stop,saved,paused=false;
  function buttons() {
    play.innerHTML=icon(stop?'pause':'play');
    const action=saved?'停止试听':(stop?'暂停':paused?'继续':'开始')+label;
    play.title=action+'（空格）';
    play.setAttribute('aria-label',action);
    quick.hidden=!!saved;
    quick.innerHTML=icon(stop?'pause':'play')+(stop?'暂停':paused?'继续':'跟练');
    listen.setAttribute('aria-pressed',!!saved);
    listen.querySelector('span').textContent=saved?'停止试听':'听一遍';
  }
  function finish() {
    stop=null;
    if(saved) {
      write(saved.cursor);
      paused=saved.paused;
      saved=null;
    } else {
      paused=true;
      write(downbeat(read()));
    }
    paint();
    buttons();
  }
  function pause() {
    if(!stop) return;
    stop();
    finish();
  }
  function start(once) {
    warning.hidden=true;
    if(once) saved={cursor:read(),paused};
    const initial=once?first():{...(paused?read():begin()),count:count.checked?4:0};
    const step=passageSteps(cursor=>event(cursor,once),once,initial.round);
    stop=startTransport(initial,step,(cursor,next,elapsed,changed)=>{
      if(changed) {write(cursor);paint();}
    },()=>{pause();warning.hidden=false;},finish);
    if(!stop) {finish();warning.hidden=false;return;}
    buttons();
    const bottom=play.closest('.controls').parentElement.getBoundingClientRect().bottom;
    if(bottom>innerHeight-10) window.scrollBy(0,bottom-innerHeight+10);
  }
  listen.onclick=()=>{
    const listening=!!saved;
    pause();
    if(!listening) start(true);
  };
  function toggle() {
    if(stop) pause();
    else start(false);
  }
  function resetButton() {
    paused=false;
    buttons();
  }
  return {pause,toggle,resetButton,get running(){return !!stop;},get auditioning(){return !!saved;}};
}
