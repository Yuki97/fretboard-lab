import test from 'node:test';
import assert from 'node:assert/strict';
import {keys,scale,midiOn} from '../dist/music.mjs';
import {cycle,region,combine,address} from '../dist/caged.mjs';

test('C shapes match the six-string grips and meet again at fret 12',()=>{
  const forms=cycle('C');
  assert.deepEqual(forms.map(f=>f.frets),[
    [-1,3,2,0,1,0],[-1,3,5,5,5,3],[8,7,5,5,5,8],
    [8,10,10,9,8,8],[-1,-1,10,12,13,12],[-1,15,14,12,13,12]
  ]);
  const cells=combine(forms.slice(0,2).map(f=>region('C',f)),0);
  assert.deepEqual(cells.filter(c=>c.side==='shared').map(address),['5-3']);
});
test('every key has five connected shapes, exact triads and nested octave paths',()=>{
  for(const key of keys){
    const forms=cycle(key),root=scale(key,'major')[0].pc;
    const regions=forms.map(f=>region(key,f));
    for(const [i,r] of regions.entries()){
      const {form,octave}=r;
      assert.equal(form.grip[0].midi%12,root);
      assert.deepEqual(octave.map(n=>n.midi-octave[0].midi),[0,2,4,5,7,9,11,12]);
      let prev=[];
      for(const [level,offsets] of [[0,4,7],[0,2,4,7,9],[0,2,4,5,7,9,11]].entries()){
        const cells=combine([r],level);
        assert.deepEqual(new Set(cells.map(n=>(midiOn(n.string,n.fret)-root+12)%12)),new Set(offsets));
        const ids=cells.map(address);
        assert.ok(prev.every(id=>ids.includes(id)));
        if(level) assert.ok(octave.filter(n=>n.layer<=level).every(n=>ids.includes(address(n))));
        prev=ids;
      }
      if(i<5){
        assert.ok(combine([r,regions[i+1]],0).some(n=>n.side==='shared'));
        assert.ok(forms[i+1].base>form.base);
      }
    }
  }
});
