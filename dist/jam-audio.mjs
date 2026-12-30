import { audioBus } from './audio.mjs';
import { frequency } from './music.mjs';

const rate=32000, tau=2*Math.PI;
const buffers=new Map();
const tracks=new Map();
const levels={drums:.8,bass:.8,keys:.7};

// Short pitch drop for the kick, resonant shell plus noise for the snare,
// high-passed noise and inharmonic partials for the closed hat.
function percussion(part) {
  let previous=0;
  return t=>{
    const noise=Math.random()*2-1;
    if (part==='kick') {
      const phase=tau*(54*t+2.3*(1-Math.exp(-t*47)));
      return .55*Math.sin(phase)*Math.exp(-t*10)+.14*noise*Math.exp(-t*410);
    }
    if (part==='snare') {
      const shell=Math.sin(tau*186*t)+.43*Math.sin(tau*332*t);
      previous+=.72*(noise-previous);
      return .23*shell*Math.exp(-t*23)+.34*previous*Math.exp(-t*16);
    }
    const high=noise-previous;
    previous=noise;
    return (.091*high+.018*(Math.sin(tau*6341*t)+Math.sin(tau*8189*t)))*Math.exp(-t*39);
  };
}

function instrument(part,midi) {
  const phase=tau*frequency(midi);
  if (part==='bass') return t=>{
    const a=phase*t+.12*(1-Math.exp(-t*90));
    const body=Math.sin(a)+.52*Math.sin(2*a)*Math.exp(-t*2.2)+.24*Math.sin(3*a)*Math.exp(-t*6);
    return .29*Math.tanh(body*1.2)*Math.exp(-t*.92);
  };
  // Electric piano with a soft attack, a short bell-like transient and a detuned tail.
  return t=>{
    const a=phase*t;
    const tine=.63*Math.sin(a*3.002)*Math.exp(-t*9);
    return .108*(Math.sin(a+tine)+.28*Math.sin(a*1.003)+.19*Math.sin(2*a)*Math.exp(-t*2))*Math.exp(-t*.84);
  };
}

function sample(part,midi) {
  const key=part+(midi??'');
  if (buffers.has(key)) return buffers.get(key);
  const length=midi?4:part==='hat' ? .18 : .56;
  const buffer=new AudioBuffer({numberOfChannels:1,length:Math.ceil(rate*length),sampleRate:rate});
  const data=buffer.getChannelData(0);
  const wave=midi?instrument(part,midi):percussion(part);
  const attack=part==='keys' ? .009 : midi ? .004 : .0006;
  for(let i=0;i<data.length;i++) {
    const t=i/rate;
    data[i]=wave(t)*Math.min(1,t/attack,(length-t)/.022);
  }
  buffers.set(key,buffer);
  return buffer;
}

// Riff practice has its own drum switch, independent of the jam mixer.
export function playDrums(parts,at,offbeat) {
  if (!tracks.has('riff')) tracks.set('riff',audioBus());
  for (const part of parts) {
    const buffer=sample(part);
    const velocity=part==='hat'?(offbeat ? .36 : .6):.68;
    tracks.get('riff').play(buffer,at,velocity,buffer.duration);
  }
}

export function mix(track,volume) {
  levels[track]=volume;
  tracks.get(track)?.volume(volume);
}

// Called only by the running transport, after the user's gesture unlocked audio.
export function playBeat(events,at,seconds) {
  for(const {part,midi,offset,duration,velocity} of events) {
    const track=midi?part:'drums';
    if (!tracks.has(track)) {
      tracks.set(track,audioBus());
      tracks.get(track).volume(levels[track]);
    }
    const buffer=sample(part,midi);
    tracks.get(track).play(buffer,at+offset*seconds,velocity,midi?duration*seconds:buffer.duration);
  }
}
