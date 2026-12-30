import test from 'node:test';
import assert from 'node:assert/strict';
import { shapes, pitches, identify, signature, wheel, colors, pentatonic } from '../dist/explore.mjs';
import { scale } from '../dist/music.mjs';

test('guitar presets, bass inversions, duplicates and alternate chord names',()=>{
  for(const [symbol,shape] of Object.entries(shapes)) assert.equal(identify(pitches(shape))[0].symbol,symbol);
  assert.deepEqual(pitches(shapes.C),[48,52,55]);
  assert.equal(identify([60,52,55,64])[0].symbol,'C/E');
  assert.deepEqual(identify([48,51,55])[0].tones.map(t=>t.name),['C','E♭','G']);
  assert.deepEqual(identify([48,52,55,57]).map(c=>c.symbol),['C6','Am7/C']);
  for(const notes of [[],[40,52],[60,61,62]]) assert.deepEqual(identify(notes),[]);
});

test('chord templates transpose and spell the actual selected notes',()=>{
  for(let root=36;root<48;root++) for(const third of [3,4]){
    const notes=[root,root+third,root+7];
    const chord=identify(notes)[0];
    assert.equal(chord.root,root%12);
    assert.deepEqual(chord.tones.map(t=>t.pc),notes.map(n=>n%12));
    assert.equal(chord.name,third===3?'小三和弦':'大三和弦');
  }
});

test('circle closes in fifths, shares six pitch classes and has correct relative minors',()=>{
  const minor='Am Em Bm F♯m C♯m G♯m D♯m B♭m Fm Cm Gm Dm'.split(' ');
  for(let i=0;i<12;i++){
    const a=signature(i),b=signature((i+1)%12);
    assert.equal(a.minor,minor[i]);
    assert.equal(a.tones[0].name,wheel[i]);
    assert.equal((a.tones[0].pc+7)%12,b.tones[0].pc);
    assert.equal(a.tones.filter(t=>b.tones.some(n=>n.pc===t.pc)).length,6);
    assert.equal(a.tones.filter(t=>t.name.length>1).length,Math.min(i,12-i));
  }
});

test('optional half steps restore natural minor, and all seven modes share tonic A',()=>{
  assert.deepEqual(pentatonic([]),scale('A','minorPent'));
  assert.deepEqual(pentatonic(['B','F']),scale('A','minor'));
  for(const extra of ['F','B']) assert.equal(pentatonic([extra]).length,6);
  const scales=colors.map(([mode])=>scale('A',mode));
  assert.ok(scales.every(s=>s.length===7 && s[0].pc===9));
  assert.equal(new Set(scales.map(s=>s.map(n=>n.pc).join(','))).size,7);
});
