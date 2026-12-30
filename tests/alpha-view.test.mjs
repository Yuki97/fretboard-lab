import test from 'node:test';
import assert from 'node:assert/strict';
import {columnBounds,matchBeats} from '../dist/alpha-view.mjs';

test('keep the cursor centered on dense beats without crossing adjacent hit areas',()=>{
  const measure={x:240,w:200};
  const positions=[250,263.5,289,435];
  const cells=positions.map((x,i)=>columnBounds(positions,i,measure));
  cells.forEach(({left,width,center,lane},i)=>{
    assert.equal(measure.x+left+center,positions[i]);
    assert.ok(left>=0 && left+width<=measure.w);
    assert.ok(lane/2<=Math.min(center,width-center));
    if(i) assert.equal(cells[i-1].left+cells[i-1].width,left);
  });
  assert.equal(cells[0].lane,13.5);
  assert.equal(cells[2].lane,22);
});

test('a missing beat does not turn a distant note into a wide click target',()=>{
  assert.deepEqual(columnBounds([undefined,150,undefined],1,{x:100,w:300}),
    {left:34,width:38,center:16,lane:22});
});

test('align simultaneous voices by start, favor played notes and skip grace notes',()=>{
  const rest={displayStart:0,isRest:true};
  const note={displayStart:960};
  const bar={den:4,events:[{beat:0},{beat:1},{beat:2}]};
  assert.deepEqual(matchBeats(bar,[
    {beats:[rest,{displayStart:960,isRest:true},{displayStart:1920,isEmpty:true}]},
    {beats:[{displayStart:0,graceType:1},note]}
  ]),[rest,note,undefined]);
});

test('respect eighth-note meter and one tick of tuplet rounding',()=>{
  const beat={displayStart:321};
  const bar={den:8,events:[{beat:2/3},{beat:1}]};
  assert.deepEqual(matchBeats(bar,[{beats:[beat]}]),[beat,undefined]);
});
