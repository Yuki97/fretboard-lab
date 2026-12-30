import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons, compile, phraseEvent, advancePhrase, nextAttack } from '../dist/phrases.mjs';
import { mapWidths } from '../dist/neck.mjs';

test('adding the upper octave does not rescale the first twelve frets',()=>{
  for (const [w,d] of [[1100,40],[750,30],[302,22]]) {
    const full=mapWidths(24,w,d);
    assert.deepEqual(mapWidths(12,w,d),full.slice(0,12));
    assert.ok(full.every((size,i)=>size>=d+6 && (!i || size<=full[i-1])));
    assert.ok(Math.abs(full[0]/full[1]-2**(1/12))<1e-8);
  }
});
test('every phrase has two complete bars, playable pitches and valid gestures',()=>{
  assert.equal(lessons.length,5);
  const techniques=new Set();
  for (const [i,lesson] of lessons.entries()) for(const piece of lesson.pieces) {
    const bar=compile(piece);
    assert.equal(bar.length,16);
    const pitches=new Set(),strings=new Set();
    for (const [index,n] of bar.entries()) {
      if (!n.attack) continue;
      assert.ok(n.fret>=5 && n.fret<=8 && n.finger>=1 && n.finger<=4);
      assert.equal(n.midi,[0,64,59,55,50,45,40][n.string]+n.fret);
      assert.ok([0,2,4,7,9].includes(n.midi%12));
      pitches.add(n.midi); strings.add(n.string);
      if(n.tech) techniques.add(n.tech);
      if (['H','P','/'].includes(n.tech)) {
        const last=bar[index-1];
        assert.equal(n.string,last.string);
        assert.ok(index%8 && !n.stroke && !last.rest);
        assert.ok(n.tech==='P'?n.fret<last.fret:n.fret>last.fret);
        if(n.tech==='/') assert.equal(n.finger,last.finger);
      }
    }
    if (i===0) {assert.equal(pitches.size,2);assert.equal(strings.size,1)}
    if (i===1) {assert.equal(pitches.size,3);assert.equal(strings.size,2)}
  }
  assert.deepEqual(techniques,new Set(['H','P','/','B','~']));
});
test('count in only once, observe the selected bars, raise every second pass and clamp',()=>{
  for (const [start,end] of [[0,16],[0,8],[8,16]]) {
    const opts={start,end,bar:compile(lessons[0].pieces[0]),bpm:50,ramp:true,cap:58,click:true,demo:true};
    let state={index:start,round:1,count:4};
    for(let i=1;i<=4;i++){
      const e=phraseEvent(state,opts);
      assert.equal(e.beat,i);assert.equal(e.note,null);assert.equal(e.seconds,1.2);
      state=advancePhrase(state,opts);
    }
    for(let loop=1;loop<=6;loop++) for(let index=start;index<end;index++){
      const e=phraseEvent(state,opts);
      assert.equal(state.index,index);
      assert.equal(state.round,loop);
      assert.equal(e.tempo,loop<=2?50:loop<=4?55:58);
      assert.equal(e.beat,index%2?0:index%8/2+1);
      assert.equal(!!e.note,opts.bar[index].attack);
      assert.ok(opts.bar[nextAttack(index,1,opts)].attack);
      assert.ok(nextAttack(index,-1,opts)>=start && nextAttack(index,1,opts)<end);
      state=advancePhrase(state,opts);
    }
  }
});
