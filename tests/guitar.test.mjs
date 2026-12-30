import test from 'node:test';
import assert from 'node:assert/strict';
import { attackGate, matchesPitch, pitchPool, findRound } from '../dist/practice.mjs';

test('a stable pitch fires once, with a new attack after a gap or different pitch',()=>{
  const gate=attackGate();
  for(const [t,n,hit] of [[0,45,false],[80,45,false],[110,45,true],[1600,45,false],
    [1700,null,false],[1730,45,false],[1910,45,false],[2000,47,false],[2110,47,true],
    [2300,null,false],[2500,null,false],[2600,47,false],[2710,47,true]]) assert.equal(gate(n,t),hit);
});
test('name accepts octaves, exact accepts unison on any string, pool avoids duplicates',()=>{
  const a={midi:45,pc:9},notes=[a,{...a},{midi:57,pc:9},{midi:48,pc:0}];
  assert.equal(matchesPitch(57,a,false),true);
  assert.equal(matchesPitch(57,a,true),false);
  assert.equal(matchesPitch(45,a,true),true);
  assert.equal(matchesPitch(46,a,false),false);
  assert.equal(pitchPool(notes,true).length,3);
  assert.equal(pitchPool(notes,false).length,2);
});
test('heard misses and hints carry into review without claiming a string',()=>{
  const a={midi:45,pc:9,name:'A',string:6,fret:5};
  const r=findRound([a],false,'name');
  r.miss('听到 G2');
  r.choose(a);
  assert.deepEqual(r.retry,[a]);
  assert.doesNotMatch(r.feedback,/弦/);
  assert.match(r.progress,/独立答对 0/);
});
