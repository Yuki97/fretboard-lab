import test from 'node:test';
import assert from 'node:assert/strict';
import { locations, targetsFor, movement, pitch } from '../dist/intervals.mjs';
import { frequency } from '../dist/music.mjs';

const points=locations(12);
const at=(s,f)=>points.find(n=>n.string===s && n.fret===f);
const coords=list=>list.map(n=>[n.string,n.fret]).sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
test('unisons include open strings but exclude the anchor and octave copies',()=>{
  const a=at(4,7);
  assert.equal(pitch(a),'A3');
  assert.equal(frequency(a.midi),220);
  assert.deepEqual(coords(targetsFor(points,a,0)),[[3,2],[5,12]]);
  assert.deepEqual(coords(targetsFor(locations(24),a,0)),[[3,2],[5,12],[6,17]]);
  assert.deepEqual(coords(targetsFor(points,at(6,5),0)),[[5,0]]);
  assert.deepEqual(targetsFor(points,at(6,0),0),[]);
});
test('one octave in either direction is exactly twelve semitones',()=>{
  const a=at(4,7);
  assert.deepEqual(coords(targetsFor(points,a,12)),[[1,5],[2,10],[5,0],[6,5]]);
  assert.equal(pitch(at(2,10),a),'A4');
  assert.equal(pitch(at(6,5),a),'A2');
  assert.equal(at(6,5).fret+2,a.fret);
  assert.equal(a.fret+3,at(2,10).fret);
  assert.match(movement(a,at(2,10)),/3 品/);
});
test('G to B tuning changes the fifth by one fret, and intervals use diatonic spelling',()=>{
  assert.deepEqual(coords(targetsFor(points,at(6,5),7)),[[4,2],[5,7],[6,12]]);
  assert.ok(targetsFor(points,at(3,5),7).includes(at(2,8)));
  assert.equal(pitch(at(3,8),at(3,5)),'E♭4');
  assert.equal(pitch(at(3,9),at(3,5)),'E4');
  assert.equal(pitch(at(3,1),at(3,5)),'A♭3');
});
test('all accepted pairs match independent open-string pitches and the selected range',()=>{
  for (const limit of [12,24]) {
    const all=locations(limit);
    const midi=n=>[0,64,59,55,50,45,40][n.string]+n.fret;
    assert.equal(all.length,6*(limit+1));
    for(const a of all) for(let steps=0;steps<=12;steps++){
      const expected=all.filter(n=>n!==a && Math.abs(midi(n)-midi(a))===steps);
      assert.deepEqual(coords(targetsFor(all,a,steps)),coords(expected));
    }
  }
});
