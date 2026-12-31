export const fingers={食:'①',中:'②',无:'③',小:'④',拇:'T'};
export const names={食:'食指',中:'中指',无:'无名指',小:'小指',拇:'拇指'};
export const techniques={H:'击弦',P:'勾弦'};
const values=['Whole','Half','Quarter','Eighth','16th','32nd','64th','128th','256th'];

// Use only the attacks for technique marks. A held note still belongs on the
// staff, but shouldn't ask the learner to perform the gesture a second time.
export function expression(row) {
  const notes=row.notes.filter(n=>n.start===row.start);
  const marks=[];
  if(row.grace) marks.push(['倚',row.grace==='BeforeBeat'?'拍前倚音':'拍上倚音']);
  if(row.pick) marks.push(row.pick==='Up'?['↑','上拨']:['↓','下拨']);
  if(notes.some(n=>n.palm)) marks.push(['P.M.','掌根闷音']);
  if(notes.some(n=>n.ring)) marks.push(['l.r.','让音延续']);
  if(notes.some(n=>n.bend)) marks.push(['B','推弦']);
  if(notes.some(n=>n.slide)) marks.push(['sl.','滑音']);
  if(notes.some(n=>n.vibrato)) marks.push(['∿','揉弦']);
  if(notes.some(n=>n.tap)) marks.push(['T','点弦']);
  const cues=marks.map(([,name])=>name);
  if(notes.some(n=>n.dead)) cues.push('哑音');
  if(notes.some(n=>n.harmonic)) cues.push('泛音');
  if(row.roll) cues.push((row.brush?'扫弦':'琶音')+(row.roll==='Up'?' · 从细弦到粗弦':' · 从粗弦到细弦'));
  return {mark:marks.map(([symbol])=>symbol).join(' '),cue:cues.join(' · ')};
}

export function hand(row) {
  const attacks=row.notes.filter(n=>n.start===row.start);
  const left=attacks.map(n=>n.finger).filter(Boolean);
  const right=attacks.map(n=>n.right).filter(Boolean);
  const hint=row.hint||'';
  const grouped=/^[食中无小拇]( [食中无小拇])*$/.test(hint);
  if(attacks.length && !left.length && grouped) left.push(...hint.split(' '));
  return {left,right,text:grouped?'':hint};
}

function countAt(beat,tuplet) {
  const part=beat%1;
  if(part<.001) return String(Math.floor(beat)+1);
  if(tuplet===3) return '哒';
  if(Math.abs(part*4-Math.round(part*4))<.005) return ['','e','&','a'][Math.round(part*4)];
  return '·';
}

// A shared stem represents the shortest written attack in each column.
// Group by the beat rather than the distance between rendered numbers.
export function rhythms(bar) {
  const compound=bar.den===8 && bar.num>3 && bar.num%3===0;
  const rows=bar.events.map(e=>{
    if(e.grace) return {grace:true,depth:0,count:'',tuplet:1,bucket:-1};
    const r=e.rhythm||{};
    const depth=r.value?values.indexOf(r.value)-2:Math.round(Math.log2(960/(r.length||960)));
    const tuplet=r.tuplet||1;
    return {depth,rest:!e.notes.length,dots:Math.min(3,r.dots||0),tuplet,
      count:countAt(e.beat,tuplet),bucket:Math.floor((e.beat+.0001)/(compound?3:1))};
  });
  for(let i=0,run=0;i<rows.length;i++) {
    const s=rows[i],before=rows[i-1],after=rows[i+1];
    const shared=n=>!s.rest && n && !n.rest && n.bucket===s.bucket && n.tuplet===s.tuplet?
      Math.max(0,Math.min(s.depth,n.depth)):0;
    s.left=shared(before);
    s.right=shared(after);
    if(s.tuplet!==before?.tuplet || run===s.tuplet) run=0;
    if(s.tuplet>1) {
      s.bracket=run===0?'start':run===s.tuplet-1 || after?.tuplet!==s.tuplet?'end':'middle';
      if(run===Math.floor(s.tuplet/2)) s.group=s.tuplet;
    }
    run++;
  }
  return rows;
}

function rest(depth) {
  let path;
  if(depth<0) path='<path d="M2 12h16" stroke="currentColor"/><rect x="5" y="'+(depth===-2?12:8)+'" width="10" height="4"/>';
  else if(depth===0) path='<path d="M7 1l7 7-4 5 4 6q-11-5-5 5-10-9 1-9L6 10l4-4Z"/>';
  else {
    path='<path d="M15 4L8 24" stroke="currentColor" stroke-width="1.6"/>';
    for(let k=0;k<Math.min(4,depth);k++) path+='<path transform="translate('+(-k*1.7)+' '+(k*5)+')" d="M15 3Q7 8 7 3a2 2 0 1 0-2 3Q10 9 15 4Z"/>';
  }
  return '<svg class="tab-rest" viewBox="0 0 20 26" fill="currentColor">'+path+'</svg>';
}

export function rhythmMark(s) {
  let html='';
  if(s.grace) return '<em class="tab-rhythm grace-mark" aria-hidden="true">♪</em>';
  if(s.rest) html=rest(s.depth);
  else if(s.depth===-2) html='<u class="whole"></u>';
  else {
    html='<u class="stem'+(s.depth===-1?' half':'')+'"></u>';
    for(let level=1;level<=s.depth;level++) {
      const left=s.left>=level,right=s.right>=level;
      const side=left&&right?'both':left?'left':right?'right':s.left||s.right?
        (s.right?'right hook':'left hook'):'flag';
      html+='<u class="beam '+side+'" style="bottom:'+(3+(level-1)*5)+'px"></u>';
    }
  }
  if(s.dots) html+='<u class="augment">'+'·'.repeat(s.dots)+'</u>';
  if(s.bracket) html+='<u class="bracket '+s.bracket+'"></u>';
  if(s.group) html+='<u class="tuplet'+(s.group%2?'':' even')+'">'+s.group+'</u>';
  return '<em class="tab-rhythm" aria-hidden="true">'+html+'</em>';
}
