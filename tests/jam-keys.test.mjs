import test from 'node:test';
import assert from 'node:assert/strict';
import {keys} from '../dist/music.mjs';
import {jamKey,styles,positions,landing,arrange,progression} from '../dist/jam.mjs';
import {describeNote,suggestLanding} from '../dist/jam-live.mjs';

const letter={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const pitch=name=>(letter[name[0]]+12+[...name].reduce((n,c)=>n+(c==='♭'?-1:c==='♯'?1:0),0))%12;
test('the first box transposes with the key, keeping the same fingering for relative keys',()=>{
  const a=jamKey('A'),c=jamKey('C',true);
  assert.deepEqual(positions(4,a).map(n=>n.midi),positions(4,c).map(n=>n.midi));
  assert.equal(positions(0,a)[0].fret,5);
  assert.equal(positions(0,c)[0].fret,8);
  assert.deepEqual(progression(styles[2],4,jamKey('E')),['Em','C','G','D']);
  assert.deepEqual(progression(styles[2],4,jamKey('G',true)),['G','D','Em','C']);
  assert.equal(describeNote(61,'D♭',jamKey('D♭',true)).name,'D♭4');
});
test('every spelling has playable lessons, correctly spelled pentatonics and live note roles',()=>{
  for(const root of keys) for(const major of [false,true]){
    const key=jamKey(root,major);
    for(const [level,count] of [1,2,3,12,12].entries()){
      const notes=positions(level,key);
      assert.equal(notes.length,count);
      assert.ok(notes.some(n=>n.name===root));
      for(const n of notes){
        assert.ok(n.fret>=1 && n.fret<=15);
        assert.equal(n.midi,[0,64,59,55,50,45,40][n.string]+n.fret);
        assert.equal(pitch(n.name),n.pc);
        assert.ok((major?[0,2,4,7,9]:[0,3,5,7,10]).includes((n.pc-pitch(root)+12)%12));
      }
    }
    for(const style of styles) for(let level=0;level<5;level++){
      const bars=progression(style,level,key);
      for(const [bar,chord] of bars.entries()){
        const {note}=suggestLanding(null,level,bars,{bar,count:0},true,key);
        assert.ok(positions(level,key).includes(note));
        const label=describeNote(note.midi,chord,key);
        assert.ok(['根音','和弦音'].includes(label.role));
        assert.ok(label.name.startsWith(note.name));
        if(level<3) assert.ok(key.chords[chord].some(n=>n%12===pitch(root)));
        for(const n of positions(level,key)){
          const expected=level===4?key.chords[chord].some(m=>m%12===n.pc):n.name===root;
          assert.equal(landing(n,level,chord,key),expected);
        }
      }
    }
  }
});
test('bass notes and keyboard voicings match every displayed chord in major and minor',()=>{
  for(const root of keys) for(const major of [false,true]){
    const key=jamKey(root,major);
    for(const style of styles) for(const level of [0,4]) for(const chord of progression(style,level,key)){
      const events=arrange(style,chord,false,key).flat();
      const bass=events.filter(n=>n.part==='bass');
      const quality=chord.replace(/^[A-G][♭♯]*/,'');
      const intervals={'':[0,4,7],m:[0,3,7],m7:[0,3,7,10],maj7:[0,4,7,11],7:[0,4,7,10]}[quality];
      const offset=n=>(n.midi-pitch(chord))%12;
      assert.equal(offset(bass[0]),0);
      assert.ok(bass.every(n=>intervals.includes(offset(n))));
      assert.deepEqual(new Set(events.filter(n=>n.part==='keys').map(offset)),new Set(intervals));
    }
  }
});
