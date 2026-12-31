import {playOrder} from './song-order.mjs';
const quarter=960;
export function ticks(value,dots=0,num=1,den=1) {
  const base=['Whole','Half','Quarter','Eighth','16th','32nd','64th','128th','256th'].indexOf(value);
  const n=4*quarter/2**base*(2-2**(-dots))*den/num;
  if(base<0 || !Number.isFinite(n) || n<1 || n>quarter*16) throw Error('无法识别音符时值');
  return n;
}

// All offsets are absolute seconds at score speed. Keep one attack per
// tie chain, but re-attack sustained notes when starting mid-phrase.
export function makeTrack(info,measures) {
  let time=0;
  const active=new Map();
  const bars=measures.map(({bpm,num,den,events,section,repeatStart,repeatEnd,endings})=>{
    if(!(bpm>=10 && bpm<=500 && Number.isInteger(num) && num>=1 && num<=64 && [1,2,4,8,16,32,64].includes(den)))
      throw Error('无法识别速度或拍号');
    const unit=60/bpm/quarter,beat=4*quarter/den,span=num*beat;
    const bar={start:time,end:time+span*unit,bpm,num,den,section,repeatStart,repeatEnd,endings,beat:beat*unit,events:[]};
    const rows=new Map([[0,[]]]);
    for(const event of events) {
      const at=Math.round(event.tick);
      if(at>=span) throw Error('声部超过小节长度，暂不支持此节奏');
      if(!rows.has(at)) rows.set(at,[]);
      rows.get(at).push(event);
    }
    for(const [at,group] of [...rows].sort(([a],[b])=>a-b)) {
      const start=time+at*unit;
      // Keep notation separate from sounding durations, which may span ties.
      const written=group.filter(e=>e.notes.length);
      const rhythm=(written.length?written:group).reduce((a,b)=>!a||b.length<a.length?b:a,null);
      const roll=group.find(e=>e.roll);
      const ornament=group.find(e=>e.grace);
      const anchor=ornament?.anchor??rhythm?.anchor??at;
      const row={start,beat:anchor/beat,grace:ornament?.grace,graceIndex:ornament?.graceIndex,notes:[],hint:group.map(e=>e.hint).filter(Boolean).join(' · '),
        rhythm:rhythm && {value:rhythm.value,length:rhythm.length,dots:rhythm.dots,tuplet:rhythm.tuplet},
        roll:roll?.roll,brush:roll?.brush,pick:group.find(e=>e.pick)?.pick};
      for(const [key,n] of active) if(n.end<start-.001) active.delete(key);
      for(const e of group) {
        const fretted=e.notes.filter(n=>n.fret>0 && !n.tied && !n.harmonic);
        for(const note of e.notes) {
          const prev=active.get(note.string);
          const end=Math.min(bar.end,start+e.length*unit);
          if(note.tied && prev && prev.midi===note.midi) prev.end=end;
          else {
            if(prev) prev.end=Math.min(prev.end,start);
            const next={...note,start,end};
            if(!note.finger && fretted.length===1 && fretted[0]===note && /^[食中无小拇]$/.test(e.hint))
              next.finger=e.hint;
            if(prev && (prev.origin || note.destination) && prev.fret!==note.fret && !note.tied) {
              next.tech=note.fret>prev.fret?'H':'P';
              next.fromFret=prev.fret;
            }
            active.set(note.string,next);
          }
        }
      }
      row.notes=[...active.values()].filter(n=>n.end>start+.001);
      bar.events.push(row);
    }
    time=bar.end;
    return bar;
  });
  return {...info,bars,duration:time,order:playOrder(bars)};
}

export function scheduleBar(track,index,offset,last,speed,restart=true) {
  const bar=track.bars[index],from=bar.events[offset].start,until=track.bars[last].end;
  const frames=bar.events.slice(offset).map((row,i)=>{
    const notes=row.notes.filter(n=>n.start===row.start || (restart && !i))
      .map(n=>({...n,duration:(Math.min(n.end,until)-row.start)/speed}));
    return {time:(row.start-from)/speed,index,event:i+offset,notes,roll:row.roll,brush:row.brush};
  });
  for(let i=0;i<bar.num;i++) {
    const time=(bar.start+bar.beat*i-from)/speed;
    if(time>=-.00001) frames.push({time:Math.max(0,time),click:i+1,notes:[]});
  }
  return frames.sort((a,b)=>a.time-b.time);
}

// Basic Am chord practice so the controls are playable before import.
export function demoTrack() {
  const tuning=[40,45,50,55,59,64];
  const frets=[0,0,1,2,2,0];
  const measures=[5,4,5,4].map(bass=>({
    bpm:72,num:4,den:4,events:[bass,3,2,1,2,3,2,1].map((string,i)=>({
      tick:i*480,length:480,hint:['','','食','无','中',''][string],
      notes:[{string,fret:frets[string],midi:tuning[6-string]+frets[string]}]
    }))
  }));
  return makeTrack({name:'Am 练习',capo:0,tuning},measures);
}
