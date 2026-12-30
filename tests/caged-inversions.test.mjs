import test from 'node:test';
import assert from 'node:assert/strict';
import {keys,midiOn,scale} from '../dist/music.mjs';
import {inversions} from '../dist/caged.mjs';

test('C on the three thin strings keeps the notes but changes the bass',()=>{
  const forms=inversions('C',3);
  assert.deepEqual(forms.map(f=>f.symbol),['C','C/E','C/G']);
  assert.deepEqual(forms.map(f=>f.grip.map(n=>n.fret)),[[5,5,3],[9,8,8],[12,13,12]]);
  assert.deepEqual(forms.map(f=>f.grip.map(n=>n.name).join('')),['CEG','EGC','GCE']);
});
test('all four string sets give ascending close triads without changing key or crossing the nut',()=>{
  for(const key of keys) for(const bass of [3,4,5,6]){
    const all=inversions(key,bass);
    const triad=scale(key,'major').filter(n=>[0,4,7].includes(n.offset));
    for(const [i,form] of all.entries()){
      assert.deepEqual(form.grip.map(n=>n.string),[bass,bass-1,bass-2]);
      assert.deepEqual(form.grip.map(n=>n.name),[...triad,...triad].slice(i,i+3).map(t=>t.name));
      assert.deepEqual(form.grip.map(n=>n.midi-form.grip[0].midi),[[0,4,7],[0,3,8],[0,5,9]][i]);
      for(const n of form.grip){
        assert.ok(n.fret>=0 && n.fret<=21);
        assert.equal(midiOn(n.string,n.fret),n.midi);
        assert.equal(n.midi%12,n.pc);
      }
      if(i){
        const [root,...rest]=all[i-1].grip.map(n=>n.midi);
        assert.deepEqual(form.grip.map(n=>n.midi),[...rest,root+12]);
      }
    }
  }
});
