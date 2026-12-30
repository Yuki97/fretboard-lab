import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeTrack} from '../dist/song.mjs';
import {rhythms,hand} from '../dist/song-notation.mjs';
import {staff} from '../dist/song-sheet.mjs';

const note=(fret,props={})=>({string:2,fret,midi:59+fret,...props});
function track(...bars) {
  return makeTrack({},bars.map(events=>({num:4,den:4,bpm:60,events})));
}
const row=(tick,length,notes,props={})=>({tick,length,notes,...props});
test('only linked notes on one string get H or P, including a pull-off to an open string',()=>{
  const t=track([
    row(0,480,[note(0,{origin:true})]),
    row(480,480,[note(2,{destination:true,origin:true})]),
    row(960,480,[note(0,{destination:true})]),
    row(1440,480,[note(4)]),
    row(1920,480,[note(6,{origin:true})]),
    row(2400,480,[note(4,{destination:true,string:1})]),
    row(2880,480,[]),
    row(3360,480,[note(3,{destination:true})])
  ]);
  assert.deepEqual(t.bars[0].events.map(e=>e.notes[0]?.tech||''),['','H','P','','','','','']);
  assert.match(staff(t.bars[0],0),/击弦/);
  assert.match(staff(t.bars[0],0),/勾弦/);
});
test('count syllables, rests, beam depths and tuplets retain written values',()=>{
  const t=track([
    row(0,480,[note(2)]),row(480,240,[note(4)]),row(720,240,[note(5)]),
    row(960,960,[]),
    ...[0,1,2].map(i=>row(1920+320*i,320,[note(3)],{value:'Eighth',tuplet:3})),
    row(2880,720,[note(4)],{value:'Eighth',dots:1}),row(3600,240,[note(5)])
  ]);
  const r=rhythms(t.bars[0]);
  assert.deepEqual(r.map(s=>s.count),['1','&','a','2','3','哒','哒','4','a']);
  assert.deepEqual(r.slice(0,3).map(s=>s.depth),[1,2,2]);
  assert.equal(r[3].rest,true);
  assert.equal(r[5].group,3);
  assert.equal(r[7].dots,1);
  assert.equal(r[2].right,0);
});
test('ties keep the written subdivision, without a second attack or repeated H',()=>{
  const t=track([row(0,3840,[note(0,{origin:true})])],
    [row(0,480,[note(2,{destination:true})]),row(480,480,[note(2,{tied:true})])]);
  const [a,b]=t.bars[1].events;
  assert.equal(a.notes[0].tech,'H');
  assert.equal(b.notes[0].start,a.start);
  assert.equal(rhythms(t.bars[1])[0].depth,1);
  assert.equal((staff(t.bars[1],1).match(/击弦/g)||[]).length,1);
});
test('a single unambiguous free-text finger can be assigned, a chord stays grouped',()=>{
  const t=track([row(0,480,[note(2),note(0,{string:1})],{hint:'食'}),
    row(480,480,[note(3),note(2,{string:3})],{hint:'中 无'}),
    row(960,480,[note(2,{finger:'小',right:'i'})],{hint:'食'})]);
  const [a,b,c]=t.bars[0].events;
  assert.equal(a.notes[0].finger,'食');
  assert.equal(a.notes[1].finger,undefined);
  assert.equal(b.notes[0].finger,undefined);
  assert.deepEqual(hand(b).left,['中','无']);
  assert.deepEqual(hand(c).left,['小']);
  assert.deepEqual(hand(c).right,['i']);
});

test('ties have two halves across a barline, even for chords and continued chains',()=>{
  const chord=tied=>[note(0,{tied}),note(3,{tied,string:5,midi:48})];
  const [a,b,c]=track([row(0,3840,chord(false))],
    [row(0,960,chord(true)),row(960,2880,chord(true))],[row(0,960,chord(false))]).bars;
  const first=staff(a,0,b),middle=staff(b,1,c);
  assert.equal((first.match(/slur out tie/g)||[]).length,2);
  assert.equal((middle.match(/slur in tie/g)||[]).length,4);
  assert.equal((middle.match(/slur out tie/g)||[]).length,2);
  assert.match(first,/延至下一小节/);
  assert.match(middle,/延音/);
  assert.doesNotMatch(staff(c,2),/slur/);
});
test('a hammer-on crossing the bar is marked once, then becomes a plain tie',()=>{
  const [a,b]=track([row(0,3840,[note(1,{origin:true})])],
    [row(0,960,[note(3,{destination:true})]),row(960,960,[note(3,{tied:true})])]).bars;
  assert.match(staff(a,0,b),/slur out link/);
  const html=staff(b,1);
  assert.equal((html.match(/slur in link/g)||[]).length,1);
  assert.match(html,/slur out tie/);
  assert.match(html,/slur in tie/);
});

test('held columns repeat neither the finger cue nor the preceding expressive instruction',()=>{
  const [a,b]=track([row(0,3840,[note(3,{palm:true,finger:'中'})],{pick:'Up'})],
    [row(0,960,[note(3,{tied:true})],{hint:'中'})]).bars;
  assert.match(staff(a,0,b),/↑ P.M./);
  assert.match(staff(a,0,b),/上拨 · 掌根闷音/);
  assert.doesNotMatch(staff(b,1),/②|P\.M\./);
  assert.deepEqual(hand(b.events[0]).left,[]);
});
test('triplets span a complete bracket and the arpeggio follows only attacked strings',()=>{
  const [bar]=track([
    row(0,320,[note(3),note(5,{string:6,midi:45})],{roll:'Down',value:'Eighth',tuplet:3}),
    row(320,320,[note(4)],{value:'Eighth',tuplet:3}),
    row(640,320,[note(3)],{value:'Eighth',tuplet:3}),
    row(960,960,[note(2,{dead:true})])
  ]).bars;
  assert.deepEqual(rhythms(bar).map(r=>r.bracket),['start','middle','end',undefined]);
  const html=staff(bar,0);
  assert.match(html,/grid-row:2\/7/);
  assert.match(html,/琶音 · 从粗弦到细弦/);
  assert.match(html,/哑音/);
  assert.equal((html.match(/class="tuplet"/g)||[]).length,1);
});
