import test from 'node:test';
import assert from 'node:assert/strict';
import { downbeat, passageSteps } from '../dist/passage.mjs';
import { advancePhrase, phraseEvent, compile, lessons } from '../dist/phrases.mjs';
import { event, advance, patterns, lessons as progressions } from '../dist/changes.mjs';
import { compileRiff, riffs, riffEvent } from '../dist/riffs.mjs';

test('resume at the current measure without losing the Riff turn or chord',()=>{
  const opts={bar:compileRiff(riffs[0].pieces[0]),mode:'trade',bpm:60};
  for(const round of [1,2]) for(let index=0;index<16;index++){
    const s=downbeat({index,round,count:0});
    assert.deepEqual(s,{index:index<8?0:8,round,count:0});
    assert.equal(!!riffEvent(s,opts).guitar,round===1);
  }
  assert.deepEqual(downbeat({tick:7,count:0,index:2,round:5}),{tick:0,count:0,index:2,round:5});
});

test('preview plays exactly one whole selection while practice loops',()=>{
  for(const [start,end] of [[0,8],[8,16],[0,16]]){
    const build=s=>({next:advancePhrase(s,{start,end}),seconds:.5});
    const preview=passageSteps(build,true,1),loop=passageSteps(build,false,1);
    let cursor={index:start,count:0,round:1};
    for(let index=start;index<end;index++){
      assert.equal(cursor.index,index);
      assert.ok(loop(cursor).next);
      cursor=preview(cursor).next;
    }
    assert.equal(cursor,null);
  }
  for(const {sequence} of progressions){
    const preview=passageSteps(s=>({next:advance(s,sequence.length)}),true,1);
    let cursor={tick:0,count:0,index:0,round:1};
    for(let i=0;i<sequence.length*8;i++){
      cursor=preview(cursor).next;
    }
    assert.equal(cursor,null);
  }
});

test('four audible prep beats are independent of the regular metronome',()=>{
  const opts={bar:compile(lessons[0].pieces[0]),sequence:progressions[0].sequence,
    pattern:patterns[0],bpm:60,click:false,demo:true};
  for(let count=4;count>=0;count--){
    const state={index:0,tick:0,count,round:1};
    for(const build of [event,phraseEvent]) assert.equal(build(state,opts).beat,count?5-count:0);
  }
});

test('tempo changes keep an already scheduled sustain intact',()=>{
  const step=passageSteps(s=>({...s}),false,1);
  const times=[step({seconds:.5}),step({seconds:.3,hold:true}),step({seconds:.25,hold:true}),step({seconds:.25})];
  assert.deepEqual(times.map(e=>e.seconds),[.5,.5,.5,.25]);
});
