import {modes,cabinets,controls,pedals,presets} from './rig.mjs';

const el=id=>document.getElementById('amp'+id);
function buttons(items){
  return Object.entries(items).map(([key,name])=>`<button data-option="${key}">${name}</button>`).join('');
}
function dial(key,group=''){
  const [name,label,min,max,step]=controls[key];
  return `<label class="rig-dial"><span>${name}</span><i><input type="range" name="${key}" aria-label="${group} ${label}" min="${min}" max="${max}" step="${step}"></i><small>${label} <output></output></small></label>`;
}
const display=(key,v)=>{
  if(['bass','mid','tone'].includes(key)) return (v>50?'+':'')+Number(((v-50)/5).toFixed(1))+' dB';
  return v+controls[key][5];
};
const channelTips={
  clean:'清音保留轻重变化。拨同一根弦，一次轻、一次重，听音量有多大差别。',
  overdrive:'过载会柔和地压平波峰。试着慢慢加大拨弦力度，听破音从哪里开始。',
  distortion:'失真会更强烈地削平波峰。把增益调低再慢慢加，听音头如何变紧。'
};
const cabTips={
  combo:'1×12 开背模拟一只 12 英寸喇叭。试弹细弦，听高频里明亮的拨弦声。',
  stack:'4×12 闭背模拟四只 12 英寸喇叭。试弹最粗的弦，比较低频的厚度。',
  off:'箱体已直出。切到失真听高频的毛刺，再选一种箱体，比较它削去了哪些声音。'
};
export function rigControls(settings,apply){
  el('Modes').innerHTML=buttons(modes);
  const labels={clean:'清音',overdrive:'过载',distortion:'失真'};
  for(const button of el('Modes').children){
    button.insertAdjacentHTML('beforeend','<span>'+labels[button.dataset.option]+'</span>');
  }
  el('Cabs').innerHTML=buttons(cabinets);
  el('Presets').innerHTML=presets.map(([name])=>'<button>'+name+'</button>').join('');
  el('Dials').innerHTML=['gain','bass','mid','tone','level'].map(key=>dial(key)).join('');
  el('Pedals').innerHTML=pedals.map(([key,name,title,params,tip])=>`
    <div class="pedal" data-fx="${key}">
      <div class="pedal-name"><b>${name}</b><span>${title}</span></div>
      <div class="pedal-dials">${params.map(id=>dial(id,title)).join('')}</div>
      <div class="pedal-bottom">
        <button aria-label="${title}" role="switch" data-switch="${key}"><i></i><span></span></button>
        <div><p>${tip}</p>${key==='gate'?'<label class="noise"><input id="ampNoise" type="checkbox">模拟底噪</label>':''}</div>
      </div>
    </div>`).join('');
  function option(group,key,tips){
    for(const b of el(group).children) b.onclick=()=>{
      settings[key]=b.dataset.option;
      apply(tips[settings[key]]);
    };
  }
  option('Modes','mode',channelTips);
  option('Cabs','cab',cabTips);
  const switches=[...el('Pedals').querySelectorAll('[data-switch]')];
  for(const b of switches) b.onclick=()=>{
    const key=b.dataset.switch;
    settings[key]=!settings[key];
    const [,name,title,,tip]=pedals.find(p=>p[0]===key);
    apply(settings[key]?name+' · '+tip:title+'已关闭，旋钮位置保留。再点脚钉就能对比。');
  };
  const sliders=[...el('Rig').querySelectorAll('.rig-dial input')];
  for(const slider of sliders){
    const key=slider.name;
    const [,,min,max,step,,hint]=controls[key];
    // Drag from the current position. A tap must never jump the master volume.
    let start;
    slider.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      e.preventDefault();
      slider.focus({preventScroll:true});
      slider.setPointerCapture(e.pointerId);
      start={x:e.clientX,y:e.clientY,v:+slider.value};
    };
    slider.onpointermove=e=>{
      if(!start || !slider.hasPointerCapture(e.pointerId)) return;
      const d=e.clientX-start.x+start.y-e.clientY;
      const value=start.v+Math.round(d*(max-min)/150/step)*step;
      const before=slider.value;
      slider.value=value;
      if(before!==slider.value) slider.oninput();
    };
    slider.onlostpointercapture=()=>{start=null;};
    slider.onfocus=()=>{el('Hint').textContent=hint;};
    slider.oninput=()=>{
      settings[key]=+slider.value;
      const fx=slider.closest('[data-fx]')?.dataset.fx;
      apply(hint+(fx && !settings[fx]?' 点脚钉开启后生效。':''));
    };
  }
  return (gateReady,gateOpen)=>{
    const bypass=settings.bypass;
    el('Rig').classList.toggle('bypass',bypass);
    for(const [group,key] of [['Modes','mode'],['Cabs','cab']]){
      for(const b of el(group).children){
        b.setAttribute('aria-pressed',settings[key]===b.dataset.option);
        b.disabled=bypass;
      }
    }
    for(const b of switches){
      const key=b.dataset.switch,unavailable=key==='gate' && gateReady===false;
      b.disabled=bypass || unavailable;
      b.setAttribute('aria-checked',settings[key] && !unavailable && !bypass);
      b.querySelector('span').textContent=unavailable?'不可用':bypass?'旁通':!settings[key]?'关':
        key==='gate' && gateOpen!=null?gateOpen?'放行':'降噪':'开';
    }
    for(const slider of sliders){
      const key=slider.name,v=settings[key],label=slider.closest('label');
      slider.value=v;
      slider.disabled=(bypass && key!=='level') || (gateReady===false && ['threshold','release'].includes(key));
      label.style.setProperty('--arc',270*(v-slider.min)/(slider.max-slider.min)+'deg');
      const value=display(key,v);
      slider.setAttribute('aria-valuetext',value);
      label.querySelector('output').textContent=value;
    }
    [...el('Presets').children].forEach((b,i)=>{
      b.setAttribute('aria-pressed',!bypass && Object.entries(presets[i][1]).every(([k,v])=>settings[k]===v));
    });
  };
}
