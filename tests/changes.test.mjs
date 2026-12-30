import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons, stringsFor, movements, event, advance, patterns} from '../dist/changes.mjs';
import {chords} from '../dist/music.mjs';

test('keep a finger only if its number, string and fret are unchanged',()=>{
  const kept=(a,b)=>movements(a,b).filter(x=>x.keep).map(x=>x.finger);
  assert.deepEqual(kept(chords.Em,chords.E),[2,3]);
  assert.deepEqual(kept(chords.Am,chords.C),[1,2]);
  assert.deepEqual(kept(chords.G5,chords.D5),[]);
  assert.deepEqual(kept(chords.Am,{...chords.Am,fingers:[0,0,3,2,1,0]}),[1]);
  const ring=movements(chords.Am,chords.C).find(x=>x.finger===3);
  assert.deepEqual([ring.from.string,ring.from.fret,ring.to.string,ring.to.fret],[3,2,5,3]);
  assert.equal(movements(chords.E,chords.Em)[0].to,undefined);
});
test('all six lessons include only the chord tones, moving power shapes preserve fingering',()=>{
  assert.equal(lessons.length,6);
  for(const l of lessons) for(const chord of l.sequence) {
    const strings=stringsFor(chord);
    assert.equal(strings.length,6);
    const playing=strings.filter(n=>n.fret>=0);
    assert.deepEqual(new Set(playing.map(n=>n.midi%12)),new Set(chord.pitches));
    playing.forEach(n=>assert.equal(n.midi,[0,64,59,55,50,45,40][n.string]+n.fret));
  }
  for(const c of lessons[4].sequence) {
    assert.deepEqual(c.fingers,[1,3,4,0,0,0]);
    const f=c.frets[0];
    assert.deepEqual(c.frets,[f,f+2,f+2,-1,-1,-1]);
  }
});
test('half-beat timing, count-in, muting, direction, tempo ramp and loop boundaries',()=>{
  const sequence=lessons[5].sequence;
  const opts={sequence,pattern:patterns[2],bpm:58,cap:65,ramp:true,click:true,demo:true};
  let s={index:0,tick:0,round:1,count:4};
  for(let i=1;i<=4;i++){
    const e=event(s,opts);
    assert.equal(e.beat,i);
    assert.equal(e.seconds,60/58);
    assert.equal(e.pitches.length,0);
    s=advance(s,sequence.length);
  }
  for(let round=1;round<=6;round++) for(let index=0;index<sequence.length;index++) for(let tick=0;tick<8;tick++){
    assert.deepEqual(s,{index,tick,round,count:0});
    const e=event(s,opts);
    assert.equal(e.seconds,30/(round<3?58:round<5?63:65));
    assert.equal(e.beat,tick%2?0:tick/2+1);
    if(index===0 && tick===0){assert.deepEqual(e.pitches,[40,47,52]);assert.ok(e.muted);}
    if(index===0 && tick===7){assert.deepEqual(e.pitches,[52,47,40]);assert.ok(!e.muted);}
    if(tick===3) assert.deepEqual(e.pitches,[]);
    s=advance(s,sequence.length);
  }
  const silent=event(s,{...opts,click:false,demo:false});
  assert.equal(silent.beat,0);
  assert.deepEqual(silent.pitches,[]);
});
