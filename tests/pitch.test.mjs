import test from 'node:test';
import assert from 'node:assert/strict';
import {detector,locations,toPitch,tracker} from '../dist/pitch.mjs';

test('standard open strings, fretted notes and bends across sample rates',()=>{
  for(const rate of [44100,48000,96000]){
    const {size,measure}=detector(rate);
    for(const midi of [40,45,50,55,59,64,69,71.35,78,86]){
      const hz=440*2**((midi-69)/12);
      const data=Float32Array.from({length:size},(_,i)=>{
        const t=i/rate,x=2*Math.PI*hz*t;
        return (.18*Math.sin(x)+.23*Math.sin(2*x)+.08*Math.sin(3*x))*Math.exp(-3*t);
      });
      const actual=measure(data);
      assert.ok(Math.abs(toPitch(actual.hz)-midi)<.05,JSON.stringify({rate,midi,actual}));
    }
  }
});
test('silence, DC offset, low levels and transient spikes do not register',()=>{
  const {size,measure}=detector(48000);
  for(const n of [0,.3,.001]) assert.equal(measure(new Float32Array(size).fill(n)).hz,0);
  const smooth=tracker();
  assert.deepEqual([110,110,220,110,111,0,0].map(smooth),[0,110,0,0,111,0,0]);
});
test('locations use absolute pitch and include open strings, never octave duplicates',()=>{
  assert.deepEqual(locations(45),[{string:5,fret:0},{string:6,fret:5}]);
  assert.deepEqual(locations(40),[{string:6,fret:0}]);
  assert.deepEqual(locations(86),[{string:1,fret:22}]);
  assert.deepEqual(locations(87),[]);
});
