import test from 'node:test';
import assert from 'node:assert/strict';
import { riffs, compileRiff, riffEvent } from '../dist/riffs.mjs';
import { nextAttack, advancePhrase } from '../dist/phrases.mjs';

test('each original riff has two independently playable bars and correct standard-tuning TAB',()=>{
  assert.equal(riffs.length,5);
  const seen=new Set();
  for (const [level,group] of riffs.entries()) {
    assert.equal(group.pieces.length,2);
    for(const piece of group.pieces) {
      const bar=compileRiff(piece);
      assert.equal(bar.length,16);
      seen.add(piece.bars.join('|'));
      for(const start of [0,8]) assert.ok(bar.slice(start,start+8).some(n=>n.attack));
      for(const [i,n] of bar.entries()) {
        if(n.rest) { assert.equal(n.notes.length,0);continue; }
        if(!n.attack) {assert.equal(n.notes,bar[i-1].notes);continue;}
        assert.equal(n.index,i);
        assert.ok(n.length+i%8<=8);
        assert.ok(!n.muted || n.length===1);
        assert.ok(n.notes.length===1||n.notes.length===3);
        assert.equal(n.notes.length,new Set(n.notes.map(m=>m.string)).size);
        for(const note of n.notes) {
          assert.equal(note.midi,[0,64,59,55,50,45,40][note.string]+note.fret);
          assert.ok(note.fret>=0 && note.fret<=7);
          if(level===0) assert.equal(note.string,6);
        }
        if(n.notes.length===3) assert.deepEqual(n.notes.map(x=>x.midi-n.notes[0].midi),[0,7,12]);
      }
    }
  }
  assert.equal(seen.size,10);
});
test('a rest cuts the last stroke, a tie holds it, palm mutes are short and chords strum together',()=>{
  const bar=compileRiff({bars:['60 - . m60 E5 - - -','G5 - A5 - 53 52 60 -']});
  const opts={bar,bpm:60,cap:80,start:0,end:16,drums:true,mode:'follow'};
  const at=index=>riffEvent({index,count:0,round:1},opts);
  assert.equal(at(0).guitar.duration,1);
  assert.equal(at(1).guitar,null);
  assert.equal(at(2).guitar,null);
  assert.ok(at(3).guitar.muted);
  assert.deepEqual(at(4).guitar.pitches,[40,47,52]);
  assert.equal(at(4).guitar.duration,2);
  assert.deepEqual(at(8).guitar.pitches,[43,50,55]);
  assert.deepEqual(at(10).guitar.pitches,[45,52,57]);
  assert.throws(()=>compileRiff({bars:['- - - - - - - -','60 - 60 - 60 - 60 -']}));
});
test('drums continue through rests and player turns, four count-in clicks only once, ramp after two passes',()=>{
  const bar=compileRiff(riffs[4].pieces[1]);
  for(const [start,end] of [[0,16],[0,8],[8,16]]){
    const opts={bar,start,end,bpm:70,ramp:true,cap:77,mode:'trade',drums:true};
    let s={count:4,index:start,round:1};
    for(let i=1;i<=4;i++){
      const e=riffEvent(s,opts);
      assert.equal(e.beat,i);assert.equal(e.guitar,null);assert.equal(e.drums.length,0);
      assert.equal(e.seconds,60/70);
      s=advancePhrase(s,opts);
    }
    for(let pass=1;pass<=5;pass++) for(let i=start;i<end;i++){
      const e=riffEvent(s,opts);
      assert.equal(s.index,i);assert.equal(s.round,pass);
      assert.equal(e.tempo,[70,70,75,75,77][pass-1]);
      assert.equal(e.beat,0);
      assert.equal(!!e.guitar,pass%2===1 && bar[i].attack);
      assert.ok(e.drums.includes('hat'));
      if(i%4===2) assert.ok(e.drums.includes('snare'));
      if(i%4===0) assert.ok(e.drums.includes('kick'));
      const silent=riffEvent(s,{...opts,mode:'solo',drums:false});
      assert.equal(silent.guitar,null);assert.deepEqual(silent.drums,[]);
      for(const dir of [-1,1]){
        const j=nextAttack(i,dir,opts);
        assert.ok(j>=start && j<end && bar[j].attack);
      }
      s=advancePhrase(s,opts);
    }
  }
});
