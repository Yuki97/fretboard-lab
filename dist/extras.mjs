import { stringsFor, fingerNames as fingers } from './changes.mjs';
import { chordDiagram } from './chord-diagram.mjs';
import { chords, basicName, scale, keys } from './music.mjs';
import { sound, silence } from './audio.mjs';

const $ = s => document.querySelector(s);

let sounded;
function clearStrings() {
  for(const row of $('#instructions').children) row.getAnimations().forEach(a=>a.cancel());
}
function showChord(name) {
  silence();
  const chord=chords[name];
  const strings=stringsFor(chord);
  sounded=strings.filter(n=>n.fret>=0).map(n=>n.midi);
  for (const b of $('#chordList').children) b.setAttribute('aria-pressed',b.textContent===name);
  $('#chordTitle').textContent=name+' · '+chord.type;
  $('#chordNotes').textContent='构成音　'+chord.pitches.map(basicName).join(' · ');
  $('#instructions').innerHTML=strings.map(n=>`<button data-midi="${n.midi}" ${n.fret<0?'disabled':''}>
    <span>${n.string} 弦</span><span>${n.fret<0?'不弹':n.fret===0?'空弦':n.fret+' 品 · '+fingers[n.finger]}</span>
    <b>${n.fret<0?'×':basicName(n.midi)}</b></button>`).join('');
  $('#diagram').innerHTML=`${chordDiagram(chord,name)}
    <p>× 不弹　 ○ 空弦　 圆内数字为指法</p>`;
}

let blind=null;
let pair;
function renderPair() {
  silence();
  const root=$('#earKey').value;
  pair=['major','minor'].map((mode,i)=>{
    const notes=scale(root,mode).filter(n=>[0,4,3,7].includes(n.offset));
    const base=48+notes[0].pc;
    return {type:i?'小三和弦':'大三和弦',notes,pitches:notes.map(n=>base+n.offset)};
  });
  $('#pairs').innerHTML=pair.map(({notes,type},i)=>`<button data-pair="${i}">
    <strong>${type}</strong><span>${notes[0].name}　<b>${notes[1].name}</b>　${notes[2].name}</span>
    <small>${i?'小三度 · 3 个半音':'大三度 · 4 个半音'}</small></button>`).join('');
  $('#blind').textContent='开始盲听';
  setBlind(null);
}
function setBlind(i) {
  blind=i;
  $('#thirds').hidden=i!==null;
  for(const b of $('#pairs').children) b.classList.remove('answer');
  $('#blind').hidden=i!==null;
  $('#replay').hidden=$('#leave').hidden=i===null;
  $('#earResult').textContent=i===null?'准备好后开始盲听，点卡片选答案。':'刚才响起的是哪一个和弦？点卡片作答。';
}
export function initExtras() {
  $('#chordList').innerHTML=Object.keys(chords).map(name=>`<button>${name}</button>`).join('');
  $('#chordList').onclick=e=>{if(e.target.matches('button')) showChord(e.target.textContent);};
  $('#instructions').onclick=e=>{
    const b=e.target.closest('button');
    clearStrings();
    if (b && !b.disabled) sound([Number(b.dataset.midi)]);
  };
  $('#strum').onclick=()=>{clearStrings();sound(sounded,.034);};
  $('#arp').onclick=()=>{
    clearStrings();
    sound(sounded,.65);
    const rows=$('#instructions').querySelectorAll('button:enabled');
    rows.forEach((row,i)=>row.animate([{background:'#ffe3d6'},{background:'#fff2ec'}],
      {duration:650,delay:i*650}));
  };
  document.addEventListener('visibilitychange',clearStrings);
  showChord('Em');
  keys.forEach(k=>$('#earKey').add(new Option(k,k)));
  $('#earKey').onchange=renderPair;
  $('#pairs').onclick=e=>{
    const b=e.target.closest('button');
    if (!b) return;
    const i=Number(b.dataset.pair);
    if (blind===null) return sound(pair[i].pitches);
    const answer=pair[blind];
    const text=(i===blind?'答对了，是':'你选了'+pair[i].type+'，听到的是')+answer.type+'。三音是 '+answer.notes[1].name+'，点卡片再对比。';
    sound(pair[blind].pitches);
    setBlind(null);
    $('#pairs').children[pair.indexOf(answer)].classList.add('answer');
    $('#earResult').textContent=text;
    $('#blind').textContent='再听一题';
  };
  $('#thirds').onclick=()=>{
    sound(pair.map(chord=>chord.pitches[1]),.8);
    $('#earResult').textContent=pair.map(chord=>chord.notes[1].name).join(' → ')+'，相差一个半音。再听两个完整和弦。';
  };
  $('#blind').onclick=()=>{setBlind(Math.floor(Math.random()*2));sound(pair[blind].pitches);};
  $('#leave').onclick=()=>{silence();setBlind(null);};
  $('#replay').onclick=()=>sound(pair[blind].pitches);
  renderPair();
  return {pause:clearStrings};
}
