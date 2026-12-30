import {basicName,keys,modes,midiOn,scale,pitchName} from './music.mjs';
import {hardware,mapWidths} from './neck.mjs';
import {detector,locations,toPitch,tracker} from './pitch.mjs';


const $=id=>document.getElementById('lv'+id);
const frets=Array.from({length:22},(_,i)=>i+1);
const media=navigator.mediaDevices;
const errors={
  NotAllowedError:'无法取得输入权限。请在独立浏览器打开此页，允许网站和系统使用麦克风。',
  NotFoundError:'没有找到音频输入，请检查声卡的 USB 连接。',
  NotReadableError:'无法读取输入，请检查系统音频设置或重新连接声卡。',
  OverconstrainedError:'设备已不可用，请重新选择。'
};

export function initLive(onState,onPitch,tuner,listenerPages,amp){
  const room=document.getElementById('live'),device=$('Device'),channel=$('Channel'),start=document.getElementById('guitarOn');
  const neck=$('Neck'),scroll=$('Scroll'),canvas=$('Trace'),pen=canvas.getContext('2d');
  const cells=[],history=[];
  const tuning=()=>!document.getElementById("tuner").hidden;
  let activePage='practice';
  const supported=()=>['live','practice','tuner','amp',...listenerPages].includes(activePage);
  let saved;
  try {saved=JSON.parse(localStorage.getItem('guitarInput'));} catch {}
  if(saved?.channel==='1') channel.value='1';
  let session=null,tones,current,center,settings,version=0;
  keys.forEach(k=>$('Root').add(new Option(k,k)));
  for(const [id,[name]] of Object.entries(modes)) $('Scale').add(new Option(name,id));
  neck.innerHTML=hardware(frets);
  $('Numbers').innerHTML=frets.map(f=>'<span>'+f+'</span>').join('');
  for(let string=1;string<=6;string++){
    const row=document.createElement('div');
    row.textContent=string;
    $('Open').append(row);
    for(const fret of [0,...frets]){
      const b=document.createElement('b'),midi=midiOn(string,fret);
      if(fret) b.style.gridArea=string+' / '+fret;
      (fret?neck:row).append(b);
      cells.push({string,fret,midi,b});
    }
  }
  $('Open').insertAdjacentHTML('beforeend','<small>空弦</small>');
  function resize(){
    if(room.hidden) return;
    const widths=mapWidths(22,scroll.clientWidth-$('Open').offsetWidth,innerWidth<650?25:34);
    neck.parentElement.style.setProperty('--columns',widths.map(v=>v+'px').join(' '));
  }
  new ResizeObserver(resize).observe(scroll);
  function locate(fret,force=false){
    const target=cells[fret].b;
    const box=target.getBoundingClientRect(),view=scroll.getBoundingClientRect();
    if(!fret) scroll.scrollLeft=0;
    else if(force || box.left<view.left+$('Open').offsetWidth || box.right>view.right)
      scroll.scrollLeft+=box.left-view.left-view.width*.45;
  }
  function display(hz=0,force=false){
    const midi=hz?Math.round(toPitch(hz)):null;
    $('Hz').textContent=hz?hz.toFixed(1)+' Hz':session?.ready?'等待拨弦':'点「连接吉他」';
    if(!force && current===midi) return;
    current=midi;
    const tone=tones.find(n=>n.pc===midi%12);
    $('Name').textContent=hz?pitchName(midi,tone?.name||basicName(midi)):'—';
    $('Degree').textContent=!hz?tuner.name():tone?tone.degree+' 级 · '+tone.interval:'调外音';
    $('Relation').textContent=!hz?'A4 = 440 Hz':$('Root').value+' '+modes[$('Scale').value][0];
    for(const cell of cells){
      const match=cell.midi===midi;
      cell.b.classList.toggle('active',match);
      cell.b.textContent=match?tone?.name||basicName(midi):cell.label;
    }
    const spots=$('Spots');
    spots.replaceChildren();
    if(!hz){spots.textContent='拨响一根弦后显示';return;}
    const positions=locations(midi,22,tuner.strings());
    for(const {string,fret} of positions){
      const b=document.createElement('button');
      b.textContent=string+' 弦'+(fret?' '+fret+' 品':'空弦');
      b.onclick=()=>locate(fret,true);
      spots.append(b);
    }
    if(!positions.length) spots.textContent='超出当前调弦 0–22 品范围';
    else locate(positions[0].fret);
  }
  function paint(){
    tones=scale($('Root').value,$('Scale').value);
    for(const c of cells){
      c.midi=midiOn(c.string,c.fret,tuner.strings());
      const n=tones.find(t=>t.pc===c.midi%12);
      c.label=n?.name||(!c.fret?basicName(c.midi):'');
      c.b.classList.toggle('in-scale',!!n);
    }
    display(session?.hz||0,true);
  }
  $('Root').onchange=$('Scale').onchange=paint;
  function trace(now,hz){
    const pitch=hz?toPitch(hz):null;
    if(pitch!==null && (center==null || Math.abs(pitch-center)>3)) center=Math.round(pitch);
    history.push([now,pitch]);
    while(history[0][0]<now-3000) history.shift();
    pen.clearRect(0,0,640,120);
    pen.beginPath();
    let connect=false;
    for(const [time,value] of history){
      if(value===null){connect=false;continue;}
      const x=640-(now-time)*640/3000,y=60-(value-center)*19;
      if(connect) pen.lineTo(x,y);else pen.moveTo(x,y);
      connect=true;
    }
    pen.lineWidth=4;
    pen.strokeStyle='#078578';
    pen.stroke();
  }
  const panel=$('Panel'),popover=$('Settings'),config=document.getElementById('guitarConfig');
  const idleHint='首次连接请允许麦克风权限。切换练习页面时会保持连接。';
  function connectedHint(){
    if(!supported()) return '本页支持监听，不判断音高。需要验音时可去基本功或乐句训练。';
    switch(activePage){
      case 'amp': return '请戴好有线耳机。用耳机按钮可随时关闭监听。';
      case 'course': return '关闭面板，点「真琴验音」，按谱逐音弹。';
      case 'drills': return document.getElementById('drillMode').hidden?'右手拨弦按节拍练习。左手指法和双手同步支持逐音识别。':'关闭面板，选「等我弹」，点播放开始逐音练习。';
      case 'phrases': return '选「等我弹」，按乐句的顺序逐音练习。';
      case 'jam': return '建议戴耳机。跟着伴奏弹单音，看看它和当前和弦的关系。';
      case 'ear': return '选「听音模仿」，听完后用吉他弹出相同音高。';
      case 'intervalMap': return '选好目标后点「真琴跟弹」，先弹基准音，再弹目标音。';
      case 'practice': if(!document.getElementById('question').hidden) return '关闭面板后拨弦答题。换通道会保留本轮进度。';
    }
    return '轻拨一根弦。电平没变化？检查设备和通道。';
  }
  function positionSettings(){
    if(!popover.matches(':popover-open')) return;
    const box=config.getBoundingClientRect();
    const above=box.bottom+popover.offsetHeight+10>innerHeight && box.top>popover.offsetHeight+10;
    popover.style.top=Math.max(8,Math.min(innerHeight-popover.offsetHeight-8,above?box.top-popover.offsetHeight-6:box.bottom+6))+'px';
    const sidebar=config.closest('aside');
    popover.style.left=Math.max(8,sidebar?sidebar.getBoundingClientRect().right+8:box.right-popover.offsetWidth)+'px';
    if(sidebar) popover.style.top=Math.max(8,Math.min(box.top,innerHeight-popover.offsetHeight-8))+'px';
  }
  popover.onbeforetoggle=e=>{if(e.newState==='open') requestAnimationFrame(positionSettings);};
  popover.ontoggle=()=>{
    if(session?.ready && !session.clipped) $('Status').textContent=connectedHint();
    positionSettings();
  };
  window.addEventListener('resize',positionSettings);
  window.addEventListener('scroll',positionSettings,{passive:true,capture:true});
  function summary(){
    const name=session?.label || (device.value?device.selectedOptions[0]?.text:'');
    const text=name?name+' · '+channel.selectedOptions[0].text:'输入设置';

    config.title=$('State').textContent+' · '+text;
    config.setAttribute('aria-label',config.title);
  }
  function state(mode,label,detail){
    panel.dataset.state=mode;
    start.checked=mode==='on' || mode==='pending';
    $('State').textContent=label;
    $('Status').textContent=detail;
    summary();
    positionSettings();
  }
  async function devices(){
    if(!media?.enumerateDevices) return;
    const id=++version;
    try {
      const options=(await media.enumerateDevices()).filter(d=>d.kind==='audioinput' && d.deviceId && d.deviceId!=='default');
      if(id!==version) return;
      const selected=device.value;
      device.replaceChildren(new Option('系统默认设备',''));
      options.forEach((d,i)=>device.add(new Option(d.label||'音频输入 '+(i+1),d.deviceId)));
      if(options.some(d=>d.deviceId===selected)) device.value=selected;
      else if(selected && session) stop('输入设备已断开，请重新选择。');
      else if(!session && !selected){
        const solo=options.find(d=>d.deviceId===saved?.id)||options.find(d=>/scarlett/i.test(d.label));
        if(solo) device.value=solo.deviceId;
      }
      summary();
    } catch { /* The default device still works without an inventory. */ }
  }
  function stop(message='',switching=false){
    const s=session;
    session=null;
    if(s){
      amp.input(null);
      cancelAnimationFrame(s.frame);
      s.stream?.getTracks().forEach(t=>t.stop());
      s.ctx?.close().catch(()=>{});
    }
    if(!switching){
      state(message?'error':'off',message?'连接失败':'连接吉他',message||idleHint);
      if(message) config.title=message;
    }
    if(tones) display();
    panel.classList.remove('clipping');
    $('Meter').value=-65;
    history.length=0;
    center=null;
    pen.clearRect(0,0,640,120);
    if(s && !switching) onState('off');
    if(s && switching) onPitch(0,0,performance.now());
    if(tuning()) tuner.reset(false);
  }
  async function connect(preferSolo=false){
    const switching=!!session;
    stop('',true);
    if(!media?.getUserMedia || !window.AudioContext){
      onState('off');
      return stop('此环境无法使用音频输入，请用独立浏览器打开本站。');
    }
    const s=session={hz:0};
    state('pending',switching?'切换中…':'连接中…',switching?'正在切换设备或通道。':'请允许浏览器使用麦克风。再次点开关可取消。');
    try {
      const ctx=s.ctx=new AudioContext({latencyHint:'interactive'});
      const ready=ctx.resume().catch(()=>{});
      const stream=await media.getUserMedia({audio:{
        ...(device.value?{deviceId:{exact:device.value}}:{}),channelCount:{ideal:2},
        echoCancellation:false,noiseSuppression:false,autoGainControl:false
      }});
      if(session!==s){stream.getTracks().forEach(t=>t.stop());return;}
      s.stream=stream;
      const track=stream.getAudioTracks()[0];
      // Labels are often withheld until permission is granted. Never analyse
      // a provisional default stream when the requested Solo is available.
      if(preferSolo && !device.value){
        await devices();
        if(session!==s) return;
        const solo=[...device.options].find(o=>o.value===saved?.id)||[...device.options].find(o=>/scarlett/i.test(o.text));
        if(solo){
          device.value=solo.value;
          if(track.getSettings().deviceId!==solo.value) return connect();
        }
      }
      const disconnect=()=>{if(session===s) stop('输入设备已断开，请重新连接。');};
      track.onended=disconnect;
      stream.oninactive=disconnect;
      devices();
      await ready;
      if(session!==s) return;
      if(ctx.state!=='running') return stop('音频未启动，请重新打开「吉他输入」。');
      const count=track.getSettings().channelCount;
      channel.options[1].disabled=count===1;
      if(count===1) channel.value='0';
      const source=ctx.createMediaStreamSource(stream);
      const splitter=ctx.createChannelSplitter(2),analyser=ctx.createAnalyser();
      const {size,measure}=detector(ctx.sampleRate),stable=tracker();
      analyser.fftSize=size;
      const data=new Float32Array(size);
      // This tap stays silent unless the player explicitly enables the amp.
      source.connect(splitter);
      splitter.connect(analyser,Number(channel.value));
      s.label=device.value?device.selectedOptions[0].text:track.label||'系统默认设备';
      state('on','吉他已连接',connectedHint());
      saved={id:device.value,channel:channel.value};
      try {localStorage.setItem('guitarInput',JSON.stringify(saved));} catch {}
      s.ready=true;
      amp.input({ctx,source:analyser,label:s.label,channel:Number(channel.value)+1});
      onState('on');
      if(!room.hidden) display();
      if(tuning()) tuner.reset(true);
      let last=-Infinity,heard=-Infinity;
      function draw(now){
        if(session!==s) return;
        if(track.readyState==='ended') return disconnect();
        if(now-last>=24){
          last=now;
          if(!supported() && !popover.matches(':popover-open')){
            s.hz=0;
            s.frame=requestAnimationFrame(draw);
            return;
          }
          analyser.getFloatTimeDomainData(data);
          const {peak,hz}=measure(data);
          const value=stable(hz);
          $('Meter').value=Math.max(-65,20*Math.log10(peak||1e-6));
          if(activePage==='amp') amp.meter($('Meter').value);
          if(value){s.hz=value;heard=now;}
          else if(now-heard>130) s.hz=0;
          if(tuning()) tuner.read(s.hz,now);
          else if(activePage==='practice' || listenerPages.includes(activePage)) onPitch(s.hz,value,now);
          else if(!room.hidden){display(s.hz);trace(now,value);}
          if(peak>.98) s.clipUntil=now+700;
          const clipping=now<s.clipUntil;
          if(clipping!==s.clipped){
            panel.classList.toggle('clipping',clipping);
            s.clipped=clipping;
            $('Status').textContent=clipping?'电平过高，请调低声卡增益。':connectedHint();
          }
        }
        s.frame=requestAnimationFrame(draw);
      }
      s.frame=requestAnimationFrame(draw);
    } catch(e){
      if(session===s) stop(errors[e.name]||'连接失败，请检查设备与浏览器权限。');
    }
  }
  stop();
  start.onchange=()=>start.checked?connect(!device.value && device.options.length===1):stop();
  device.onchange=channel.onchange=()=>{
    if(session) connect();
    else state('off','连接吉他',idleHint);
  };
  media?.addEventListener?.('devicechange',devices);
  window.addEventListener('pagehide',()=>stop());
  return {stop,page(name){
    activePage=name;
    if(popover.matches(':popover-open')) popover.hidePopover();
    if(tuning()) tuner.reset(!!session?.ready);
    if(session?.ready){
      session.hz=0;
      session.clipped=null;
      $('Meter').value=-65;
      $('Status').textContent=connectedHint();
    }
    devices();
  },show(key,mode){
    if(settings!==key+mode){
      $('Root').value=key;
      $('Scale').value=mode;
      settings=key+mode;
    }
    paint();
    resize();
  }};
}
