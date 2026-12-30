import test from 'node:test';
import assert from 'node:assert/strict';
import { patterns, measure, eventFor, nextSlot, startBar, soundingIndex } from '../dist/rhythm.mjs';

const expected={
  quarter:[1,1,1,1], eighth:Array(8).fill(.5), sixteenth:Array(16).fill(.25),
  rest:[.5,.5,.5,.5], dotted:[.75,.25,.75,.25,.75,.25,.75,.25],
  sync:[.5,1,.5,.5,1,.5], triplet:Array(12).fill(1/3), accent:Array(8).fill(.5)
};
test('rhythm lengths, silences and attacks occupy exactly four beats',()=>{
  assert.equal(patterns.length,8);
  for(const p of patterns) {
    const bar=measure(p,'6');
    const hits=bar.filter(s=>s.note);
    assert.equal(bar.length,4*p.division);
    assert.deepEqual(hits.map(s=>s.length/p.division),expected[p.id]);
    assert.equal(hits.reduce((n,s)=>n+s.length,0)+bar.filter(s=>s.rest).length,bar.length);
    assert.ok(hits.every(s=>s.note.midi===40));
    assert.deepEqual(bar.filter(s=>s.beat).map(s=>s.beat),[1,2,3,4]);
  }
});
test('rests stop the string, tied positions do not reattack, accent is on two and four',()=>{
  const get=id=>measure(patterns.find(p=>p.id===id),'1');
  assert.deepEqual(get('rest').map(s=>s.rest),[false,true,false,true,false,true,false,true]);
  assert.deepEqual(get('sync').map(s=>s.stroke),['↓','↑','','↑','↓','↑','','↑']);
  assert.deepEqual(get('accent').flatMap((s,i)=>s.accent?[i]:[]),[2,6]);
  assert.deepEqual(get('triplet').slice(0,6).map(s=>s.stroke),['↓','↑','↓','↑','↓','↑']);
});
test('changing instrument preserves all rhythmic boundaries, with correct TAB and pitches',()=>{
  for(const p of patterns) {
    const open=measure(p,'1'),scale=measure(p,'pent');
    assert.deepEqual(open.map(({note,...s})=>s),scale.map(({note,...s})=>s));
    assert.ok(open.every(s=>!s.note || s.note.midi===64));
    const pitches=scale.filter(s=>s.note).map(s=>s.note.midi);
    for(const s of scale.filter(s=>s.note)) {
      const {string,fret,midi}=s.note;
      assert.equal(midi,[0,64,59,55,50,45,40][string]+fret);
      assert.ok(fret>=5 && fret<=8 && [45,48,50,52,55,57].includes(midi));
    }
    assert.equal(pitches[0],45);
  }
});
test('count-in is four clicks, then alternating example and practice bars at the same tempo',()=>{
  for (const pattern of patterns) {
    const bar=measure(pattern,'6');
    const config={bar,bpm:120,alternate:true,click:true,demo:true};
    let state={index:0,round:1,count:4};
    for (let i=1;i<=4;i++) {
      const e=eventFor(state,config);
      assert.equal(e.beat,i);
      assert.equal(e.seconds,.5);
      assert.ok(!e.note);
      state=nextSlot(state,bar);
    }
    for(let round=1;round<=3;round++) {
      let clicks=0,notes=0,time=0;
      for(const s of bar) {
        const e=eventFor(state,config);
        if (e.beat) clicks++;
        if (e.note) notes++;
        time+=e.seconds;
        if (e.note) assert.equal(e.duration,s.length*e.seconds);
        state=nextSlot(state,bar);
      }
      assert.equal(clicks,4);
      assert.equal(notes,round===2?0:expected[pattern.id].length);
      assert.ok(Math.abs(time-2)<1e-9);
    }
  }
});

test('accented hits are louder and independent switches silence clicks or the guitar',()=>{
  const bar=measure(patterns.find(p=>p.id==='accent'),'6');
  const config={bar,bpm:60,alternate:false,demo:true,click:false};
  const at=(index,opts={})=>eventFor({count:0,index,round:1},{...config,...opts});
  assert.ok(at(2).level>at(0).level);
  assert.equal(at(0).beat,0);
  assert.equal(at(0).note.midi,40);
  assert.equal(at(0,{demo:false,click:true}).beat,1);
  assert.equal(at(0,{demo:false,click:true}).note,null);
  assert.equal(at(1,{click:true}).beat,0);
});

test('a set ends after whole measures or complete listen-and-play pairs, never on a demonstration',()=>{
  for(const pattern of patterns) for(const alternate of [false,true]) for(const limit of [1,4,8,0]) {
    const bar=measure(pattern,'6'),opts={alternate,limit};
    let state={index:0,count:4,round:1};
    for(let i=0;i<4;i++) state=nextSlot(state,bar,opts);
    const rounds=limit||10;
    for(let cycle=1;cycle<=rounds;cycle++) {
      for(let half=0;half<=(alternate?1:0);half++) {
        for(let i=0;i<bar.length;i++) {
          assert.equal(state.index,i);
          assert.equal(state.round,(cycle-1)*(alternate?2:1)+1+half);
          state=nextSlot(state,bar,opts);
        }
      }
    }
    if(limit) assert.equal(state,null);
    else assert.equal(state.index,0);
  }
});

test('the optional count-in is independent, subdivisions are softer cues, never extra guitar attacks',()=>{
  const bar=measure(patterns.find(p=>p.id==='dotted'),'6');
  const opts={bar,bpm:60,demo:true,click:false,subdivide:true};
  const first={index:0,round:1,count:0};
  assert.equal(eventFor({...first,count:4},opts).beat,1);
  assert.equal(eventFor(first,opts).beat,0);
  assert.equal(eventFor({...first,index:1},opts).beat,0);
  const events=bar.map((_,index)=>eventFor({...first,index},{...opts,click:true}));
  assert.deepEqual(events.slice(0,4).map(e=>e.beat),[1,'sub','sub','sub']);
  assert.equal(events.filter(e=>e.note).length,8);
  assert.equal(events[0].duration,.75);
  assert.equal(events[1].note,null);
});

test('resuming a syncopation restores the same turn, starting at the downbeat with a new count-in',()=>{
  const bar=measure(patterns.find(p=>p.id==='sync'),'6');
  for(const round of [1,2,5,6]) {
    const opts={alternate:true,bar,click:true,bpm:80};
    let state=startBar(round,true);
    for(let i=1;i<=4;i++){
      const e=eventFor(state,opts);
      assert.equal(e.note,null);
      assert.equal(e.beat,i);
      state=nextSlot(state,bar,opts);
    }
    assert.deepEqual(state,startBar(round));
    const downbeat=eventFor(state,opts);
    assert.equal(downbeat.beat,1);
    assert.equal(!!downbeat.note,round%2===1);
    assert.equal(eventFor({...state,index:2},opts).note,null);
  }
});

test('length rails and note previews identify the correct attack for every slot, excluding rests',()=>{
  for(const p of patterns) {
    const bar=measure(p,'pent');
    for(const [index,slot] of bar.entries()) {
      const start=soundingIndex(bar,index);
      if(slot.rest) assert.equal(start,-1);
      else {
        assert.ok(start>=0 && bar[start].note);
        assert.ok(start<=index && index<start+bar[start].length);
        if(slot.note) assert.equal(start,index);
      }
    }
  }
});
