import test from 'node:test';
import assert from 'node:assert/strict';
import { board, scale, keys, route, makeRound, openStrings, boxes, connection } from '../dist/music.mjs';

test('open strings use standard tuning and are outside the fretted board',()=>{
  const am=scale('A','minorPent');
  const tuning=openStrings(am);
  assert.deepEqual(tuning.map(n=>n.name),['E','B','G','D','A','E']);
  assert.deepEqual(tuning.map(n=>n.midi),[64,59,55,50,45,40]);
  assert.ok(tuning.every(n=>n.fret===0));
  assert.equal(board(am).length,72);
});

test('A minor boundaries, read from string 6 to 1, include Box 1 an octave up',()=>{
  const shapes=boxes(scale('A','minorPent'));
  const expected=[
    [5,5,5,5,5,5],[8,7,7,7,8,8],[10,10,10,9,10,10],
    [12,12,12,12,13,12],[15,15,14,14,15,15],[17,17,17,17,17,17],[20,19,19,19,20,20]
  ];
  for(let i=0;i<5;i++) {
    const {rows}=connection(shapes,i,true);
    assert.deepEqual(rows,expected[i].map((_,j)=>expected.slice(i,i+3).map(edge=>edge[j])));
  }
  assert.deepEqual(shapes,boxes(scale('C','majorPent')));
});

test('all keys have five two-note-per-string boxes and six shared positions per pair',()=>{
  for(const key of keys) for(const mode of ['minorPent','majorPent']) {
    const tones=scale(key,mode);
    const shapes=boxes(tones);
    const all=board(tones,24);
    const covered=new Set();
    for(let i=0;i<5;i++) {
      for(const joined of [false,true]) {
        const shape=connection(shapes,i,joined);
        const members=all.filter(n=>shape.includes(n));
        assert.equal(members.length,joined?18:12);
        assert.ok(members.every(n=>n.degree));
        assert.equal(members.filter(n=>shape.role(n)==='shared').length,joined?6:0);
        assert.equal(new Set(members.map(n=>n.pc)).size,5);
        assert.ok(makeRound(members,0,10).every(n=>members.includes(n)));
        assert.equal(route(members,0,'up').length,members.length);
        for (const [j,row] of shape.rows.entries()) {
          const expected=all.filter(n=>n.string===6-j && n.degree && n.fret>=row[0] && n.fret<=row.at(-1));
          assert.deepEqual(expected.map(n=>n.fret),row);
          if (!joined) covered.add(j+'-'+row[0]%12);
        }
      }
    }
    assert.equal(covered.size,30);
  }
});

test('standard tuning remains readable across enharmonic keys',()=>{
  for(const k of keys) {
    assert.deepEqual(openStrings(scale(k,'major')).map(n=>n.name),['E','B','G','D','A','E']);
  }
});
