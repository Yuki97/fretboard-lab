import {loadTone,saveTone,toneSnapshot} from './amp-memory.mjs';
import {modes,presets,upgradeTone} from './rig.mjs';
import {rigControls} from './amp-controls.mjs';
import {createAmp,loadGate} from './amp.mjs';
import {pluckBuffer} from './audio.mjs';
import {icon} from './icons.mjs';

const el=id=>document.getElementById('amp'+id);
// The same four attacks repeat for a direct A/B comparison. The optional
// noise source exists in the demonstration context only.
function example(ctx,bus){
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.ceil(rate*5.25),rate);
  const samples=buffer.getChannelData(0);
  for(const [midi,offset,level] of [[45,.1,.45],[45,1.1,1],[45,2.1,.75],[52,2.13,.75]]){
    const data=pluckBuffer(ctx,midi).getChannelData(0),at=Math.round(offset*rate);
    for(let i=0;i<data.length;i++) samples[at+i]+=data[i]*level;
  }
  function loop(audio,destination){
    const node=ctx.createBufferSource();
    node.buffer=audio;
    node.loop=true;
    node.connect(destination);
    node.start();
  }
  loop(buffer,bus);
  const noise=ctx.createBuffer(1,rate,rate),out=ctx.createGain();
  const data=noise.getChannelData(0);
  for(let i=0;i<rate;i++) data[i]=(Math.random()-.5)*.0015;
  out.gain.value=0;
  out.connect(bus);
  loop(noise,out);
  return out;
}

