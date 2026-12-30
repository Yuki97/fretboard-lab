import test from 'node:test';
import assert from 'node:assert/strict';
import {presets,validTuning,note,cents,nearest} from '../dist/tuning.mjs';
import {detector} from '../dist/pitch.mjs';

test('presets run from bass to treble and retain octave distinctions',()=>{
  for(const [,strings] of presets) assert.ok(validTuning(strings));
  const dadgad=new Map(presets).get('DADGAD');
  assert.deepEqual(dadgad.map(note),['D2','A2','D3','G3','A3','D4']);
  assert.deepEqual([73.416,146.832,293.665].map(f=>nearest(f,dadgad)),[0,2,5]);
  assert.ok(!validTuning([40,45,50,55,59,77]));
  assert.ok(!validTuning(null));
});
test('locked string shows the full correction including semitones',()=>{
  assert.ok(Math.abs(cents(82.407,38)-200)<.1);
  assert.ok(Math.abs(cents(73.416,40)+200)<.1);
});
test('bass notes track within two cents across sample rates',()=>{
  for(const rate of [44100,48000,96000]){
    const {size,measure}=detector(rate);
    for(const hz of [49.8,55,61.735,65.406,73.416,82.407]){
      const data=Float32Array.from({length:size},(_,i)=>{
        const x=i*2*Math.PI*hz/rate;
        return (.2*Math.sin(x)+.16*Math.sin(2*x)+.07*Math.sin(3*x))*Math.exp(-2*i/rate);
      });
      assert.ok(Math.abs(1200*Math.log2(measure(data).hz/hz))<2,String(hz));
    }
  }
});
