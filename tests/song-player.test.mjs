import {test} from 'node:test';
import assert from 'node:assert/strict';
import {voiceColumn} from '../dist/song-player.mjs';

test('rolling and brushing respect pick order, written duration and source notes',()=>{
  const notes=[{midi:64,string:1,duration:1},{midi:52,string:4,duration:1}];
  for(const roll of ['Down','Up']) for(const brush of [true,false]) {
    const calls=[];
    voiceColumn({schedule:(...args)=>calls.push(args)},0,{notes,roll,brush});
    assert.deepEqual(calls.map(([,n])=>n.midi),roll==='Down'?[52,64]:[64,52]);
    assert.equal(calls[0][0],0);
    assert.equal(calls[1][0],brush ? .009 : .026);
    assert.ok(calls.every(([at,,,duration])=>at+duration===1));
    assert.equal(notes[0].string,1);
  }
});
test('muted notes use short envelopes and vibrato does not override a mute',()=>{
  const calls=[];
  voiceColumn({schedule:(...args)=>calls.push(args)},0,{notes:[
    {dead:true,vibrato:true},{palm:true,duration:.02},{palm:true},{vibrato:true}
  ]});
  assert.deepEqual(calls.map(([,n,,d])=>[!!n.muted,n.tech,d]),
    [[true,undefined,.075],[true,undefined,.02],[true,undefined,.18],[false,'~',1.2]]);
});