export function initAmp(){
  const settings={level:20,master:65};
  const saved=loadTone();
  let favorite=upgradeTone(saved.favorite);
  let ticket=0,gateReady,gateOpen,noise,loading=false;
  let input,amp,preview,warning='';
  const monitor=el('Monitor'),demo=el('Preview'),bypass=el('Bypass');
  const config=document.getElementById('guitarConfig');
  const panel=document.getElementById('lvSettings');
  config.insertAdjacentHTML('afterend',`
    <button id="ampQuick" aria-controls="lvSettings">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
        <path d="M3 16v-4a9 9 0 0 1 18 0v4"/><rect x="3" y="12" width="5.5" height="9" rx="2"/><rect x="15.5" y="12" width="5.5" height="9" rx="2"/>
      </svg>
    </button>`);
  panel.querySelector('.lv-privacy').insertAdjacentHTML('beforebegin',`
    <div id="ampGlobal">
      <div><strong>真琴监听</strong><button id="ampEnable"></button></div>
      <label>音量<input type="range" id="ampTrim" min="0" max="100"><output for="ampTrim"></output></label>
      <p id="ampGlobalTip"></p>
    </div>`);
  const render=rigControls(settings,hint=>{
    el('Hint').textContent=hint;
    remember();
    paint();
  });
  el('Noise').onchange=()=>{
    if(noise) noise.gain.setTargetAtTime(el('Noise').checked?1:0,preview.currentTime,.012);
    el('Hint').textContent=el('Noise').checked?'仅在循环试听中加入轻微沙沙声。用失真通道，听每轮最后一秒，开关噪声门作对比。':'试听底噪已关闭。';
  };
  const quick=el('Quick'),enable=el('Enable'),trim=el('Trim');
  function remember(){
    if(!saveTone(settings,favorite)) el('Hint').textContent='浏览器未允许保存音色，当前设置仅在本次打开时有效。';
  }
  function select(i){
    const [,tone,hint]=presets[i];
    Object.assign(settings,tone,{bypass:false});
    el('Hint').textContent=hint;
    paint();
  }
  function showGlobalControls(live){
    const muted=!settings.master || !settings.level;
    const tone=settings.bypass?'原音':modes[settings.mode];
    const label=live?(muted?'监听已开启，当前静音':'正在监听 · '+tone)+'，点按关闭监听':'设置真琴监听 · '+tone;
    quick.title=label;
    quick.setAttribute('aria-label',label);
    quick.setAttribute('aria-pressed',live);
    quick.classList.toggle('silent',live && muted);
    enable.textContent=live?'关闭监听':'开启监听';
    enable.disabled=!input;
    enable.setAttribute('aria-pressed',live);
    el('Global').querySelector('strong').textContent='监听 · '+tone;
    trim.value=settings.level;
    trim.nextElementSibling.textContent=settings.level;
    el('GlobalTip').textContent=warning || (!input?'先连接吉他，戴好有线耳机再开启。':
      !settings.master?'全局已静音，调高全局音量后可听见琴声。':
      !settings.level?'监听音量为零。戴好耳机后再调高音量。':
      live?'换页保持监听。点耳机图标随时关闭。':'请先戴好有线耳机并调低音量。换页保持监听。');
  }
  function paint(){
    const live=(!!amp || loading) && !preview;
    showGlobalControls(live);
    el('Save').disabled=settings.bypass;
    el('Favorite').disabled=!favorite;
    monitor.innerHTML=icon(live?'pause':'sound')+(live?'关闭监听':input?'开启监听':'连接吉他');
    monitor.setAttribute('aria-pressed',live);
    demo.innerHTML=icon(preview?'pause':'play')+(preview?'停止试听':'循环试听');
    demo.disabled=live;
    el('Safety').hidden=!input;
    el('Safety').textContent=live?'监听已开启。左右拖动旋钮，调整效果。':'请先戴好有线耳机，调低音量，再开启监听。';
    demo.title=live?'先关闭监听，再试听示范':'用合成吉他试听当前音色';
    bypass.setAttribute('aria-pressed',settings.bypass);
    render(gateReady,gateOpen);
    el('Noise').disabled=live;
    el('Noise').parentElement.title='只在试听示范中加入底噪';
    demo.setAttribute('aria-pressed',!!preview);
    el('State').classList.toggle('active',!!amp);
    el('State').textContent=(loading?'正在启动':preview?'循环试听中':live?'真琴监听中':'监听已关闭')+
      (warning?' · '+warning:'')+
      (!settings.master?' · 全局静音':!settings.level?' · 音量为零':settings.bypass?' · 原音':'');
    amp?.update(settings);
  }
  function pause(){
    ticket++;
    loading=false;
    gateReady=gateOpen=noise=undefined;
    amp?.dispose();
    preview?.close().catch(()=>{});
    amp=preview=null;
    warning='';
    paint();
  }
  function fail(){
    pause();
    warning='声音未启动，请检查音频设备后重试。';
    paint();
  }
  function meter(db){
    el('Meter').value=db;
    el('Db').textContent=db<=-65?'—':db>=-1?'过载':Math.round(db)+' dB';
  }
  function attach(value){
    pause();
    input=value;
    meter(-65);
    el('Connect').querySelector('span').textContent=input?input.label+' · 输入 '+input.channel:'尚未连接';
    el('Connect').disabled=!input;
    paint();
  }
  el('Connect').onclick=()=>config.click();
  quick.onclick=()=>{
    if((amp || loading) && !preview) return pause();
    if(!panel.matches(':popover-open')) config.click();
  };
  enable.onclick=()=>monitor.click();
  trim.oninput=()=>{settings.level=Number(trim.value);paint();};
  trim.onchange=remember;
  async function start(demoMode){
    pause();
    const id=ticket;
    loading=true;
    try {
      const ctx=demoMode?(preview=new AudioContext({latencyHint:'interactive'})):input.ctx;
      const bus=demoMode?ctx.createGain():input.source;
      if(!demoMode) settings.level=Math.min(settings.level,25);
      paint();
      await ctx.resume();
      if(id!==ticket) return;
      const ready=await loadGate(ctx);
      if(id!==ticket) return;
      loading=false;
      gateReady=ready;
      if(!ready) warning='噪声门不可用';
      amp=createAmp(ctx,bus,settings,ready,open=>{
        if(id!==ticket) return;
        gateOpen=open;
        render(ready,open);
      });
      if(demoMode){
        noise=example(ctx,bus);
        noise.gain.value=el('Noise').checked?1:0;
      }
      paint();
      if(!demoMode && panel.matches(':popover-open')) panel.hidePopover();
    } catch {if(id===ticket) fail();}
  }
  monitor.onclick=()=>{
    if(!input) return config.click();
    if((amp || loading) && !preview) return pause();
    start(false);
  };
  demo.onclick=()=>preview?pause():start(true);
  [...el('Presets').children].forEach((b,i)=>b.onclick=()=>{select(i);remember();});
  el('Save').onclick=()=>{
    favorite=toneSnapshot(settings);
    el('Hint').textContent='已保存，点「我的音色」随时调回。';
    remember();
    paint();
  };
  el('Favorite').onclick=()=>{
    // Loading a preset must not raise the current output level.
    const level=Math.min(favorite.level,settings.level);
    Object.assign(settings,favorite,{level,bypass:false});
    el('Hint').textContent='已调回我的音色。切换音色不会调高音量。';
    remember();
    paint();
  };
  el('Reset').onclick=()=>{settings.level=Math.min(settings.level,20);select(0);remember();};
  bypass.onclick=()=>{settings.bypass=!settings.bypass;paint();};
  if(saved.current){
    Object.assign(settings,upgradeTone(saved.current),{bypass:false});
    el('Hint').textContent='已恢复上次的音色。监听默认关闭。';
  }else select(0);
  attach(null);
  return {
    pause,
    leave(){if(preview) pause();},
    input:attach,meter,
    volume(value){settings.master=value;paint();}
  };
}
