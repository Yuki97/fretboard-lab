import { basicName, midiOn, scale, transpose } from './music.mjs';

const types=[
  ['','大三和弦',[0,4,7]],['m','小三和弦',[0,3,7]],['dim','减三和弦',[0,3,6]],
  ['aug','增三和弦',[0,4,8]],['sus2','挂二和弦',[0,2,7]],['sus4','挂四和弦',[0,5,7]],
  ['5','强力和弦',[0,7]],['7','属七和弦',[0,4,7,10]],['maj7','大七和弦',[0,4,7,11]],
  ['m7','小七和弦',[0,3,7,10]],['m7♭5','半减七和弦',[0,3,6,10]],
  ['dim7','减七和弦',[0,3,6,9]],['6','大六和弦',[0,4,7,9]],['m6','小六和弦',[0,3,7,9]],
  ['add9','加九和弦',[0,2,4,7]]
];

export const shapes={C:[-1,3,2,0,-1,-1],Am:[-1,0,2,2,1,0],Em:[0,2,2,0,0,0],G7:[3,2,0,0,0,1]};
export function pitches(shape) {
  return shape.flatMap((f,i)=>f<0?[]:[midiOn(6-i,f)]).sort((a,b)=>a-b);
}
// Spell the third, fifth and seventh by their letter distance from the root.
function spelling(root,suffix,offsets) {
  const name=({3:'E♭',8:'A♭',10:'B♭'})[root]||basicName(root);
  return offsets.map(d=>{
    const steps=({0:0,2:1,3:2,4:2,5:3,6:4,7:4,8:4,9:suffix==='dim7'?6:5,10:6,11:6})[d];
    return {...transpose(name,steps,d),degree:suffix==='add9' && d===2?'9':String(steps+1)};
  });
}
export function identify(notes) {
  const pcs=[...new Set([...notes].sort((a,b)=>a-b).map(n=>n%12))];
  const bass=pcs[0];
  return pcs.flatMap(root=>types.filter(([,,offsets])=>
    offsets.length===pcs.length && offsets.every(d=>pcs.includes((d+root)%12))
  ).map(([suffix,name,offsets])=>{
    const tones=spelling(root,suffix,offsets);
    const symbol=tones[0].name+suffix+(root===bass?'':'/'+tones.find(t=>t.pc===bass).name);
    return {symbol,name,root,tones};
  }));
}

export const wheel=['C','G','D','A','E','B','F♯','D♭','A♭','E♭','B♭','F'];
export function signature(i) {
  const tones=scale(wheel[i],'major');
  return {tones,minor:tones[5].name+'m',sign:i===0?'无升降号':i<=6?i+' 个升号':(12-i)+' 个降号'};
}

export const colors=[
  ['lydian','利底亚','比 A 大调高半音的第 4 级是 D♯。'],
  ['major','大调','留意 G♯ 和 A，只差半音。'],
  ['mixolydian','混合利底亚','把 A 大调的 G♯ 降到 G，听它回到 A 的感觉。'],
  ['dorian','多利亚','比 A 自然小调多了一点亮色，留意升高的第 6 级 F♯。'],
  ['minor','自然小调','留意 E 和 F 的半音距离。'],
  ['phrygian','弗里吉亚','主音 A 和第 2 级 B♭ 紧挨着。'],
  ['locrian','洛克里亚','听 A 到 E♭ 的减五度，再与 A 到 E 对比。']
];
export function pentatonic(extras) {
  return scale('A','minor').filter(t=>!['B','F'].includes(t.name)||extras.includes(t.name));
}
