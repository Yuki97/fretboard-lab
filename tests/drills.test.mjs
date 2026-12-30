import test from 'node:test';
import assert from 'node:assert/strict';
import { drillJudge, library, sequence, pulse, advance, startAt, nearestStep } from '../dist/drills.mjs';

test('left-hand digits map to adjacent frets and TAB string order',()=>{
  const run=sequence('forward',5,0);
  assert.equal(run.length,24);
  assert.deepEqual(run.slice(0,4).map(n=>[n.string,n.fret,n.midi]),[[6,5,45],[6,6,46],[6,7,47],[6,8,48]]);
  assert.equal(run[23].string,1);
  assert.deepEqual(sequence('reverse',1,4).map(n=>n.fret),[4,3,2,1]);
  assert.deepEqual(sequence('cross',5,3).map(n=>n.finger),[1,3,2,4]);
  assert.deepEqual(sequence('weak',9,5).map(n=>n.fret),[11,12,11,12]);
});

test('picking patterns are open strings, with correct skips and real pitches',()=>{
  for(const [id,order] of [['single',[4,4,4,4]],['adjacent',[4,3,4,3]],['skip',[4,2,4,2]]]){
    const run=sequence(id,5,4);
    assert.deepEqual(run.map(n=>n.string),order);
    assert.ok(run.every(n=>!n.finger && !n.fret));
  }
  assert.deepEqual(sequence('skip',5,6).map(n=>n.midi),[40,50,40,50]);
});

test('every drill alternates through string changes and loop boundaries',()=>{
  for (const group of Object.values(library)) for (const {id} of group) {
    const run=sequence(id,5,6);
    assert.ok(run.length>0 && run.length%2===0);
    run.forEach((n,i)=>{
      assert.equal(n.down,i%2===0);
      assert.ok(n.string>=1 && n.string<=6);
      assert.equal(n.midi,[0,64,59,55,50,45,40][n.string]+n.fret);
    });
  }
  assert.deepEqual(sequence('pairs',5,0).slice(0,4).map(n=>n.string),[6,6,5,5]);
  assert.deepEqual(sequence('pairs',5,0).map(n=>n.finger),[1,4,1,3,1,3,1,3,1,4,1,4]);
});

test('count-in is four full beats, subdivisions stay on the beat across loops',()=>{
  for(const division of [1,2,4]){
    const opts={division,length:4,bpm:60,ramp:false,cap:80};
    let state={index:0,round:1,tick:0,count:4};
    for(let i=0;i<4;i++){
      const p=pulse(state,opts);
      assert.deepEqual([p.beat,p.seconds,p.click,p.play],[i+1,1,true,false]);
      state=advance(state,opts);
    }
    for(let i=0;i<32;i++){
      const p=pulse(state,opts);
      assert.deepEqual([p.beat,p.seconds,p.click,p.play],[Math.floor(i/division)%4+1,1/division,i%division===0,true]);
      assert.equal(state.index,i%4);
      state=advance(state,opts);
    }
  }
});
test('speed increases every two loops, never during count-in or past target',()=>{
  const opts={division:2,length:4,bpm:50,cap:58,ramp:true};
  const initial={index:0,round:1,tick:0,count:0};
  let state=initial;
  for(let i=0;i<30;i++){
    assert.equal(pulse(state,opts).tempo,i<8?50:i<16?55:58);
    state=advance(state,opts);
  }
  assert.equal(pulse(state,{...opts,ramp:false}).tempo,50);
});

test('a chosen note starts on beat one and a finite set ends after complete rotations',()=>{
  for(const division of [1,2,4]) for(const length of [4,12,24]) for(const limit of [1,4,8]) {
    const opts={division,length,limit,bpm:50};
    let s={...startAt(length-1),count:4};
    for(let i=0;i<4;i++) s=advance(s,opts);
    assert.deepEqual(pulse(s,opts),{tempo:50,beat:1,click:true,play:true,seconds:1.2/division});
    for(let i=0;i<limit*length;i++){
      assert.equal(s.index,(i+length-1)%length);
      assert.equal(s.round,Math.floor(i/length)+1);
      s=advance(s,opts);
    }
    assert.equal(s,null);
  }
});
test('repeated positions keep their stroke and live tempo changes start a new ramp',()=>{
  const single=sequence('single',5,6),weak=sequence('weak',5,6);
  assert.equal(nearestStep(single,1,single[0]),1);
  assert.equal(nearestStep(weak,1,weak[0]),2);
  assert.equal(nearestStep(weak,3,weak[0]),0);
  const opts={division:1,bpm:70,ramp:true,cap:80,rampFrom:4};
  assert.deepEqual([4,5,6,7,8,9].map(round=>pulse({...startAt(),round},opts).tempo),[70,70,75,75,80,80]);
});

test('live drill waits through wrong octaves and held notes, then accepts a correction',()=>{
  const run=sequence('forward',5,6);
  const judge=drillJudge();
  const opts={length:4,limit:1,division:1};
  let state=startAt();
  const hear=(m,time)=>judge(m,time,state,run,opts);
  assert.equal(hear(57,0),null);
  assert.deepEqual(hear(57,110),{heard:57,error:12});
  assert.equal(hear(57,600),null);
  assert.equal(hear(45,700),null);
  state=hear(45,810).next;
  assert.equal(state.index,1);
  assert.equal(hear(45,1600),null);
  assert.equal(hear(44,1700),null);
  assert.equal(hear(44,1820).error,-2);
  assert.equal(state.index,1);
  for(let i=1;i<4;i++){
    assert.equal(hear(45+i,2000+i*300),null);
    state=hear(45+i,2120+i*300).next;
  }
  assert.equal(state,null);
});

test('live drills respect chosen start, string changes and loop boundaries',()=>{
  for(const drill of [...library.left,...library.both]){
    const notes=sequence(drill.id,5,0);
    const opts={length:notes.length,limit:2,division:1};
    const judge=drillJudge();
    let state=startAt(2);
    for(let i=0;i<notes.length*2;i++){
      const midi=notes[state.index].midi;
      assert.equal(judge(midi,i*200,state,notes,opts),null);
      state=judge(midi,i*200+120,state,notes,opts).next;
      if(i===notes.length-1) assert.equal(state.round,2);
    }
    assert.equal(state,null);
  }
});
