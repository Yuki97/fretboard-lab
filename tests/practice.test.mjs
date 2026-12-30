import test from 'node:test';
import assert from 'node:assert/strict';
import {board,scale} from '../dist/music.mjs';
import {findRound,manualStep,nextStep,suggestedFinger} from '../dist/practice.mjs';

const string=board(scale('A','minorPent')).filter(n=>n.string===6);
const [a,extra,,c]=string.slice(4);

test('preview and playback agree on the turn and the end of a loop',()=>{
  for(const d of ['up','down','both']) {
    assert.equal(nextStep(-1,5,d,false),0);
    assert.equal(nextStep(2,5,d,false),3);
    assert.equal(nextStep(4,5,d,false),null);
    assert.equal(nextStep(4,5,d,true),d==='both'?1:0);
    assert.equal(manualStep(4,1,5,d),nextStep(4,5,d,true));
    assert.equal(manualStep(0,-1,5,d),d==='both'?3:4);
    assert.equal(manualStep(3,-1,5,d),2);
  }
});

test('only suggest a finger for notes in a four-fret span',()=>{
  assert.equal(suggestedFinger(a,5,8),'食指');
  assert.equal(suggestedFinger(c,5,8),'小指');
  assert.equal(suggestedFinger(c,5,10),'');
  assert.equal(suggestedFinger(string[0],5,8),'');
  assert.equal(suggestedFinger({fret:0},1,4),'');
});

test('wrong attempts keep pitch and degree feedback until corrected',()=>{
  const round=findRound([a,c]);
  round.choose(c);
  assert.match(round.feedback,/8 品是 C.*♭3 级.*往左/);
  round.choose(extra);
  assert.match(round.feedback,/调外音/);
  assert.ok(round.wrong.has(c));
  round.choose(a);
  assert.match(round.feedback,/已订正/);
  assert.match(round.progress,/独立答对 0/);
  round.advance();
  assert.equal(round.wrong.size,0);
  round.choose(a);
  assert.match(round.feedback,/往右/);
  round.choose(c);
  assert.deepEqual(round.retry,[a,c]);
});

test('review only missed positions, including skips and hints, with no duplicates',()=>{
  const d=string[9];
  const round=findRound([a,c,a,d]);
  round.hint();
  assert.ok(round.hinted);
  round.choose(a);
  round.advance();
  assert.equal(round.hinted,false);
  round.choose(c);
  round.choose(c);
  round.advance();
  round.choose(null);
  round.advance();
  round.choose(null);
  assert.match(round.feedback,/独立答对 1\/4/);
  assert.deepEqual(round.retry,[a,d]);
  const review=findRound(round.retry,true);
  review.choose(a);
  review.advance();
  review.choose(d);
  assert.match(review.progress,/复练 2 \/ 2/);
  assert.match(review.feedback,/独立答对 2\/2/);
  assert.deepEqual(review.retry,[]);
});
