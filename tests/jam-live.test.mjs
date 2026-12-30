import test from 'node:test';
import assert from 'node:assert/strict';
import { styles, progression, positions, harmony } from '../dist/jam.mjs';
import { describeNote, suggestLanding, matchingFrets } from '../dist/jam-live.mjs';

test('a sustained pitch changes function when the backing changes',()=>{
  assert.deepEqual(describeNote(69,'Am'),{name:'A4',role:'根音'});
  assert.equal(describeNote(69,'F').role,'和弦音');
  assert.equal(describeNote(69,'G').role,'色彩音');
  assert.equal(describeNote(59,'G').role,'和弦音');
  assert.equal(describeNote(60,'Dm7').role,'和弦音');
  assert.equal(describeNote(61,'Am').role,'五声外');
});

test('only exact pitches in the visible window light up, including non-pentatonic pitches',()=>{
  assert.deepEqual(matchingFrets(69,5,8),[{string:1,fret:5}]);
  assert.deepEqual(matchingFrets(69,3,10),[{string:1,fret:5},{string:2,fret:10}]);
  assert.deepEqual(matchingFrets(70,5,8),[{string:1,fret:6}]);
  assert.deepEqual(matchingFrets(40,3,10),[]);
});

test('next landing is always a playable chord tone in the current lesson',()=>{
  for(const style of styles) for(let level=0;level<5;level++){
    const sequence=progression(style,level);
    for(let bar=0;bar<4;bar++) for(const repeat of [true,false]) for(const count of [0,3]){
      const chord=sequence[repeat || count ? bar:(bar+1)%4];
      for(const midi of [null,38,57,61,72]){
        const choice=suggestLanding(midi,level,sequence,{bar,count},repeat);
        assert.equal(choice.chord,chord);
        const allowed=positions(level).filter(n=>harmony[chord].some(m=>m%12===n.pc));
        assert.ok(allowed.includes(choice.note));
        if(midi!==null) assert.ok(allowed.every(n=>Math.abs(n.midi-midi)>=Math.abs(choice.note.midi-midi)));
      }
    }
  }
});
