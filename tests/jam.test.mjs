import test from 'node:test';
import assert from 'node:assert/strict';
import {styles,advance,arrange,progression,positions,landing,harmony} from '../dist/jam.mjs';

test('five stages lead from high A to the entire A minor pentatonic first position',()=>{
  const targets=['A','AC','ACD','ACDEG','ACDEG'];
  for(const [level,names] of targets.entries()){
    const notes=positions(level);
    assert.equal(notes.length,[1,2,3,12,12][level]);
    assert.equal([...new Set(notes.map(n=>n.name))].sort().join(''),names);
    for(const n of notes) assert.equal(n.midi,[0,64,59,55,50,45,40][n.string]+n.fret);
  }
  assert.equal(positions(0)[0].midi,69);
});
test('recommended landing notes are exactly the shared pentatonic and chord tones',()=>{
  const tones={Am:'ACE',Am7:'ACEG',Dm:'AD',Dm7:'ACD',Em7:'DEG',F:'AC',Fmaj7:'ACE',G:'DG',C:'CEG'};
  for(const [chord,expected] of Object.entries(tones)){
    const notes=positions(4).filter(n=>landing(n,4,chord));
    assert.equal([...new Set(notes.map(n=>n.name))].sort().join(''),expected);
  }
});
test('each groove has four playable bars, valid time offsets and bass roots',()=>{
  assert.equal(styles.length,4);
  for(const style of styles) for(let level=0;level<5;level++){
    const bars=progression(style,level);
    assert.equal(bars.length,4);
    for(const [i,chord] of bars.entries()){
      if(level<3) assert.ok(harmony[chord].some(m=>m%12===9));
      const beats=arrange(style,chord,i===3);
      assert.equal(beats.length,4);
      assert.ok(beats[0].some(n=>n.part==='kick' && !n.offset));
      assert.equal(beats[0].find(n=>n.part==='bass').midi,harmony[chord][0]);
      assert.deepEqual(beats[0].filter(n=>n.part==='keys'&&!n.offset).map(n=>n.midi),harmony[chord].slice(1));
      beats.forEach((events,b)=>events.forEach(n=>{
        assert.ok(n.offset>=0 && n.offset<1 && n.duration>0 && b+n.offset+n.duration<=4.0001);
        assert.ok(n.velocity>0 && n.velocity<=1);
      }));
      if(style.swing) assert.equal(beats[0].filter(n=>n.part==='hat')[1].offset,2/3);
    }
  }
});
test('count-in runs once and single-bar looping stays in the selected measure',()=>{
  for(const repeat of [true,false]){
    let s={bar:2,beat:0,count:4,round:1};
    for(let i=0;i<4;i++) s=advance(s,repeat);
    for(let i=0;i<32;i++){
      assert.equal(s.count,0);
      assert.equal(s.bar,repeat?2:(2+Math.floor(i/4))%4);
      assert.equal(s.beat,i%4);
      s=advance(s,repeat);
    }
    assert.equal(s.round,repeat?9:3);
  }
});
