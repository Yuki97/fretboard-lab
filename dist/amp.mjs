// The direct path never passes through the delay or room impulse.
const unit=n=>Math.min(100,Math.max(0,Number(n)||0))/100;
const curve=fn=>Float32Array.from({length:4097},(_,i)=>fn(i/2048-1));
const soft=curve(x=>Math.tanh(3*x));
const hard=curve(x=>Math.max(-1,Math.min(1,4*x)));
const ceiling=curve(x=>Math.abs(x)<.6?x:Math.sign(x)*(.6+.2*Math.tanh(5*(Math.abs(x)-.6))));

function roomImpulse(ctx){
  const buffer=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*1.6),ctx.sampleRate);
  for(let ch=0;ch<2;ch++){
    const data=buffer.getChannelData(ch);
    let energy=0;
    for(let i=Math.round(ctx.sampleRate*.016);i<data.length;i++){
      data[i]=(Math.random()*2-1)*Math.exp(-7*i/data.length);
      energy+=data[i]**2;
    }
    const scale=1/Math.sqrt(energy||1);
    for(let i=0;i<data.length;i++) data[i]*=scale;
  }
  return buffer;
}

const processors=new WeakMap();
export async function loadGate(ctx){
  if(!ctx.audioWorklet || typeof AudioWorkletNode==='undefined') return false;
  try {
    if(!processors.has(ctx)){
      processors.set(ctx,ctx.audioWorklet.addModule(new URL('./gate-processor.mjs',import.meta.url).href));
    }
    await processors.get(ctx);
    return true;
  } catch {
    processors.delete(ctx);
    return false;
  }
}

export function createAmp(ctx,source,settings,gateReady=false,onGate=()=>{}){

  const nodes=[];
  function own(node){
    nodes.push(node);
    return node;
  }
  function gain(value=1){
    const node=own(ctx.createGain());
    node.gain.value=value;
    return node;
  }
  function filter(type,hz){
    const node=own(ctx.createBiquadFilter());
    node.type=type;
    node.frequency.value=hz;
    node.Q.value=type==='peaking' ? .8 : -3;
    return node;
  }
  function shape(samples,oversample='none'){
    const node=own(ctx.createWaveShaper());
    node.curve=samples;
    node.oversample=oversample;
    return node;
  }
  const input=gain(),raw=gain(0),amp=gain(0),output=gain(0);
  const bass=filter('highpass',45),tone=filter('lowpass',12000);
  const low=filter('lowshelf',160),mid=filter('peaking',820),high=filter('highshelf',3200);
  const gate=gateReady?own(new AudioWorkletNode(ctx,'fretboard-gate',{outputChannelCount:[1]})):null;
  if(gate) gate.port.onmessage=e=>onGate(e.data);
  let gateConfig;

  const clean=gain(0),drive=gain(),od=gain(0),dist=gain(0);
  const limit=shape(ceiling);
  input.connect(raw).connect(limit);
  (gate?input.connect(gate):input).connect(bass).connect(clean).connect(tone);
  bass.connect(drive).connect(shape(soft,'2x')).connect(od).connect(tone);
  drive.connect(shape(hard,'2x')).connect(dist).connect(tone);
  // Parallel, continuously running speaker models avoid changing filters
  // mid-note. Cabinet curves are original approximations, not sampled IRs.
  tone.connect(low).connect(mid).connect(high);
  const speaker=gain(),direct=gain(0);
  high.connect(direct).connect(speaker);
  function cabinet(cut,body,boost,presence,edge){
    const resonance=filter('peaking',body),bite=filter('peaking',presence),out=gain(0);
    resonance.gain.value=boost;
    bite.gain.value=2.5;
    high.connect(filter('highpass',cut)).connect(resonance).connect(bite)
      .connect(filter('lowpass',edge)).connect(filter('lowpass',edge)).connect(out).connect(speaker);
    return out;
  }
  const combo=cabinet(84,155,2,2850,5500);
  const stack=cabinet(66,112,4.5,1750,3800);
  speaker.connect(amp).connect(limit);

  const echo=own(ctx.createDelay(1)),feedback=gain(.35);
  echo.delayTime.value=.33;
  echo.connect(filter('lowpass',3600)).connect(feedback).connect(echo);
  const preDelay=own(ctx.createDelay(.15)),reverb=own(ctx.createConvolver());
  preDelay.connect(reverb);
  reverb.normalize=false;
  reverb.buffer=roomImpulse(ctx);
  // Fade both ends of a send so bypass also silences existing tails.
  function send(effect,end=effect){
    const before=gain(0),after=gain(0);
    speaker.connect(before).connect(effect);
    end.connect(after).connect(amp);
    return mix=>{
      smooth(before.gain,Math.sqrt(mix));
      smooth(after.gain,Math.sqrt(mix));
    };
  }
  const delayMix=send(echo),roomMix=send(preDelay,reverb);
  limit.connect(output);
  let closed=false;
  function smooth(param,value){
    param.setTargetAtTime(value,ctx.currentTime,.01);
  }
  function update(s){
    if(closed) return;
    const g=unit(s.gain),t=unit(s.tone);
    const over=s.mode==='overdrive',fuzz=s.mode==='distortion';
    smooth(clean.gain,over || fuzz?0:.5+1.75*g);
    smooth(drive.gain,(fuzz?3:.75)*8**g);
    smooth(od.gain,over ? .46 : 0);
    smooth(dist.gain,fuzz ? .33 : 0);
    smooth(tone.frequency,over || fuzz?8200:14500);
    smooth(low.gain,(unit(s.bass??50)-.5)*20);
    smooth(mid.gain,(unit(s.mid??50)-.5)*20);
    smooth(high.gain,(t-.5)*20);
    smooth(combo.gain,s.cab==='combo' ? .87:0);
    smooth(stack.gain,s.cab==='stack' ? .8:0);
    smooth(direct.gain,s.cab==='combo'||s.cab==='stack'?0:1);
    if(gate){
      const config=[!!s.gate,s.threshold,s.release];
      if(config.some((v,i)=>v!==gateConfig?.[i])) gate.port.postMessage(gateConfig=config);
    }
    smooth(echo.delayTime,(s.time??330)/1000);
    smooth(feedback.gain,Math.min(.65,unit(s.feedback??35)));
    smooth(preDelay.delayTime,(s.preDelay??18)/1000);
    delayMix(s.bypass||s.delayOn===false?0:.63*unit(s.delay));
    roomMix(s.bypass||s.reverbOn===false?0:.68*unit(s.reverb));
    smooth(amp.gain,s.bypass?0:1);
    smooth(raw.gain,s.bypass?1:0);
    smooth(output.gain,unit(s.level)*unit(s.master));
  }
  update(settings);
  source.connect(input);
  output.connect(ctx.destination);
  return {update,dispose(){
    if(closed) return;
    closed=true;
    if(gate){
      gate.port.postMessage(null);
      gate.port.close();
    }
    for(const node of nodes) node.disconnect();
    source.disconnect(input);
  }};
}
