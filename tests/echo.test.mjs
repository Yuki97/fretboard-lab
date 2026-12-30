import test from 'node:test';
import assert from 'node:assert/strict';
import {exercise,echoNotes,matchSequence} from '../dist/echo.mjs';

test('short exercises use the A minor pentatonic octave without adjacent repeats',()=>{
  assert.deepEqual(echoNotes.map(n=>n.label),['A2','C3','D3','E3','G3','A3']);
  for(const random of [()=>0,()=>.999]){
    const notes=exercise(3,echoNotes[0],random);
    assert.equal(notes.length,3);
    assert.notEqual(notes[0],echoNotes[0]);
    assert.ok(notes.every((n,i)=>n!==notes[i-1]));
  }
});

test('hold and playback bleed cannot advance, octave errors keep the same target',()=>{
  const q=matchSequence(echoNotes.slice(0,2));
  assert.equal(q.listen(45,0),undefined);
  assert.equal(q.listen(45,120,true),undefined);
  assert.equal(q.listen(45,400),undefined);
  assert.equal(q.answer(57).delta,12);
  assert.equal(q.index,0);
  assert.equal(q.answer(45).done,false);
  assert.equal(q.listen(48,480),undefined);
  assert.equal(q.listen(48,620).done,true);
  assert.equal(q.answer(48),undefined);
});
test('a unison exercise requires a second attack after silence',()=>{
  const q=matchSequence([{midi:57},{midi:57}]);
  for(const t of [0,120,500,990]) q.listen(57,t);
  assert.equal(q.index,1);
  q.listen(null,1000); q.listen(null,1200);
  q.listen(57,1240);
  assert.equal(q.listen(57,1400).done,true);
});
