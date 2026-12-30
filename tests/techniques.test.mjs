import test from 'node:test';
import assert from 'node:assert/strict';
import { groups, techniques, voices } from '../dist/techniques.mjs';

test('each technique has four playable beats and both audio versions fit the fastest tempo',()=>{
  assert.equal(techniques.length,17);
  assert.equal(new Set(techniques.map(t=>t.name)).size,17);
  groups.forEach((_,g)=>assert.ok(techniques.some(t=>t.group===g)));
  for(const t of techniques) {
    assert.equal(t.beats.length,4);
    const frets=t.beats.flatMap(b=>b.positions.map(p=>p[1])).filter(Boolean);
    assert.ok(Math.max(...frets)-Math.min(...frets)<=7);
    t.beats.forEach((b,i)=>{
      for(const plain of [false,true]) {
        const notes=voices(t,i,plain);
        assert.equal(notes.length,b.positions.length);
        notes.forEach(({note,level,length,delay},j)=>{
          const [string,fret]=b.positions[j];
          const expected=[0,64,59,55,50,45,40][string]+fret;
          assert.equal(note.midi,expected+(!plain && b.effect==='AH'?12:0));
          assert.ok(length<=1 && .75*length>delay && level>0 && level<=1);
          if(plain) assert.ok(!note.tech && !note.tone && !note.muted);
        });
      }
    });
  }
});

test('slides start on the previous fret and expressive effects stay out of the reference',()=>{
  const sample=mark=>voices(techniques.find(t=>t.mark===mark),1)[0];
  assert.equal(sample('/').note.from,60);
  assert.equal(sample('/').note.midi,62);
  assert.equal(sample('H').note.tone,'soft');
  assert.equal(sample('P').note.stroke,'');
  assert.equal(sample('R').note.tech,'R');
  assert.equal(sample('PM').note.muted,true);
  assert.equal(sample('休').length,.5);
  assert.equal(sample('NH').note.tone,'harmonic');
  assert.equal(sample('AH').note.midi,72);
});
