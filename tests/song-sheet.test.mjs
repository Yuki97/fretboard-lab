import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, staff, measureHead } from '../dist/song-sheet.mjs';
import { demoTrack } from '../dist/song.mjs';

test('flow layout preserves every measure and keeps dense bars together',()=>{
  const bars=Array.from({length:37},(_,i)=>({events:Array(i===9?24:8)}));
  for(const width of [280,420,760,1050,1600]) {
    const rows=arrange(bars,width);
    assert.deepEqual(rows.flat().map(m=>m.i),bars.map((_,i)=>i));
    for(const row of rows) {
      assert.ok(row.length>=1 && row.length<=4);
      if(row.length>1) assert.ok(row.reduce((n,m)=>n+m.size,0)<=width);
    }
  }
  assert.equal(arrange(bars,1050)[0].length,4);
});

test('the same score markup is safe for both views and keeps event positions',()=>{
  const bar=demoTrack().bars[0];
  bar.events[0].hint='<img>';
  const html=staff(bar,16);
  assert.ok(!html.includes('<img>'));
  assert.match(html,/&lt;img&gt;/);
  assert.match(html,/第 17 小节，第 1 列/);
  assert.equal([...html.matchAll(/data-event=/g)].length,bar.events.length);
});

test('measure heads show changes in tempo, time and escaped section text',()=>{
  const a={num:4,den:4,bpm:90},b={...a,num:3,section:'<svg onload=alert()>'};
  assert.match(measureHead(a,0),/4\/4 ♩ = 90/);
  assert.doesNotMatch(measureHead(a,1,a),/4\/4|♩/);
  assert.match(measureHead(b,2,a),/3\/4/);
  assert.doesNotMatch(measureHead(b,2,a),/♩|<svg/);
  assert.match(measureHead({...b,bpm:110},3,b),/♩ = 110/);
});
