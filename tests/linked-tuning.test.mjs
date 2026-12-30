import test from 'node:test';
import assert from 'node:assert/strict';
import {presets,shapeTones,standard,uniformShift} from '../dist/tuning.mjs';
import {scale,openStrings,board,boxes,threeNPS,keys} from '../dist/music.mjs';
import {locations as points} from '../dist/intervals.mjs';
import {locations} from '../dist/pitch.mjs';
import {jamKey,positions,styles,progression} from '../dist/jam.mjs';
import {matchingFrets,suggestLanding} from '../dist/jam-live.mjs';

const tunings=[...presets.map(t=>t[1]),[32,47,42,55,58,66],[42,42,42,54,54,66]];
test('practice, interval geometry and live locations agree with the six open strings',()=>{
  const tones=scale('A','minorPent');
  for(const strings of tunings){
    assert.deepEqual(openStrings(tones,strings).map(n=>n.midi),[...strings].reverse());
    const fretted=board(tones,24,strings);
    for(const p of points(24,strings)){
      assert.equal(p.midi,strings[6-p.string]+p.fret);
      if(p.fret) assert.equal(fretted[(p.string-1)*24+p.fret-1].midi,p.midi);
      assert.ok(locations(p.midi,24,strings).some(n=>n.fret===p.fret && n.string===p.string));
    }
  }
});
test('only parallel retunings preserve movable scale shapes',()=>{
  for(const strings of tunings){
    for(const mode of ['major','minorPent']){
      const tones=scale('A',mode);
      const moved=shapeTones(tones,strings);
      if(strings.some((m,i)=>m-standard[i]!==strings[0]-40)){
        assert.equal(moved,null);
        continue;
      }
      assert.equal(uniformShift(strings),strings[0]-40);
      const shapes=mode==='major'?threeNPS(moved):boxes(moved);
      shapes.rows.forEach((row,i)=>row.forEach(fret=>assert.ok(tones.some(t=>t.pc===(strings[i]+fret)%12))));
    }
  }
});
test('every jam key has playable targets on alternate tunings, including the next chord',()=>{
  for(const strings of tunings) for(const name of keys) for(const major of [true,false]){
    const key=jamKey(name,major,strings);
    assert.equal(new Set(key.box.map(n=>n.pc)).size,5);
    assert.equal(positions(0,key)[0].degree,'1');
    for(const n of key.box){
      assert.equal(n.midi,strings[6-n.string]+n.fret);
      assert.ok(matchingFrets(n.midi,key.first,key.first+key.width-1,strings).some(p=>p.string===n.string && p.fret===n.fret));
    }
    for(let level=0;level<=4;level++) for(const style of styles){
      const seq=progression(style,level,key);
      for(let bar=0;bar<4;bar++){
        const {note,chord}=suggestLanding(57,level,seq,{bar,count:0},false,key);
        assert.ok(key.chords[chord].some(m=>m%12===note.pc));
      }
    }
  }
});
