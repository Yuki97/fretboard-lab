// Each measure has eight subdivisions. Chord exercises use a separate
// measure index, while TAB exercises index the whole passage in one array.
export function downbeat(cursor) {
  if ('tick' in cursor) return {...cursor,tick:0,count:0};
  return {...cursor,index:cursor.index-cursor.index%8,count:0};
}

// A preview ends after the final subdivision of the selected range.
export function passageSteps(build,once,round) {
  let seconds;
  return cursor=>{
    const event=build(cursor);
    // A ringing note already has a scheduled release on the audio clock.
    // Keep its subdivision length until the next attack or rest.
    if(event.hold && seconds) event.seconds=seconds;
    else seconds=event.seconds;
    if(once && event.next.round>round) event.next=null;
    return event;
  };
}
