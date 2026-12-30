import { frequency } from './music.mjs';

let ctx, master, drive;
const cache = new Map();
const active = new Set();

export function setVolume(level) {
  if (master) master.gain.setTargetAtTime(level/100,ctx.currentTime,0.012);
}

// A short pick transient and progressively faster damping of the upper partials.
function pluck(midi,ring=false,muted=false,tone='') {
  const key=tone?tone+midi:muted?'muted'+midi:ring?'long'+midi:midi;
  if (cache.has(key)) return cache.get(key);
  const buffer=pluckBuffer(ctx,midi,ring,muted,tone);
  cache.set(key,buffer);
  return buffer;
}
export function pluckBuffer(context,midi,ring=false,muted=false,tone=''){
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1,Math.ceil(rate*(muted ? .22 : ring?5:2)),rate);
  const samples = buffer.getChannelData(0);
  const f = frequency(midi);
  const harmonics=tone==='dead'?0:tone==='harmonic'?2:14;
  for (let h=1;h<=harmonics && h*f<rate/2;h++) {
    const phase = 2*Math.PI*f*h/rate;
    let amp = 0.37*Math.sin(0.64*h)/h;
    const damping = muted?17+1.2*h*h:(ring ? .82 : 2.4)+0.13*h*h;
    const decay = Math.exp(-damping/rate);
    const end = Math.min(samples.length,Math.ceil(-8/Math.log(decay)));
    for (let j=0;j<end;j++,amp*=decay) samples[j]+=amp*Math.sin(phase*j);
  }
  for (let i=0;i<samples.length;i++) {
    if(tone==='dead') samples[i]=(Math.random()-.5)*.5*Math.exp(-i*72/rate);
    else if (tone!=='soft' && i<rate*.02) samples[i]+=(Math.random()-.5)*.05*Math.exp(-i*240/rate);
    samples[i]*=Math.min(1,i/(rate*.003),(samples.length-i)/(rate*.05));
  }
  return buffer;
}
export function silence() {
  for (const {source,gain} of active) {
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0,ctx.currentTime,.006);
    source.stop(ctx.currentTime+.015);
  }
  active.clear();
}
function connectAudio() {
  if (!ctx || ctx.state==='closed') {
    cache.clear();
    drive=undefined;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    setVolume(document.querySelector('#volume').value);
  }
  if (ctx.state!=='running') ctx.resume().catch(showError);
}
function voice(buffer,when,level,duration,note,output=master) {
  const source=ctx.createBufferSource();
  const gain=ctx.createGain();
  source.buffer=buffer;
  gain.gain.value=level;
  const pitch=source.detune;
  if (note?.tech==='B') {
    pitch.setValueAtTime(0,when+duration*.12);
    pitch.linearRampToValueAtTime(200,when+duration*.55);
  } else if (note?.tech==='R') {
    pitch.setValueAtTime(200,when+duration*.12);
    pitch.linearRampToValueAtTime(0,when+duration*.72);
  } else if (note?.tech==='~') {
    const curve=Float32Array.from({length:160},(_,i)=>18*(1-Math.cos(i*duration*2*Math.PI*5/159)));
    pitch.setValueCurveAtTime(curve,when,duration);
  } else if (note?.tech==='/') {
    pitch.setValueAtTime((note.from-note.midi)*100,when);
    pitch.linearRampToValueAtTime(0,when+Math.min(.2,duration*.5));
  }
  if (note?.tech && !note.stroke) {
    gain.gain.setValueAtTime(0,when);
    gain.gain.linearRampToValueAtTime(level,when+.016);
  }
  if (duration) {
    gain.gain.setValueAtTime(level,when+duration-Math.min(.022,duration/4));
    gain.gain.linearRampToValueAtTime(0,when+duration);
  }
  source.connect(gain).connect(output);
  const entry={source,gain};
  active.add(entry);
  source.onended=()=>active.delete(entry);
  source.start(when);
  if (duration) source.stop(when+duration);
}
function clickBuffer(beat) {
  const id=beat==='sub'?'sub':beat===1?'accent':'click';
  if (cache.has(id)) return cache.get(id);
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.floor(rate*.05),rate);
  const data=buffer.getChannelData(0);
  const pitch=beat==='sub'?740:beat===1?1480:990;
  for (let i=0;i<data.length;i++) {
    const t=i/rate;
    data[i]=Math.sin(2*Math.PI*pitch*t)*Math.exp(-115*t);
  }
  cache.set(id,buffer);
  return buffer;
}

export function drillClock() {
  try {
    connectAudio();
    return {
      now:()=>ctx.currentTime,
      resume:()=>ctx.resume().catch(showError),
      schedule(when,note,beat,seconds,level=.86) {
        if (beat) voice(clickBuffer(beat),when,beat==='sub' ? .17 : beat===1 ? .48 : .34);
        if (note) voice(pluck(note.midi,seconds>1.3 && note.length>1,note.muted,note.tone),when,level,seconds,note);
      }
    };
  } catch { showError(); }
}
// Share the clock, master volume and stop behavior with the other practice rooms.
export function audioBus() {
  const output=ctx.createGain();
  output.connect(master);
  return {
    volume(level) { output.gain.setTargetAtTime(level,ctx.currentTime,.008); },
    play(buffer,when,level,duration) { voice(buffer,when,level,duration,null,output); }
  };
}
// A dedicated guitar path keeps the drums and other rooms clean.
function overdrive() {
  if (drive) return drive;
  const gain=ctx.createGain(),cab=ctx.createBiquadFilter();
  drive=ctx.createWaveShaper();
  drive.curve=Float32Array.from({length:2049},(_,i)=>Math.tanh(4.8*(i/1024-1)));
  drive.oversample='2x';
  cab.type='lowpass';
  cab.frequency.value=3450;
  gain.gain.value=.35;
  drive.connect(cab).connect(gain).connect(master);
  return drive;
}
export function strumAt(when,{pitches,duration,muted},driven=false) {
  const length=muted?Math.min(.18,duration):duration;
  const spacing=Math.min(muted ? .009 : .018,length*.32/pitches.length);
  const output=driven?overdrive():master;
  pitches.forEach((midi,i)=>{
    const buffer=pluck(midi,!muted && length>1.5,muted);
    voice(buffer,when+i*spacing,.8/Math.sqrt(pitches.length),length-i*spacing,null,output);
  });
}
export function sound(pitches,spacing=0,overlay=false) {
  try {
    connectAudio();
    if (!overlay) silence();
    const buffers = pitches.map(midi=>pluck(midi));
    const start = ctx.currentTime+.005;
    buffers.forEach((buffer,i)=>voice(buffer,start+i*spacing,(overlay ? .76 : 1)/Math.sqrt(buffers.length)));
  } catch { showError(); }
}
function showError() {
  document.querySelector('#audioError').textContent='无法播放音频，请检查浏览器的声音权限。';
}
