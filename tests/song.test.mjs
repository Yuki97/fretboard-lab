import test from 'node:test';
import assert from 'node:assert/strict';
import {ticks, makeTrack, scheduleBar, demoTrack} from '../dist/song.mjs';
import { archive } from '../dist/gp.mjs';
import { deflateRawSync } from 'node:zlib';

// A minimal GP-shaped ZIP entry, independent of any user's music.
function container(size) {
  const name=Buffer.from('Content/score.gpif'),plain=Buffer.from('<GPIF/>');
  const data=deflateRawSync(plain);
  const local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(8,8);
  local.writeUInt16LE(name.length,26);
  central.writeUInt32LE(0x02014b50);
  central.writeUInt16LE(8,10);
  central.writeUInt32LE(data.length,20);
  central.writeUInt32LE(size??plain.length,24);
  central.writeUInt16LE(name.length,28);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1,10);
  end.writeUInt32LE(local.length+name.length+data.length,16);
  return Uint8Array.from(Buffer.concat([local,name,data,central,name,end])).buffer;
}
test('extract a requested entry only and enforce declared and actual expansion limits',async()=>{
  const read=archive(container()),path='Content/score.gpif';
  assert.equal(await (await read(path,16)).text(),'<GPIF/>');
  await assert.rejects(read(path,4));
  await assert.rejects(archive(container(2))(path,16));
  await assert.rejects(read('missing',16));
  assert.throws(()=>archive(new ArrayBuffer(0)));
});

test('dotted values and tuplets share the same quarter-note clock',()=>{
  assert.equal(ticks('Eighth',1),720);
  assert.equal(ticks('Eighth',0,3,2)*3,960);
  assert.throws(()=>ticks('Eighth',0,0,1));
});
test('two independent voices, tempo change and a tie across the loop boundary',()=>{
  const n={string:1,fret:2,midi:71};
  const t=makeTrack({capo:5},[
    {bpm:60,num:4,den:4,events:[{tick:0,length:3840,notes:[n]},{tick:960,length:960,notes:[{string:2,fret:0,midi:64}]}]},
    {bpm:120,num:3,den:4,events:[{tick:0,length:960,notes:[{...n,tied:true}]}]}
  ]);
  assert.equal(t.duration,5.5);
  assert.equal(t.bars[0].events[1].notes.length,2);
  assert.equal(scheduleBar(t,0,0,1,.5)[0].notes[0].duration,9);
  assert.equal(scheduleBar(t,0,0,0,1)[0].notes[0].duration,4);
  assert.equal(scheduleBar(t,1,0,1,1,false)[0].notes.length,0);
  assert.equal(scheduleBar(t,1,0,1,1)[0].notes[0].duration,.5);
  assert.equal(scheduleBar(t,1,0,1,1).filter(e=>e.click).length,3);
});
test('practice example can start midway without replaying earlier events',()=>{
  const t=demoTrack();
  const list=scheduleBar(t,0,1,0,.25);
  assert.equal(list[0].time,0);
  assert.ok(list.every(e=>e.time>=0 && e.time<t.duration*4));
});
