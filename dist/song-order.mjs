// Printed bars are stable identifiers. A visit is one occurrence in time.
export function playOrder(bars,first=0,last=bars.length-1,unfold=true) {
  const visits=[],stack=[];
  let time=0,implicit=first,steps=0;
  for(let i=first;i<=last;){
    if(++steps>60000) throw Error('谱面反复次数过多');
    const bar=bars[i],endings=bar.endings||[];
    // A new explicit start after a final ending begins a fresh group.
    if(bar.repeatStart && stack.at(-1)?.finalEnding) stack.pop();
    if(unfold && bar.repeatStart && stack.at(-1)?.start!==i)
      stack.push({start:i,pass:1});
    if(unfold && !stack.length && (bar.repeatEnd || endings.length))
      stack.push({start:implicit,pass:1});
    const group=stack.at(-1);
    // GP5 may mark only the first measure of a multi-measure ending.
    // Skip the entire branch, not just its numbered bar.
    if(group && endings.length && !endings.includes(group.pass)){
      while(i<last && !bars[i].repeatEnd && !bars[i+1].endings?.length && !bars[i+1].repeatStart) i++;
      if(!bars[i+1]?.endings?.length) {
        stack.pop();
        implicit=i+1;
      }
      i++;
      continue;
    }
    if(group && endings.length) group.finalEnding=true;
    visits.push({index:i,pass:group?.pass||1,time});
    time+=bar.end-bar.start;
    if(group && bar.repeatEnd){
      const next=bars[i+1]?.endings||[];
      if(group.pass<bar.repeatEnd || next.some(n=>n>group.pass)){
        group.finalEnding=false;
        group.pass++;
        i=group.start;
        continue;
      }
      stack.pop();
      implicit=i+1;
    }
    i++;
  }
  if(!visits.length) throw Error('无法识别反复段');
  // Stop sustained notes at a jump, preserving ties across adjacent bars.
  for(let i=visits.length-1;i>=0;i--){
    const visit=visits[i],next=visits[i+1];
    visit.until=next?.index===visit.index+1?next.until:visit.index;
  }
  return {visits,duration:time};
}

// A grace group shares the written anchor of its principal beat. On-beat
// groups borrow from that beat, before-beat groups from the preceding one.
export function placeGraces(events,group,main,previous) {
  if(!group.length) return;
  const anchor=main.tick,on=group[0].grace==='OnBeat';
  const room=on?main.length:previous?.length??960;
  const length=Math.min(group.length===1?120:60,room/(2*group.length));
  const total=length*group.length;
  if(on){
    main.tick+=total;
    main.length-=total;
    main.anchor=anchor;
  } else if(previous) previous.length-=total;
  group.forEach((g,i)=>events.push({...g,anchor,graceIndex:i,
    tick:anchor+(on?0:-total)+i*length,length}));
  group.length=0;
}
