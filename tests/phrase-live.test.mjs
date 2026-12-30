import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons,compile} from '../dist/phrases.mjs';
import {phraseJudge,phraseStart,targetPitch} from '../dist/phrase-live.mjs';

test('single notes cover each selected range exactly once, skipping rests and ties',()=>{
  for(const exercise of lessons.flatMap(level=>level.pieces)){
    const bar=compile(exercise);
    for(const [start,end] of [[0,16],[0,8],[8,16]]){
      const opts={bar,start,end},judge=phraseJudge();
      const notes=bar.slice(start,end).filter(n=>n.attack);
      let state={index:phraseStart(start,opts),count:0,round:1},now=0;
      for(const note of notes){
        assert.equal(state.index,note.index);
        const midi=note.midi+Number(note.tech==='B')*2;
        assert.equal(judge(midi,now,state,opts),null);
        state=judge(midi,now+130,state,opts).next;
        assert.equal(judge(null,now+220,state,opts),null);
        assert.equal(judge(null,now+400,state,opts),null);
        now+=500;
      }
      assert.deepEqual(state,{index:notes[0].index,count:0,round:2});
    }
  }
});

test('a wrong octave is retryable, and repeated notes require a release',()=>{
  const opts={bar:compile(lessons[0].pieces[0]),start:0,end:8};
  const judge=phraseJudge(),state={index:0,round:1,count:0};
  const n=opts.bar[0].midi;
  judge(n-12,0,state,opts);
  assert.deepEqual(judge(n-12,125,state,opts),{heard:n-12,error:-12});
  judge(n,200,state,opts);
  const second=judge(n,325,state,opts).next;
  assert.equal(second.index,2);
  assert.equal(judge(n,1700,second,opts),null);
  judge(null,1800,second,opts);
  judge(null,2000,second,opts);
  judge(n,2050,second,opts);
  assert.equal(judge(n,2200,second,opts).next.index,4);
});

test('bend and slide wait for the destination without penalizing the transition',()=>{
  for(const piece of [lessons[4].pieces[0],lessons[3].pieces[1]]){
    const opts={bar:compile(piece),start:0,end:16};
    const note=opts.bar.find(n=>n.tech==='B' || n.tech==='/');
    const state={index:note.index,round:1,count:0},judge=phraseJudge();
    const destination=note.from+2;
    assert.equal(targetPitch(note),destination);
    judge(destination-1,0,state,opts);
    assert.equal(judge(destination-1,130,state,opts),null);
    judge(destination,200,state,opts);
    assert.equal(judge(destination,330,state,opts).error,0);
  }
});
