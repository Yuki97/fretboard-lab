import test from 'node:test';
import assert from 'node:assert/strict';
import {experiments, buildPair, timeline, triadRoots, endings, chordBank} from '../dist/theory.mjs';

const melody=v=>v.notes.map(n=>n.midi);
test('relative keys keep the exact lead including timing while the accompaniment changes',()=>{
  const [a,b]=buildPair('home');
  assert.deepEqual(a.notes,b.notes);
  assert.deepEqual(new Set(melody(a).map(m=>m%12)),new Set([0,2,4,5,7,9,11]));
  assert.deepEqual(a.chords,['C','F','G','C']);
  assert.deepEqual(b.chords,['Am','Dm','Em','Am']);
  assert.deepEqual(timeline(a,'lead'),timeline(b,'lead'));
  assert.notDeepEqual(timeline(a,'backing'),timeline(b,'backing'));
  assert.equal(timeline(a,'mix')[0].voices.length,5);
});
test('lower just the third across roots with correct spelling and playable positions',()=>{
  const spelling={A:['C♯','C'],C:['E','E♭'],D:['F♯','F'],E:['G♯','G'],G:['B','B♭']};
  for(const root of triadRoots) {
    const [a,b]=buildPair('third',{root});
    const base=a.notes[0].midi;
    assert.deepEqual(melody(a),[base,base+4,base+7]);
    assert.deepEqual(melody(b),[base,base+3,base+7]);
    assert.deepEqual([a.notes[1].name,b.notes[1].name],spelling[root]);
    assert.equal(a.notes[1].string,b.notes[1].string);
    assert.equal(a.notes[1].fret,b.notes[1].fret+1);
    for(const v of [a,b]) {
      assert.deepEqual(timeline(v).at(-1).voices.map(n=>n.midi),melody(v));
      assert.equal(new Set(v.notes.map(n=>n.string)).size,3);
    }
  }
});
test('only the final pitch changes in the resolution experiment',()=>{
  const [held,resolved]=buildPair('resolve');
  assert.deepEqual(melody(held).slice(-2),[71,71]);
  assert.deepEqual(resolved.notes.slice(-2).map(n=>[n.string,n.fret]),[[1,7],[1,8]]);
  for(const ending of endings) {
    const [a,b]=buildPair('resolve',{ending});
    assert.deepEqual(melody(a).slice(0,-1),melody(b).slice(0,-1));
    assert.equal(melody(a).at(-1),71);
    assert.equal(melody(b).at(-1),ending);
    assert.deepEqual(a.chords,b.chords);
  }
});
test('editable chord sequence never mutates the reference and matches the three-string shapes',()=>{
  const expected={C:[0,4,7],Dm:[2,5,9],Em:[4,7,11],F:[5,9,0],G:[7,11,2],Am:[9,0,4]};
  for(const name of Object.keys(chordBank)) {
    const sequence=Array(4).fill(name);
    const [a,b]=buildPair('progression',{sequence});
    assert.deepEqual(a.chords,['C','F','G','C']);
    assert.deepEqual(b.chords,sequence);
    for(const frame of timeline(b)) {
      assert.equal(frame.voices[0].midi%12,expected[name][0]);
      assert.deepEqual(new Set(frame.voices.slice(1).map(n=>n.midi%12)),new Set(expected[name]));
      assert.deepEqual(frame.voices.slice(1).map(n=>n.midi),frame.marked.map(n=>n.midi));
    }
  }
});
test('A blues adds E flat while keeping all the pentatonic notes and timing',()=>{
  const [a,b]=buildPair('blue');
  assert.deepEqual(new Set(melody(a)),new Set([57,60,62,64,67]));
  assert.deepEqual(new Set(melody(b)),new Set([...melody(a),63]));
  assert.equal(b.notes[3].name,'E♭');
  assert.deepEqual(b.notes.slice(2,5).map(n=>[n.string,n.fret]),[[3,7],[3,8],[3,9]]);
  assert.deepEqual(timeline(a).map(f=>f.seconds),timeline(b).map(f=>f.seconds));
});
test('all displayed pitches agree with standard tuning and every sound has a bounded duration',()=>{
  assert.equal(experiments.length,5);
  for(const {id} of experiments) for(const v of buildPair(id)) for(const frame of timeline(v)){
    for(const n of frame.marked){
      assert.ok(n.fret>=3 && n.fret<=9);
      assert.equal(n.midi,[0,64,59,55,50,45,40][n.string]+n.fret);
    }
    for(const n of frame.voices) assert.ok(n.midi>30 && n.midi<80 && n.duration>0 && n.duration<3);
  }
});
