import {controls,cabinets} from './rig.mjs';

// Persist tone settings only. Monitoring, bypass and global volume are per session.
const key='fretboard.amp.1';
const dials=['gain','tone','delay','reverb','level'];

export function toneSnapshot(settings){
  if(!['clean','overdrive','distortion'].includes(settings?.mode)) return null;
  const result={mode:settings.mode};
  const full=settings.cab!==undefined;
  if(full){
    if(!Object.hasOwn(cabinets,settings.cab)) return null;
    result.cab=settings.cab;
    for(const key of ['gate','delayOn','reverbOn']){
      if(typeof settings[key]!=='boolean') return null;
      result[key]=settings[key];
    }
  }
  for(const dial of full?Object.keys(controls):dials){
    const [,,min,max,step]=controls[dial];
    const value=settings[dial];
    if(!Number.isInteger(value) || value<min || value>max || (value-min)%step!==0) return null;
    result[dial]=value;
  }
  return result;
}

export function restoreTone(data){
  const current=toneSnapshot(data?.current);
  // Loading a saved session should not surprise someone wearing headphones.
  if(current) current.level=Math.min(20,current.level);
  return {current,favorite:toneSnapshot(data?.favorite)};
}

export function loadTone(){
  try {return restoreTone(JSON.parse(localStorage.getItem(key)));}
  catch {return restoreTone(null);}
}

export function saveTone(settings,favorite){
  try {
    localStorage.setItem(key,JSON.stringify({current:toneSnapshot(settings),favorite}));
    return true;
  } catch {return false;}
}
