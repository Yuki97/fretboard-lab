import test from 'node:test';
import assert from 'node:assert/strict';
import { scale, board, pitchName, frequency, route, chords, modes, keys, midiOn, makeRound, positionFor } from '../dist/music.mjs';

const am = scale('A', 'minorPent');
test('A minor pentatonic maps five distinct letters, syllables and degrees', () => {
  assert.deepEqual(am.map(n => [n.name,n.syllable,n.degree]), [
    ['A','La','1'],['C','Do','♭3'],['D','Re','4'],['E','Mi','5'],['G','Sol','♭7']
  ]);
  assert.equal(frequency(45),110);
  assert.equal(pitchName(60,'B♯'),'B♯3');
  assert.equal(pitchName(59,'C♭'),'C♭4');
});
test('six strings from thin to thick, 12 frets, twelve stops in position V', () => {
  const all = board(am);
  assert.equal(all.length,72);
  assert.ok(all.every(n => n.fret >= 1 && n.fret <= 12));
  const up = route(all,5,'up');
  assert.deepEqual(up.map(n => [n.string,n.fret,n.name]),[
    [6,5,'A'],[6,8,'C'],[5,5,'D'],[5,7,'E'],[4,5,'G'],[4,7,'A'],
    [3,5,'C'],[3,7,'D'],[2,5,'E'],[2,8,'G'],[1,5,'A'],[1,8,'C']
  ]);
  assert.deepEqual(route(all,5,'down'),up.toReversed());
  assert.deepEqual(route(all,5,'both'),up.concat(up.toReversed().slice(1)));
  assert.equal(positionFor('B'),7);
});
test('mode spelling and playback stay consistent across keys and positions', () => {
  assert.deepEqual(scale('C♯','major').map(n=>n.name),['C♯','D♯','E♯','F♯','G♯','A♯','B♯']);
  assert.deepEqual(scale('E♭','major').map(n=>n.name),['E♭','F','G','A♭','B♭','C','D']);
  for (const key of keys) for (const mode of Object.keys(modes)) {
    const tones = scale(key,mode);
    const all = board(tones);
    const full = route(all,0,'up');
    assert.equal(full.length,tones.length*6);
    for (const start of [0,1,2,3,4,5,6,7,8,9]) {
      const line = route(all,start,'up');
      assert.ok(line.every((n,i)=>n.midi%12===n.pc && (!i || n.midi>=line[i-1].midi)));
      assert.deepEqual(new Set(line.map(n=>n.name)),new Set(tones.map(n=>n.name)));
    }
  }
});
test('chord chart finger locations and sounded notes agree', () => {
  for (const chord of Object.values(chords)) {
    const played = new Set();
    chord.frets.forEach((f,i)=>{
      assert.equal(f>0,chord.fingers[i]>0);
      if (f>=0) played.add(midiOn(6-i,f)%12);
    });
    assert.deepEqual(played,new Set(chord.pitches));
  }
});

test('ten questions fit even sparse positions without back-to-back repeats', () => {
  for (const key of keys) {
    const notes=board(scale(key,'minorPent'));
    for (let i=1;i<=9;i++) {
      const questions=makeRound(notes,i,10);
      const available=route(notes,i,'up');
      assert.equal(questions.length,10);
      assert.ok(questions.every((n,j)=>available.includes(n) && questions[j-1]!==n));
      assert.equal(new Set(questions).size,Math.min(10,available.length));
    }
  }
});
