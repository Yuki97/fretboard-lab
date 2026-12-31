import test from 'node:test';
import assert from 'node:assert/strict';
import {playOrder,placeGraces} from '../dist/song-order.mjs';
import {makeTrack,scheduleBar} from '../dist/song.mjs';
import {matchBeats} from '../dist/alpha-view.mjs';
import {measureHead,staff} from '../dist/song-sheet.mjs';

const bars=(...parts)=>parts.map((part,i)=>({start:i,end:i+1,...part}));
const start={repeatStart:true},end={repeatEnd:2};
const indices=order=>order.visits.map(v=>v.index);

test('implicit starts, multiple passes and nested repeats keep printed indices',()=>{
  assert.deepEqual(indices(playOrder(bars({},end,{},end))),[0,1,0,1,2,3,2,3]);
  assert.deepEqual(indices(playOrder(bars(start,{repeatEnd:3},{}))),[0,1,0,1,0,1,2]);
  assert.deepEqual(indices(playOrder(bars(start,start,end,end))),[0,1,2,1,2,3,0,1,2,1,2,3]);
  assert.throws(()=>playOrder(bars(start,start,start,...Array(3).fill({repeatEnd:64}))),/过多/);
});

test('multi-bar endings with successive repeat closes visit each branch once',()=>{
  const score=bars({},start,{endings:[1]},end,{endings:[2],...end},
    {endings:[3]},end,{endings:[4]},{});
  const order=playOrder(score);
  assert.deepEqual(indices(order),[0,1,2,3,1,4,1,5,6,1,7,8]);
  assert.deepEqual(order.visits.filter(v=>v.index===1).map(v=>v.pass),[1,2,3,4]);
  assert.equal(order.visits[3].until,3);
  assert.equal(order.visits[4].until,1);
  assert.equal(order.duration,12);
  assert.deepEqual(indices(playOrder(score,2,5,false)),[2,3,4,5]);
  assert.deepEqual(indices(playOrder(score,3,3,false)),[3]);
  assert.match(measureHead(score[4],4),/2 号房/);
});

test('shared endings accept several passes and tempo changes accumulate in visit time',()=>{
  const score=bars(start,{endings:[1,2],repeatEnd:3},{endings:[3]});
  score[0].end=.5;
  const order=playOrder(score);
  assert.deepEqual(indices(order),[0,1,0,1,0,2]);
  assert.deepEqual(order.visits.map(v=>v.time),[0,.5,1.5,2,3,3.5]);
  assert.equal(order.duration,4.5);
});

const note=(tick=0)=>({tick,length:960,notes:[{string:1,midi:64,fret:0}]});
const measure=events=>({num:2,den:4,bpm:60,events});
test('before-beat and on-beat ornaments use different time but the same notation anchor',()=>{
  for(const grace of ['BeforeBeat','OnBeat']){
    const prev=note(),main=note(960),events=[prev];
    placeGraces(events,[{...note(),grace}],main,prev);
    const track=makeTrack({},[measure([...events,main])]);
    const bar=track.bars[0];
    assert.equal(track.duration,2);
    assert.deepEqual(bar.events.map(e=>e.start),grace==='BeforeBeat'?[0,.875,1]:[0,1,1.125]);
    assert.deepEqual(bar.events.map(e=>e.beat),[0,1,1]);
    assert.match(staff(bar,0),/grace-note/);
    const beats=[{displayStart:0},{displayStart:960,graceType:1},{displayStart:960}];
    assert.deepEqual(matchBeats(bar,[{beats}]),beats);
    const frames=scheduleBar(track,0,0,0,.5);
    assert.deepEqual(frames.filter(f=>f.click).map(f=>f.time),[0,2]);
    assert.equal(frames.find(f=>f.event===1).notes[0].duration,.25);
  }
});

test('two pickup notes at the barline precede the click and remain separately selectable',()=>{
  const events=[],main=note();
  placeGraces(events,[1,2].map(()=>({...note(),grace:'BeforeBeat'})),main);
  const track=makeTrack({},[measure([]),measure([...events,main])]);
  const frames=scheduleBar(track,1,0,1,1);
  assert.deepEqual(frames.filter(f=>f.notes.length).map(f=>f.time),[0,.0625,.125]);
  assert.equal(frames.find(f=>f.click).time,.125);
  const beats=[{displayStart:0,graceType:2},{displayStart:0,graceType:2},{displayStart:0}];
  assert.deepEqual(matchBeats(track.bars[1],[{beats}]),beats);
});
