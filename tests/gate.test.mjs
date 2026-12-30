import test from 'node:test';
import assert from 'node:assert/strict';
import {Gate} from '../dist/gate.mjs';

for(const rate of [44100,48000,96000]) test('gate preserves low notes, releases smoothly and rejects idle noise at '+rate,()=>{
  const gate=new Gate(rate);
  const run=(amp,seconds)=>{
    const samples=Float32Array.from({length:rate*seconds},(_,i)=>amp*Math.sin(2*Math.PI*55*i/rate));
    const out=new Float32Array(samples.length);
    gate.process(samples,out);
    return out;
  };
  gate.configure(true,-50,200);
  assert.ok(run(.001,.1).every(v=>!v));
  run(.005,.1);
  assert.ok(gate.open && gate.gain>.99);
  run(.002,.4);
  assert.ok(gate.open && gate.gain>.99);
  run(0,.1);
  assert.ok(!gate.open && gate.gain>.1 && gate.gain<.5);
  run(0,.2);
  assert.ok(gate.gain<.01);
  gate.configure(false,-50,200);
  assert.ok(run(.0001,.1).some(v=>v>.00009));
});
