import test from 'node:test';
import assert from 'node:assert/strict';
import {toneSnapshot,restoreTone} from '../dist/amp-memory.mjs';
import {presets,upgradeTone} from '../dist/rig.mjs';

const tone={mode:'overdrive',gain:83,tone:32,delay:23,reverb:100,level:89};

test('saved tones never re-enable monitoring or bypass, restored level is conservative',()=>{
  const source={...tone,master:92,bypass:true,monitor:true};
  assert.deepEqual(toneSnapshot(source),tone);
  const saved=restoreTone({current:source,favorite:source});
  assert.deepEqual(saved.current,{...tone,level:20});
  assert.deepEqual(saved.favorite,tone);
  assert.equal(restoreTone({current:{...tone,level:0}}).current.level,0);
});

test('invalid or missing tone entries do not corrupt the other slot',()=>{
  assert.deepEqual(restoreTone(null),{current:null,favorite:null});
  for(const patch of [{mode:'other'},{delay:'5'},{gain:NaN},{tone:-1},{reverb:102},{level:undefined}]){
    assert.deepEqual(restoreTone({current:{...tone,...patch},favorite:tone}),{current:null,favorite:tone});
  }
});

test('all presets round trip, malformed controls cannot leak into the audio graph',()=>{
  for(const [,settings] of presets){
    const current={...settings,level:20};
    assert.deepEqual(restoreTone({current}).current,current);
    for(const patch of [{cab:'other'},{threshold:-10},{feedback:66},{gate:1},{release:71},{delayOn:'false'}]){
      assert.equal(toneSnapshot({...current,...patch}),null);
    }
  }
});

test('legacy tones retain their dial values and only enable effects with a wet signal',()=>{
  const old={...tone,delay:0};
  const upgraded=upgradeTone(old);
  assert.deepEqual(toneSnapshot(upgraded),upgraded);
  assert.deepEqual(upgraded,{...upgraded,...old,cab:'off',delayOn:false,reverbOn:true,gate:false});
});
