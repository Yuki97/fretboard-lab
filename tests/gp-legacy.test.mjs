import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {archive,importGP} from '../dist/gp.mjs';
import {legacyFormat,normalizeLegacy} from '../dist/gp-legacy.mjs';

// Generated with PyGuitarPro 0.11: one quarter note, string 2 fret 1,
// 84 BPM. Deflated to keep the three binary fixtures small.
const fixtures=[
  'eJyTcPN09vB0DVJwD/UMcQxSCAjyVygz1jMwYAADLiDmdMusKCktSlUwZgQJ4SfAIARKSwIxLwd92P+BgF52jbp/1P3EsBmhmJmFhYE9pCgxOVvBkIEQYANiByC2BmJzIDYCYl0g1mBANZQJiCWgYv8ZYNlPQYERzAAACuYqEg==',
  'eJyTcPN09vB0DVJwD/UMcQxSCAjyVygz0TMwYAADLiDmdMusKCktSlUwYQQJ4SfggJFIOgSmQRKIeTnow/4PBPSya9T9o+4nhs0Ixc4sLECSPaQoMTlbwZCBEGADYgcgtgZicyA2AmJdINZgQDWWCYgloGL/GWD5T0GBkREAmTcqWQ==',
  'eJztVE1PwkAQbQ2RohL1oMGDZi5j9ICiCXrwIqmiPSCkQDgv7QYbCzXbLcrf9A/hLNuK0QOcOPGSt/vmY2dm97ClumM/O48uPHWdTs2FltuEcfWiUjFm2CIW6sGnTASHqqlcSywZzCX3L+K5qbsp7qa7T5yaFq15lIEMOW6rCMZJX5sFMi1kQgaxRJ3Hwn4yxH3Se71I+DH0J4AfSmlnI4kDb+YcKoUn5DzWmacwD/aa7kO70W07Nh5SxoEdvU9EMHiVgF4m8YYi1VoYgqvMGFweczHmPpTBGUkuRkwG0YiFMD/d5h49pV+kkzstNuCAL3iJLX2TRuRzwSTvZA94RCxaq9FTwqp6redfz79szcVQmWZKO5czjA0CaSvfEcx7gytjETaJ98Q74i3xmlgmnqXxrLqqWkp9qq39u4j/p+i/IfV3B2D+fJLffpWkHg==',
].map(data=>new Uint8Array(inflateSync(Buffer.from(data,'base64'))));

async function gpif(bytes) {
  const gp=await normalizeLegacy(bytes);
  assert.equal(legacyFormat(gp),null);
  const read=archive(gp.buffer);
  return (await read('Content/score.gpif',1024*1024)).text();
}

for(const [i,bytes] of fixtures.entries()) test('read GP'+(i+3)+' into the practice format',async()=>{
  const original=bytes.slice();
  assert.equal(legacyFormat(bytes),'gp'+(i+3));
  const xml=await gpif(bytes);
  assert.match(xml,/Fixture [345]/);
  assert.ok(xml.includes('<Value>84 2</Value>'));
  assert.ok(xml.includes('<Pitches>40 45 50 55 59 64</Pitches>'));
  assert.ok(xml.includes('<Fret>1</Fret>'));
  assert.deepEqual(bytes,original);
});

// A one-file GPX filesystem: sector 1 describes the GPIF in sectors 2+.
function filesystem(xml) {
  const data=Buffer.from(xml);
  const count=Math.ceil(data.length/4096);
  const bytes=Buffer.alloc(4+(count+2)*4096);
  bytes.write('BCFS');
  const entry=4+4096;
  bytes.writeInt32LE(2,entry);
  bytes.write('score.gpif',entry+4);
  bytes.writeInt32LE(data.length,entry+140);
  for(let i=0;i<count;i++) bytes.writeInt32LE(i+2,entry+148+i*4);
  data.copy(bytes,4+8192);
  return bytes;
}

// Encode only literal runs in the compressed GPX bitstream.
function packed(bytes) {
  const data=Buffer.alloc(8+bytes.length*2);
  data.write('BCFZ');
  data.writeUInt32LE(bytes.length,4);
  let bit=64;
  function write(v) {
    if(v) data[bit>>3]|=1<<(7-bit%8);
    bit++;
  }
  for(const byte of bytes){
    write(0); write(1); write(0);
    for(let i=7;i>=0;i--) write(byte&(1<<i));
  }
  return data.subarray(0,Math.ceil(bit/8));
}

test('read both GPX containers',async()=>{
  const raw=filesystem(await gpif(fixtures[0]));
  for(const bytes of [raw,packed(raw)]){
    assert.equal(legacyFormat(bytes),'gpx');
    assert.match(await gpif(bytes),/Fixture 3/);
  }
});

test('reject unrelated files even with a GP5 extension',async()=>{
  await assert.rejects(importGP(new File(['not a score'],'test.gp5')),/无法识别/);
  await assert.rejects(normalizeLegacy(fixtures[0].slice(0,40)));
});
