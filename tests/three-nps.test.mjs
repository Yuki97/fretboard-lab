import test from 'node:test';
import assert from 'node:assert/strict';
import { board, scale, keys, modes, route, makeRound, connection, threeNPS, lowEFret } from '../dist/music.mjs';

test('C major, starting at C3, plays three consecutive notes per string through F5',()=>{
  const shapes=threeNPS(scale('C','major'));
  assert.deepEqual(connection(shapes,0,false).rows,[
    [8,10,12],[8,10,12],[9,10,12],[9,10,12],[10,12,13],[10,12,13]
  ]);
  assert.deepEqual(connection(shapes,0,true).rows[0],[8,10,12,13]);
  assert.deepEqual(connection(shapes,1,false).rows[0],[10,12,13]);
  assert.deepEqual(connection(shapes,6,true).rows[0],[7,8,10,12]);
});

test('all 3NPS patterns follow the scale without skips and overlap twice per string',()=>{
  for (const key of keys) for (const mode of Object.keys(modes)) {
    const tones=scale(key,mode);
    if (tones.length!==7) continue;
    const shapes=threeNPS(tones);
    const all=board(tones,24);
    for (let i=0;i<7;i++) {
      const one=connection(shapes,i,false);
      const next=connection(shapes,(i+1)%7,false);
      const both=connection(shapes,i,true);
      const line=route(all.filter(n=>one.includes(n)),0,'up');
      assert.equal(line.length,18);
      line.forEach((note,j)=>{
        assert.equal(note.string,6-Math.floor(j/3));
        assert.equal(note.pc,tones[(i+j)%7].pc);
        if (j) assert.ok([1,2].includes(note.midi-line[j-1].midi));
      });
      const union=all.filter(n=>both.includes(n));
      assert.equal(union.length,24);
      assert.equal(union.filter(n=>both.role(n)==='shared').length,12);
      assert.ok(union.every(n=>n.degree));
      assert.ok(makeRound(union,0,10).every(n=>union.includes(n)));
      both.rows.forEach((row,s)=>{
        assert.deepEqual(row.slice(0,3).map(f=>f%12),one.rows[s].map(f=>f%12));
        assert.deepEqual(row.slice(1).map(f=>f%12),next.rows[s].map(f=>f%12));
      });
    }
  }
});

test('tonic reference matches the first 3NPS note, even beyond position IX',()=>{
  const frets=[8,9,9,10,11,11,12,1,2,2,3,4,4,5,6,6,7];
  assert.equal(keys.length,frets.length);
  keys.forEach((key,i)=>{
    const tones=scale(key,'minor');
    assert.equal(lowEFret(tones[0].pc),frets[i]);
    assert.equal(connection(threeNPS(tones),0,false).rows[0][0],frets[i]);
  });
});
