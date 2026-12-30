// The last note of a round trip is also its first. Skip the duplicate
// at the loop boundary, both in the preview and in actual playback.
export function nextStep(index,length,direction,loop) {
  if(index<length-1) return index+1;
  if(!loop) return null;
  return direction==='both'?1:0;
}

export function manualStep(index,delta,length,direction) {
  if(index<0) return delta>0?0:length-1;
  if(delta>0) return nextStep(index,length,direction,true);
  if(index>0) return index-1;
  return direction==='both'?length-2:length-1;
}

export function suggestedFinger(note,first,last) {
  if(!note.fret || !first || last-first!==3) return '';
  return ['食指','中指','无名指','小指'][note.fret-first]??'';
}

function describe(n) {
  return `${n.fret} 品是 ${n.name}（${n.syllable}）· ${n.degree?n.degree+' 级':'调外音'}`;
}

// A question keeps its history across resizes and label changes. A missed
// position appears only once in the review, even in a small practice area.
export function findRound(questions,review=false,input=null) {
  const missed=new Set();
  let index=0,score=0,answered=false,hinted=false;
  const wrong=new Set();
  const target=()=>questions[index];
  const end=()=>index===questions.length-1;
  let feedback='';
  function ask() {
    answered=hinted=false;
    wrong.clear();
    if(input){
      feedback=input==='exact'?'弹出指定八度的音，任意弦均可。':'弹出这个音，任意八度均可。';
      return;
    }
    const string=target().string;
    const side=string===6?'6 弦最粗，在最下方。':string===1?'1 弦最细，在最上方。':'';
    feedback=side+'先念出目标音，再点圆圈。';
  }
  ask();
  return {
    get target(){return target();},
    get answered(){return answered;},
    get hinted(){return hinted;},
    get feedback(){return feedback;},
    get end(){return end();},
    get progress(){return `${review?'复练':'第'} ${index+1} / ${questions.length} 题　独立答对 ${score}`;},
    get retry(){return [...missed];},
    wrong,
    miss(message){
      if(answered) return;
      wrong.add(null);
      feedback=message+'，再试一次。本题不计分。';
    },
    hint(){
      if(answered) return;
      hinted=true;
      feedback=`试试${input?target().string+" 弦 ":""}第 ${target().fret} 品。本题不计入独立答对。`;
    },
    choose(n){
      if(answered) return;
      const goal=target();
      if(n && n!==goal) {
        wrong.add(n);
        const side=n.fret<goal.fret?'往右找更高的音':'往左找更低的音';
        feedback=`${describe(n)}。${side}，本题不计分。`;
        return;
      }
      answered=true;
      const independent=n && !hinted && !wrong.size;
      if(independent) score++;
      else missed.add(goal);
      const result=independent?'独立答对':!n?'已跳过':hinted?'提示后答对':'已订正';
      feedback=(input?result+" · "+goal.name:`${result} · ${goal.string} 弦 ${describe(goal)}`)+
        (end()?`。本轮独立答对 ${score}/${questions.length}`:independent?'':'。本题不计分。');
    },
    advance(){
      if(!answered || end()) return;
      index++;
      ask();
    }
  };
}

// One answer per stable pitch. Keep the latch across question changes so a
// held note cannot answer another question, even after a long pause.
export function attackGate(){
  let pitch,since,latched,quiet;
  return (midi,now)=>{
    if(midi===null){
      quiet??=now;
      if(now-quiet>=140) latched=null;
      pitch=null;
      return false;
    }
    quiet=null;
    if(pitch!==midi){pitch=midi;since=now;}
    if(now-since<100 || latched===midi) return false;
    latched=midi;
    return true;
  };
}

export function matchesPitch(midi,target,exact){
  return exact?midi===target.midi:midi%12===target.pc;
}

export function pitchPool(notes,exact){
  const seen=new Set();
  return notes.filter(n=>{
    const id=exact?n.midi:n.pc;
    if(seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
