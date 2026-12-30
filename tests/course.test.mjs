import test from 'node:test';
import assert from 'node:assert/strict';
import {course,progress,sessionSteps,nextLesson} from '../dist/course.mjs';

test('each lesson has two bars in standard tuning and a stable identity',()=>{
  assert.equal(course.length,12);
  assert.equal(new Set(course.map(l=>l.id)).size,course.length);
  for(const lesson of course){
    assert.equal(lesson.notes.length,8);
    assert.ok(!lesson.notes[0].rest);
    for(const n of lesson.notes.filter(n=>!n.rest)){
      assert.ok(n.fret>=0 && n.fret<=8);
      assert.equal(n.midi,[40,45,50,55,59,64][6-n.string]+n.fret);
    }
  }
  const pitches=id=>course.find(l=>l.id===id).notes.filter(n=>!n.rest).map(n=>n.midi);
  assert.deepEqual(pitches('pent'),[45,48,50,52,55,57]);
  assert.deepEqual(pitches('return'),pitches('pent').reverse());
  assert.deepEqual(pitches('home'),[55,57,60,60,57,55,57]);
  assert.deepEqual(pitches('answer').filter(m=>m%12===9),[69,57]);
});

test('one demonstration, four count beats, three repeats, no phantom attacks',()=>{
  for(const l of course){
    const steps=sessionSteps(l,50);
    assert.equal(steps.length,36);
    assert.deepEqual(steps.map(s=>s.round),[0,-1,1,2,3].flatMap(r=>Array(r<0?4:8).fill(r)));
    steps.forEach((s,i)=>{
      assert.equal(s.seconds,1.2);
      assert.equal(s.beat,i%4+1);
      assert.equal(s.next,i===35?null:i+1);
      if(s.round<0 || l.notes[s.index].rest) assert.equal(s.note,null);
    });
  }
});

test('the final lesson demonstrates a variation, then leaves room to improvise',()=>{
  const lesson=course.at(-1);
  assert.deepEqual(sessionSteps(lesson,60).filter(s=>s.index===2 && s.round>=0).map(s=>s.note?.midi),[67,67,69,undefined]);
  assert.equal(lesson.notes[2].midi,67);
});

test('progress filters stale entries, skips completed lessons and wraps after a jump',()=>{
  assert.deepEqual(progress(null),{done:[],index:0});
  assert.deepEqual(progress({done:['open','removed','open'],current:'pulse'}),{done:['open'],index:1});
  assert.equal(nextLesson(11,['open','invent']),1);
  assert.equal(nextLesson(4,course.map(l=>l.id)),4);
});
